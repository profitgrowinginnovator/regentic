use super::*;

fn digest(v: &V) -> String {
    hash(v.to_string().as_bytes())
}
fn valid_id(v: &V) -> Result<()> {
    require(text(v)?.len() <= 80, "Use identifiers up to 80 bytes")
}

fn evaluate(policy: &V, e: &V, decision: &V, at: u64) -> Result<V> {
    let ids = array(&policy["ids"])?;
    require(ids.len() == 3, "Check the three control mappings")?;
    let amount = match (e["amount"].as_u64(), policy["limit"].as_u64()) {
        (Some(a), Some(b)) if a <= b => "PASS",
        (Some(_), Some(_)) => "FAIL",
        _ => "INSUFFICIENT_EVIDENCE",
    };
    let expired = e
        .get("consentValidUntil")
        .is_some_and(|t| t.as_u64().is_none_or(|end| end <= at));
    let consent = if expired || text(&e["subject"]).is_err() || e["subject"] != e["consentSubject"]
    {
        "INSUFFICIENT_EVIDENCE"
    } else {
        match e["consent"].as_bool() {
            Some(true) => "PASS",
            Some(false) => "FAIL",
            None => "INSUFFICIENT_EVIDENCE",
        }
    };
    let purpose = if text(&e["note"]).is_err() {
        "INSUFFICIENT_EVIDENCE"
    } else {
        decision["result"].as_str().unwrap_or("MANUAL_REVIEW")
    };
    let mut findings = json!([
        {"id":ids[0],"result":amount},
        {"id":ids[1],"result":consent},
        {"id":ids[2],"result":purpose}
    ]);
    if expired {
        findings[1]["reason"] = json!("EXPIRED_EVIDENCE");
    }
    Ok(findings)
}
fn validate_run(r: &V) -> Result<()> {
    let mut original = r.clone();
    original
        .as_object_mut()
        .ok_or("Invalid run")?
        .remove("digest");
    require(
        r["digest"] == digest(&original)
            && r["method"] == "invoice-v1"
            && r["approvals"]["policy"]["digest"] == digest(&r["policy"])
            && r["approvals"]["evidence"]["digest"] == digest(&r["evidence"])
            && evaluate(
                &r["policy"],
                &r["evidence"],
                &r["decision"],
                r["assessedAt"].as_u64().unwrap_or(0),
            )? == r["findings"],
        "Report or original evidence changed. Restore a trusted backup.",
    )
}
fn seal(p: &mut V) -> Result<()> {
    let mut run = json!({"project":p["id"],"policy":p["policy"],"evidence":p["evidence"],"approvals":p["approvals"],"decision":p["decision"],"method":"invoice-v1","assessedAt":p["assessedAt"],"findings":evaluate(&p["policy"],&p["evidence"],&p["decision"],p["assessedAt"].as_u64().ok_or("Missing assessment time")?)?});
    run["digest"] = json!(digest(&run));
    validate_run(&run)?;
    push(&mut p["history"], run)?;
    p["stage"] = json!("report");
    Ok(())
}
pub(super) fn apply(p: &mut V, q: &V, owner: bool, actor: &str) -> Result<V> {
    let action = text(&q["action"])?;
    let stage = p["stage"].as_str().unwrap_or("new");
    let now = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
    let reviewer = matches!(
        action,
        "approve" | "return" | "request" | "evidence" | "decide"
    );
    require(
        owner != reviewer,
        "Self-approval blocked. Invite a separate policy reviewer.",
    )?;
    require(
        p["version"] == q["version"],
        "This project changed. Reload to see the current task.",
    )?;
    if reviewer {
        require(
            p["expires"].as_u64().is_some_and(|v| v > now),
            "Review access expired. Ask the owner to renew it.",
        )?;
    }
    if !p.is_null() {
        for run in array(&p["history"])? {
            validate_run(run)?
        }
    }
    match (stage, action) {
        ("new", "create") => {
            let name = text(&q["name"])?.trim();
            require(name.chars().count() <= 60, "Shorten the project name")?;
            *p = json!({"schema":2,"id":token()?,"name":name,"stage":"draft","history":[],"audit":[],"policy":{"revision":1,"id":"INV-24","limit":1250,"ids":["AMT-1","CON-2","NOTE-3"]}});
        }
        ("draft", "submit") => {
            require(
                q["limit"]
                    .as_u64()
                    .is_some_and(|n| (1..=999999).contains(&n)),
                "Enter a whole number from 1 to 999999.",
            )?;
            let ids = array(&q["ids"])?;
            require(
                ids.len() == 3
                    && ids
                        .iter()
                        .map(|i| i.as_str().unwrap_or("").trim())
                        .collect::<HashSet<_>>()
                        .len()
                        == 3,
                "Give each control a distinct ID.",
            )?;
            for id in ids {
                valid_id(id)?
            }
            for run in array(&p["history"])? {
                let prior = array(&run["policy"]["ids"])?;
                for (kind, id) in ids.iter().enumerate() {
                    require(
                        !prior.contains(id) || prior.get(kind) == Some(id),
                        "Control ID already belongs to another rule. Restore its original mapping or choose a new ID.",
                    )?;
                }
            }
            if let Some(id) = q.get("policyId") {
                valid_id(id)?;
                p["policy"]["id"] = id.clone();
            }
            p["policy"]["limit"] = q["limit"].clone();
            p["policy"]["ids"] = q["ids"].clone();
            p["evidence"] = q["evidence"].clone();
            valid_id(&p["evidence"]["invoice"])?;
            valid_id(&p["evidence"]["subject"])?;
            p["policy"]["scope"] = json!({"project":p["id"],"invoice":p["evidence"]["invoice"],"subject":p["evidence"]["subject"]});
            p["approvals"] = json!({});
            if p["expires"].is_null() {
                p["expires"] = json!(now + 86400);
            }
            p["stage"] = json!("policy");
        }
        ("policy", "return") => p["stage"] = json!("draft"),
        ("policy", "approve") => {
            valid_id(&q["reason"])?;
            p["approvals"]["policy"] = json!({"actor":actor,"reason":q["reason"],"digest":digest(&p["policy"]),"time":now});
            p["stage"] = json!("proof");
        }
        ("proof", "request") => p["stage"] = json!("requested"),
        ("proof" | "requested", "upload") => {
            let e = &q["evidence"];
            require(
                e["subject"] == p["evidence"]["subject"]
                    && e["invoice"] == p["evidence"]["invoice"],
                "Use the same invoice and subject.",
            )?;
            p["evidence"] = e.clone();
            if let Some(raw) = q["original"].as_str() {
                require(
                    serde_json::from_str::<V>(raw)? == *e,
                    "Evidence differs from its source.",
                )?;
                p["evidence"]["originalSha256"] = json!(hash(raw.as_bytes()));
                p["evidence"]["original"] = json!(raw);
            }
            p["stage"] = json!("proof");
        }
        ("proof", "evidence") => {
            p["approvals"]["evidence"] =
                json!({"actor":actor,"digest":digest(&p["evidence"]),"time":now});
            p["stage"] = json!("ready");
        }
        ("ready", "run") => {
            require(
                p["approvals"]["policy"]["digest"] == digest(&p["policy"])
                    && p["approvals"]["evidence"]["digest"] == digest(&p["evidence"]),
                "Approval stale. Review changed inputs.",
            )?;
            p["decision"] = V::Null;
            p["assessedAt"] = json!(now);
            p["findings"] = evaluate(&p["policy"], &p["evidence"], &p["decision"], now)?;
            if p["findings"][2]["result"] == "MANUAL_REVIEW" {
                p["stage"] = json!("pending")
            } else {
                seal(p)?
            }
        }
        ("pending", "requestProof") => {
            require(
                p["findings"][1]["result"] == "INSUFFICIENT_EVIDENCE",
                "Consent is already resolved.",
            )?;
            p["proofRequested"] = json!(true);
        }
        ("pending", "decide") => {
            require(
                matches!(q["result"].as_str(), Some("PASS" | "FAIL")),
                "Choose Pass or Fail",
            )?;
            require(
                text(&q["reason"]).is_ok(),
                "Explain your decision before recording it.",
            )?;
            p["decision"] =
                json!({"result":q["result"],"reason":q["reason"],"actor":actor,"time":now});
            seal(p)?;
        }
        ("report", "revise") => {
            p["policy"]["revision"] = json!(array(&p["history"])?.len() + 1);
            p["policy"]["limit"] = json!(1300);
            p["approvals"] = json!({});
            p["stage"] = json!("draft");
        }
        (_, "renew") => p["expires"] = json!(now + 86400),
        (_, "revoke") => p["expires"] = json!(0),
        (_, "checkAlteration") => {
            let mut copy = array(&p["history"])?
                .first()
                .ok_or("No completed reports yet.")?
                .clone();
            copy["evidence"]["amount"] = json!("altered");
            require(
                validate_run(&copy).is_ok(),
                "Replay blocked · Evidence digest mismatch. Use Replay originals to check the approved snapshot.",
            )?;
        }
        (_, "replay" | "export") => {
            let runs = array(&p["history"])?;
            let r = if action == "replay" {
                runs.first()
            } else {
                runs.last()
            }
            .ok_or("No completed reports yet.")?;
            validate_run(r)?;
            return Ok(
                json!({"project":r["project"],"run":r["policy"]["revision"],"invoice":r["evidence"]["invoice"],"approved":{"policy":r["approvals"]["policy"]["digest"],"evidence":r["approvals"]["evidence"]["digest"]},"method":r["method"],"findings":r["findings"],"digest":r["digest"]}),
            );
        }
        _ => return Err("Unavailable at this stage. Reload to see the current task.".into()),
    }
    p["version"] = json!(p["version"].as_u64().unwrap_or(0) + 1);
    let revision = p["policy"]["revision"].clone();
    push(
        &mut p["audit"],
        json!({"actor":actor,"action":action,"revision":revision,"time":now}),
    )?;
    Ok(V::Null)
}

