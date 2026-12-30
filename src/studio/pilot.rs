use super::*;

const CONFIG: &str = include_str!("../../fixtures/pilot.json");
const ACCESS: &str = include_str!("../../fixtures/access.txt");
const POLICY: &str = include_str!("../../fixtures/portal.md");
const NEXT: &str = include_str!("../../fixtures/portal-next.md");

fn digest(v: &V) -> String {
    hash(v.to_string().as_bytes())
}

fn document(raw: &str, name: &str, rev: &str, now: u64, c: &V) -> V {
    json!({"name":name,"revision":rev,"original":raw,"sha256":hash(raw.as_bytes()),"retrieved":now,
 "owner":c["owner"],"licence":c["licence"],"expires":c["expires"],"effective":c["effective"],"scope":c["scope"]})
}

fn proposals(s: &V, c: &V) -> Result<V> {
    let mut controls = c["controls"].clone();
    for (i, ctrl) in controls
        .as_array_mut()
        .ok_or("Missing controls")?
        .iter_mut()
        .enumerate()
    {
        let source = if i == 0 {
            &s["sources"][0]
        } else {
            array(&s["sources"])?.last().ok_or("Missing policy")?
        };
        let raw = text(&source["original"])?;
        let quote = raw
            .lines()
            .nth(ctrl["line"].as_u64().ok_or("Missing anchor")? as usize - 1)
            .ok_or("Missing clause")?;
        let (_, span) = regulation::locate(raw, &json!({"format":"text","quote":quote}))?;
        ctrl["quote"] = json!(quote);
        ctrl["span"] = json!([span["start"], span["end"]]);
        ctrl["source"] = source["name"].clone();
        ctrl["sha256"] = source["sha256"].clone();
        if i == 1 && s["amended"] == true {
            ctrl["requires"]
                .as_array_mut()
                .ok_or("Missing criteria")?
                .extend_from_slice(array(&c["amendment"]["requires"])?);
            for (key, value) in c["amendment"]["actions"]
                .as_object()
                .ok_or("Missing amendment rules")?
            {
                ctrl["actions"][key] = value.clone();
            }
            ctrl["assertion"] = c["amendment"]["assertion"].clone();
        }
    }
    Ok(controls)
}
fn qualified(c: &V, id: &V, now: u64) -> bool {
    let r = &c["reviewer"];
    r["revoked"] == false
        && r["expires"].as_u64().is_some_and(|n| n > now)
        && r["id"] != "synthetic-author"
        && r["id"] != "synthetic-owner"
        && r["qualified"]
            .as_array()
            .is_some_and(|ids| ids.contains(id))
}
fn refresh(s: &mut V, c: &V, now: u64) -> Result<()> {
    let mut ready = true;
    for ctrl in array(&proposals(s, c)?)? {
        let id = text(&ctrl["id"])?;
        let d = &s["decisions"][id];
        let current = !d.is_null()
            && d["digest"] == digest(ctrl)
            && d["actor"] == c["reviewer"]["id"]
            && qualified(c, &ctrl["id"], now)
            && d["until"].as_u64().is_some_and(|t| t > now);
        let active = current && d["choice"] == "YES";
        ready &= active;
        s["eligibility"][id] = json!(if current && d["choice"] == "NO" {
            "Excluded"
        } else if !active {
            "Pending"
        } else if d["until"].as_u64().unwrap() <= now + 14 * 86400 {
            "Renewal due"
        } else {
            "Eligible"
        });
    }
    s["ready"] = json!(ready);
    if !ready {
        s["fixed"] = json!(false)
    }
    Ok(())
}

