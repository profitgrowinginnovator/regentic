use jsonwebtoken::{Algorithm, DecodingKey, Validation, decode};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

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

pub fn hash(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}
pub const ISSUER: &str = "regentic.local.test";
pub const AUD: &str = "regentic.mock.v1";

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

pub fn inspect(
    policy: &[u8],
    jwt: &str,
    artifact: &str,
    now: u64,
) -> Result<Value, Box<dyn std::error::Error>> {
    let p: Policy = serde_json::from_slice(policy)?;
    let key = DecodingKey::from_ed_components(&p.public_key)?;
    let mut validation = Validation::new(Algorithm::EdDSA);
    validation.leeway = 0;
    validation.set_audience(&[AUD]);
    validation.set_issuer(&[ISSUER]);

    let c = decode::<Value>(jwt.trim(), &key, &validation)?.claims;
    let denied = p.public_key.len() != 43
        || p.version == 0
        || p.reviewed_by.trim().is_empty()
        || now < p.valid_from
        || now >= p.valid_until
        || !p.trusted_issuers.iter().any(|s| s == ISSUER)
        || p.revoked_keys.contains(&p.public_key)
        || p.revoked_assessments.contains(&p.approved_report)
        || approved(&c, &p, artifact, now) != Some(true);
    Ok(
        json!({"decision":if denied{"DENY"}else{"ADMIT"},"issuer":c["iss"],"expires":c["exp"],"artifact":artifact,"profile":p.profile,"revision":p.revision,"evidence":p.evidence_version,"exceptions":c["exceptions"],"outcome":c["outcome"]}),
    )
}