#[test]
fn invoice_boundaries() -> Result<()> {
    let policy = json!({"ids":["a","b","c"],"limit":100});
    let evidence = json!({"amount":100,"subject":"s","consentSubject":"s","consent":true,"consentValidUntil":10,"note":"delivery"});
    assert_eq!(
        evaluate(&policy, &evidence, &V::Null, 9)?[1]["result"],
        "PASS"
    );
    let stale = evaluate(&policy, &evidence, &V::Null, 10)?;
    assert_eq!(stale[0]["result"], "PASS");
    assert_eq!(stale[1]["result"], "INSUFFICIENT_EVIDENCE");
    assert_eq!(stale[1]["reason"], "EXPIRED_EVIDENCE");
    assert_eq!(stale[2]["result"], "MANUAL_REVIEW");
    for limit in [13, 561, 97432] {
        for (amount, result) in [
            (json!(limit - 1), "PASS"),
            (json!(limit), "PASS"),
            (json!(limit + 1), "FAIL"),
            (V::Null, "INSUFFICIENT_EVIDENCE"),
            (json!("1"), "INSUFFICIENT_EVIDENCE"),
        ] {
            let f = evaluate(
                &json!({"ids":["a","b","c"],"limit":limit}),
                &json!({"amount":amount,"subject":"s","consentSubject":"other","consent":true}),
                &V::Null,
                1,
            )?;
            assert_eq!(f[0]["result"], result);
            assert_eq!(f[1]["result"], "INSUFFICIENT_EVIDENCE");
            assert_eq!(f[2]["result"], "INSUFFICIENT_EVIDENCE");
        }
    }
    Ok(())
}

