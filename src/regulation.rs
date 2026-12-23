use super::*;

fn field<'a>(v: &'a V, k: &str) -> Result<&'a str> {
    v[k].as_str()
        .filter(|s| valid(s))
        .ok_or_else(|| format!("missing or invalid {k}").into())
}

fn locate(raw: &str, m: &V) -> Result<(String, V)> {
    match field(m, "format")? {
        "text" => {
            let quote = m["quote"]
                .as_str()
                .filter(|q| !q.trim().is_empty())
                .ok_or("missing quote")?;
            let start = raw.find(quote).ok_or("clause missing")?;
            if raw.rfind(quote) != Some(start) {
                return Err("ambiguous clause".into());
            }
            Ok((quote.into(), json!({"start":start,"end":start+quote.len()})))
        }
        "oscal" => {
            let doc: V = serde_json::from_str(raw)?;
            if doc.pointer("/catalog/metadata/version") != Some(&m["revision"]) {
                return Err("catalogue version mismatch".into());
            }
            let mut found = vec![];
            for (i, g) in array(&doc["catalog"]["groups"])?.iter().enumerate() {
                for (j, c) in array(&g["controls"])?.iter().enumerate() {
                    if c["id"] == m["clause"] {
                        for (k, p) in array(&c["parts"])?.iter().enumerate() {
                            if p["name"] == "statement" {
                                found.push((serde_json::to_string(p)?,json!({"pointer":format!("/catalog/groups/{i}/controls/{j}/parts/{k}")})))
                            }
                        }
                    }
                }
            }
            if found.len() != 1 {
                return Err("expected one OSCAL statement".into());
            }
            Ok(found.remove(0))
        }
        _ => Err("unsupported format".into()),
    }
}

pub fn ingest(db: &mut V, file: &str, input: &str) -> Result<()> {
    authenticate(&db["owner_key"])?;
    let m: V = serde_json::from_slice(&fs::read(file)?)?;
    if m["approved"] != true {
        return Err("source not approved".into());
    }
    if m["processing_rights"] != true
        || !(m["access"] == "public" || (m["access"] == "restricted" && m["licensed"] == true))
    {
        return Err("confirmed processing rights and applicable licence required".into());
    }
    for k in [
        "origin",
        "published",
        "retrieved",
        "rights",
        "rights_reviewer",
        "scope",
        "expertise",
        "sha256",
        "clause",
        "conditions",
        "exceptions",
        "interpretation",
        "required_evidence",
        "verification",
    ] {
        field(&m, k)?;
    }
    let id = field(&m, "policy_id")?;
    let rev = field(&m, "revision")?;
    let key = field(&m, "control")?;
    if key.contains(['@', ',']) || controls(db, id, rev).is_ok() {
        return Err("invalid control or duplicate revision".into());
    }
    let bytes = if input == "--fetch" {
        let url = field(&m, "origin")?;
        if !url.starts_with("https://") {
            return Err("HTTPS required".into());
        }
        let r = std::process::Command::new("curl")
            .args([
                "-q",
                "--fail",
                "--silent",
                "--max-time",
                "45",
                "--max-filesize",
                "33554432",
                "--",
                url,
            ])
            .output()?;
        if !r.status.success() {
            return Err("official retrieval failed".into());
        }
        r.stdout
    } else {
        fs::read(input)?
    };
    if hash(&bytes) != m["sha256"] {
        return Err("source digest mismatch".into());
    }
    let raw = String::from_utf8(bytes)?;
    let (obligation, anchor) = locate(&raw, &m)?;
    let c = json!({"rule":{"id":key,"clause":m["clause"],"obligation":obligation},"anchor":anchor,
 "scope":m["scope"],"owner":db["owner"],"revision":1,"state":"DRAFT","method":"manual",
 "applicability":"UNKNOWN","question":format!("Does {} apply to {} under {}?",m["clause"],m["scope"],m["conditions"]),
 "conditions":m["conditions"],"exceptions":m["exceptions"],"interpretation":m["interpretation"],
 "required_evidence":m["required_evidence"],"verification":m["verification"],"evidence_status":"UNAVAILABLE","review_required":m["expertise"]});
    let mut impacts = vec![];
    for s in array(&db["sources"])?
        .iter()
        .filter(|s| s["policy_id"] == id)
    {
        for old in array(&s["controls"])? {
            if old["rule"]["id"] == key || old["rule"]["clause"] == m["clause"] {
                let old_key = format!("{}@{}", field(&old["rule"], "id")?, old["revision"]);
                if old["rule"] != c["rule"]
                    || old["conditions"] != c["conditions"]
                    || old["exceptions"] != c["exceptions"]
                {
                    impacts.push(json!({"revision":s["revision"],"control":old_key}));
                }
            }
        }
    }
    let mut stale = db["targets"]
        .as_object()
        .into_iter()
        .flatten()
        .filter(|(_, b)| {
            b["policy"] == id
                && impacts
                    .iter()
                    .any(|i| i["revision"] == b["revision"] && i["control"] == b["control"])
        })
        .map(|(pin, _)| pin.clone())
        .collect::<Vec<_>>();
    for (pin, b) in db["targets"].as_object().into_iter().flatten() {
        if b["mapped_from"]
            .as_array()
            .is_some_and(|pins| pins.iter().any(|p| stale.iter().any(|s| p == s.as_str())))
            && !stale.contains(pin)
        {
            stale.push(pin.clone())
        }
    }
    for pin in &stale {
        db["stale"][pin] = json!(rev);
    }
    push(
        &mut db["sources"],
        json!({"policy_id":id,"revision":rev,"original":raw,"sha256":m["sha256"],"rights":m["rights"],"manifest":m,"controls":[c],"approvals":[],"impacts":impacts,"stale_targets":stale}),
    )
}

pub fn decide(db: &mut V, args: &[&str]) -> Result<()> {
    let [id, rev, key, name, decision, applies, reason] = args else {
        return Err("invalid decision arguments".into());
    };
    authenticate(&db["keys"][*name])?;
    let reviewer = array(&db["reviewers"])?
        .iter()
        .find(|r| r["identity"] == *name)
        .ok_or("unknown reviewer")?
        .clone();
    if db["owner"] == *name {
        return Err("independent reviewer required".into());
    }
    let s = controls(db, id, rev)?;
    let i = select(array(&s["controls"])?, key)?;
    let c = &mut s["controls"][i];
    if c["state"] != "DRAFT"
        || c["review_required"] != reviewer["expertise"]
        || !matches!(*decision, "APPROVED" | "REJECTED")
        || !matches!(*applies, "YES" | "NO" | "UNKNOWN")
        || (*decision == "APPROVED" && *applies == "UNKNOWN")
    {
        return Err("qualified decision and resolved applicability required for approval".into());
    }
    c["state"] = json!(decision);
    c["applicability"] = json!(applies);
    let event = json!({"controls":[key],"reviewer":name,"decision":decision,"applicability":applies,"rationale":reason,"sha256":s["sha256"],"revision":rev,"unix_seconds":SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs()});
    if *decision == "APPROVED" {
        push(&mut s["approvals"], event)
    } else {
        s["controls"][i]["rejection"] = event;
        Ok(())
    }
}

#[test]
fn exact_byte_boundaries() {
    let m = json!({"format":"text","quote":"keep"});
    assert!(locate("keep keep", &m).is_err());
    assert!(locate("discard", &m).is_err());
    assert_eq!(
        locate("§ keep\r\n", &m).unwrap().1,
        json!({"start":3,"end":7})
    );
}