fn report(s: &mut V, c: &V, now: u64, corrected: bool) -> Result<()> {
    let mut plan = c["plans"][usize::from(corrected)].clone();
    if corrected && s["amended"] == true {
        plan["features"]
            .as_array_mut()
            .ok_or("Missing plan")?
            .extend_from_slice(array(&c["amendment"]["planFeatures"])?);
        for (key, value) in c["amendment"]["planActions"]
            .as_object()
            .ok_or("Missing plan actions")?
        {
            plan["actions"][key] = value.clone();
        }
    }
    let features = array(&plan["features"])?;
    let mut rows = vec![];
    for mut ctrl in array(&proposals(s, c)?)?.clone() {
        let missing: Vec<_> = array(&ctrl["requires"])?
            .iter()
            .filter(|x| !features.contains(x))
            .cloned()
            .collect();
        let mut mismatches = vec![];
        for (action, expected) in ctrl["actions"].as_object().ok_or("Missing action policy")? {
            if plan["actions"][action] != *expected {
                mismatches.push(
                    json!({"action":action,"required":expected,"observed":plan["actions"][action]}),
                );
            }
        }
        let ok = missing.is_empty() && mismatches.is_empty();
        ctrl["mismatches"] = json!(mismatches);
        ctrl["missing"] = json!(missing);
        ctrl["verdict"] = json!(if ok { "PASS" } else { "FAIL" });
        rows.push(ctrl);
    }
    let passed = rows.iter().all(|r| r["verdict"] == "PASS");
    let mut r = json!({"retentionDays":c["retentionDays"],"plan":plan,"planHash":digest(&plan),"profile":s["decisions"],"mapping":s["mapping"],"time":now,"scope":c["scope"],"criteria":digest(c),"rows":rows,"deployment":"UNASSESSED","advisory":"Retrieval cost","owner":if corrected{Some("synthetic-owner")}else{None}});
    r["digest"] = json!(digest(&r));
    push(&mut s["reports"], r)?;
    s["fixed"] = json!(corrected && passed);
    Ok(())
}

