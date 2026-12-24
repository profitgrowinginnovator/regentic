#[path = "../signed.rs"]
mod signed;
use jsonwebtoken::{Algorithm, EncodingKey, Header, encode};
use signed::{AUD, ISSUER, hash};

use serde_json::{Value, json};

use std::{
    fs,
    io::{self, Read},
    time::{SystemTime, UNIX_EPOCH},
};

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
            if signed::inspect(
                &fs::read(policy)?,
                &fs::read_to_string(token)?,
                &hash(&fs::read(wasm)?),
                now,
            )?["decision"]
                != "ADMIT"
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
