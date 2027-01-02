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
    assert_eq!(jobs["install"]["needs"][0], "inspect");
    assert_eq!(jobs["install"]["needs"][1], "promote");
    let install = jobs["install"]["steps"]
        .as_sequence()
        .unwrap()
        .iter()
        .find(|s| s["id"] == "installed")
        .unwrap();
    assert_eq!(install["shell"], "bash");
    assert_eq!(install["env"]["GITHUB_TOKEN"], "${{ github.token }}");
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
    let profile: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(".forgegentic/release.json").unwrap())
            .unwrap();
    assert_eq!(profile["workflow"], "release.yml");
    assert_eq!(profile["dispatchDefault"], true);
    assert!(
        jobs["build"]["if"]
            .as_str()
            .unwrap()
            .contains("inputs.expected_sha == github.sha")
    );
    assert_eq!(profile["outcomeJobs"].as_array().unwrap().len(), 6);
    for row in matrix.as_sequence().unwrap() {
        let name = format!("Install {}", row["target"].as_str().unwrap());
        assert!(
            profile["outcomeJobs"]
                .as_array()
                .unwrap()
                .iter()
                .any(|job| job == &name)
        );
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
    assert!(promotion.contains("find target/package -type f"));
    assert!(promotion.contains("sha256sum -c -"));
    let create = promotion.find("gh release create").unwrap();
    let check = promotion.find("tools/public.mjs verify").unwrap();
    assert!(create < check && check < promotion.find("cargo publish --locked\n").unwrap());
    assert!(steps("install").contains("tools/public.mjs install"));
    assert!(steps("install").contains("forgegentic.verify/launch.mjs"));
}

#[test]
fn resume_requires_the_approved_candidate() {
    let source = std::fs::read_to_string(".github/workflows/release.yml").unwrap();
    let workflow: serde_yaml::Value = serde_yaml::from_str(&source).unwrap();
    let jobs = &workflow["jobs"];
    assert!(
        jobs["build"]["if"]
            .as_str()
            .unwrap()
            .contains("inputs.resume_run == ''")
    );
    for guard in [
        "git merge-base --is-ancestor",
        "git diff --exit-code",
        ".state == \"approved\"",
        "gh run download",
        "GITHUB_SHA=\"$revision\" node tools/public.mjs verify",
        "ref: ${{ needs.inspect.outputs.revision }}",
        "if: env.EXISTING != 'true'",
        "needs.inspect.outputs.published == 'true'",
        "needs.inspect.outputs.published != 'true'",
    ] {
        assert!(source.contains(guard), "missing {guard}");
    }
}

#[test]
fn github_metadata_checks_receive_a_step_scoped_token() {
    let source = std::fs::read_to_string(".github/workflows/release.yml").unwrap();
    let workflow: serde_yaml::Value = serde_yaml::from_str(&source).unwrap();
    for (job, mode) in [
        ("inspect", "verify"),
        ("inspect", "preflight"),
        ("promote", "preflight"),
        ("promote", "verify"),
    ] {
        let command = format!("node tools/public.mjs {mode}");
        let step = workflow["jobs"][job]["steps"]
            .as_sequence()
            .unwrap()
            .iter()
            .find(|s| s["run"].as_str().is_some_and(|run| run.contains(&command)))
            .expect("missing release check");
        assert_eq!(step["env"]["GH_TOKEN"], "${{ github.token }}");
    }
}