pub(super) fn apply(s: &mut V, q: &V, now: u64) -> Result<V> {
    let c: V = serde_json::from_str(CONFIG)?;
    let op = text(&q["action"])?;
    if s.is_null() {
        *s = json!({"version":0,"events":[],"sources":[],"reports":[],"decisions":{},"eligibility":{},"ready":false,"fixed":false,"amended":false});
    }
    let version = s["version"].as_u64().ok_or("Invalid state")?;
    if op != "status" {
        require(
            q["version"] == version,
            "This review changed. Reload to see the latest decisions.",
        )?;
    }
    if version == 0 && op == "status" {
        return Ok(s.clone());
    }
    require(
        now >= c["effective"].as_u64().ok_or("Missing effective date")?
            && now < c["expires"].as_u64().ok_or("Missing expiry")?
            && c["licence"] == "Local review and indexing"
            && (version > 0 || q["rights"] == "ok"),
        "Import blocked. Ask the source owner for processing rights. No documents were read.",
    )?;
    if version > 0 {
        require(
            s["criteria"] == digest(&c),
            "Criteria changed. Request a new review.",
        )?;
        require(
            array(&s["sources"])?.len() == if s["amended"] == true { 3 } else { 2 },
            "Missing source revision",
        )?;
        for report in array(&s["reports"])? {
            let mut body = report.clone();
            let expected = body
                .as_object_mut()
                .and_then(|m| m.remove("digest"))
                .ok_or("Missing report digest")?;
            require(
                expected == digest(&body),
                "Report changed. Restore the original report.",
            )?;
        }
        for (i, source) in array(&s["sources"])?.iter().enumerate() {
            let raw = [ACCESS, POLICY, NEXT]
                .get(i)
                .copied()
                .ok_or("Unknown source")?;
            require(
                source["original"] == raw && source["sha256"] == hash(raw.as_bytes()),
                "Source changed. Restore the approved bytes.",
            )?;
        }
        refresh(s, &c, now)?;
    }
    let mut actor = json!("synthetic-owner");
    let mut event = json!({});
    match op {
        "status" => {}
        "import" if version == 0 => {
            s["sources"] = json!([
                document(ACCESS, "Access standard v1", "1", now, &c),
                document(POLICY, "Portal policy v1", "1.0", now, &c)
            ]);
            s["criteria"] = json!(digest(&c));
            event["summary"] =
                json!("Imported Access standard v1 and Portal policy v1 · Pilot rights checked");
        }
        "review" if version > 0 => {
            let reason = q["reason"].as_str().unwrap_or("").trim();
            require(
                !reason.is_empty() && reason.len() <= 4000,
                "Explain your decision in Review rationale.",
            )?;
            let selected = array(&q["selected"])?;
            require(!selected.is_empty(), "Select a proposal to review.")?;
            actor = c["reviewer"]["id"].clone();
            let mut labels = vec![];
            let mut decisions = vec![];
            let mut seen = HashSet::new();
            for item in selected {
                let id = text(&item["id"])?;
                require(seen.insert(id), "Select each proposal only once.")?;
                let controls = proposals(s, &c)?;
                let ctrl = array(&controls)?
                    .iter()
                    .find(|v| v["id"] == id)
                    .ok_or("Unknown proposal")?;
                require(
                    qualified(&c, &ctrl["id"], now),
                    "Independent qualified review required.",
                )?;
                let choice = if q["reject"] == true {
                    "Rejected draft retained"
                } else {
                    text(&item["choice"])?
                };
                require(
                    q["reject"] == true || matches!(choice, "YES" | "NO" | "UNKNOWN"),
                    "Check applicability.",
                )?;
                let d = json!({"id":id,"choice":choice,"reason":reason,"actor":actor,"digest":digest(ctrl),"at":now,"until":now+c["validDays"].as_u64().ok_or("Missing validity")?*86400});
                labels.push(format!("{id} · {choice}"));
                s["decisions"][id] = d.clone();
                decisions.push(d);
            }
            event["decisions"] = json!(decisions);
            s["fixed"] = json!(false);
            refresh(s, &c, now)?;
            let mapping = q["map"] == true && s["ready"] == true;
            s["mapping"] = if mapping {
                json!({"scope":"search","reason":c["mapping"],"actor":actor,"at":now})
            } else {
                V::Null
            };
            event["summary"] = json!(format!(
                "Qualified reviewer · {} · {reason}{}",
                labels.join(", "),
                if mapping {
                    " · Scoped mapping approved"
                } else {
                    ""
                }
            ));
            if s["ready"] == true {
                report(s, &c, now, false)?;
            }
        }
        "correct" if s["ready"] == true && s["fixed"] == false => {
            require(
                q["confirmed"] == true,
                "The demo owner must confirm the revised scope.",
            )?;
            report(s, &c, now, true)?;
            event["summary"] = json!("Demo owner approved plan v2 · New planning check recorded");
        }
        "amend" if s["fixed"] == true && s["amended"] == false => {
            push(
                &mut s["sources"],
                document(NEXT, "Portal policy v2", "1.1", now, &c),
            )?;
            s["amended"] = json!(true);
            event["summary"] = json!(
                "Portal policy v2 · HA-04, approval evidence and plan v2 stale · New review queued"
            );
        }
        _ => return Err("Complete the pending control review first.".into()),
    }
    if op != "status" {
        event["actor"] = actor;
        event["at"] = json!(now);
        event["version"] = json!(version + 1);
        push(&mut s["events"], event)?;
        s["version"] = json!(version + 1);
    }
    refresh(s, &c, now)?;
    let mut view = s.clone();
    view["controls"] = proposals(s, &c)?;
    view["mappingReason"] = c["mapping"].clone();
    view["preview"] = json!(NEXT.lines().nth(8));
    Ok(view)
}

