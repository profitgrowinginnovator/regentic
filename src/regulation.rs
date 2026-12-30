use super::*;

fn field<'a>(v: &'a V, k: &str) -> Result<&'a str> {
    v[k].as_str()
        .filter(|s| valid(s))
        .ok_or_else(|| format!("missing or invalid {k}").into())
}

pub(crate) fn locate(raw: &str, m: &V) -> Result<(String, V)> {
    match field(m, "format")? {
        "text" | "markdown" => {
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
            if doc.as_object().is_none_or(|o| o.len() != 1)
                || doc["catalog"].get("modify").is_some()
            {
                return Err("only an unmodified OSCAL catalogue is supported".into());
            }
            let mut ids = HashSet::new();
            let mut pending = vec![(&doc["catalog"], String::from("/catalog"))];
            while let Some((node, path)) = pending.pop() {
                for key in ["groups", "controls"] {
                    let Some(list) = node.get(key) else { continue };
                    for (i, item) in array(list)?.iter().enumerate() {
                        let pointer = format!("{path}/{key}/{i}");
                        pending.push((item, pointer.clone()));
                        if key == "controls" {
                            let id = field(item, "id")?;
                            if !ids.insert(id) {
                                return Err("duplicate control ID".into());
                            }
                            if id == field(m, "clause")? {
                                for (k, p) in array(&item["parts"])?.iter().enumerate() {
                                    if p["name"] == "statement" {
                                        field(p, "prose")?;
                                        found.push((
                                            serde_json::to_string(p)?,
                                            json!({"pointer":format!("{pointer}/parts/{k}")}),
                                        ))
                                    }
                                }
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
    if m["revoked"] == true
        || (m.get("expires").is_some()
            && m["expires"].as_u64().is_none_or(|expiry| {
                expiry
                    <= SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .map_or(u64::MAX, |t| t.as_secs())
            }))
        || m["processing_rights"] != true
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
        if env::var("REGENTIC_ALLOWED_SOURCE").as_deref() != Ok(url)
            || url.contains(['@', '#', '\\'])
            || url.chars().any(char::is_whitespace)
        {
            return Err("source URL is not allowlisted".into());
        }
        let r = std::process::Command::new("curl")
            .args([
                "-q",
                "--globoff",
                "--proto",
                "=https",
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
    assessment::mark_stale(db, &mut stale, rev);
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

#[test]
fn nested_statement() -> Result<()> {
    let mut catalog = json!({"catalog":{"metadata":{"version":"1"},"groups":[{"groups":[{"controls":[{"id":"parent","controls":[{"id":"child","parts":[{"name":"statement","prose":"Document access."}]}]}]}]}]}});
    let m = json!({"format":"oscal","revision":"1","clause":"child"});
    let (quote, locator) = locate(&catalog.to_string(), &m)?;
    assert_eq!(
        catalog
            .pointer(field(&locator, "pointer")?)
            .unwrap()
            .to_string(),
        quote
    );
    catalog["catalog"]["controls"] = json!([{"id":"child"}]);
    assert!(locate(&catalog.to_string(), &m).is_err());
    assert!(
        locate(
            "repeat repeat",
            &json!({"format":"markdown","quote":"repeat"})
        )
        .is_err()
    );
    Ok(())
}
