#[test]
fn binary_release_pipeline() {
    let source = std::fs::read_to_string(".github/workflows/release.yml")
        .expect("Binstall needs a dedicated binary release workflow");
    let workflow: serde_yaml::Value = serde_yaml::from_str(&source).unwrap();
    let jobs = &workflow["jobs"];
    assert_eq!(workflow["permissions"]["contents"], "read");
    let matrix = &jobs["build"]["strategy"]["matrix"]["include"];
    assert_eq!(matrix.as_sequence().unwrap().len(), 6);
    assert_eq!(jobs["install"]["strategy"]["matrix"]["include"], *matrix);
    assert_eq!(jobs["install"]["needs"], "promote");
    for os in ["apple-darwin", "unknown-linux-gnu", "pc-windows-msvc"] {
        for arch in ["aarch64", "x86_64"] {
            let target = format!("{arch}-{os}");
            assert!(
                matrix
                    .as_sequence()
                    .unwrap()
                    .iter()
                    .any(|r| r["target"] == target)
            );
        }
    }
    let steps = |job: &str| {
        jobs[job]["steps"]
            .as_sequence()
            .unwrap()
            .iter()
            .filter_map(|s| s["run"].as_str())
            .collect::<Vec<_>>()
            .join("\n")
    };
    assert!(steps("build").contains("tools/stage.mjs stage"));
    assert_eq!(jobs["inspect"]["needs"], "build");
    assert!(steps("inspect").contains("tools/stage.mjs inspect"));
    assert_eq!(jobs["promote"]["needs"], "inspect");
    assert_eq!(jobs["promote"]["environment"], "release");
    for permission in ["contents", "id-token"] {
        assert_eq!(jobs["promote"]["permissions"][permission], "write");
    }
    let promotion = steps("promote");
    let create = promotion.find("gh release create").unwrap();
    let check = promotion.find("tools/public.mjs verify").unwrap();
    assert!(create < check && check < promotion.find("cargo publish --locked\n").unwrap());
    assert!(steps("install").contains("tools/public.mjs install"));
    assert!(steps("install").contains("forgegentic.verify/launch.mjs"));
}
