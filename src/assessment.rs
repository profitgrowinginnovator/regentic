use super::*;

fn digest(v: &V) -> String {
    hash(v.to_string().as_bytes())
}

// UTC calendar days since 0001-01-01.
fn day(s: &str) -> Option<u64> {
    if !s.is_ascii() || s.len() != 10 || &s[4..5] != "-" || &s[7..8] != "-" {
        return None;
    }
    let y = number(&s[..4])?;
    let m = number(&s[5..7])?.checked_sub(1)? as usize;
    let d = number(&s[8..])?;
    let n = y.checked_sub(1)?;
    let feb = if y % 4 == 0 && (y % 100 != 0 || y % 400 == 0) {
        29
    } else {
        28
    };
    let months = [31, feb, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if d == 0 || d > *months.get(m)? {
        return None;
    }
    Some(n * 365 + n / 4 - n / 100 + n / 400 + months[..m].iter().sum::<u64>() + d - 1)
}
fn number(s: &str) -> Option<u64> {
    s.bytes()
        .all(|b| b.is_ascii_digit())
        .then(|| s.parse().ok())
        .flatten()
}
pub(super) fn instant(v: &V) -> Option<u64> {
    let s = v.as_str()?;
    if !s.is_ascii()
        || s.len() != 20
        || &s[10..11] != "T"
        || &s[13..14] != ":"
        || &s[16..17] != ":"
        || !s.ends_with('Z')
    {
        return None;
    }
    let (h, m, t) = (
        number(&s[11..13])?,
        number(&s[14..16])?,
        number(&s[17..19])?,
    );
    if h >= 24 || m >= 60 || t >= 60 {
        return None;
    }
    Some(day(&s[..10])? * 86400 + h * 3600 + m * 60 + t)
}

type Check = fn(&V, &V, u64) -> Option<bool>;
fn retention(rule: &V, r: &V, now: u64) -> Option<bool> {
    let start = day(r["created"].as_str()?)?;
    let end = day(r["deleted"].as_str()?)?;
    if end > now / 86400 || r["deletion_evidence"] == "unavailable" {
        return None;
    }
    Some(end.checked_sub(start)? <= rule["days"].as_u64()?)
}
fn prior(_: &V, r: &V, now: u64) -> Option<bool> {
    let a = &r["approval"];
    if !valid(r["release_id"].as_str()?)
        || r["release_id"] != a["release_id"]
        || !valid(a["reviewer"].as_str()?)
    {
        return None;
    }
    let release = instant(&r["released_at"])?;
    let approval = instant(&a["approved_at"])?;
    if release.max(approval) > now {
        return None;
    }
    Some(approval < release)
}
pub(super) const CHECKS: &[(&str, Check)] =
    &[("retention-days", retention), ("prior-human", prior)];

pub fn superseded(list: &[V], control: &V) -> bool {
    list.iter().any(|other| {
        other["rule"]["id"] == control["rule"]["id"]
            && other["state"] == "APPROVED"
            && other["revision"].as_u64() > control["revision"].as_u64()
    })
}

// Derive eligibility on load too, so older projects need no destructive migration.
pub fn refresh_stale(db: &mut V) -> Result<()> {
    let mut obsolete = HashSet::new();
    for source in array(&db["sources"])? {
        let list = array(&source["controls"])?;
        for c in list.iter().filter(|c| superseded(list, c)) {
            obsolete.insert((
                source["policy_id"].clone(),
                source["revision"].clone(),
                json!(format!(
                    "{}@{}",
                    c["rule"]["id"].as_str().ok_or("invalid control")?,
                    c["revision"]
                )),
            ));
        }
    }
    let mut stale = Vec::new();
    for (pin, b) in db["targets"].as_object().into_iter().flatten() {
        if obsolete.contains(&(
            b["policy"].clone(),
            b["revision"].clone(),
            b["control"].clone(),
        )) {
            stale.push(pin.clone());
        }
    }
    mark_stale(db, &mut stale, "control superseded");
    Ok(())
}

pub fn mark_stale(db: &mut V, stale: &mut Vec<String>, reason: &str) {
    // Mappings can only reference original targets.
    for (pin, b) in db["targets"].as_object().into_iter().flatten() {
        if b["mapped_from"]
            .as_array()
            .is_some_and(|pins| pins.iter().any(|p| stale.iter().any(|s| p == s.as_str())))
            && !stale.contains(pin)
        {
            stale.push(pin.clone())
        }
    }
    for pin in stale.iter() {
        if db["stale"][pin].is_null() {
            db["stale"][pin] = json!(reason);
        }
    }
}

fn approved(db: &mut V, id: &str, rev: &str, key: &str, historical: bool) -> Result<(V, V)> {
    let s = controls(db, id, rev)?;
    let list = array(&s["controls"])?;
    let c = &list[select(list, key)?];
    if (!historical && superseded(list, c))
        || c["state"] != "APPROVED"
        || s["sha256"] != hash(s["original"].as_str().ok_or("missing source")?.as_bytes())
        || !array(&s["approvals"])?.iter().any(|a| {
            a["sha256"] == s["sha256"]
                && a["controls"]
                    .as_array()
                    .is_some_and(|keys| keys.contains(&json!(key)))
        })
    {
        return Err("approval required".into());
    }
    Ok((s["sha256"].clone(), c.clone()))
}

pub fn map(
    db: &mut V,
    pin: &str,
    id: &str,
    rev: &str,
    key: &str,
    name: &str,
    reason: &str,
) -> Result<()> {
    let (_, c) = approved(db, id, rev, key, false)?;
    let b = &db["targets"][pin];
    if b.is_null()
        || digest(b) != pin
        || !db["stale"][pin].is_null()
        || b["policy"] == id
        || b["scope"] != c["scope"]
        || db["owner"] == name
        || (!c["review_required"].is_null()
            && !array(&db["reviewers"])?
                .iter()
                .any(|r| r["identity"] == name && r["expertise"] == c["review_required"]))
    {
        return Err("invalid evidence mapping".into());
    }
    let m = json!({"from":pin,"policy":id,"revision":rev,"control":key,"reviewer":name,"rationale":reason,"snapshot":b["snapshot_sha256"],"group":b["group"]});
    let mapping_id = digest(&m);
    db["mappings"][mapping_id] = m;
    Ok(())
}

pub fn review(
    db: &mut V,
    id: &str,
    rev: &str,
    key: &str,
    group: &str,
    method: &str,
    file: &str,
    version: &str,
    name: &str,
    reason: &str,
) -> Result<String> {
    let (source, c) = approved(db, id, rev, key, false)?;
    if !c["review_required"].is_null()
        && !((c["applicability"] == "YES" && method == "manual")
            || (c["applicability"] == "NO" && method == "exclude"))
    {
        return Err("method conflicts with applicability or manual review".into());
    }
    let bytes = fs::read(file)?;
    let snapshot = hash(&bytes);
    let mut dependencies = vec![];
    for (pin, b) in db["targets"].as_object().into_iter().flatten() {
        if b["policy"] != id
            && b["snapshot_sha256"] == snapshot
            && b["group"] == group
            && b["mapped_from"].is_null()
            && db["stale"][pin].is_null()
        {
            dependencies.push(pin.clone());
            if !db["mappings"]
                .as_object()
                .into_iter()
                .flatten()
                .any(|(_, m)| {
                    m["from"] == *pin
                        && m["policy"] == id
                        && m["revision"] == rev
                        && m["control"] == key
                        && db["stale"][pin].is_null()
                })
            {
                return Err("reviewed evidence mapping required".into());
            }
        }
    }
    let data: V = serde_json::from_slice(&bytes)?;
    let mut seen = HashSet::new();
    let cases = array(&data[group])?;
    if data["fixture_scope"] != c["scope"]
        || instant(&data["evaluation_at"]).is_none()
        || cases.is_empty()
        || cases
            .iter()
            .any(|r| !r["case"].as_str().is_some_and(valid) || !seen.insert(&r["case"]))
    {
        return Err("invalid snapshot scope, clock or case identity".into());
    }
    let mut binding = json!({
        "policy": id,
        "revision": rev,
        "source_sha256": source,
        "control": key,
        "control_sha256": digest(&c),
        "clause": c["rule"]["clause"],
        "scope": c["scope"],
        "expected": c["rule"],
        "group": group,
        "method": method,
        "snapshot_sha256": hash(&bytes),
        "evidence_version": version,
        "reviewer": name,
        "rationale": reason,
        "evaluation_at": data["evaluation_at"]
    });
    if !dependencies.is_empty() {
        binding["mapped_from"] = json!(dependencies);
    }
    let pin = digest(&binding);
    db["targets"][&pin] = binding;
    Ok(pin)
}

pub fn assess(db: &mut V, pin: &str, file: &str, historical: bool) -> V {
    let b = db["targets"][pin].clone();
    let blocked = |reason: &str| json!({"schema":"regentic.assessment.v1","pin":pin,"binding":b,"verdict":"BLOCKED","basis":reason});
    if !historical && !db["stale"][pin].is_null() {
        return blocked("STALE: source or control superseded");
    }
    if b.is_null() || digest(&b) != pin {
        return blocked("target unavailable or unapproved");
    }
    let Ok((source, c)) = approved(
        db,
        b["policy"].as_str().unwrap_or_default(),
        b["revision"].as_str().unwrap_or_default(),
        b["control"].as_str().unwrap_or_default(),
        historical,
    ) else {
        return blocked("control unavailable or unapproved");
    };
    if source != b["source_sha256"] || digest(&c) != b["control_sha256"] {
        return blocked("control changed");
    }
    let Ok(bytes) = fs::read(file) else {
        return blocked("missing evidence");
    };
    if hash(&bytes) != b["snapshot_sha256"] {
        return blocked("snapshot digest mismatch");
    }
    let Ok(data) = serde_json::from_slice::<V>(&bytes) else {
        return blocked("invalid evidence");
    };
    let (Some(now), Some(rows)) = (
        instant(&b["evaluation_at"]),
        data[b["group"].as_str().unwrap_or_default()].as_array(),
    ) else {
        return blocked("invalid binding");
    };
    let check = CHECKS.iter().find(|(name, _)| b["method"] == *name);
    let results = rows
        .iter()
        .map(|r| evaluate_case(&b, r, now, check))
        .collect::<Vec<_>>();
    json!({"schema":"regentic.assessment.v1","pin":pin,"limitations":"Reviewed local snapshot only. No independent identity verification or live checks.","results":results})
}

pub(super) fn evaluate_case(b: &V, r: &V, now: u64, check: Option<&(&str, Check)>) -> V {
    let (verdict, basis) = if b["method"] == "exclude" {
        ("NOT_APPLICABLE", "reviewed exclusion")
    } else if r
        .get("evidence_valid_until")
        .is_some_and(|v| instant(v).is_none_or(|end| now >= end))
    {
        (
            "INSUFFICIENT_EVIDENCE",
            "expired or invalid validity period",
        )
    } else if let Some((_, evaluate)) = check {
        match evaluate(&b["expected"], r, now) {
            Some(true) => ("PASS", "reviewed predicate satisfied"),
            Some(false) => ("FAIL", "reviewed predicate violated"),
            None => (
                "INSUFFICIENT_EVIDENCE",
                "missing, mismatched or unreliable evidence",
            ),
        }
    } else {
        ("MANUAL_REVIEW", "no registered evaluator")
    };
    let request = matches!(verdict, "MANUAL_REVIEW" | "INSUFFICIENT_EVIDENCE").then(
        || json!({"status":"proposed","case":r["case"],"required":b["expected"]["evidence"]}),
    );
    json!({"binding":b,"case":r["case"],"observed":r,"evidence_sha256":digest(r),"verdict":verdict,"basis":basis,"request":request})
}

#[test]
fn calendar() {
    assert_eq!(day("2024-03-01").unwrap() - day("2024-02-28").unwrap(), 2);
    assert_eq!(day("2026-02-29"), None);
    assert_eq!(instant(&json!("2026-01-01T24:00:00Z")), None);
}
