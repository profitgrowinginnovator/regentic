"use strict";
const el = (id) => document.getElementById(id);
const labels = {
  home: "Overview",
  projects: "Projects",
  policy: "Regulations & policies",
  start: "New assessment",
  reports: "Reports & comparison",
  attest: "Attestations",
  help: "Settings & help",
  collection: "Evidence collection",
  findings: "Findings",
  review: "Independent review",
  report: "Report preview",
  compare: "Compare revisions",
};
const sections = Object.keys(labels).slice(0, 7);
const escapeText = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const button = (action, label, style = "primary") =>
  `<button type="button" class="${style}" data-action="${action}">${label}</button>`;
const link = (action, label) => button(action, label, "link");
const card = (title, description, contents) =>
  `<section><h2>${title}</h2><p>${description}</p>${contents}</section>`;
const grid = (content, layout = "") =>
  `<div class="grid ${layout}">${content}</div>`;
const row = (icon, label, description, action = "") =>
  `<div class="row"><i aria-hidden="true">${icon}</i><div><b>${label}</b><small>${description}</small></div>${action}</div>`;
const actions = (content) => `<div class="actions">${content}</div>`;
const details = (label, body) =>
  `<details><summary>${label}</summary><p>${body}</p></details>`;
const metric = (label, value, hint) =>
  `<section><b>${label}</b><strong>${value}</strong>${hint}</section>`;
const select = (label, id, values) =>
  `<label>${label}<select id="${id}">${values.map((v) => `<option>${v}</option>`).join("")}</select></label>`;
const controls = {
  "Workflow permissions": [
    "FG-RO-WORKFLOW",
    "Require explicit read-only defaults. Review each release job exception.",
  ],
  "Protected release": [
    "FG-PROTECTED-RELEASE",
    "Obtain the applicable branch rules and independent approval record within 24 hours. Workflow text cannot establish protection.",
  ],
  "Commit tests": [
    "FG-COMMIT-TEST",
    "Supply passing tests for this commit, tree and scope within seven days. Workflow status alone is insufficient.",
  ],
  "Dependency inventory": [
    "FG-DEPENDENCY-INVENTORY",
    "Match locked offline Cargo metadata to the lockfile within 24 hours. No vulnerability verdict.",
  ],
};
const connections = ["GitHub · Read only", "Local checkout", "Local archive"];
let state,
  busy = false;
