use super::*;

fn bytes(path: &str) -> Result<Vec<u8>> {
    let meta = fs::symlink_metadata(path)?;
    if !meta.is_file() || meta.len() > 64 * 1024 * 1024 {
        return Err("expected bounded regular file".into());
    }
    let mut b = vec![];
    File::open(path)?.take(67108865).read_to_end(&mut b)?;
    if b.is_empty() || b.len() > 67108864 {
        return Err("invalid size".into());
    }
    Ok(b)
}

fn parse_input(kind: &str, b: &[u8], artifact: &V) -> Result<V> {
    let s = std::str::from_utf8(b)?;
    let v: V = match kind {
        "yaml" => serde_yaml::from_str(s)?,
        "toml" => toml::from_str(s)?,
        "junit" => {
            if s.contains("<!")
                || !(s.trim_start().starts_with("<testsuite") || s.starts_with("<?xml"))
            {
                return Err("invalid XML".into());
            }
            let mut reader = quick_xml::Reader::from_str(s);
            let mut count = 0;
            let mut failures = 0;
            let mut depth = 0;
            let mut roots = 0;
            use quick_xml::events::Event;
            loop {
                let e = reader.read_event()?;
                match &e {
                    Event::Start(t) | Event::Empty(t) => {
                        if depth == 0 {
                            roots += 1;
                            if !matches!(t.name().as_ref(), b"testsuite" | b"testsuites") {
                                return Err("invalid suite".into());
                            }
                        }
                        match t.name().as_ref() {
                            b"testcase" => count += 1,
                            b"failure" | b"error" | b"skipped" => failures += 1,
                            _ => (),
                        }
                        if matches!(e, Event::Start(_)) {
                            depth += 1
                        }
                    }
                    Event::End(_) => depth -= 1,
                    Event::Eof => break,
                    _ => (),
                }
            }
            if roots != 1 || depth != 0 || count == 0 {
                return Err("incomplete suite".into());
            }
            return Ok(json!({"cases":count,"exceptions":failures}));
        }
        _ => serde_json::from_slice(b)?,
    };
    if !v.is_object() || v == json!({}) {
        return Err("expected object".into());
    }
    let n = match kind {
        "cyclonedx" if v["bomFormat"] == "CycloneDX" && v["specVersion"] == "1.6" => {
            array(&v["components"])?
                .iter()
                .filter(|x| x["name"].is_string() && x["type"].is_string())
                .count()
        }
        "slsa"
            if v["_type"] == "https://in-toto.io/Statement/v1"
                && v["predicateType"] == "https://slsa.dev/provenance/v1"
                && v["predicate"]["buildDefinition"]["buildType"].is_string()
                && v["predicate"]["runDetails"]["builder"]["id"].is_string() =>
        {
            array(&v["subject"])?
                .iter()
                .filter(|x| x["digest"]["sha256"] == *artifact && x["name"].is_string())
                .count()
        }
        "sarif" if v["version"] == "2.1.0" => array(&v["runs"])?
            .iter()
            .filter(|x| x["tool"]["driver"]["name"].is_string() && x["results"].is_array())
            .count(),
        "regentic"
            if v["results"].is_array()
                || v["findings"].is_array()
                || v["retention"].is_array()
                || v["evidence"].is_object() =>
        {
            1
        }
        "json" | "yaml" | "toml" => v.as_object().unwrap().len(),
        _ => 0,
    };
    if n == 0 {
        return Err("unsupported or empty evidence".into());
    }
    Ok(json!({"records":n}))
}

fn digest(v: &V) -> String {
    hash(v.to_string().as_bytes())
}
fn label(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 128
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-_.@".contains(&c))
}
fn status(c: &V, now: u64) -> &str {
    if c["amended"] == true {
        return "STALE";
    }
    if c["proof"].is_null() {
        "UNAVAILABLE"
    } else if c["proof"]["expires"].as_u64().unwrap_or_default() <= now {
        "STALE"
    } else {
        c["decision"].as_str().unwrap_or("REVIEW_REQUIRED")
    }
}