fn index_archive(name: &str, data: &V) -> Result<V> {
    let mut entries = Vec::new();
    let mut ids = HashSet::new();
    let projects = if name == "cli" {
        require(
            data["version"].is_null() || data["version"] == 1,
            "Unsupported CLI version.",
        )?;
        std::slice::from_ref(data)
    } else {
        array(&data["projects"])?.as_slice()
    };
    for project in projects {
        require(
            project["runs"].is_null() || project["runs"].is_array(),
            "Invalid run history. Choose an intact backup.",
        )?;
        let id = project["id"]
            .as_str()
            .or(project["name"].as_str())
            .unwrap_or("CLI");
        require(
            ids.insert(id),
            "Conflicting project identities. Resolve duplicates in a separate copy.",
        )?;
        let policies = if name == "cli" {
            array(&project["sources"])?
        } else {
            array(&project["policies"])?
        };
        for policy in policies {
            if let Some(raw) = policy["original"].as_str() {
                let expected = if name == "cli" {
                    &policy["sha256"]
                } else {
                    &policy["digest"]
                };
                require(
                    *expected == hash(raw.as_bytes()),
                    "Source digest mismatch. Choose an intact backup.",
                )?;
            }
        }
        entries.push(json!({"id":format!("{name}/{id}"),"revisions":policies.len(),"runs":project["runs"].as_array().map_or(0,Vec::len),"digest":digest(project)}));
    }
    Ok(json!(entries))
}

fn verified_copies(a: &V) -> Result<Vec<V>> {
    let mut copies = Vec::new();
    for f in array(&a["files"])? {
        require(
            hash(text(&f["raw"])?.as_bytes()) == f["digest"],
            "Backup integrity check failed.",
        )?;
        let original: V = serde_json::from_str(text(&f["raw"])?)?;
        require(
            index_archive(text(&f["name"])?, &original)? == f["projects"],
            "Migration map changed.",
        )?;
        copies.push(json!({"digest":f["digest"],"records":original,"projects":f["projects"]}));
    }

    Ok(copies)
}

