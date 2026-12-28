const $ = (s) => document.querySelector(s);
const escapeText = (v) =>
  String(v ?? "").replace(/[<>&"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const key = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const button = (action, label, primary = false) =>
  `<button data-action="${action}" class="${primary ? "primary" : ""}">${label}</button>`;
const row = (label, value, tone = "") =>
  `<div class="line"><div>${escapeText(label)}</div><em class="${tone}">${escapeText(value)}</em></div>`;
const field = (id, label, value, type = "text") =>
  `<label>${label}<input id="${id}" type="${type}" value="${escapeText(value)}"></label>`;
const say = (message) => ($("[role=status]").textContent = message);
const get = (id) => $("#" + id).value.trim();
const titles = {
  new: "Compliance workspace",
  draft: "Invoice policy",
  policy: "Policy review",
  proof: "Evidence and scope",
  requested: "Evidence and scope",
  ready: "Ready to assess",
  pending: "Assessment results",
  compare: "Run assessment",
  decision: "Specialist decision",
  report: "Reports & comparison",
  migration: "Migration preview",
};
const roles = {
  policy: "Policy reviewer",
  proof: "Evidence reviewer",
  decision: "Qualified specialist",
  migration: "Workspace admin",
};
const labels = {
  PASS: "Pass",
  FAIL: "Fail",
  MANUAL_REVIEW: "Manual review",
  INSUFFICIENT_EVIDENCE: "Insufficient evidence",
};
const initial = {
  invoice: "INV-204",
  subject: "Account 42",
  amount: 1280,
  consentSubject: "Account 42",
  consent: true,
  note: "Receipt D-18 · INV-204 · Dock 3 · Signed 12 Dec 2026",
};
localStorage.invoiceWorkspace ||= crypto.randomUUID();
localStorage.invoiceKey ||= key();
let db,
  p,
  busy = false,
  screen,
  download;
const reviewKey = () =>
  localStorage["reviewer-" + localStorage.invoiceWorkspace];
async function api(op, data = {}, credential = localStorage.invoiceKey) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workspace: localStorage.invoiceWorkspace,
      key: credential,
      op,
      ...data,
    }),
  });
  const value = await res.json();
  if (value.error || value.locked || !res.ok)
    throw Error(
      value.error || "Access denied. Check your invitation in Project access.",
    );
  return value;
}
function update(value) {
  db = value;
  p = db.invoice;
}
async function change(action, data = {}, review = false, defer = false) {
  const credential = review && db.owner ? reviewKey() : localStorage.invoiceKey;
  if (!credential)
    throw Error(
      "Ask your invited reviewer to open the project. Reload after their review.",
    );
  update(
    await api("invoice", { version: p?.version, action, ...data }, credential),
  );
  if (credential !== localStorage.invoiceKey) update(await api("view"));
  if (defer) return;
  render();
}
function evidenceFields(e) {
  return (
    field("invoice", "Invoice ID", e.invoice) +
    field("subject", "Subject", e.subject) +
    field("amount", "Invoice amount", e.amount, "number") +
    field("consentSubject", "Consent subject", e.consentSubject) +
    '<label>Consent<select id="consent">' +
    [
      ["true", "Present"],
      ["false", "Refused"],
      ["", "Missing"],
    ]
      .map(
        ([value, name]) =>
          `<option value="${value}" ${String(e.consent ?? "") === value ? "selected" : ""}>${name}</option>`,
      )
      .join("") +
    "</select></label>" +
    field("note", "Delivery note", e.note)
  );
}
function readEvidence() {
  const v = Object.fromEntries(Object.keys(initial).map((k) => [k, get(k)]));
  v.amount = v.amount === "" ? null : Number(v.amount);
  v.consent = v.consent === "" ? null : v.consent === "true";
  if (p.evidence && Object.keys(v).every((k) => v[k] === p.evidence[k]))
    return p.evidence;
  return {
    ...v,
    ...(p.evidence?.consentValidUntil !== undefined
      ? { consentValidUntil: p.evidence.consentValidUntil }
      : {}),
  };
}
const money = (v) =>
  Number.isInteger(v)
    ? "£" + v.toLocaleString("en-GB")
    : "Missing or invalid amount";