pub fn run(db: &mut V, args: &[&str]) -> Result<String> {
    let now = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
    let actor = match args {
        ["review" | "inspect", who, ..] => {
            authenticate(&db["keys"][*who])?;
            if !array(&db["reviewers"])?.iter().any(|r| {
                r["identity"] == *who && r["role"] == "compliance" && r["expertise"] == "repository"
            }) || db["owner"] == *who
            {
                return Err("repository specialist required".into());
            }
            *who
        }
        _ => {
            authenticate(&db["owner_key"])?;
            db["owner"].as_str().ok_or("owner")?
        }
    }
    .to_owned();
    let mut r = db["repository"].take();
    let mut out = json!("ok");
    let mut event = json!({"actor":actor,"at":now,"action":args.first()});
    if r.is_null() && !matches!(args, ["snapshot", ..]) {
        return Err("select snapshot".into());
    }
    if let Some(slots) = r.get_mut("controls").and_then(V::as_object_mut) {
        for c in slots.values_mut() {
            if amended(db, &c["profile"])? {
                c["amended"] = json!(true)
            }
        }
    }
    let workspace = r["id"].clone();
    let current = r["revision"].clone();
    let reference = |slot: &str, c: &V| digest(&json!([workspace, current, slot, c]));
    match args {
        ["snapshot", project, scope, path] if label(project) && label(scope) => {
            let revision = hash(&bytes(path)?);
            if r.is_null() {
                r = json!({"id":token()?,"project":project,"scope":scope,"controls":{},"history":[],"limit":100,"grants":[]})
            }
            if r["project"] != *project || r["scope"] != *scope {
                return Err("workspace mismatch".into());
            }
            if r["revision"] != revision {
                r["revision"] = json!(revision);
                for c in r["controls"].as_object_mut().unwrap().values_mut() {
                    invalidate(c)
                }
                r["grants"] = json!([]);
            }
            out = json!({"id":r["id"],"revision":revision});
        }
        ["profile", slot, id, version, key, kind, age, objective]
            if [slot, id, version, key, kind, objective]
                .into_iter()
                .all(|s| label(s)) =>
        {
            let source = controls(db, id, version)?;
            let list = array(&source["controls"])?;
            let c = &list[select(list, key)?];
            let age = age.parse::<u64>()?;
            if age == 0
                || c["state"] != "APPROVED"
                || c["scope"] != r["scope"]
                || (!c["applicability"].is_null() && c["applicability"] != "YES")
            {
                return Err("inapplicable control".into());
            }
            let profile = json!({"policy":id,"version":version,"source":source["sha256"],"control":key,"clause":c["rule"]["clause"],"kind":kind,"age":age,"objective":objective});
            if amended(db, &profile)? {
                return Err("source amended".into());
            }
            if r["controls"][*slot]["profile"] != profile {
                r["controls"][*slot] = json!({"profile":profile});
                invalidate(&mut r["controls"][*slot]);
            }
        }
        ["import", slot, path, expected, collected, until] => {
            let revision = r["revision"].clone();
            let origin = r["id"].clone();
            let c = &mut r["controls"][*slot];
            if c["amended"] == true {
                return Err("source amended".into());
            }
            let kind = c["profile"]["kind"].as_str().ok_or("unknown slot")?;
            let b = bytes(path)?;
            if hash(&b) != *expected {
                return Err("digest mismatch".into());
            }
            let summary = parse_input(kind, &b, &revision)?;
            let t = collected.parse::<u64>()?;
            let expires = until
                .parse::<u64>()?
                .min(t.saturating_add(c["profile"]["age"].as_u64().unwrap()));
            if t > now || expires <= t {
                return Err("invalid collection interval".into());
            }
            invalidate(c);
            c["proof"] = json!({"digest":expected,"summary":summary,"collected":t,"expires":expires,"origin":origin,"revision":revision,"job":token()?});
        }
        ["grant", slot, target, target_revision, mode]
            if matches!(*mode, "shared" | "artifact") =>
        {
            let c = &r["controls"][*slot];
            if status(c, now) != "PASS"
                || c["proof"]["origin"] != r["id"]
                || (*target_revision != r["revision"]
                    && (*mode != "shared"
                        || !matches!(
                            c["profile"]["kind"].as_str(),
                            Some("json" | "yaml" | "toml" | "regentic")
                        )))
            {
                return Err("cannot share".into());
            }
            let grant = json!({"target":target,"revision":target_revision,"mode":mode,"slot":slot,"pin":digest(c),"owner":actor});
            out = json!(digest(&grant));
            push(&mut r["grants"], grant)?;
        }
        ["reuse", slot, dir, pin] => {
            let src: V = serde_json::from_slice(&bytes(
                Path::new(dir).join("project.json").to_str().ok_or("path")?,
            )?)?;
            let s = &src["repository"];
            let g = array(&s["grants"])?
                .iter()
                .find(|g| {
                    digest(g) == *pin && g["target"] == r["id"] && g["revision"] == r["revision"]
                })
                .ok_or("no owner grant")?;
            let from = &s["controls"][g["slot"].as_str().ok_or("slot")?];
            let c = &mut r["controls"][*slot];
            if amended(&src, &from["profile"])?
                || c["amended"] == true
                || c.is_null()
                || g["pin"] != digest(from)
                || status(from, now) != "PASS"
                || ["kind", "objective"]
                    .iter()
                    .any(|k| from["profile"][*k] != c["profile"][*k])
            {
                return Err("invalid mapping".into());
            }
            invalidate(c);
            let mut p = from["proof"].clone();
            p["expires"] = json!(
                p["expires"].as_u64().unwrap().min(
                    p["collected"]
                        .as_u64()
                        .ok_or("invalid collection time")?
                        .saturating_add(c["profile"]["age"].as_u64().unwrap())
                )
            );
            p["job"] = json!(token()?);
            p["grant"] = json!(pin);
            p["source_scope"] = s["scope"].clone();
            p["mode"] = g["mode"].clone();
            p["source_profile"] = from["profile"].clone();
            c["proof"] = p;
        }
        ["review", _, slot, pin, result, reason, limits]
            if matches!(*result, "PASS" | "FAIL" | "UNSUPPORTED") =>
        {
            let c = &mut r["controls"][*slot];
            if status(c, now) != "REVIEW_REQUIRED" || reference(slot, c) != *pin {
                return Err("stale review".into());
            }
            c["decision"] = json!(result);
            c["reviewer"] = json!(actor);
            c["rationale"] = json!(reason);
            c["limitations"] = json!(limits);
        }
        ["retain", n] => {
            let n = n.parse::<usize>()?;
            if !(1..=10000).contains(&n) {
                return Err("invalid retention".into());
            }
            r["limit"] = json!(n)
        }
        ["timeline"] => out = r["history"].clone(),
        ["show"] | ["inspect", _] | ["export"] => {}
        _ => return Err("invalid repository command".into()),
    }
    let mut results = vec![];
    for (slot, c) in r["controls"].as_object().unwrap() {
        let state = status(c, now);
        let proposal = match state {
            "PASS" => "none",
            "FAIL" => "review engineering work",
            _ => "review reassessment",
        };
        let mut row = json!({"slot":slot,"project":r["project"],"workspace":r["id"],"scope":r["scope"],"revision":r["revision"],"profile":c["profile"],"digest":c["proof"]["digest"],"expires":c["proof"]["expires"],"status":state,"proposal":proposal,"reference":reference(slot,c)});
        if args == ["export"] {
            row["profile"]["clause"] = json!(digest(&c["profile"]["clause"]));
        } else {
            row["details"] = c.clone()
        }
        results.push(row)
    }
    event["results"] = json!(results);
    event["revision"] = r["revision"].clone();
    if args == ["show"] || args.first() == Some(&"inspect") {
        out = event.clone()
    }
    if args == ["export"] {
        use jsonwebtoken::{Algorithm, EncodingKey, Header, encode};
        let mut pem = vec![];
        std::io::stdin().take(8192).read_to_end(&mut pem)?;
        let claims = json!({"workspace":r["id"],"revision":r["revision"],"iat":now,"results":results,"purpose":"scoped historical review only"});
        out = json!({"report":claims,"signature":encode(&Header::new(Algorithm::EdDSA),&claims,&EncodingKey::from_ed_pem(&pem)?)?});
    }
    let limit = r["limit"].as_u64().unwrap() as usize;
    let history = r["history"].as_array_mut().unwrap();
    history.push(event);
    history.drain(..history.len().saturating_sub(limit));
    db["repository"] = r;
    Ok(out.to_string())
}
fn amended(db: &V, p: &V) -> Result<bool> {
    Ok(array(&db["sources"])?.iter().any(|s| {
        s["policy_id"] == p["policy"]
            && s["impacts"].as_array().is_some_and(|rows| {
                rows.iter()
                    .any(|i| i["revision"] == p["version"] && i["control"] == p["control"])
            })
    }))
}
fn invalidate(c: &mut V) {
    *c = json!({"profile":c["profile"]});
}
#[test]
fn expiry_is_exclusive() {
    let c = json!({"proof":{"expires":100},"decision":"PASS"});
    assert_eq!(status(&c, 99), "PASS");
    assert_eq!(status(&c, 100), "STALE");
}
#[test]
fn reject_wrong_formats() {
    for (kind, raw) in [
        (
            "cyclonedx",
            r#"{"bomFormat":"CycloneDX","specVersion":"1.5","components":[{"type":"library","name":"x"}]}"#,
        ),
        ("sarif", r#"{"version":"2.1.0","runs":[]}"#),
        ("junit", "<!DOCTYPE x><testsuite><testcase/></testsuite>"),
        ("junit", "<testsuite><testcase/>"),
        ("json", "[]"),
        ("yaml", "[broken"),
        ("toml", "[["),
    ] {
        assert!(parse_input(kind, raw.as_bytes(), &V::Null).is_err())
    }
}