// Only mount originals in the owner's response. The writable project table
// and the destination's credentials and grants never include imported data.
pub(super) fn reopen(db: &mut V) -> Result<()> {
    if db["archive"]["restored"] != true {
        return Ok(());
    }
    for copy in verified_copies(&db["archive"])? {
        for (i, entry) in array(&copy["projects"])?.iter().enumerate() {
            let id = text(&entry["id"])?;
            let records = &copy["records"];
            let mut project = if id.starts_with("studio/") {
                records["projects"][i].clone()
            } else {
                json!({"policies":records["sources"],"runs":records["runs"],"targets":records["targets"],"mappings":records["mappings"]})
            };
            project["recoveredFrom"] = json!(id);
            if !project["name"].is_string() {
                project["name"] = json!(id);
            }
            if project["runs"].is_null() {
                project["runs"] = json!([]);
            }
            array(&project["runs"])?;
            push(&mut db["projects"], project)?;
        }
    }
    Ok(())
}

pub(super) fn archive(a: &mut V, q: &V) -> Result<()> {
    match text(&q["action"])? {
        "backup" if a.is_null() => {
            let mut files = Vec::new();
            let mut names = HashSet::new();
            for f in array(&q["files"])? {
                let raw = text(&f["raw"])?;
                let data: V = serde_json::from_str(raw).map_err(|_| "Choose valid JSON files.")?;
                let name = text(&f["name"])?;
                require(
                    names.insert(name)
                        && match name {
                            "cli" => data["sources"].is_array(),
                            "studio" => data["projects"].is_array(),
                            _ => false,
                        },
                    "Incompatible workspace. Check the selected files.",
                )?;
                files.push(json!({"name":name,"raw":raw,"digest":hash(raw.as_bytes()),"projects":index_archive(name,&data)?}));
            }
            require(!files.is_empty(), "Choose a workspace file first.")?;
            let mut identities = HashSet::new();
            let mut conflicts = Vec::new();
            for file in &files {
                for entry in array(&file["projects"])? {
                    let (_, id) = text(&entry["id"])?
                        .split_once('/')
                        .ok_or("Invalid project identity")?;
                    if !identities.insert(id) {
                        conflicts.push(id.to_owned());
                    }
                }
            }
            *a = json!({"schema":2,"files":files,"active":false,"conflicts":conflicts});
        }
        "separate" if !a.is_null() => {
            a["separate"] = json!(true);
        }
        "migrate" | "restore" => {
            require(
                a["conflicts"].as_array().is_none_or(Vec::is_empty) || a["separate"] == true,
                "Identity conflict. Keep projects separate before migrating.",
            )?;
            let copies = verified_copies(a)?;
            let active = q["action"] == "migrate";
            a["copies"] = if active { json!(copies) } else { V::Null };
            a["active"] = json!(active);
            a["restored"] = json!(!active);
        }
        _ => return Err("Check the backup before continuing.".into()),
    }
    Ok(())
}