function sampleSelector(e) {
  if (
    !db.owner ||
    !reviewKey() ||
    e.originalSha256 ||
    p.policy.revision !== 1 ||
    e.invoice !== initial.invoice ||
    e.subject !== initial.subject ||
    e.note !== initial.note
  )
    return "";
  const selected =
    e.consentValidUntil != null
      ? 4
      : e.consent == null
        ? 2
        : e.consentSubject !== e.subject
          ? 1
          : e.consent
            ? 0
            : 3;
  return (
    '<label>Evidence sample<select id="sample">' +
    [
      "Matching consent",
      "Other subject",
      "Missing consent",
      "Explicit refusal",
      "Expired consent",
    ]
      .map(
        (name, i) =>
          '<option value="' +
          i +
          '" ' +
          (selected === i ? "selected" : "") +
          ">" +
          name +
          "</option>",
      )
      .join("") +
    '</select></label><p id="sampleDescription">Changing the sample replaces the local test consent record.</p>'
  );
}
document.addEventListener("change", async (event) => {
  if (event.target.id !== "sample" || busy) return;
  const index = Number(event.target.value);
  busy = true;
  try {
    await change("upload", {
      evidence: {
        ...p.evidence,
        consentSubject: index === 1 ? "Account 67" : p.evidence.subject,
        consent: index === 2 ? null : index !== 3,
        consentValidUntil: index === 4 ? 1 : undefined,
      },
    });
    $("#sample").focus();
  } catch (error) {
    say(error.message);
  } finally {
    busy = false;
  }
});
// IDs belong to a policy and rule. Never pair a reused ID with a different case.
function compareCases(previous, current) {
  return current.flatMap((run) => {
    const prior = previous.find((r) =>
      r.project === run.project && r.policy.id === run.policy.id &&
      r.evidence.invoice === run.evidence.invoice &&
      r.evidence.subject === run.evidence.subject
    );
    return run.findings.map((finding) => {
      const kind = run.policy.ids.indexOf(finding.id);
      const before = prior?.policy.ids[kind] === finding.id
        ? prior.findings.find((f) => f.id === finding.id)
        : undefined;
      return { finding, kind, before };
    });
  });
}
function findings(run, previous) {
  const { policy, evidence: e } = run;
  return compareCases(previous ? [previous] : [], [run])
    .map(({ finding: { id, result, reason }, kind: i, before: prior }) => {
      const detail = [
        `Amount ${money(e.amount)} against ${money(policy.limit)}`,
        reason === "EXPIRED_EVIDENCE"
          ? "Consent · EXPIRED_EVIDENCE · Request replacement proof"
          : e.subject === e.consentSubject
            ? "Consent · " + e.subject
            : "Consent · No matching proof for " + e.subject,
        "Delivery note",
      ][i];
      return row(
        id + " · " + detail,
        (prior && prior.result !== result ? labels[prior.result] + " → " : "") +
          labels[result] +
          (!i && result === "FAIL" ? " · Limit exceeded" : ""),
        result === "FAIL" ? "bad" : result === "PASS" ? "" : "warn",
      );
    })
    .join("");
}
function report() {
  const original = p.history[0],
    latest = p.history.at(-1),
    n = p.history.length;
  return `<article><h2>Report R-${String(n).padStart(2, "0")} · Run 1 ${n > 1 ? "→ Run " + n : "· " + escapeText(latest.evidence.invoice)}</h2>
 <p>${n > 1 ? "Run 1 is historical. Its limit approval is stale." : "Three findings · " + (latest.decision ? "Specialist decision recorded." : "Review missing evidence.")}</p>
 ${findings(latest, n > 1 ? original : null)}
 <p>Specialist rationale · ${escapeText(latest.decision?.reason || "No decision")}</p>
 ${latest.findings[0].result === "FAIL" ? "<p>Request authorization for the excess before resubmission.</p>" : ""}
 ${n === 1 && p.stage === "report" ? button("revise", "Revise limit", true) : ""}
 ${n > 1 ? button("compare", "Compare runs", true) : ""}
 ${button("replay", "Replay originals") + button("checkAlteration", "Try altered input") + button("json", "Preview JSON") + button("text", "Preview text") + button("receipt", "CLI receipt")}</article>
 <section>${n > 1 ? "<h2>Report R-01 · Historical</h2>" + findings(original) : ""}<h2>Audit history</h2>${p.audit.map((a) => `<div>${new Date(a.time * 1000).toLocaleString()} · ${a.actor.slice(0, 8)} · ${escapeText(a.action)} · Revision ${a.revision}</div>`).join("")}
 <details><summary>Approved inputs and digests</summary><pre>${escapeText(JSON.stringify(p.history, null, 2))}</pre></details>
 <small>Redacted exports omit source notes and rationale. Replay requires authorized originals.</small></section>`;
}
function content() {
  const e = p?.evidence ?? initial,
    policy = p?.policy,
    ids = policy?.ids;
  const rules = () =>
    row(ids[1] + " · Consent", "Present and same subject") +
    row(ids[2] + " · Delivery note", "Specialist review", "warn");
  const scope = () =>
    "<section><h2>Read-only scope</h2><p>" +
    escapeText(policy.id) +
    " · " +
    escapeText(e.invoice) +
    " · " +
    escapeText(e.subject) +
    "</p>" +
    row(ids[0] + " · Submitted amount", "≤ " + money(policy.limit)) +
    rules() +
    "<p>Approval confirms the evidence mapping. Gaps remain visible in the results.</p></section>";
  const receipt = () =>
    "<section><h2>Delivery note · " +
    escapeText(ids[2]) +
    "</h2><p>Confirm the receipt names the invoice and records delivery at the agreed location.</p>" +
    escapeText(e.note || "Missing") +
    "</section>";
  switch (screen) {
    case "new":
      if (p)
        return (
          "<article><h2>" +
          escapeText(p.name) +
          "</h2>" +
          button("home", "Continue project", true) +
          button("another", "New project") +
          "</article>"
        );
      return (
        "<article><h2>" +
        (p ? "Start another project" : "Create your first project") +
        "</h2><p>Start with a local policy. Invite a second person to approve it before checking records.</p>" +
        field("projectName", "Project name", "December invoices") +
        button("create", "Create project", true) +
        "</article><section><h2>Moving from an earlier version?</h2>Preview changes to CLI and Studio data before importing.<br>" +
        button("migration", "Review migration") +
        "</section>"
      );
    case "draft":
      return (
        "<article><h2>Invoice submission</h2><p>Review the starting rules and replace the example invoice with your own records.</p>" +
        field("policyId", "Policy ID", policy.id || "INV-24") +
        field("limit", "Amount ceiling in pounds", policy.limit, "number") +
        rules() +
        "<details><summary>Control IDs and invoice evidence</summary>" +
        ids
          .map((id, i) =>
            field(
              "id" + i,
              ["Amount", "Consent", "Delivery note"][i] + " control ID",
              id,
            ),
          )
          .join("") +
        evidenceFields(e) +
        "</details>" +
        button("submit", "Invite reviewer", true) +
        "</article><section><h2>Invite a policy reviewer</h2><p>Authors cannot approve their own submissions.</p>" +
        button("deny", "Try self-approval") +
        "<small>Local walkthrough uses a separate test reviewer on this device. For another person, use " +
        button("independent", "Invite on another device profile") +
        "</small></section>"
      );
    case "policy":
      return (
        "<article><h2>Independent review requested</h2><p>Review the imported source, control rules and scope for submitted invoices. " +
        (policy.revision > 1
          ? "Previous approval is stale. Review the new limit."
          : "The owner cannot approve this draft.") +
        "</p>" +
        row(ids[0] + " · Invoice amount", "At most " + money(policy.limit)) +
        rules() +
        field(
          "reviewReason",
          "Review reason",
          "Rules match the approved invoice procedure.",
        ) +
        button("approve", "Approve policy", true) +
        button("return", "Return for changes") +
        "</article><section><h2>Independent reviewer</h2><p>Separate local test identity required. Review " +
        escapeText(policy.id) +
        " for " +
        escapeText(e.invoice) +
        " · " +
        escapeText(e.subject) +
        ".</p></section>"
      );
    case "proof":
    case "requested":
      return (
        "<article><h2>Evidence · " +
        escapeText(e.invoice) +
        "</h2><p>Subject " +
        escapeText(e.subject) +
        "</p>" +
        (e.originalSha256 ? row("CLI upload", e.originalSha256) : "") +
        row("Invoice amount", money(e.amount)) +
        (screen === "proof" ? sampleSelector(e) : "") +
        row(
          "Consent marker",
          screen === "requested"
            ? "Proof requested"
            : e.consent == null
              ? "Missing"
              : (e.consent ? "Present" : "Refused") + " · " + e.consentSubject,
        ) +
        row("Delivery note", e.note || "Missing") +
        (screen === "requested"
          ? field("proof", "Matching consent subject", e.subject) +
            button("receive", "Receive matching proof", true)
          : button("evidence", "Approve evidence", true) +
            button("request", "Request proof")) +
        "</article>" +
        scope()
      );
    case "ready":
    case "pending":
    case "compare":
      return (
        "<article><h2>" +
        escapeText(e.invoice) +
        " · Revision " +
        policy.revision +
        "</h2><p>Policy and evidence approved · " +
        p.approvals.evidence.digest.slice(0, 12) +
        "</p>" +
        (screen === "ready"
          ? button("run", "Run assessment", true)
          : screen === "pending"
            ? findings(p) +
              (p.findings[1].result === "INSUFFICIENT_EVIDENCE"
                ? p.proofRequested
                  ? "<p>Evidence requested · Open</p>"
                  : button("requestProof", "Request matching proof")
                : "") +
              button("decision", "Review delivery note", true)
            : findings(p.history.at(-1)) +
              button("compare", "Compare runs", true)) +
        "</article>" +
        (screen === "ready" ? scope() : receipt())
      );
    case "decision":
      return (
        "<article><h2>Findings</h2>" +
        findings(p) +
        "</article><section><h2>" +
        escapeText(ids[2] + " · " + e.invoice) +
        "</h2><p>Does the receipt identify this invoice and the agreed delivery location?</p><section>" +
        escapeText(e.note) +
        '</section><label>Decision<select id="decision"><option value="PASS">Pass</option><option value="FAIL">Fail</option></select></label><label>Rationale<textarea id="reason">' +
        (e.note === initial.note
          ? "Signed receipt D-18 confirms delivery of INV-204 at Dock 3."
          : "") +
        "</textarea></label>" +
        button("decide", "Record decision", true) +
        button("home", "Leave pending") +
        "</section>"
      );
    case "report":
      return report();
    case "migration":
      return migration();
  }
}
function projects() {
  const index = JSON.parse(localStorage.invoiceIndex || "{}");
  if (p) {
    index[localStorage.invoiceWorkspace] = p.name;
    localStorage.invoiceIndex = JSON.stringify(index);
  }
  const options = Object.entries(index)
    .map(
      ([id, name]) =>
        '<option value="' +
        escapeText(id) +
        '">' +
        escapeText(name) +
        " · " +
        escapeText(id.slice(0, 8)) +
        "</option>",
    )
    .join("");
  return (
    "<details><summary>Project access</summary>" +
    (options
      ? '<label>Saved projects<select id="saved">' +
        options +
        "</select></label>" +
        button("open", "Open project")
      : "") +
    (p ? button("another", "New project") : "") +
    field("invitation", "Reviewer invitation", "") +
    button("joinProject", "Join review") +
    (p
      ? "<p>Workspace · " +
        escapeText(localStorage.invoiceWorkspace) +
        "</p><details><summary>Private CLI access key</summary>Keep this key private. It grants access to this profile.<pre>" +
        escapeText(localStorage.invoiceKey) +
        "</pre></details>"
      : "") +
    (p && db.owner && p.expires != null
      ? button("renew", "Renew reviewer for 24 hours") +
        button("revoke", "Revoke reviewer access")
      : "") +
    "</details>"
  );
}
function recoveredProjects() {
  if (!db.archive?.restored) return "";
  const history = db.projects.filter(project => project.recoveredFrom);
  return '<article><h2>Restored projects</h2><p>Owner only · Read-only history. Open a project to inspect its revisions and findings.</p>' +
    history.map(project => {
      const section = (label, items) => items.map((item, i) =>
        '<details><summary>' + label + ' ' + (i + 1) + '</summary><pre>' +
        escapeText(JSON.stringify(item, null, 2)) + '</pre></details>').join("");
      return '<details><summary>' + escapeText(project.recoveredFrom) + ' · ' +
        escapeText(project.name) + '</summary>' +
        row("Revisions", project.policies.length) + row("Historical runs", project.runs.length) +
        section("Policy revision", project.policies) + section("Historical run", project.runs) +
        section("Evidence", [project.evidence, ...(Array.isArray(project.archive) ? project.archive : [])].filter(Boolean)) +
        '</details>';
    }).join("") + '</article>';
}
function stats() {
  const counts = [
    [
      "Projects",
      Object.keys(JSON.parse(localStorage.invoiceIndex || "{}")).length + db.projects.filter(project => project.recoveredFrom).length,
      "Local workspace",
    ],
    ["Reports", p?.history.length || 0, "Completed runs"],
    [
      "Reviews",
      ["policy", "proof", "pending"].includes(p?.stage) ? 1 : 0,
      "Waiting for a decision",
    ],
  ];
  return (
    '<div class="stats">' +
    counts
      .map(
        ([label, count, description]) =>
          "<section><small>" +
          label +
          "</small><b>" +
          count +
          "</b>" +
          description +
          "</section>",
      )
      .join("") +
    "</div>"
  );
}
function menu(open) {
  $("aside").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", String(open));
  if (open) $("nav button").focus();
}
$("#menu").onclick = () => menu(!$("aside").classList.contains("open"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("aside").classList.contains("open")) {
    menu(false);
    $("#menu").focus();
  }
});
function render(target = p?.stage || "new") {
  screen = target;
  $("nav").innerHTML =
    button("overview", "Overview") +
    button("home", "Current task") +
    button("reports", "Reports & comparison") +
    button("migration", "Migration");
  $("nav").children[
    target === "migration"
      ? 3
      : target === "report"
        ? 2
        : target === "new"
          ? 0
          : 1
  ].setAttribute("aria-current", "page");
  $("#name").textContent =
    "Workspace / " +
    (target === "migration"
      ? "Migration"
      : !p || target === "new"
        ? "Overview"
        : p.id.slice(0, 8));
  $("#role").textContent = roles[target] || "Project owner";
  $("#step").textContent =
    target === "migration"
      ? "Legacy workspaces"
      : target === "new"
        ? "Local checks only · No certification"
        : "Invoice submission   /   Revision " +
          (target === "report" ? p.history.length : p.policy.revision);
  $("h1").textContent = titles[target];
  $("#content").innerHTML =
    (target === "new" ? stats() : "") +
    '<div class="grid">' +
    content() +
    "</div>" +
    (["new", "migration"].includes(target) ? recoveredProjects() : "") +
    projects();
  $("#workspace").textContent = p?.name || "My workspace";
  menu(false);
  $("#output").replaceChildren();
  say("");
  $("h1").focus();
  window.scrollTo(0, 0);
}
function migration() {
  const a = db.archive;
  return (
    "<article><h2>" +
    (a?.active
      ? "Migration verified"
      : a?.restored ? "Originals restored" : a
        ? "Dry run · Backup ready"
        : "Dry run · Choose original files") +
    "</h2><p>Schema 2 · Originals kept separately. Reviewed history stays read-only.</p>" +
    (a
      ? a.files
          .map(
            (f) =>
              row(f.name, f.digest) +
              f.projects
                .map((project) =>
                  row(
                    project.id,
                    project.revisions +
                      " revisions · " +
                      project.runs +
                      " runs",
                  ),
                )
                .join("") +
              button("download-" + f.name, "Download original " + f.name),
          )
          .join("") +
        (a.conflicts?.length && !a.separate
          ? "<h2>Identity conflict</h2><p>" +
            escapeText(a.conflicts.join(", ")) +
            " appears in both workspaces. Preserve each original under its source prefix.</p>" +
            button("separate", "Keep projects separate", true)
          : a.active
            ? button("restore", "Restore backup", true)
            : button("migrate", "Migrate copies", true))
      : '<label>CLI · project.json<input type="file" id="cli"></label><label>Studio · workspace.json<input type="file" id="studio"></label>' +
        button("backup", "Preview files", true)) +
    button("home", "Back to workspace") +
    "</article>"
  );
}
async function act(action) {
  switch (action) {
    case "download-cli":
    case "download-studio": {
      const file = db.archive.files.find(
        (f) => "download-" + f.name === action,
      );
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(file.raw),
      );
      if (
        Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("") !== file.digest
      )
        throw Error("Backup integrity check failed.");
      const link = document.createElement("a");
      if (download) URL.revokeObjectURL(download);
      link.href = download = URL.createObjectURL(
        new Blob([file.raw], { type: "application/json" }),
      );
      link.download = file.name === "cli" ? "project.json" : "workspace.json";
      link.click();
      return;
    }
    case "renew":
    case "revoke":
      await change(action);
      return say(
        action === "renew"
          ? "Reviewer access renewed for 24 hours."
          : "Reviewer access revoked.",
      );
    case "another":
    case "open":
    case "joinProject": {
      const [space, invite] =
        action === "joinProject"
          ? get("invitation").split(":")
          : [action === "open" ? get("saved") : crypto.randomUUID()];
      if (!space || (action === "joinProject" && !invite))
        throw Error("Enter a complete invitation.");
      const credential = localStorage["key-" + space] || key();
      const next = await api(
        action === "joinProject" ? "join" : "view",
        {
          workspace: space,
          invite,
        },
        credential,
      );
      localStorage["key-" + localStorage.invoiceWorkspace] =
        localStorage.invoiceKey;
      localStorage.invoiceKey = credential;
      localStorage.invoiceWorkspace = space;
      update(next);
      return render();
    }
    case "overview":
      return render("new");
    case "home":
      update(await api("view"));
      return render();
    case "reports":
      return p?.history.length
        ? render("report")
        : say(
            "No completed reports yet. Run assessment and resolve open findings first.",
          );
    case "migration":
    case "decision":
      return render(action);
    case "separate":
    case "backup":
    case "restore":
    case "migrate": {
      const files = [];
      for (const id of ["cli", "studio"]) {
        const file = $("#" + id)?.files[0];
        if (file)
          files.push({
            name: id,
            raw: new TextDecoder("utf-8", {
              fatal: true,
              ignoreBOM: true,
            }).decode(await file.arrayBuffer()),
          });
      }
      update(await api("archive", { action, files }));
      render("migration");
      if (action === "restore")
        say("Backup restored. Original files remain unchanged.");
      return;
    }
    case "create":
      if (!get("projectName")) return say("Enter a project name to continue.");
      return change("create", { name: get("projectName") });
    case "deny":
      return change("approve");
    case "submit":
    case "independent": {
      const data = {
        policyId: get("policyId"),
        limit: Number(get("limit")),
        ids: [0, 1, 2].map((i) => get("id" + i)),
        evidence: readEvidence(),
      };
      if (db.hasReviewer && action === "independent")
        throw Error(
          "This workspace already has a reviewer. Use the existing invitation.",
        );
      await change("submit", data, false, true);
      if (!db.hasReviewer) {
        const { invite } = await api("invite");
        if (action === "independent") {
          render();
          return say(
            "Open Project access in another browser profile and enter this invitation: " +
              localStorage.invoiceWorkspace +
              ":" +
              invite,
          );
        }
        const credential = key();
        await api("join", { invite }, credential);
        localStorage["reviewer-" + localStorage.invoiceWorkspace] = credential;
        update(await api("view"));
      }
      render();
      return;
    }
    case "approve":
    case "return":
    case "request":
    case "evidence":
      await change(
        action,
        action === "approve" ? { reason: get("reviewReason") } : {},
        true,
      );
      if (action === "return")
        say("Draft returned. Check the limit and submit again.");
      if (action === "request")
        say(
          "Insufficient evidence. Assessment blocked until matching proof arrives.",
        );
      return;
    case "receive":
      return change("upload", {
        evidence: {
          ...p.evidence,
          original: undefined,
          originalSha256: undefined,
          consent: true,
          consentSubject: get("proof"),
        },
      });
    case "decide":
      return change(
        action,
        { result: get("decision"), reason: get("reason") },
        true,
      );
    case "compare": {
      const first = p.history[0],
        last = p.history.at(-1);
      $("#output").innerHTML = compareCases([first], [last])
        .map(({ finding: f, kind: i, before }) => {
          return row(
            ["Amount", "Consent", "Delivery note"][i] +
              (!before
                ? " new"
                : before.result === f.result
                  ? " unchanged"
                  : " changed from " +
                    labels[before.result] +
                    " to " +
                    labels[f.result]),
            labels[f.result],
          );
        })
        .join("");
      $("#output").scrollIntoView({ block: "nearest" });
      return;
    }
    case "json":
    case "text":
    case "receipt":
    case "replay": {
      const { report: r } = await api("invoice", {
        version: p.version,
        action: action === "replay" ? "replay" : "export",
      });
      if (action === "replay")
        return say(
          "Canonical findings match · Run 1 · Approved evidence and recorded decision reused.",
        );
      if (action === "receipt")
        return say(
          "CLI report · " +
            r.project +
            " · Run " +
            r.run +
            " · " +
            r.invoice +
            " · " +
            r.digest,
        );
      const value =
        action === "json"
          ? JSON.stringify(r, null, 2)
          : Object.entries(r)
              .map(
                ([k, v]) =>
                  k + " · " + (typeof v === "object" ? JSON.stringify(v) : v),
              )
              .join("\n");
      const link = document.createElement("a"),
        preview = document.createElement("pre");
      preview.textContent = value;
      if (download) URL.revokeObjectURL(download);
      link.href = download = URL.createObjectURL(
        new Blob([value], { type: "text/plain" }),
      );
      link.download =
        "assessment-" + r.run + (action === "json" ? ".json" : ".txt");
      link.textContent = "Download report";
      $("#output").replaceChildren(link, preview);
      say(
        "Redacted " +
          (action === "json" ? "JSON" : "text") +
          " · Preview ready",
      );
      link.focus();
      return;
    }
    default:
      return change(action);
  }
}
document.addEventListener("click", async (event) => {
  const action = event.target.dataset.action;
  if (!action || busy) return;
  menu(false);
  busy = true;
  try {
    await act(action);
  } catch (error) {
    say(error.message);
    if ($("#reason")) $("#reason").focus();
    $('[role="status"]').scrollIntoView({ block: "nearest" });
  } finally {
    busy = false;
  }
});
act("home").catch((error) => {
  say(error.message);
  $("#content").innerHTML = button("home", "Try again");
});
