use super::*;
mod evidence;
mod invoice;
mod pilot;
use std::{
    io::{BufRead, BufReader},
    net::{TcpListener, TcpStream},
    time::Duration,
};
const SAMPLE: &str = include_str!("../fixtures/seven.json");
const ADDRESS: &str = "127.0.0.1:4173";

pub fn command() -> Option<Result<()>> {
    let cmd = env::args().nth(1)?;
    match cmd.as_str() {
        "serve" | "demo" => Some(serve()),
        "repository-report" => Some(evidence::cli()),
        "sources" => Some(invoice::cli()),
        "invoice" => Some(invoice::cli()),
        "--help" | "help" | "-h" | "--version" | "version" | "doctor" => {
            println!(
                "Regentic {} • regentic serve or regentic demo • http://{ADDRESS} • Ctrl+C stops Studio. Legacy commands: regentic PROJECT init OWNER, import, catalogue, assess, export. See README.",
                env!("CARGO_PKG_VERSION")
            );
            Some(if cmd == "doctor" {
                listen().map(drop)
            } else {
                Ok(())
            })
        }
        _ => None,
    }
}
fn listen() -> Result<TcpListener> {
    TcpListener::bind(ADDRESS).map_err(|err| {
        format!("Cannot listen on {ADDRESS} ({err}). Check for a running Studio and stop it with Ctrl+C before restarting.").into()
    })
}
fn home() -> std::path::PathBuf {
    let root = env::var_os("REGENTIC_HOME")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| {
            std::path::PathBuf::from(
                env::var_os("HOME")
                    .or_else(|| env::var_os("USERPROFILE"))
                    .unwrap_or_default(),
            )
            .join(".regentic-studio")
        });
    root
}
fn serve() -> Result<()> {
    let root = home();
    if !root.exists() {
        private_dir(&root)?;
    }
    let path = root.join("workspace.json");
    let listener = listen()?;
    let address = listener.local_addr()?;
    println!("Open http://{address}/ • Ctrl+C to stop");
    for mut stream in listener.incoming().flatten() {
        stream.set_read_timeout(Some(Duration::from_secs(4)))?;
        stream.set_write_timeout(Some(Duration::from_secs(5)))?;
        let path = path.clone();
        std::thread::spawn(move || {
            if let Err(e) = request(&mut stream, &path) {
                let _ = reply(
                    &mut stream,
                    "400 Bad Request",
                    "application/json",
                    &json!({"error":e.to_string()}).to_string(),
                );
            }
        });
    }
    Ok(())
}
fn reply(s: &mut TcpStream, code: &str, mime: &str, data: &str) -> Result<()> {
    write!(
        s,
        "HTTP/1.1 {code}\r\nContent-Type: {mime}; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'\r\nConnection: close\r\n\r\n{data}",
        data.len()
    )?;
    Ok(())
}
fn request(s: &mut TcpStream, path: &Path) -> Result<()> {
    let mut reader = BufReader::new((&mut *s).take(1_100_000));
    let mut headers = String::new();
    while !headers.ends_with("\r\n\r\n") {
        if reader.read_line(&mut headers)? == 0 || headers.len() > 16384 {
            return Err("Invalid request".into());
        }
    }
    let header = |name: &str| {
        headers
            .lines()
            .filter_map(|l| l.split_once(':'))
            .find(|(k, _)| k.eq_ignore_ascii_case(name))
            .map(|(_, v)| v.trim())
            .unwrap_or("")
    };
    if header("host") != ADDRESS {
        return Err("Use the local address".into());
    }
    let (mime, data) = match headers.lines().next().unwrap_or("") {
        "GET / HTTP/1.1" => ("text/html", include_str!("../ui/evidence.html")),
        "GET /evidence.js HTTP/1.1" => ("text/javascript", include_str!("../ui/evidence.js")),
        "GET /evidence.css HTTP/1.1" => ("text/css", include_str!("../ui/evidence.css")),
        "GET /sources HTTP/1.1" => ("text/html", include_str!("../ui/sources.html")),
        "GET /sources.css HTTP/1.1" => ("text/css", include_str!("../ui/sources.css")),
        "GET /sources.js HTTP/1.1" => ("text/javascript", include_str!("../ui/sources.js")),
        "GET /invoice HTTP/1.1" => ("text/html", include_str!("../ui/review.html")),
        "GET /review.css HTTP/1.1" => ("text/css", include_str!("../ui/review.css")),
        "GET /review.js HTTP/1.1" => ("text/javascript", include_str!("../ui/review.js")),
        "GET /catalogue HTTP/1.1" => ("text/html", include_str!("../ui/index.html")),
        "GET /studio.css HTTP/1.1" => ("text/css", include_str!("../ui/studio.css")),
        "GET /studio.js HTTP/1.1" => {
            static SCRIPT: std::sync::LazyLock<String> = std::sync::LazyLock::new(|| {
                include_str!("../ui/studio.js")
                    .replace("__REGENTIC_VERSION__", env!("CARGO_PKG_VERSION"))
            });
            ("text/javascript", SCRIPT.as_str())
        }
        "POST /api HTTP/1.1"
            if header("origin") == format!("http://{ADDRESS}")
                && header("content-type") == "application/json" =>
        {
            let len = header("content-length").parse::<usize>()?;
            if len > 1000000 {
                return Err("Choose a file under 150 KB".into());
            }
            let mut body = vec![0; len];
            reader.read_exact(&mut body)?;
            static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
            let q: V = serde_json::from_slice(&body)?;
            let space = text(&q["workspace"])?;
            require(
                space.len() == 36 && space.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-'),
                "Check your invitation",
            )?;
            let path = path.with_file_name(format!("{space}.json"));
            let _guard = LOCK.lock().map_err(|_| "Restart Studio")?;
            let data = if q["op"] == "repository" {
                evidence::action(&path, &q)?
            } else {
                action(&path, q)?
            };
            return reply(s, "200 OK", "application/json", &data.to_string());
        }
        _ => return reply(s, "404 Not Found", "text/plain", "Unavailable"),
    };
    reply(s, "200 OK", mime, data)
}
fn require(ok: bool, msg: &str) -> Result<()> {
    if !ok {
        return Err(msg.into());
    }
    Ok(())
}
fn text(v: &V) -> Result<&str> {
    v.as_str()
        .filter(|x| !x.trim().is_empty())
        .ok_or_else(|| "Complete all required fields".into())
}
fn active(p: &V) -> Option<&V> {
    p["policies"]
        .as_array()?
        .iter()
        .rev()
        .find(|v| v["status"] == "Approved")
}
fn demo() -> Result<V> {
    let mut p = json!({"name":"Synthetic Records","demo":true,"policies":[],"runs":[],"snapshot":serde_json::from_str::<V>(SAMPLE)?});
    for (i, raw) in [
        include_str!("../fixtures/policy.json"),
        include_str!("../fixtures/policy-v2.json"),
    ]
    .iter()
    .enumerate()
    {
        let policy = parse(raw)?;
        push(
            &mut p["policies"],
            json!({"title":"Records retention & release","revision":i+1,"original":raw,"digest":hash(raw.as_bytes()),"rights":policy.rights,"controls":policy.controls,"status":if i==0{"Approved"}else{"Pending review"},"origin":"Bundled benchmark","framework":"Synthetic policy","reason":if i==0{"Reviewed synthetic baseline"}else{""}}),
        )?;
    }
    Ok(p)
}
fn assess(p: &V, v: &V) -> Result<V> {
    let snapshot = &p["snapshot"];
    require(
        *snapshot == serde_json::from_str::<V>(SAMPLE)?,
        "Snapshot differs from bundled evidence",
    )?;
    let reference = demo()?;
    require(
        array(&reference["policies"])?.iter().any(|original| {
            original["digest"] == v["digest"]
                && original["controls"] == v["controls"]
                && original["original"] == v["original"]
                && original["revision"] == v["revision"]
        }),
        "Policy differs from bundled criteria",
    )?;
    let mut rows = vec![];
    let at = &snapshot["evaluation_at"];
    let now = assessment::instant(at).ok_or("Invalid clock")?;
    let digest = hash(SAMPLE.as_bytes());
    for c in array(&v["controls"])? {
        let (group, method) = match c["id"].as_str() {
            Some("SYN-RET") => ("retention", "retention-days"),
            Some("SYN-APP") => ("approvals", "prior-human"),
            _ => return Err("Unknown method".into()),
        };
        let check = assessment::CHECKS
            .iter()
            .find(|x| x.0 == method)
            .ok_or("Unavailable check")?;
        let binding = json!({"expected":c,"method":method,"source_sha256":v["digest"],"snapshot_sha256":digest,"evaluation_at":at,"revision":v["revision"],"control":c["id"]});
        for r in array(&snapshot[group])? {
            rows.push(assessment::evaluate_case(&binding, r, now, Some(check)))
        }
    }
    Ok(
        json!({"title":v["title"],"revision":v["revision"],"at":at,"snapshot":digest,"rows":rows,"limitations":"Synthetic local fixture only. No live checks or certification."}),
    )
}
fn catalogue(raw: &str, objective: &str) -> Result<V> {
    if let Ok(policy) = parse(raw) {
        return Ok(json!(policy.controls));
    }
    let document: V = serde_json::from_str(raw)
        .map_err(|_| "Invalid JSON. Choose a complete Regentic or OSCAL catalogue.")?;
    let catalog = &document["catalog"];
    let version = text(&catalog["metadata"]["version"]).map_err(
        |_| "Supply a complete Regentic policy or an OSCAL catalogue with metadata.version",
    )?;
    let mut controls = vec![];
    let mut ids = HashSet::new();
    require(
        catalog.get("controls").is_none(),
        "Top-level OSCAL controls are unsupported",
    )?;
    for (i, group) in array(&catalog["groups"])?.iter().enumerate() {
        require(
            group.get("groups").is_none(),
            "Nested OSCAL groups are unsupported",
        )?;
        for (j, c) in array(&group["controls"])?.iter().enumerate() {
            let id = text(&c["id"])?;
            let parts = array(&c["parts"])?;
            require(
                c.get("controls").is_none()
                    && ids.insert(id)
                    && parts.len() == 1
                    && parts[0]["name"] == "statement"
                    && parts[0].get("parts").is_none(),
                "Use unique controls with one simple statement and no nesting",
            )?;
            controls.push(json!({"id":id,"clause":format!("/catalog/groups/{i}/controls/{j}/parts/0"),"description":text(&parts[0]["prose"])?,"scope":format!("OSCAL {version} · manual review"),"evidence":objective}));
        }
    }
    require(
        !controls.is_empty() && controls.len() <= 100,
        "Supply between 1 and 100 controls",
    )?;
    Ok(json!(controls))
}
fn manual(p: &V, v: &V, at: u64) -> Result<V> {
    let evidence = &p["evidence"];
    require(
        evidence["status"] == "Approved",
        "Request independent evidence approval first",
    )?;
    let mut rows = vec![];
    for (i, c) in array(&v["controls"])?.iter().enumerate() {
        let binding = json!({"expected":c,"method":"Qualified manual review","control":c["id"],"revision":v["revision"],"source_sha256":v["digest"],"snapshot_sha256":evidence["digest"],"evaluation_at":at});
        let record = json!({"case":format!("Requirement {}",i+1),"category":evidence["category"],"snapshot":evidence["digest"]});
        rows.push(assessment::evaluate_case(&binding, &record, at, None))
    }
    Ok(
        json!({"title":v["title"],"revision":v["revision"],"at":at,"snapshot":evidence["digest"],"rows":rows,"limitations":"Authorised snapshot only. A qualified reviewer must assess each requirement. No automated compliance determination."}),
    )
}
fn action(path: &Path, q: V) -> Result<V> {
    let op = text(&q["op"])?;
    let key = text(&q["key"])?;
    require(key.len() == 64, "Use your saved access key in Settings")?;
    let credential = hash(key.as_bytes());
    require(
        path.exists() || op == "view",
        "Unknown workspace. Check your invitation.",
    )?;
    let mut db: V = if path.exists() {
        serde_json::from_slice(&fs::read(path)?)?
    } else {
        json!({"owner":credential,"projects":[],"events":[],"proposals":[]})
    };
    let owner = db["owner"] == credential;
    let mut extra = V::Null;
    if op == "join" && !owner && db["invite"] == hash(text(&q["invite"])?.as_bytes()) {
        db["reviewer"] = json!(credential);
        db["invite"] = V::Null;
    }
    let specialist = op == "sources" && db["pilotReviewer"] == credential && !owner;
    if !owner && !specialist && db["reviewer"] != credential {
        return Ok(json!({"locked":true}));
    }
    if !owner && !specialist && !db["invoice"].is_null() {
        let now = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
        require(
            db["invoice"]["expires"]
                .as_u64()
                .is_some_and(|expiry| expiry > now),
            "Reviewer access expired. Ask the owner to renew access.",
        )?;
    }
    let i = q["project"].as_u64().unwrap_or(0) as usize;
    let j = q["index"].as_u64().unwrap_or(0) as usize;
    let role = if owner {
        "Policy author"
    } else {
        "Independent reviewer"
    };
    if matches!(
        op,
        "evidence"
            | "reviewEvidence"
            | "save"
            | "submit"
            | "decision"
            | "run"
            | "request"
            | "propose"
    ) {
        require(db["projects"].get(i).is_some(), "Choose a project")?;
    }
    if matches!(op, "submit" | "decision") {
        require(
            db["projects"][i]["policies"].get(j).is_some(),
            "Choose a revision",
        )?;
    }
    if op == "approveIdea" {
        require(db["proposals"].get(j).is_some(), "Choose a proposal")?;
    }
    let mut selected = i;
    let denied = "This action needs a separate authorised account.";
    match op {
        "verify" => {
            let artifact = text(&q["artifact"])?;
            return signed::inspect(
                text(&q["policy"])?.as_bytes(),
                text(&q["jwt"])?,
                artifact,
                SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs(),
            )
            .map_err(|_| "DENY · Check the signature, expiry and local trust profile.".into());
        }
        "replay" => {
            let report = &q["report"];
            let sample = demo()?;
            let revision = array(&sample["policies"])?
                .iter()
                .find(|a| a["revision"] == report["revision"])
                .ok_or("Unknown report revision")?;
            require(
                assess(&sample, revision)? == *report,
                "Report differs from the offline replay",
            )?;
            return Ok(json!({"verified":true}));
        }
        "view" | "join" => {}
        "sources" if owner || specialist => {
            match text(&q["action"])? {
                "import" if owner => {
                    let reviewer = text(&q["reviewerKey"])?;
                    require(
                        reviewer.len() == 64
                            && reviewer != key
                            && reviewer.bytes().all(|b| b.is_ascii_hexdigit()),
                        "Use a separate synthetic reviewer key.",
                    )?;
                    db["pilotReviewer"] = json!(hash(reviewer.as_bytes()));
                }
                "status" => {}
                "review" if specialist => {}
                "correct" | "amend" if owner => {}
                _ => return Err(denied.into()),
            }
            extra = pilot::apply(
                &mut db["pilot"],
                &q,
                SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs(),
            )?;
            if q["action"] == "status" {
                return Ok(extra);
            }
        }
        "archive" if owner => invoice::archive(&mut db["archive"], &q)?,
        "invoice" => {
            extra = invoice::apply(&mut db["invoice"], &q, owner, &credential)?;
        }
        "invite" if owner => {
            let invite = token()?;
            db["invite"] = json!(hash(invite.as_bytes()));
            extra = json!(invite)
        }
        "demo" | "create" if owner => {
            let projects = db["projects"].as_array_mut().ok_or("Missing projects")?;
            selected = projects.len();
            if op == "demo" {
                if let Some(pos) = projects.iter().position(|p| p["demo"] == true) {
                    selected = pos
                } else {
                    projects.push(demo()?)
                }
            } else {
                let name = text(&q["name"])?.trim();
                require(
                    name.len() <= 120
                        && !projects.iter().any(|p| p["name"] == name)
                        && name != "Synthetic Records",
                    "Use a unique, shorter project name",
                )?;
                projects.push(json!({"name":name,"policies":[],"runs":[]}))
            }
        }

        "evidence" if owner => {
            let p = &mut db["projects"][i];
            require(
                p["demo"] != true && q["rights"] == true,
                "Confirm evidence rights first",
            )?;
            let raw = text(&q["original"])?;
            require(
                raw.len() <= 150000 && !raw.contains('\0'),
                "Supply a readable text record up to 150 KB",
            )?;
            let category = text(&q["category"])?;
            let item = json!({"original":raw,"digest":hash(raw.as_bytes()),"category":category,"status":"Pending review","origin":text(&q["origin"])?});
            if p["evidence"].is_object() {
                let old = p["evidence"].clone();
                if p["archive"].is_null() {
                    p["archive"] = json!([])
                }
                push(&mut p["archive"], old)?;
            }
            p["evidence"] = item;
        }
        "reviewEvidence" if !owner => {
            let e = &mut db["projects"][i]["evidence"];
            require(
                e["status"] == "Pending review" && e["digest"] == q["digest"],
                "Refresh this evidence",
            )?;
            e["reason"] = json!(text(&q["reason"])?);
            e["status"] = json!(if q["approve"] == true {
                "Approved"
            } else {
                "Returned"
            });
            e["reviewer"] = json!(credential);
        }
        "export" if owner => {
            let p = &db["projects"][i];
            let report = p["runs"].get(j).ok_or("Select a completed run")?;
            if p["demo"] == true {
                return Ok(report.clone());
            }
            return Ok(
                json!({"revision":report["revision"],"snapshot":report["snapshot"],"at":report["at"],"limitations":report["limitations"],"rows":array(&report["rows"])?.iter().map(|a|json!({"case":a["case"],"verdict":a["verdict"],"source":a["binding"]["source_sha256"],"evidence":a["evidence_sha256"]})).collect::<Vec<_>>()}),
            );
        }
        "save" if owner => {
            let p = &mut db["projects"][i];
            require(
                p["demo"] != true && q["rights"] == true,
                "Confirm rights in a customer project first",
            )?;
            let raw = text(&q["original"])?;
            require(
                raw.len() <= 150000 && !raw.contains('\0'),
                "Use a readable UTF-8 source up to 150 KB",
            )?;
            let title = text(&q["title"])?;
            let effective = q["effective"].as_str().unwrap_or("");
            if !effective.is_empty() {
                require(
                    assessment::instant(&json!(format!("{effective}T00:00:00Z"))).is_some(),
                    "Enter a valid effective date",
                )?;
            }
            let framework = q["framework"].as_str().unwrap_or("");
            let controls = if q["format"] == "json" {
                catalogue(raw, text(&q["evidence"])?)?
            } else {
                json!([{"id":"Manual","clause":format!("Full text · bytes 0–{} (exclusive)",raw.len()),"description":text(&q["description"])?,"evidence":text(&q["evidence"])?,"scope":text(&q["scope"])?,"method":"Qualified manual review"}])
            };
            let rev = array(&p["policies"])?.len() + 1;
            push(
                &mut p["policies"],
                json!({"revision":rev,"status":if q["submit"]==true{"Pending review"}else{"Draft"},"framework":framework,"effective":effective,"controls":controls,"title":title,"original":raw,"digest":hash(raw.as_bytes()),"rights":"Author confirmed processing rights","origin":text(&q["origin"])?}),
            )?;
        }
        "submit" if owner => {
            let v = &mut db["projects"][i]["policies"][j];
            require(v["status"] == "Draft", "Refresh this draft")?;
            v["status"] = json!("Pending review")
        }
        "decision" | "approveIdea" if !owner => {
            let v = if op == "decision" {
                &mut db["projects"][i]["policies"][j]
            } else {
                &mut db["proposals"][j]
            };
            require(
                v["status"] == "Pending review" && v["digest"] == q["digest"],
                "Refresh to review the exact pending revision",
            )?;
            v["reason"] = json!(text(&q["reason"])?);
            v["status"] = json!(if q["approve"] == true {
                "Approved"
            } else {
                "Returned"
            });
            v["reviewer"] = json!(credential);
        }
        "run" if owner => {
            let p = &mut db["projects"][i];
            let v = active(p).ok_or("Approve a policy first")?;
            require(
                q["confirmed"] == true && q["digest"] == v["digest"],
                "Refresh and confirm an approved sample scope",
            )?;
            let run = if p["demo"] == true {
                assess(p, v)?
            } else {
                require(
                    q["snapshot"] == p["evidence"]["digest"],
                    "Evidence changed. Refresh before running",
                )?;
                manual(
                    p,
                    v,
                    SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs(),
                )?
            };
            push(&mut p["runs"], run)?;
        }
        "request" | "propose" if owner => {
            let row = &db["projects"][i]["runs"][j]["rows"]
                [q["row"].as_u64().ok_or("Choose a finding")? as usize];
            if op == "request" {
                require(row["request"].is_object(), "Choose an evidence gap")?;
                let r = json!({"project":i,"run":j,"request":row["request"]});
                if db["requests"].is_null() {
                    db["requests"] = json!([])
                }
                push(&mut db["requests"], r)?
            } else {
                require(row["verdict"] == "FAIL", "Only confirmed failures qualify")?;
                let item = json!({"project":i,"run":j,"finding":row,"acceptance":row["binding"]["expected"]["description"],"status":"Pending review","digest":hash(row.to_string().as_bytes())});
                push(&mut db["proposals"], item)?
            }
        }
        "download" if owner => {
            let v = &db["proposals"][j];
            require(v["status"] == "Approved", denied)?;
            return Ok(v.clone());
        }
        _ => return Err(denied.into()),
    }
    if op != "view" {
        push(
            &mut db["events"],
            json!({"action":op,"role":role,"project":selected,"index":j,"time":SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs()}),
        )?
    }
    let persisted = if !path.exists() || op != "view" {
        Some(serde_json::to_vec(&db)?)
    } else {
        None
    };

    if owner {
        invoice::reopen(&mut db)?;
    }
    if let Some(bytes) = persisted {
        let tmp = path.with_extension(token()?);
        let mut f = File::create_new(&tmp)?;
        f.write_all(&bytes)?;
        f.sync_all()?;
        drop(f);
        fs::rename(tmp, path)?
    }
    if op == "sources" {
        return Ok(extra);
    }
    Ok(
        json!({"projects":db["projects"],"events":db["events"],"proposals":db["proposals"],"requests":db["requests"],"role":role,"owner":owner,"selected":selected,"invoice":db["invoice"],"archive":if owner{db["archive"].clone()}else{V::Null},"hasReviewer":!db["reviewer"].is_null(),"report":if op=="invoice"{extra.clone()}else{V::Null},"invite":if op=="invoice"{V::Null}else{extra}}),
    )
}

