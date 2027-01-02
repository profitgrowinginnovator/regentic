use super::*;
use ring::signature::{Ed25519KeyPair, KeyPair};
const SNAPSHOT: &str = include_str!("snapshot.json");
const PROFILE: &str = "FORGEGENTIC-REPO-PILOT · 1.0";
fn digest(v: &V) -> String {
    hash(v.to_string().as_bytes())
}

fn inspect(files: &V, local: &V) -> Result<V> {
    let mut writes = vec![];
    let mut defaults = vec![];
    let mut packages = 0;
    for f in files.as_array().ok_or("Missing manifest")? {
        let path = text(&f["path"])?;
        let raw = if local.is_null() {
            None
        } else {
            let s = local[path]
                .as_str()
                .ok_or("Select every file in the manifest.")?;
            require(
                hash(s.as_bytes()) == f["sha256"],
                "File changed. Choose the approved revision and try again.",
            )?;
            Some(s)
        };
        if path.ends_with(".yml") {
            let yaml = raw.unwrap_or(text(&f["permissions"])?);
            let workflow: V = serde_yaml::from_str(yaml)?;
            let p = &workflow["permissions"];
            if !(p == "read-all"
                || p.as_object().is_some_and(|m| {
                    !m.is_empty() && m.values().all(|x| x == "read" || x == "none")
                }))
            {
                defaults.push(json!({"path":path,"line":yaml.lines().position(|l|l.starts_with("permissions:")).map(|i|i+1)}));
            }
            for (job, spec) in workflow["jobs"]
                .as_object()
                .ok_or("Missing workflow jobs")?
            {
                if let Some(perms) = spec["permissions"].as_object() {
                    for (key, val) in perms {
                        if val == "write" {
                            let line = yaml
                                .lines()
                                .position(|l| l.trim() == format!("{key}: write"))
                                .ok_or("Missing job anchor")?
                                + 1;
                            writes.push(json!({"path":path,"job":job,"permission":key,"line":line,"sha256":f["sha256"]}));
                        }
                    }
                }
            }
        } else if let Some(s) = raw {
            let parsed: toml::Value = toml::from_str(s)?;
            if path.ends_with(".lock") {
                packages = parsed["package"]
                    .as_array()
                    .ok_or("Missing packages")?
                    .len()
            }
        } else if let Some(n) = f["packages"].as_u64() {
            packages = n as usize
        }
    }
    Ok(json!({"exceptions":writes,"defaults":defaults,"packages":packages}))
}
fn evaluate(reads: &V, review: &V, reviewers: Option<u32>) -> V {
    let workflow = if reads["defaults"].as_array().is_none_or(|a| !a.is_empty())
        || review["choice"] == "Reject exception"
    {
        "Fail"
    } else if review["choice"] == "Request evidence" {
        "Insufficient evidence"
    } else {
        "Manual review"
    };
    json!({"Workflow permissions":workflow,"Protected release":if reviewers==Some(0){"Fail"}else{"Insufficient evidence"},"Commit tests":"Insufficient evidence","Dependency inventory":"Insufficient evidence"})
}
fn compare(snapshot: &V) -> Result<V> {
    let mut files = snapshot["files"].clone();
    let yaml = text(&files[0]["permissions"])?;
    files[0]["permissions"] = json!(yaml.replacen("  contents: read", "  contents: write", 1));
    let reads = inspect(&files, &V::Null)?;
    let rules = json!({"required_approving_review_count":0u32});
    let results = evaluate(
        &reads,
        &V::Null,
        serde_json::from_value(rules["required_approving_review_count"].clone())?,
    );
    Ok(
        json!({"results":results,"anchor":reads["defaults"][0],"rules":rules,"digest":digest(&json!([files,rules]))}),
    )
}
fn signing_key(path: &Path, create: bool) -> Result<Ed25519KeyPair> {
    let keyfile = path.with_extension("ed25519");
    if create && !keyfile.exists() {
        let pk = Ed25519KeyPair::generate_pkcs8(&ring::rand::SystemRandom::new())
            .map_err(|_| "Cannot generate key")?;
        let mut opts = File::options();
        opts.write(true).create_new(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            opts.mode(0o600);
        }
        opts.open(&keyfile)?.write_all(pk.as_ref())?;
    }
    let key = Ed25519KeyPair::from_pkcs8(&fs::read(keyfile)?)
        .map_err(|_| "Check workspace signing key")?;
    Ok(key)
}
fn sign(path: &Path, report: &V) -> Result<V> {
    let key = signing_key(path, false)?;
    let payload = report.to_string();
    let signature = key.sign(payload.as_bytes());
    Ok(
        json!({"payload":payload,"sha256":digest(report),"algorithm":"Ed25519","publicKey":key.public_key().as_ref(),"signature":signature.as_ref()}),
    )
}
// Keep checkpoint authentication separate from the exported document format.
fn checkpoint_message(state: &V) -> Vec<u8> {
    format!("regentic.repository.checkpoint.v1\0{state}").into_bytes()
}
fn reopen(path: &Path) -> Result<V> {
    let mut state: V = serde_json::from_slice(&fs::read(path)?)?;
    let signature: Vec<u8> = serde_json::from_value(state["seal"].take())?;
    state
        .as_object_mut()
        .ok_or("Invalid checkpoint")?
        .remove("seal");
    let key = signing_key(path, false)?;
    ring::signature::UnparsedPublicKey::new(&ring::signature::ED25519, key.public_key().as_ref())
        .verify(&checkpoint_message(&state), &signature)
        .map_err(|_| "Checkpoint changed. Restore the workspace and signing key from backup.")?;
    Ok(state)
}
pub fn cli() -> Result<()> {
    let id = env::args()
        .nth(2)
        .ok_or("Supply the workspace ID from the report")?;
    require(
        id.len() == 36 && id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-'),
        "Invalid workspace",
    )?;
    let state = reopen(&home().join(format!("{id}.repository")))?;
    require(state["export"].is_object(), "Export a report first")?;
    println!("{}", state["export"]);
    Ok(())
}
pub fn action(path: &Path, q: &V) -> Result<V> {
    let path = path.with_extension("repository");
    let key = text(&q["key"])?;
    require(
        key.len() == 64 && key.bytes().all(|b| b.is_ascii_hexdigit()),
        "Reopen your private workspace",
    )?;
    let owner = hash(key.as_bytes());
    let snapshot: V = serde_json::from_str(SNAPSHOT)?;
    let scope = digest(&snapshot);
    let checker = hash(include_bytes!("evidence.rs"));
    let mut s: V = if path.exists() {
        reopen(&path)?
    } else {
        json!({"owner":owner,"phase":"new","profile":PROFILE,"scope":scope,"checker":checker})
    };
    require(s["owner"] == owner, "Workspace access denied")?;
    let now = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
    let op = text(&q["action"])?;
    if op != "view" {
        require(
            s["scope"] == scope && s["checker"] == checker,
            "Assessment changed. Preserve this report and obtain new approval.",
        )?;
        match (op, s["phase"].as_str()) {
            ("collect", Some("new")) => {
                require(
                    q["commit"] == snapshot["commit"] && q["scope"] == scope,
                    "Revision outside approved scope",
                )?;
                let connection = text(&q["connection"])?;
                match connection {
                    "GitHub · Read only" => require(q["files"].is_null(), "Unexpected files")?,
                    "Local checkout" | "Local archive" => require(
                        q["files"].as_object().is_some_and(|o| {
                            o.len() == snapshot["files"].as_array().unwrap().len()
                        }),
                        "Select all five approved files.",
                    )?,
                    _ => return Err("Unknown connection".into()),
                }
                s["reads"] = inspect(&snapshot["files"], &q["files"])?;
                s["connection"] = json!(connection);
                s["run"] = json!(format!("R-{}", &hash(key.as_bytes())[..8]));
                s["collected"] = json!(now);
                s["phase"] = json!("collecting");
            }
            ("pause", Some("collecting")) => s["phase"] = json!("paused"),
            ("resume", Some("paused")) => s["phase"] = json!("collecting"),
            ("check", Some("collecting")) => {
                s["results"] = evaluate(&s["reads"], &V::Null, None);
                s["phase"] = json!("checked");
            }
            ("review", Some("checked")) => {
                let reason = q["reason"].as_str().unwrap_or("").trim();
                require(
                    !reason.is_empty() && reason.len() <= 2000,
                    "Explain your decision before saving. Cite the release job and permission.",
                )?;
                let choice = text(&q["choice"])?;
                require(
                    ["Approve exception", "Reject exception", "Request evidence"].contains(&choice),
                    "Choose a decision",
                )?;
                let job = s["reads"]["exceptions"]
                    .as_array()
                    .and_then(|a| {
                        a.iter()
                            .find(|j| j["job"] == "release" && j["permission"] == "contents")
                    })
                    .ok_or("No release exception")?
                    .clone();
                s["review"] = json!({"choice":choice,"reason":reason,"actor":"Synthetic reviewer","at":now,"job":job});
                s["results"] = evaluate(&s["reads"], &s["review"], None);
                s["phase"] = json!("reviewed");
            }
            ("export", Some("reviewed")) if s["export"].is_null() => {
                let mut report = s.clone();
                for k in ["owner", "comparison", "export"] {
                    report.as_object_mut().unwrap().remove(k);
                }
                report["review"]["reason"] =
                    json!({"redactedSha256":digest(&s["review"]["reason"])});
                report["snapshot"] = snapshot.clone();
                report["limitations"] = json!(
                    "Internal sample only. No qualified reviewer, current protection, scoped tests or qualified inventory. No certification."
                );
                s["export"] = sign(&path, &report)?;
            }
            ("compare", Some("checked" | "reviewed")) => s["comparison"] = compare(&snapshot)?,
            _ => {
                return Err(
                    "This step is unavailable. Refresh to reopen the latest checkpoint.".into(),
                );
            }
        }
        let seal = signing_key(&path, op == "collect")?.sign(&checkpoint_message(&s));
        s["seal"] = json!(seal.as_ref());
        let tmp = path.with_extension("pending");
        let mut file = File::create(&tmp)?;
        file.write_all(s.to_string().as_bytes())?;
        file.sync_all()?;
        fs::rename(tmp, &path)?;
        s.as_object_mut().unwrap().remove("seal");
    }
    s.as_object_mut().unwrap().remove("owner");
    s["snapshot"] = snapshot;
    Ok(s)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn repository_boundaries() -> Result<()> {
        let snapshot: V = serde_json::from_str(SNAPSHOT)?;
        let root = env::temp_dir().join(token()?);
        private_dir(&root)?;
        let path = root.join("case");
        let mut q = json!({"action":"collect","scope":digest(&snapshot),"commit":"latest","connection":"GitHub · Read only","key":token()?});
        assert!(action(&path, &q).is_err());
        q["commit"] = snapshot["commit"].clone();
        let state = action(&path, &q)?;
        assert_eq!(state["reads"]["exceptions"].as_array().unwrap().len(), 3);
        assert_eq!(state["reads"]["packages"], 82);
        assert!(action(&path, &q).is_err());
        let mut denied = q.clone();
        denied["key"] = json!(token()?);
        denied["action"] = json!("view");
        assert!(action(&path, &denied).is_err());
        q["action"] = json!("review");
        assert!(action(&path, &q).is_err());
        q["action"] = json!("pause");
        action(&path, &q)?;
        q["action"] = json!("check");
        assert!(action(&path, &q).is_err());
        let mut altered = json!({});
        for f in snapshot["files"].as_array().unwrap() {
            altered[text(&f["path"])?] = json!("unapproved");
        }
        assert!(inspect(&snapshot["files"], &altered).is_err());
        let saved = path.with_extension("repository");
        let mut changed: V = serde_json::from_slice(&fs::read(&saved)?)?;
        changed["phase"] = json!("collecting");
        fs::write(&saved, changed.to_string())?;
        assert!(action(&path, &q).is_err());
        fs::remove_dir_all(root)?;
        Ok(())
    }
    #[test]
    fn repository_workload() -> Result<()> {
        let snapshot: V = serde_json::from_str(SNAPSHOT)?;
        for size in [20, 100] {
            let files = V::Array(
                snapshot["files"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .cycle()
                    .take(size)
                    .cloned()
                    .collect(),
            );
            let start = std::time::Instant::now();
            let reads = inspect(&files, &V::Null)?;
            assert_eq!(reads["exceptions"].as_array().unwrap().len(), size * 3 / 5);
            let result = evaluate(&reads, &V::Null, None);
            assert_eq!(result["Workflow permissions"], "Manual review");
            let report = json!({"manifest":files,"results":result,"reads":reads});
            assert_eq!(digest(&report).len(), 64);
            println!(
                "{size} cached file projections and report digest in {:?}",
                start.elapsed()
            );
            assert!(start.elapsed().as_secs() < 60);
        }
        Ok(())
    }
}