#[cfg(test)]
mod tests {
    use super::*;
    const START: u64 = 1796083200;
    pub(super) fn imported() -> Result<V> {
        let mut state = V::Null;
        apply(
            &mut state,
            &json!({"action":"import","rights":"ok","version":0}),
            START,
        )?;
        Ok(state)
    }
    fn review() -> V {
        json!({"action":"review","version":1,"reason":"Restricted records","map":true,"selected":[{"id":"AC-03","choice":"YES"},{"id":"HA-04","choice":"YES"}]})
    }
    #[test]
    fn source_permissions() -> Result<()> {
        let mut state = V::Null;
        for rights in ["missing", "expired", "revoked"] {
            assert!(
                apply(
                    &mut state,
                    &json!({"action":"import","rights":rights,"version":0}),
                    START
                )
                .is_err()
            );
            assert!(array(&state["sources"])?.is_empty());
        }
        let mut s = imported()?;
        let mut bad = review();
        bad["selected"][1]["id"] = json!("AC-03");
        assert!(apply(&mut s.clone(), &bad, START).is_err());
        assert!(apply(&mut s, &review(), 1803859200).is_err());
        let mut c: V = serde_json::from_str(CONFIG)?;
        c["reviewer"]["revoked"] = json!(true);
        assert!(!qualified(&c, &json!("AC-03"), START));
        c["reviewer"]["revoked"] = json!(false);
        c["reviewer"]["id"] = json!("synthetic-owner");
        assert!(!qualified(&c, &json!("AC-03"), START));
        apply(&mut s, &review(), START)?;
        assert!(apply(&mut s, &review(), START).is_err());
        let mut altered = s.clone();
        altered["reports"][0]["rows"][0]["verdict"] = json!("PASS");
        assert!(apply(&mut altered, &json!({"action":"status"}), START).is_err());
        s["sources"][0]["original"] = json!("different");
        assert!(apply(&mut s, &json!({"action":"status"}), START).is_err());
        Ok(())
    }
    #[test]
    fn selective_amendment() -> Result<()> {
        let mut s = imported()?;
        let mut partial = review();
        partial["selected"].as_array_mut().unwrap().pop();
        let v = apply(&mut s, &partial, START)?;
        assert_eq!(v["ready"], false);
        for i in 0..2 {
            let span = &v["controls"][i]["span"];
            let raw = text(&v["sources"][i]["original"])?;
            assert_eq!(
                &raw[span[0].as_u64().unwrap() as usize..span[1].as_u64().unwrap() as usize],
                v["controls"][i]["quote"]
            );
        }
        let mut rest = review();
        rest["selected"].as_array_mut().unwrap().remove(0);
        rest["version"] = json!(2);
        apply(&mut s, &rest, START)?;
        let mut future = s.clone();
        let c = serde_json::from_str(CONFIG)?;
        refresh(&mut future, &c, START + 76 * 86400)?;
        assert_eq!(future["eligibility"]["AC-03"], "Renewal due");
        refresh(&mut future, &c, START + 90 * 86400)?;
        assert_eq!(future["ready"], false);
        apply(
            &mut s,
            &json!({"action":"correct","version":3,"confirmed":true}),
            START,
        )?;
        let history = s["reports"].to_string();
        apply(&mut s, &json!({"action":"amend","version":4}), START)?;
        assert_eq!(history, s["reports"].to_string());
        assert_eq!(
            s["eligibility"],
            json!({"AC-03":"Eligible","HA-04":"Pending"})
        );
        assert_eq!(s["fixed"], false);
        rest["version"] = json!(5);
        apply(&mut s, &rest, START)?;
        assert_eq!(s["ready"], true);
        assert_eq!(s["fixed"], false);
        Ok(())
    }
}

#[test]
fn plan_denies_action_drift() -> Result<()> {
    let mut s = tests::imported()?;
    let config: V = serde_json::from_str(CONFIG)?;
    for (i, ctrl) in array(&config["controls"])?.iter().enumerate() {
        for action in ctrl["actions"].as_object().unwrap().keys() {
            let mut altered = config.clone();
            altered["plans"][1]["actions"][action] = V::Null;
            report(&mut s, &altered, 1796083200, true)?;
            assert_eq!(s["fixed"], false);
            let r = array(&s["reports"])?.last().unwrap();
            assert_eq!(r["rows"][i]["mismatches"][0]["action"], *action);
        }
    }
    Ok(())
}