const identity = JSON.parse(
  localStorage.getItem("repositoryIdentity") || "null",
) || {
  workspace: crypto.randomUUID(),
  key:
    crypto.randomUUID().replaceAll("-", "") +
    crypto.randomUUID().replaceAll("-", ""),
};
localStorage.setItem("repositoryIdentity", JSON.stringify(identity));
async function request(action, fields = {}) {
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...identity, op: "repository", action, ...fields }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  state = result;
}
function menu(open) {
  el("side").classList.toggle("open", open);
  el("menu").setAttribute("aria-expanded", String(open));
  if (open) document.querySelector("nav button").focus();
}
el("menu").onclick = () => menu(!el("side").classList.contains("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && el("side").classList.contains("open")) {
    menu(false);
    el("menu").focus();
  }
});
function findings() {
  const { results, reads, review } = state;
  const evidence = {
    "Workflow permissions":
      reads.exceptions
        .map(
          (j) => `${j.path} line ${j.line} · ${j.job} · ${j.permission}: write`,
        )
        .join("<br>") +
      "<br>" +
      (review
        ? review.choice + " · Other permissions still need review."
        : "Confirm the release job independently."),
    "Protected release": "No authoritative protection receipt for main.",
    "Commit tests": "No scoped test receipt.",
    "Dependency inventory":
      reads.packages + " lock entries. Qualified inventory unavailable.",
  };
  return card(
    "Control findings",
    "Select a control for its evidence and next action.",
    Object.entries(controls)
      .map(([name, [id, guide]], i) =>
        details(
          results[name] + " · " + name,
          `${id} · E-0${i + 1} · ${evidence[name]}<br>${guide}`,
        ),
      )
      .join(""),
  );
}
function render(page) {
  const {
    snapshot,
    phase,
    profile,
    results,
    review,
    connection,
    reads,
    run,
    comparison,
  } = state;
  const pin = snapshot.commit.slice(0, 8),
    tree = snapshot.tree.slice(0, 8);
  const pending = phase === "paused",
    started = phase !== "new";
  const next = results
    ? button("findings", "View findings")
    : started
      ? button("collection", "Open collection")
      : button("start", "Start assessment");
  const follow = review
    ? button("report", "Open report")
    : button("review", "Review exception");
  const count = (status) =>
    results ? Object.values(results).filter((v) => v === status).length : "—";
  const gaps = count("Insufficient evidence");
  const manifest = snapshot.files
    .map((f) => `${f.path} · ${f.size} bytes<br>SHA-256 ${f.sha256}`)
    .join("<br>");
  const scope = card(
    "Collection scope",
    "5 tracked files · 29 KiB · Read-only access",
    row(
      "▤",
      "Workflows and dependencies",
      "3 workflows · Cargo.toml · Cargo.lock",
    ) +
      details(
        "View file manifest",
        manifest + "<br>Tree " + snapshot.tree + "<br>Scope " + state.scope,
      ) +
      details(
        "Access and limits",
        "GitHub uses cached permission excerpts and file hashes. Local sources require the exact five files. Exclude secrets, links and logs. No publication or repository writes.",
      ),
  );
  const policy = card(
    "Repository controls",
    profile + " · Internal pilot",
    Object.entries(controls)
      .map(([name, [id, guide]]) => details(name, id + " · " + guide))
      .join(""),
  );
  const receipts = `${run} · ${connection}<br>Commit ${snapshot.commit}<br>Tree ${snapshot.tree}<br>Scope ${state.scope}<br>GitHub snapshot ${snapshot.observed}<br>Collection ${new Date(state.collected * 1000).toUTCString()}<br>Rust · serde_yaml 0.9 · Checker source ${state.checker}<br>Workspace ${identity.workspace}`;
  let title = labels[page],
    description = "Forgegentic · " + pin + " · Read only",
    toolbar = "",
    content = "";
  switch (page) {
    case "home":
      title = "Compliance workspace";
      description =
        "Understand what has been assessed, what needs attention and what to do next.";
      toolbar = actions(
        button("policy", "Add regulation or policy", "") +
          button("start", "New assessment"),
      );
      content =
        grid(
          metric("Projects", 1, "Forgegentic") +
            metric("Approved policy revisions", 1, "Repository pilot") +
            metric("Confirmed failures", count("Fail"), "Latest assessment") +
            metric("Missing evidence", gaps, "Needs evidence"),
          "metrics",
        ) +
        grid(
          card(
            "Latest assessment",
            results
              ? run + " · Forgegentic · " + pin
              : started
                ? run + (pending ? " · Paused" : " · 2 of 4 sources checked")
                : "No assessments yet",
            actions(next + (review ? link("report", "Open report") : "")),
          ) +
            card(
              "Needs attention",
              "Independent review queue",
              review
                ? row(
                    "!",
                    "Missing evidence",
                    "Release protection",
                    link("findings", "Inspect"),
                  )
                : results
                  ? row(
                      "!",
                      "Release permission",
                      "Publish job · " + run,
                      link("review", "Review"),
                    )
                  : row(
                      "!",
                      "Repository evidence",
                      "Confirm the selected scope",
                      link("start", "Review"),
                    ),
            ),
          "split",
        ) +
        grid(
          card(
            "Current project",
            "Forgegentic",
            row(
              "▤",
              "Read-only snapshot",
              pin + " · 5 sample files",
              link("projects", "Projects"),
            ),
          ) +
            card(
              "Policy library",
              "Repository pilot · v1.0",
              actions(
                link("policy", "View policies") +
                  link("policy", "Revision history"),
              ),
            ),
        );
      break;
    case "projects":
      content = grid(
        card(
          "Forgegentic",
          "Private workspace · " + snapshot.repository,
          row("▤", "Approved revision", pin + " · Tree " + tree) + next,
        ) + scope,
      );
      break;
    case "policy":
      content = grid(
        policy +
          card(
            "Revision history",
            "1.0 · Four mandatory controls",
            row("!", "Independent review", "Qualified review pending") +
              details(
                "Add regulation or policy",
                'New sources need processing rights and separate approval. <a href="/sources">Open source library</a>',
              ) +
              next,
          ),
      );
      break;
    case "start":
      title = "Repository assessment";
      description =
        "Choose the approved snapshot and review what Regentic will read.";
      content = grid(
        card(
          "Repository and revision",
          "Forgegentic · Approved project",
          select("Connection", "connection", connections) +
            select("Revision", "revision", [
              "Approved · " + pin,
              "Latest · Unapproved",
            ]) +
            select("Assessment profile", "profile", [profile]) +
            '<div id="files"></div><div id="issue" role="alert"></div><div id="submit">' +
            (started ? next : button("collect", "Collect evidence")) +
            "</div>",
        ) +
          scope +
          details("View reviewed controls", policy),
      );
      break;
    case "collection":
      content = grid(
        card(
          pending ? "Collection paused" : "Collection checkpoint",
          run + " · " + connection + " · 2 of 4 sources checked",
          '<progress aria-label="Sources checked" value="2" max="4"></progress>' +
            row(
              "✓",
              "Workflow files",
              "3 checked · " + reads.exceptions.length + " jobs need review",
            ) +
            row(
              "!",
              "Release protection",
              "Ruleset unavailable · Keep gap visible",
            ) +
            row(
              "…",
              "Inventory and tests",
              pending
                ? "Checkpoint saved · Resume without repeating reads"
                : "Ready to check against the pinned tree",
            ) +
            actions(
              pending
                ? button("resume", "Resume collection", "")
                : button("check", "Run reviewed checks") +
                    button("pause", "Pause collection", ""),
            ),
        ) + scope,
        "split",
      );
      break;
    case "findings":
      title = "Assessment findings";
      description = run + " · " + pin + " · 4 controls · 0 repository writes";
      content =
        grid(
          findings() +
            card(
              "Needs attention",
              review
                ? "Decision recorded · " + review.choice
                : "Independent review pending",
              row("!", "Release permission", "Check the release job only") +
                follow +
                details("Evidence receipts", receipts),
            ),
          "split",
        ) + button("compare", "Compare revisions", "");
      break;
    case "review": {
      title = "Review release permission";
      description =
        "Synthetic independent reviewer · " +
        run +
        " · Author cannot approve live exceptions";
      const job = reads.exceptions.find((j) => j.job === "release");
      content = grid(
        card(
          "Publish job",
          "FG-RO-WORKFLOW · 1.0 · E-01",
          `<b>${job.path}</b><pre>release → permissions\n${job.line}  contents: write</pre>Check whether attaching tagged release assets requires this permission. Other jobs remain outside this decision.`,
        ) +
          card(
            "Independent decision",
            "Only this job and revision are in scope. No publication will run.",
            select("Decision", "choice", [
              "Approve exception",
              "Reject exception",
              "Request evidence",
            ]) +
              '<label>Reason for decision<textarea id="reason" rows="4" aria-describedby="issue">The release job needs contents write to attach tagged release files.</textarea></label><div id="issue" role="alert"></div>' +
              actions(
                button("save", "Save decision") +
                  link("findings", "Back to findings"),
              ),
          ),
      );
      break;
    }
    case "report":
      title = state.export ? "Signed report ready" : "Assessment report";
      description =
        "Decision recorded · " + run + " · " + pin + " · " + profile;
      content =
        grid(
          card(
            "Independent review",
            review.choice + " · " + review.actor,
            escapeText(review.reason) +
              row(
                "!",
                gaps + " evidence gaps",
                "Release protection remains unverified. No release clearance.",
              ) +
              details("Reproduction record", receipts),
          ) +
            card(
              "Redacted export",
              "Scoped findings, profile, receipts and decision history",
              state.export
                ? '<p role="status">' +
                    run +
                    ".json · Local Ed25519 signature</p>" +
                    details(
                      "Inspect export",
                      "<pre>" +
                        escapeText(
                          JSON.stringify(
                            JSON.parse(state.export.payload),
                            null,
                            2,
                          ),
                        ) +
                        "</pre>",
                    ) +
                    actions(
                      button("compare", "Compare revisions") +
                        link("download", "Download signed report"),
                    )
                : button("export", "Export signed report"),
            ),
          "split",
        ) + findings();
      break;
    case "compare": {
      description = "Original snapshot preserved · 0 repository writes";
      const violations =
        comparison &&
        Object.values(comparison.results).filter((v) => v === "Fail").length;
      content =
        grid(
          card(
            run + " · " + pin,
            "Approved snapshot",
            Object.entries(results)
              .map(([name, status]) => row("▤", name, status))
              .join("") + link("findings", "View findings"),
          ) +
            card(
              "Disposable clone",
              comparison
                ? comparison.digest.slice(0, 8) +
                    " · " +
                    violations +
                    " violations detected"
                : "Local permission copy · Synthetic changes only",
              comparison
                ? `<p class="fail">Fail · Workflow permissions</p>${comparison.anchor.path} line ${comparison.anchor.line} · Restore explicit read access.<p class="fail">Fail · Protected release</p>required_approving_review_count = ${comparison.rules.required_approving_review_count} · Require independent review.${row("!", "Tests and inventory", "Insufficient evidence for the changed copy.")}`
                : button("clone", "Assess local copy"),
            ),
        ) + actions(follow + link("home", "Return to overview"));
      break;
    }
    case "reports":
    case "attest":
      content = results
        ? grid(
            card(
              run + " · Forgegentic",
              review ? "Decision recorded" : "Review required",
              actions(follow + link("findings", "View findings")),
            ) +
              card(
                page === "attest" ? "Signature record" : "Revision comparison",
                page === "attest"
                  ? state.export
                    ? "Local Ed25519 signature"
                    : "No signed export yet"
                  : "Compare with an isolated local copy.",
                page === "attest"
                  ? follow
                  : button("compare", "Compare revisions"),
              ),
          )
        : card(
            started ? "Collection incomplete" : "No assessments yet",
            "Complete collection and checks to see the report.",
            next,
          );
      break;
    case "help":
      content = card(
        "Local pilot",
        "Use Tab to move, Enter to select and Escape to close the mobile menu. Refresh to reopen your saved workspace.",
        actions(
          '<a href="/sources">Source library</a><a href="/invoice">Invoice review</a><a href="/catalogue">Catalogue</a>' +
            link("home", "Return to overview"),
        ),
      );
      break;
  }
  menu(false);
  const active = sections.includes(page)
    ? page
    : ["report", "compare"].includes(page)
      ? "reports"
      : "start";
  document.querySelector("nav").innerHTML = sections
    .map(
      (key, i) =>
        (i === 0
          ? "<div>Workspace</div>"
          : i === 6
            ? "<div>Administration</div>"
            : "") +
        `<button data-action="${key}" ${key === active ? 'aria-current="page"' : ""}><span aria-hidden="true">${"⌂▤▧▷◫◇⚙"[i]}</span>${labels[key]}</button>`,
    )
    .join("");
  el("role").textContent =
    page === "review" ? "Synthetic reviewer" : "Policy author";
  el("crumb").textContent = labels[page];
  el("view").innerHTML =
    `<div class="heading"><div><h1 tabindex="-1">${title}</h1><p>${description}</p></div>${toolbar}</div><div class="notice">Scoped repository sample · Synthetic review only · Local checks · No certification</div>${content}`;
  if (page === "start") {
    el("connection").disabled = started;
    if (started) el("connection").value = connection;
    el("connection").onchange = () => {
      el("files").innerHTML = el("connection").selectedIndex
        ? "Choose each file from the checkout or extracted archive." +
          snapshot.files
            .map(
              (f, i) =>
                `<label>${f.path}<input type="file" id="source${i}"></label>`,
            )
            .join("")
        : "";
    };
    el("revision").onchange = () => {
      const invalid = !!el("revision").selectedIndex;
      el("issue").textContent = invalid
        ? "Revision outside approved scope. Select the approved revision or obtain new approval."
        : "";
      el("submit").hidden = invalid;
    };
  }
  document.querySelector("h1").focus();
  scrollTo(0, 0);
}
async function perform(op) {
  if (op in labels) return render(op);
  if (op === "download") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(state.export)], { type: "application/json" }),
    );
    a.download = state.run + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
  }
  if (op === "collect") {
    const files = el("connection").selectedIndex ? {} : null;
    if (files)
      for (const [i, f] of state.snapshot.files.entries()) {
        const file = el("source" + i).files[0];
        if (
          !file ||
          file.size !== f.size ||
          file.name !== f.path.split("/").pop()
        )
          throw Error("Select the approved file for " + f.path);
        files[f.path] = await file.text();
      }
    await request(op, {
      connection: el("connection").value,
      commit: state.snapshot.commit,
      scope: state.scope,
      files,
    });
  } else if (op === "save")
    await request("review", {
      choice: el("choice").value,
      reason: el("reason").value,
    });
  else await request(op === "clone" ? "compare" : op);
  render(
    {
      view: "home",
      collect: "collection",
      pause: "collection",
      resume: "collection",
      check: "findings",
      save: "report",
      export: "report",
      clone: "compare",
    }[op],
  );
}
async function execute(action) {
  if (busy) return;
  busy = true;
  el("error").textContent = "";
  try {
    await perform(action);
  } catch (e) {
    const alert = el("issue") || el("error");
    alert.textContent = e.message + " ";
    if (!state)
      alert.innerHTML =
        "Unable to open this workspace. " + button("view", "Try again");
    (el("reason") || alert).focus();
  } finally {
    busy = false;
  }
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-action]");
  if (target) execute(target.dataset.action);
});
execute("view");