// Keep CLI mutations on the same serialized service path as browser requests.
pub(super) fn cli() -> Result<()> {
    let workspace =
        env::var("REG_WORKSPACE").map_err(|_| "Set REG_WORKSPACE from Project access.")?;
    let key = env::var("REG_TOKEN").map_err(|_| "Set REG_TOKEN to your own Studio access key.")?;
    let call = |mut body: V| -> Result<V> {
        body["workspace"] = json!(workspace);
        body["key"] = json!(key);
        let data = body.to_string();
        let mut socket = TcpStream::connect(ADDRESS).map_err(|_| "Start regentic serve first.")?;
        socket.set_read_timeout(Some(Duration::from_secs(10)))?;
        write!(
            socket,
            "POST /api HTTP/1.1\r\nHost: {ADDRESS}\r\nOrigin: http://{ADDRESS}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{data}",
            data.len()
        )?;
        let mut response = String::new();
        socket.read_to_string(&mut response)?;
        let value: V = serde_json::from_str(
            response
                .split_once("\r\n\r\n")
                .ok_or("Invalid Studio response")?
                .1,
        )?;
        if let Some(error) = value["error"].as_str() {
            return Err(error.to_owned().into());
        }
        require(value["locked"] != true, "Check workspace and access key.")?;
        Ok(value)
    };
    if env::args().nth(1).as_deref() == Some("sources") {
        let mut req = if let Some(file) = env::args().nth(2) {
            serde_json::from_slice::<V>(&fs::read(file)?)?
        } else {
            json!({"action":"status"})
        };
        require(req.is_object(), "Expected a source action")?;
        req["op"] = json!("sources");
        println!("{}", call(req)?);
        return Ok(());
    }
    let state = call(json!({"op":"view"}))?;
    let operation = env::args().nth(2).unwrap_or_else(|| "status".into());
    let output = if operation == "status" {
        state["invoice"].clone()
    } else {
        let mut request = match operation.as_str() {
            "report" => json!({"action":"export"}),
            "replay" => json!({"action":"replay"}),
            "upload" | "apply" => {
                let raw = fs::read_to_string(env::args().nth(3).ok_or("Choose a JSON file.")?)?;
                let parsed: V = serde_json::from_str(&raw)?;
                if operation == "upload" {
                    json!({"action":"upload","evidence":parsed,"original":raw})
                } else {
                    require(parsed.is_object(), "Choose a JSON object")?;
                    parsed
                }
            }
            _ => {
                return Err(
                    "Use invoice status, upload FILE, apply FILE, report or replay.".into(),
                );
            }
        };
        request["op"] = json!("invoice");
        request["version"] = state["invoice"]["version"].clone();
        let reply = call(request)?;
        if matches!(operation.as_str(), "report" | "replay") {
            reply["report"].clone()
        } else {
            reply["invoice"].clone()
        }
    };
    println!("{}", serde_json::to_string_pretty(&output)?);
    Ok(())
}

#[test]
fn invoice_permissions_and_replay() -> Result<()> {
    let mut p = V::Null;
    let mut step = |mut q: V, owner: bool| -> Result<()> {
        q["version"] = p["version"].clone();
        apply(&mut p, &q, owner, if owner { "owner" } else { "reviewer" })?;
        Ok(())
    };
    step(json!({"action":"create","name":"Independent"}), true)?;
    step(
        json!({"action":"submit","ids":["x","y","z"],"limit":73,"evidence":{"invoice":"I","subject":"s","amount":74,"consentSubject":"s","consent":false,"note":"Private"}}),
        true,
    )?;
    assert!(step(json!({"action":"approve","reason":"Reviewed"}), true).is_err());
    assert!(step(json!({"action":"run"}), true).is_err());
    step(json!({"action":"approve","reason":"Reviewed"}), false)?;
    step(json!({"action":"evidence"}), false)?;
    step(json!({"action":"run"}), true)?;
    assert!(
        step(
            json!({"action":"decide","result":"PASS","reason":" "}),
            false
        )
        .is_err()
    );
    step(
        json!({"action":"decide","result":"FAIL","reason":"Insufficient detail"}),
        false,
    )?;
    step(json!({"action":"replay"}), true)?;
    let r = &mut p["history"][0];
    assert!(array(&r["findings"])?.iter().all(|f| f["result"] == "FAIL"));
    r["evidence"]["amount"] = json!(1);
    assert!(validate_run(r).is_err());
    Ok(())
}

#[test]
fn archive_preserves_bytes_and_blocks_conflicts() -> Result<()> {
    let raw = "{ \"version\":1, \"sources\":[] }\n";
    let studio = json!({"projects":[{"name":"First","policies":[{},{}],"runs":[{}]},{"name":"Second","policies":[]}]});
    let mut a = V::Null;
    archive(
        &mut a,
        &json!({"action":"backup","files":[{"name":"cli","raw":raw},{"name":"studio","raw":studio.to_string()}]}),
    )?;
    let backup = a["files"].clone();
    for _ in 0..2 {
        archive(&mut a, &json!({"action":"migrate"}))?;
        assert_eq!(array(&a["copies"])?.len(), 2);
        assert_eq!(a["copies"][1]["projects"][0]["revisions"], 2);
    }
    archive(&mut a, &json!({"action":"restore"}))?;
    assert_eq!(a["files"], backup);
    assert_eq!(a["files"][0]["raw"], raw);
    assert!(a["copies"].is_null());
    a["files"][0]["raw"] = json!("{}");
    assert!(archive(&mut a, &json!({"action":"migrate"})).is_err());
    assert!(
        index_archive(
            "studio",
            &json!({"projects":[{"name":"x","policies":[]},{"name":"x","policies":[]}]})
        )
        .is_err()
    );
    Ok(())
}