#[cfg(test)]
mod tests {
    #[test]
    fn reopen_owner_history() -> Result<()> {
        let root = env::temp_dir().join(token()?);
        private_dir(&root)?;
        let path = &root.join("workspace.json");
        let owner = token()?;
        let reviewer = token()?;
        action(path, json!({"op":"view","key":owner}))?;
        action(path, json!({"op":"create","key":owner,"name":"Existing"}))?;
        let invite = action(path, json!({"op":"invite","key":owner}))?;
        action(
            path,
            json!({"op":"join","key":reviewer,"invite":invite["invite"]}),
        )?;
        let original = demo()?;
        let raw = json!({"projects":[original,{"name":"Existing","policies":[],"runs":[{"rows":["private finding"]}]}]}).to_string();
        let backup = action(
            path,
            json!({"op":"archive","action":"backup","key":owner,"files":[{"name":"studio","raw":raw}]}),
        )?;
        for step in ["migrate", "migrate", "restore", "restore"] {
            action(path, json!({"op":"archive","action":step,"key":owner}))?;
        }
        let view = action(path, json!({"op":"view","key":owner}))?;
        assert_eq!(view["archive"]["files"], backup["archive"]["files"]);
        assert_eq!(array(&view["projects"])?.len(), 3);
        assert_eq!(view["projects"][0]["name"], "Existing");
        assert_eq!(view["projects"][1]["policies"], original["policies"]);
        assert_eq!(view["projects"][2]["runs"][0]["rows"][0], "private finding");
        assert!(action(path, json!({"op":"save","key":owner,"project":2})).is_err());
        let limited = action(path, json!({"op":"view","key":reviewer}))?;
        assert_eq!(array(&limited["projects"])?.len(), 1);
        assert!(!limited.to_string().contains("private finding"));
        assert!(
            action(
                path,
                json!({"op":"archive","action":"restore","key":reviewer})
            )
            .is_err()
        );
        fs::remove_dir_all(root)?;
        Ok(())
    }
    use super::*;
    #[test]
    fn studio_permissions() -> Result<()> {
        let root = env::temp_dir().join(token()?);
        private_dir(&root)?;
        let path = &root.join("workspace.json");
        let owner = token()?;
        let reviewer = token()?;
        action(path, json!({"op":"view","key":owner}))?;
        let demo = action(path, json!({"op":"demo","key":owner}))?;
        let digest = &demo["projects"][0]["policies"][1]["digest"];
        let decision = json!({"op":"decision","key":owner,"digest":digest,"approve":true,"reason":"test","index":1});
        assert!(action(path, decision.clone()).is_err());
        assert!(action(path, json!({"op":"download","key":owner})).is_err());
        assert!(
            action(
                path,
                json!({"op":"run","key":owner,"digest":digest,"confirmed":true})
            )
            .is_err()
        );
        let invite = action(path, json!({"op":"invite","key":owner}))?["invite"].clone();
        let join = |key: &str| action(path, json!({"op":"join","key":key,"invite":invite}));
        assert_eq!(join(&reviewer)?["owner"], false);
        assert_eq!(join(&token()?)?["locked"], true);
        let mut q = decision;
        q["key"] = json!(reviewer);
        q["digest"] = json!("wrong");
        assert!(action(path, q.clone()).is_err());
        q["digest"] = digest.clone();
        action(path, q.clone())?;
        assert!(action(path, q).is_err());
        let res = action(
            path,
            json!({"op":"run","key":owner,"digest":digest,"confirmed":true}),
        )?;
        let mut report = res["projects"][0]["runs"][0].clone();
        assert!(action(path, json!({"op":"export","key":reviewer})).is_err());
        assert_eq!(
            action(path, json!({"op":"replay","key":owner,"report":report}))?["verified"],
            true
        );
        report["rows"][0]["verdict"] = json!("PASS");
        assert!(action(path, json!({"op":"replay","key":owner,"report":report})).is_err());
        fs::remove_dir_all(root)?;
        Ok(())
    }
    #[test]
    fn studio_oracle() -> Result<()> {
        let d = demo()?;
        for (i, first) in ["PASS", "FAIL"].iter().enumerate() {
            let r = assess(&d, &d["policies"][i])?;
            assert_eq!(r["at"], "2026-12-01T12:00:00Z");
            assert_eq!(
                array(&r["rows"])?
                    .iter()
                    .map(|x| x["verdict"].as_str().unwrap())
                    .collect::<Vec<_>>(),
                [
                    *first,
                    "FAIL",
                    "INSUFFICIENT_EVIDENCE",
                    "INSUFFICIENT_EVIDENCE",
                    "PASS",
                    "INSUFFICIENT_EVIDENCE",
                    "INSUFFICIENT_EVIDENCE"
                ]
            );
        }
        Ok(())
    }
}
