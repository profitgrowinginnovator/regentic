use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{self, Read},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Policy {
    version: u64,
    reviewed_by: String,
    valid_from: u64,
    valid_until: u64,
    trusted_issuers: Vec<String>,
    public_key: String,
    revoked_keys: Vec<String>,
    revoked_assessments: Vec<String>,
    profile: String,
    revision: String,
    source_sha256: String,
    evidence_version: String,
    scope: String,
    reviewer: String,
    approved_report: String,
    report_sha256: String,
    artifact: String,
    reassessment_after: u64,
}

fn hash(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}
const ISSUER: &str = "regentic.local.test";
const AUD: &str = "regentic.mock.v1";

fn approved(c: &Value, p: &Policy, artifact: &str, now: u64) -> Option<bool> {
    let r = &c["report"];
    let issued = c["iat"].as_u64()?;
    let expires = c["exp"].as_u64()?;
    let rows = r["findings"].as_array()?;
    let id = r["id"].as_str()?;
    let manifest = hash(&serde_json::to_vec(&json!({"report":id,"snapshot":r["snapshot"]})).ok()?);
    let controls = [
        ("SYN-RET@1", "retention-days", "retention"),
        ("SYN-APP@1", "prior-human", "approvals"),
    ];
    Some(
        c["iss"] == ISSUER
            && c["aud"] == AUD
            && c["schema"] == "regentic.admission.v1"
            && c["jti"] == id
            && id == p.approved_report
            && id.len() == 64
            && hash(&serde_json::to_vec(r).ok()?) == p.report_sha256
            && c["artifact"] == artifact
            && artifact == p.artifact
            && c["manifest_sha256"] == manifest
            && c["outcome"] == "PASS"
            && c["approval"] == json!({"decision":"APPROVE","scope":p.scope,"reviewer":p.reviewer})
            && c["exceptions"] == json!([])
            && p.scope == "synthetic-only"
            && !p.reviewer.trim().is_empty()
            && p.profile == "SYNTHETIC-POLICY"
            && r["schema"] == "regentic.report.v1"
            && r["revision"] == p.revision
            && r["snapshot"] == p.evidence_version
            && p.evidence_version.len() == 64
            && p.source_sha256.len() == 64
            && issued >= p.reassessment_after
            && issued <= now
            && now < expires
            && rows.len() == 2
            && r["counts"] == json!({"PASS":2})
            && controls.iter().all(|&(key, method, group)| {
                rows.iter().any(|f| {
                    let b = &f["binding"];
                    f["verdict"] == "PASS"
                        && b["control"] == key
                        && b["method"] == method
                        && b["group"] == group
                        && b["policy"] == p.profile
                        && b["revision"] == p.revision
                        && b["scope"] == p.scope
                        && b["source_sha256"] == p.source_sha256
                        && b["snapshot_sha256"] == p.evidence_version
                        && b["evidence_version"] == p.evidence_version
                        && b["reviewer"] == p.reviewer
                        && f["pin"].as_str().is_some_and(|s| s.len() == 64)
                        && f["evidence_sha256"].as_str().is_some_and(|s| s.len() == 64)
                })
            }),
    )
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    let now = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
    match args.as_slice() {
        [op, wasm, report, approval, expiry] if op == "issue" => {
            let r: Value = serde_json::from_slice(&fs::read(report)?)?;
            let decision: Value = serde_json::from_slice(&fs::read(approval)?)?;
            let manifest = json!({"report":r["id"],"snapshot":r["snapshot"]});
            let outcome = if r["findings"]
                .as_array()
                .is_some_and(|a| !a.is_empty() && a.iter().all(|x| x["verdict"] == "PASS"))
            {
                "PASS"
            } else {
                "FAIL"
            };
            let claims = json!({"schema":"regentic.admission.v1","iss":ISSUER,"aud":AUD,"iat":now,"exp":expiry.parse::<u64>()?,
 "jti":r["id"],"artifact":hash(&fs::read(wasm)?),"manifest_sha256":hash(&serde_json::to_vec(&manifest)?),
 "outcome":outcome,"approval":decision,"report":r,"exceptions":[]});
            let mut key = vec![];
            io::stdin().read_to_end(&mut key)?;
            println!(
                "{}",
                encode(
                    &Header::new(Algorithm::EdDSA),
                    &claims,
                    &EncodingKey::from_ed_pem(&key)?
                )?
            );
        }
        [op, wasm, policy, token] if op == "verify" => {
            let p: Policy = serde_json::from_slice(&fs::read(policy)?)?;
            let key = DecodingKey::from_ed_components(&p.public_key)?;
            let mut validation = Validation::new(Algorithm::EdDSA);
            validation.leeway = 0;
            validation.set_audience(&[AUD]);
            validation.set_issuer(&[ISSUER]);
            let jwt = fs::read_to_string(token)?;
            let c = decode::<Value>(jwt.trim(), &key, &validation)?.claims;
            if p.public_key.len() != 43
                || p.version == 0
                || p.reviewed_by.trim().is_empty()
                || now < p.valid_from
                || now >= p.valid_until
                || !p.trusted_issuers.iter().any(|s| s == ISSUER)
                || p.revoked_keys.contains(&p.public_key)
                || p.revoked_assessments.contains(&p.approved_report)
                || approved(&c, &p, &hash(&fs::read(wasm)?), now) != Some(true)
            {
                return Err("denied".into());
            }
            println!("ADMIT");
        }
        _ => return Err("invalid arguments".into()),
    }
    Ok(())
}
fn main() {
    if run().is_err() {
        println!("DENY");
        std::process::exit(1)
    }
}
