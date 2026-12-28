mod assessment;
mod regulation;
mod repository;
mod signed;
mod studio;
use serde::{Deserialize, Serialize};
use serde_json::{Value as V, json};
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    env,
    fs::{self, DirBuilder, File},
    io::{Read, Write},
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};
type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Policy {
    policy_id: String,
    revision: String,
    rights: String,
    controls: Vec<Rule>,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Rule {
    id: String,
    clause: String,
    description: String,
    evidence: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    days: Option<u64>,
}
fn hash(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}
fn valid(s: &str) -> bool {
    !s.trim().is_empty() && !s.chars().any(char::is_control)
}
fn parse(raw: &str) -> Result<Policy> {
    let p: Policy = serde_json::from_str(raw)?;
    if !valid(&p.rights) {
        return Err("missing rights".into());
    }
    if !valid(&p.policy_id) || !valid(&p.revision) || p.controls.is_empty() {
        return Err("missing source identity, revision or controls".into());
    }
    let mut seen = HashSet::new();
    for c in &p.controls {
        if ![&c.id, &c.clause, &c.description, &c.evidence]
            .iter()
            .all(|s| valid(s))
            || c.id.contains(['@', ','])
            || !seen.insert(&c.id)
        {
            return Err(
                "ambiguous or incomplete control identity, clause, description or evidence".into(),
            );
        }
    }
    Ok(p)
}
fn private_dir(root: &Path) -> std::io::Result<()> {
    let mut dir = DirBuilder::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        dir.mode(0o700);
    }
    dir.create(root)
}
fn token() -> Result<String> {
    let mut bytes = [0; 32];
    getrandom::getrandom(&mut bytes).map_err(|_| "System randomness unavailable")?;
    Ok(hash(&bytes))
}
fn authenticate(key: &V) -> Result<()> {
    if key != &hash(env::var("REG_TOKEN")?.as_bytes()) {
        return Err("unauthorised".into());
    }
    Ok(())
}
fn array(v: &V) -> Result<&Vec<V>> {
    v.as_array().ok_or("invalid project array".into())
}
fn push(v: &mut V, item: V) -> Result<()> {
    v.as_array_mut().ok_or("invalid project array")?.push(item);
    Ok(())
}
fn import(db: &mut V, file: &str, scope: &str, owner: &str) -> Result<()> {
    let raw = fs::read_to_string(file)?;
    let p = parse(&raw)?;
    if array(&db["sources"])?
        .iter()
        .any(|s| s["policy_id"] == p.policy_id && s["revision"] == p.revision)
    {
        return Err(
            "source revision already exists; declare a distinct revision for changed bytes".into(),
        );
    }
    let controls=p.controls.iter().map(|rule| json!({"rule":rule,"scope":scope,"owner":owner,"method":"manual","revision":1,"state":"DRAFT","uncertainty":"Source wording and evidence sufficiency require human interpretation. No automatic mapping."})).collect::<Vec<_>>();
    push(
        &mut db["sources"],
        json!({"policy_id":p.policy_id,"revision":p.revision,"rights":p.rights,"sha256":hash(raw.as_bytes()),"original":raw,"controls":controls,"approvals":[]}),
    )
}
fn controls<'a>(db: &'a mut V, id: &str, rev: &str) -> Result<&'a mut V> {
    db["sources"]
        .as_array_mut()
        .ok_or("invalid sources")?
        .iter_mut()
        .find(|s| s["policy_id"] == id && s["revision"] == rev)
        .ok_or("unknown source revision".into())
}
fn select(list: &[V], key: &str) -> Result<usize> {
    let (id, r) = key.split_once('@').ok_or("expected ID@revision")?;
    list.iter()
        .position(|c| c["rule"]["id"] == id && c["revision"].to_string() == r)
        .ok_or("unknown control revision".into())
}
fn run() -> Result<()> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    let a = args.iter().map(String::as_str).collect::<Vec<_>>();
    let [dir, cmd, rest @ ..] = a.as_slice() else {
        return Err("usage: regentic PROJECT COMMAND ... (see README.md)".into());
    };
    if !a.iter().all(|s| valid(s)) {
        return Err("empty or invalid argument".into());
    }
    let root = Path::new(dir);
    let init = *cmd == "init";
    if init {
        private_dir(root)?
    }
    let lock = File::open(root)?;
    lock.lock()?;
    let path = root.join("project.json");
    let mut output = None;
    let mut db: V = if init {
        json!({"version":1,"sources":[],"reviewers":[],"keys":{}})
    } else {
        serde_json::from_slice(&fs::read(&path)?)?
    };
    if !init {
        let key = hash(
            env::var("REG_TOKEN")
                .map_err(|_| "unauthorised")?
                .as_bytes(),
        );
        if db["owner_key"] != key
            && !db["keys"]
                .as_object()
                .is_some_and(|keys| keys.values().any(|v| v == &key))
        {
            return Err("unauthorised".into());
        }
    }
    if db["version"] != 1 {
        return Err("unsupported schema".into());
    }
    assessment::refresh_stale(&mut db)?;
    match (*cmd, rest) {
        ("repo", args) => output = Some(repository::run(&mut db, args)?),
        ("init", [owner]) => {
            let key = token()?;
            db["owner"] = json!(owner);
            db["owner_key"] = json!(hash(key.as_bytes()));
            output = Some(key)
        }
        ("export", []) => {
            let obj = db.as_object_mut().ok_or("invalid project")?;
            obj.remove("keys");
            obj.remove("repository");
            obj.remove("owner_key");
            println!("{}", serde_json::to_string_pretty(&db)?);
            return Ok(());
        }
        ("designate", [name, role, expertise]) => {
            authenticate(&db["owner_key"])?;
            if !db["keys"][*name].is_null() {
                return Err("already designated".into());
            }
            let key = token()?;
            db["keys"][*name] = json!(hash(key.as_bytes()));
            push(
                &mut db["reviewers"],
                json!({"identity":name,"role":role,"expertise":expertise}),
            )?;
            output = Some(key)
        }
        ("ingest", [manifest, input]) => regulation::ingest(&mut db, manifest, input)?,
        ("decide", args) => regulation::decide(&mut db, args)?,
        ("map-evidence", [pin, id, rev, key, name, reason]) => {
            authenticate(&db["keys"][*name])?;
            assessment::map(&mut db, pin, id, rev, key, name, reason)?;
        }
        ("import", [file, scope, owner]) => {
            authenticate(&db["owner_key"])?;
            import(&mut db, file, scope, owner).map_err(|e| format!("{file}: {e}"))?
        }
        ("revise", [id, rev, key, scope, owner, method, interpretation, evidence]) => {
            authenticate(&db["owner_key"])?;
            let list = &mut controls(&mut db, id, rev)?["controls"];
            let items = array(list)?;
            let mut c = items[select(items, key)?].clone();
            let next = items
                .iter()
                .filter(|x| x["rule"]["id"] == c["rule"]["id"])
                .count()
                + 1;
            if !c["review_required"].is_null() {
                if *method != "manual" {
                    return Err("manual verification required".into());
                }
                c["applicability"] = json!("UNKNOWN");
                c.as_object_mut().unwrap().remove("rejection");
            }
            c["revision"] = json!(next);
            c["state"] = json!("DRAFT");
            c["scope"] = json!(scope);
            c["owner"] = json!(owner);
            c["method"] = json!(method);
            c["interpretation"] = json!(interpretation);
            c["required_evidence"] = json!(evidence);
            push(list, c)?
        }
        ("review-target", [id, rev, key, group, method, file, version, name, reason]) => {
            authenticate(&db["keys"][*name])?;
            let pin = assessment::review(
                &mut db, id, rev, key, group, method, file, version, name, reason,
            )?;
            output = Some(pin);
        }
        ("assess" | "replay-target", [pin, file]) => {
            let historical = *cmd == "replay-target";
            let mut result = assessment::assess(&mut db, pin, file, historical);
            if historical {
                result["historical_only"] = json!(true);
                result["stale"] = json!(!db["stale"][pin].is_null());
            }
            println!("{result}");
            return Ok(());
        }
        ("use", [id, rev, key]) => {
            let s = controls(&mut db, id, rev)?;
            let list = array(&s["controls"])?;
            let c = &list[select(list, key)?];
            if c["state"] != "APPROVED" || assessment::superseded(list, c) {
                return Err("draft cannot be used".into());
            }
            println!(
                "{}",
                json!({"policy_id":id,"source_revision":rev,"sha256":s["sha256"],"control":c,"assessment":"REVIEW_REQUIRED"})
            );
            return Ok(());
        }
        ("approve" | "catalogue", [id, rev, selection, name, comments, rationale]) => {
            authenticate(&db["keys"][*name])?;
            let s = controls(&mut db, id, rev)?;
            let list = array(&s["controls"])?;
            if !s["manifest"].is_null() {
                return Err("use decide for regulated sources".into());
            }
            let mut ids = HashSet::new();
            let mut indices = vec![];
            for key in selection.split(',') {
                let i = select(list, key)?;
                if !ids.insert(list[i]["rule"]["id"].clone()) {
                    return Err("duplicate control".into());
                }
                indices.push(i)
            }
            if if *cmd == "catalogue" {
                list.iter().any(|c| !ids.contains(&c["rule"]["id"]))
            } else {
                indices.len() != 1
            } {
                return Err("incorrect selection for approval mode".into());
            }
            for i in indices {
                s["controls"][i]["state"] = json!("APPROVED")
            }
            let event = json!({"mode":cmd,"policy_id":id,"source_revision":rev,"sha256":s["sha256"],"controls":selection.split(',').collect::<Vec<_>>(),"reviewer":name,"comments":comments,"rationale":rationale,"unix_seconds":SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs()});
            push(&mut s["approvals"], event)?
        }
        _ => return Err("invalid command or arguments (see README.md)".into()),
    }
    assessment::refresh_stale(&mut db)?;
    let tmp = root.join(token()?);
    let mut file = File::create_new(&tmp)?;
    file.write_all(&serde_json::to_vec(&db)?)?;
    file.sync_all()?;
    fs::rename(tmp, path)?;
    if let Some(key) = output {
        println!("{key}")
    }
    Ok(())
}
fn main() {
    if let Some(result) = studio::command() {
        if let Err(e) = result {
            eprintln!("{e}");
            std::process::exit(1)
        }
        return;
    }
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1)
    }
}
#[test]
fn missing_rights() {
    assert!(parse(&include_str!("../fixtures/policy.json").replace("rights", "missing")).is_err())
}
#[test]
fn duplicate_ids() {
    assert!(parse(&include_str!("../fixtures/policy.json").replace("SYN-APP", "SYN-RET")).is_err())
}
