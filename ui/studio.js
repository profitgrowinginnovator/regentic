const $ = (id) => document.getElementById(id),
  view = $("view"),
  side = $("side"),
  menu = $("menu");
const esc = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const key = () =>
  (localStorage.studioKey ||= Array.from(
    crypto.getRandomValues(new Uint8Array(32)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join(""));
let db,
  project = 0,
  index = 0,
  run = 0,
  row = 0,
  idea = 0,
  page = "welcome",
  edit = null,
  mode = "Upload file",
  busy = false;
const labels = {
  welcome: "First launch",
  overview: "Overview",
  projects: "Projects",
  library: "Regulations & policies",
  assess: "New assessment",
  reports: "Reports & comparison",
  attest: "Attestations",
  settings: "Settings & help",
  editor: "Author policy",
  import: "Add regulation or policy",
  review: "Review controls",
  versions: "Revision history",
  evidence: "Evidence & scope",
  results: "Assessment results",
  finding: "Finding details",
  remediation: "Remediation proposal",
  create: "Create project",
  access: "Workspace access",
};
const statuses = {
  PASS: ["Pass", "pass"],
  FAIL: ["Fail", "fail"],
  INSUFFICIENT_EVIDENCE: ["Insufficient evidence", "warn"],
  MANUAL_REVIEW: ["Manual review", "blue"],
  BLOCKED: ["Blocked", "fail"],
  NOT_APPLICABLE: ["Not applicable", ""],
};
let actions = [];
function b(label, action, cls = "") {
  return (
    '<button type="button" class="' +
    cls +
    '" data-action="' +
    (actions.push(action) - 1) +
    '">' +
    esc(label) +
    "</button>"
  );
}
const primary = (l, a) => b(l, a, "primary"),
  link = (l, a) => b(l, a, "link");
const panel = (t, s, c) =>
  '<section class="panel"><h2>' +
  t +
  '</h2><p class="sub">' +
  s +
  "</p>" +
  c +
  "</section>";
const grid = (c, ...parts) =>
  '<div class="grid ' + c + '">' + parts.join("") + "</div>";
const list = (i, t, s, a = "") =>
  '<div class="listrow"><div class="glyph">' +
  i +
  '</div><div class="grow"><b>' +
  t +
  '</b><div class="tiny muted">' +
  s +
  "</div></div>" +
  a +
  "</div>";
const metric = (l, n, s = "", c = "") =>
  '<div class="panel"><div class="metriclabel">' +
  l +
  '</div><div class="metric ' +
  c +
  '">' +
  n +
  '</div><div class="metricnote">' +
  s +
  "</div></div>";
const pill = (s, c = "approved") =>
  '<span class="pill ' + c + '">' + esc(s) + "</span>";
const kv = (o) =>
  '<dl class="kv">' +
  Object.entries(o)
    .map(([k, v]) => "<dt>" + k + "</dt><dd>" + esc(v) + "</dd>")
    .join("") +
  "</dl>";
const details = (name, v) =>
  "<details><summary>" + name + "</summary><pre>" + esc(v) + "</pre></details>";
const table = (t, heads, rows, filters = "") =>
  '<section class="panel flush section"><div class="pheader"><h2>' +
  t +
  "</h2></div>" +
  filters +
  '<div class="tablewrap" tabindex="0" aria-label="' +
  t +
  '"><table><thead><tr>' +
  heads.map((x) => "<th>" + x + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>")
    .join("") +
  '</tbody></table></div><div class="foot" id="empty" ' +
  (rows.length ? "hidden" : "") +
  ">No matching records. Check your filters or add a record.</div></section>";
const dateInput = (l, id, value = "") =>
  '<label class="field"><span>' +
  l +
  '</span><input type="date" id="' +
  id +
  '" value="' +
  esc(value) +
  '"></label>';
const input = (l, id, v = "", long = false) =>
  '<label class="field"><span>' +
  l +
  "</span>" +
  (long
    ? '<textarea id="' + id + '">' + esc(v) + "</textarea>"
    : '<input id="' + id + '" value="' + esc(v) + '">') +
  "</label>";
const select = (l, id, options, n = 0) =>
  '<label class="field"><span>' +
  l +
  '</span><select aria-label="' +
  esc(l) +
  '" id="' +
  id +
  '">' +
  options
    .map(
      (x, i) =>
        "<option " + (i === n ? "selected" : "") + ">" + esc(x) + "</option>",
    )
    .join("") +
  "</select></label>";
const check = (id, l) =>
  '<label class="check"><input type="checkbox" id="' +
  id +
  '"><span>' +
  l +
  "</span></label>";
const buttons = (...items) =>
  '<div class="actions">' + items.join("") + "</div>";
const choice = (t, s) =>
  '<label class="choice selected"><input type="radio" checked><span><b>' +
  t +
  "</b><br>" +
  s +
  "</span></label>";
const steps = (n) =>
  '<div class="steps">' +
  ["Project & policy", "Evidence & snapshot", "Confirm & run"]
    .map(
      (x, i) =>
        '<div class="step ' +
        (i === n ? "current" : i < n ? "done" : "") +
        '"><em>' +
        (i < n ? "✓" : i + 1) +
        "</em>" +
        x +
        "</div>",
    )
    .join("") +
  "</div>";
function message(s) {
  $("feedback").textContent = s;
  if (s) $("feedback").focus();
}
const workspace = () => (localStorage.workspace ||= crypto.randomUUID());
async function api(op, data = {}) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      op,
      workspace: workspace(),
      key: key(),
      project,
      index,
      ...data,
    }),
  });
  const value = await res.json();
  if (value.error) throw Error(value.error);
  return value;
}
async function load(op = "view", data = {}, next = "overview") {
  db = await api(op, data);
  project = db.selected || 0;
  const p = db.projects?.[project];
  index = Math.max(0, (p?.policies.length || 1) - 1);
  run = Math.max(0, (p?.runs.length || 1) - 1);
  idea = Math.max(0, (db.proposals?.length || 1) - 1);
  render(db.locked ? "access" : next);
}
const mobile = matchMedia("(max-width:700px)");
let navigation = "";
function syncMenu(open) {
  $("nav").innerHTML = mobile.matches && !open ? "" : navigation;
  side.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute(
    "aria-label",
    open ? "Close navigation" : "Open navigation",
  );
  view.inert = open;
}
mobile.addEventListener("change", () => syncMenu(false));
function toggle(open) {
  syncMenu(open);

  if (open) side.querySelector("button")?.focus();
  else menu.focus();
}
menu.onclick = () => toggle(!side.classList.contains("open"));
document.onkeydown = (e) => {
  if (e.key === "Escape" && side.classList.contains("open")) toggle(false);
};
$("account").onclick = () => render(db?.locked ? "access" : "settings");
document.onclick = async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn || busy) return;
  busy = true;
  message("");
  try {
    let f = actions[btn.dataset.action];
    await (typeof f === "string" ? render(f) : f());
  } catch (err) {
    message(
      err instanceof TypeError
        ? "Connection lost. Check that Studio is running and try again."
        : err.message,
    );
  } finally {
    busy = false;
  }
};
function download(name, body, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const count = (r, k) => r?.rows.filter((x) => x.verdict === k).length ?? 0;
const observed = (x) => {
  if (x.verdict === "MANUAL_REVIEW") return "Awaiting review";
  const o = x.observed;
  return o.created
    ? o.deleted
      ? (Date.parse(o.deleted) - Date.parse(o.created)) / 86400000 +
        " days" +
        (x.basis.includes("expired") ? " · Expired" : "")
      : "No record"
    : !o.approval
      ? "No approval record"
      : o.approval.release_id !== o.release_id
        ? "Different release"
        : "Approved before release";
};
const expected = (x) =>
  x.verdict === "MANUAL_REVIEW"
    ? "Manual check"
    : x.binding.expected.days
      ? x.binding.expected.days + " days"
      : "Prior human approval";
function render(target) {
  if (!db) return;
  actions = [];
  message("");
  side.classList.remove("open");
  menu.setAttribute("aria-expanded", false);
  const { projects = [], owner, locked } = db,
    p = projects[project],
    demo = p?.demo,
    policies = p?.policies || [],
    runs = p?.runs || [],
    active = policies.findLast((v) => v.status === "Approved"),
    pending = policies.filter((v) => v.status === "Pending review"),
    v = policies[index],
    latest = runs.at(-1),
    r = runs[run],
    x = r?.rows[row],
    proposal = db.proposals?.[idea];
  page = locked ? "access" : target;
  if (
    !p &&
    !["welcome", "settings", "access", "create", "projects", "attest"].includes(
      page,
    )
  )
    page = "welcome";
  if (!r && ["results", "finding"].includes(page)) page = "assess";
  if (!v && ["review", "versions"].includes(page)) page = "library";
  if (page === "assess" && r) run = runs.length - 1;
  const group =
    {
      welcome: "overview",
      create: "projects",
      editor: "library",
      review: "library",
      import: "library",
      versions: "library",
      results: "assess",
      finding: "assess",
      evidence: "assess",
      remediation: "reports",
    }[page] || page;
  const nav = (id, icon) =>
    '<button class="nav ' +
    (group === id ? "active" : "") +
    '" data-action="' +
    (actions.push(id) - 1) +
    '"><span aria-hidden="true" class="navicon">' +
    icon +
    "</span>" +
    esc(labels[id]) +
    "</button>";
  navigation = locked
    ? ""
    : '<div class="nav-label">Workspace</div>' +
      ["overview", "projects", "library", "assess", "reports", "attest"]
        .map((id, i) => nav(id, "⌂▤▧▷▥◇"[i]))
        .join("") +
      '<div class="nav-label">Administration</div>' +
      nav("settings", "⚙");
  syncMenu(false);
  $("crumb").innerHTML = "Workspace / <b>" + esc(labels[page]) + "</b>";
  $("account").textContent = db.role || "Account";
  document.querySelector(".avatar").textContent = owner ? "AM" : "RV";
  const head = (t, s, ...a) =>
    '<div class="head"><div><h1 tabindex="-1">' +
    esc(t) +
    '</h1><p class="sub">' +
    esc(s) +
    "</p></div>" +
    buttons(...a) +
    "</div>" +
    (demo && !["welcome", "create", "settings"].includes(page)
      ? '<div class="notice">Synthetic data only · Local checks · No certification</div>'
      : "");
  const tryDemo = () => load("demo");
  const choose = (i, next) => {
    project = i;
    index = Math.max(0, projects[i].policies.length - 1);
    run = Math.max(0, projects[i].runs.length - 1);
    render(next);
  };
  const review = (i) => {
    index = i;
    render("review");
  };
  const results = (i) => {
    run = i;
    render("results");
  };
  const author = () => {
    edit = null;
    render("editor");
  };
  const add = () => {
    mode = "Upload file";
    render("import");
  };
  const queue =
    projects
      .map((a, i) =>
        a.evidence?.status === "Pending review"
          ? list(
              "!",
              esc(a.name),
              "Evidence awaiting review",
              link("Review evidence", () => choose(i, "evidence")),
            )
          : "",
      )
      .join("") +
    projects
      .flatMap((item, i) =>
        item.policies.map((a, j) =>
          a.status === "Pending review"
            ? list(
                "!",
                esc(a.title),
                esc(item.name) + " · v" + a.revision,
                link("Review", () => {
                  project = i;
                  review(j);
                }),
              )
            : "",
        ),
      )
      .join("") +
    (db.proposals || [])
      .map((a, i) =>
        a.status === "Pending review"
          ? list(
              "!",
              "Remediation proposal",
              esc(a.finding.case),
              link("Review", () => {
                idea = i;
                render("remediation");
              }),
            )
          : "",
      )
      .join("");
  const runStatus = (a) =>
    a.revision !== active?.revision
      ? demo
        ? "Historical · Retention stale"
        : "Historical · Policy changed"
      : !demo && a.snapshot !== p.evidence?.digest
        ? "Historical · Evidence changed"
        : "Completed";
  const history = () =>
    table(
      "Assessment history",
      ["Policy", "Evaluation", "Status", "Action"],
      runs.map((a, i) => [
        esc(a.title) + " v" + a.revision,
        timeLabel(a.at),
        runStatus(a),
        link("Open assessment", () => results(i)),
      ]),
    );
  const profile = active
    ? esc(active.title) + " · v" + active.revision
    : "Awaiting approval";
  const scope = () =>
    kv({
      Project: p.name,
      Policy: profile,
      Controls: active.controls.length,
      "Evidence cases":
        p.snapshot.retention.length + p.snapshot.approvals.length,
      "Evaluation clock": timeLabel(p.snapshot.evaluation_at),
    });
  const access = () =>
    input("Invitation or saved access key", "invite") +
    primary("Sign in", async () => {
      const [space, invite] = $("invite").value.trim().split(":");
      if (!invite) throw Error("Enter the complete invitation or saved key.");
      const res = await api("join", { invite, workspace: space });
      if (res.locked) {
        const saved = await api("view", { key: invite, workspace: space });
        if (saved.locked)
          throw Error(
            "Invalid or used invitation. Ask the workspace owner for another.",
          );
        localStorage.studioKey = invite;
      }
      localStorage.workspace = space;
      await load();
    });
  let html = "";
  switch (page) {
    case "access":
      html =
        head(
          "Workspace access",
          "Use an invitation in a separate browser profile or restore your access key.",
        ) +
        panel(
          "Sign in",
          "Ask the owner to create an invitation in Settings & help.",
          access(),
        );
      break;
    case "welcome":
      html =
        head(
          "Welcome to Regentic",
          "Evaluate software against approved policies, standards and regulations.",
        ) +
        grid(
          "g2",
          panel(
            "Try the demo",
            "Explore a harmless synthetic project using the actual product workflow.",
            '<div class="glyph big">▷</div><p>See evidence, policy revisions and assessment findings before adding your own project.</p><p class="sub">Seven synthetic records. Local checks only.</p>' +
              primary("Try demo", tryDemo),
          ),
          panel(
            "Create your first project",
            "Assess an authorised local software snapshot.",
            '<div class="glyph big">＋</div><p>Start with an internal policy or an authorised source, approve its controls and select evidence.</p><p class="sub">No production access is required.</p>' +
              primary("Create project", "create"),
          ),
        ) +
        grid(
          "section",
          panel(
            "How it works",
            "A guided workflow from requirements to findings.",
            list(
              1,
              "Import or write a policy",
              "Keep the full source and exact revision.",
            ) +
              list(
                2,
                "Review requirements",
                "An independent reviewer approves the exact controls.",
              ) +
              list(
                3,
                "Run an assessment",
                "Use an authorised read-only snapshot and selected evidence.",
              ) +
              list(
                4,
                "Review findings and export",
                "Inspect outcomes, request evidence or propose remediation.",
              ),
          ),
        );
      html += grid(
        "section",
        panel(
          "Join a workspace",
          "Use a separate browser profile for independent review.",
          access(),
        ),
      );
      break;
    case "overview":
      html =
        head(
          "Compliance workspace",
          "Understand what has been assessed, what needs attention and what to do next.",
          b("Add regulation or policy", add),
          primary("New assessment", "assess"),
        ) +
        grid(
          "g4",
          metric("Projects", projects.length, esc(p.name)),
          metric(
            "Approved policy revisions",
            policies.filter((a) => a.status === "Approved").length,
            pending.length + " awaiting review",
          ),
          metric(
            "Confirmed failures",
            latest ? count(latest, "FAIL") : "—",
            "Latest assessment",
          ),
          metric(
            "Missing evidence",
            latest ? count(latest, "INSUFFICIENT_EVIDENCE") : "—",
            "Needs evidence",
          ),
        ) +
        grid(
          "split section",
          panel(
            "Latest assessment",
            latest
              ? esc(latest.title) +
                  " v" +
                  latest.revision +
                  " · " +
                  latest.rows.length +
                  " results"
              : "No assessments yet",
            latest
              ? pill(runStatus(latest)) +
                  '<div class="progress">' +
                  ["PASS", "FAIL", "INSUFFICIENT_EVIDENCE", "MANUAL_REVIEW"]
                    .map(
                      (k, i) =>
                        '<span class="' +
                        ["passbar", "failbar", "warnbar", "warnbar"][i] +
                        '"></span>',
                    )
                    .join("") +
                  "</div><p>" +
                  count(latest, "PASS") +
                  " passed · " +
                  count(latest, "FAIL") +
                  " failed · " +
                  count(latest, "INSUFFICIENT_EVIDENCE") +
                  " insufficient evidence</p>" +
                  link("Open assessment", () => results(runs.length - 1))
              : primary(
                  active ? "Start assessment" : "Add policy",
                  active ? "assess" : add,
                ),
          ),
          panel(
            "Needs attention",
            "Independent review queue",
            (queue || "No pending decisions.") +
              (db.requests || [])
                .filter((a) => a.project === project)
                .map((a) =>
                  list(
                    "?",
                    esc(a.request.case),
                    esc(a.request.required),
                    link("Open run", () => results(a.run)),
                  ),
                )
                .join(""),
          ),
        ) +
        grid(
          "g2 section",
          panel(
            "Current project",
            esc(p.name),
            list(
              "▤",
              demo
                ? "Read-only snapshot"
                : esc(p.evidence?.status || "No snapshot"),
              demo
                ? p.snapshot.retention.length +
                    p.snapshot.approvals.length +
                    " synthetic cases"
                : esc(p.evidence?.category || "Connect approved evidence"),
              link("Projects", "projects"),
            ),
          ),
          panel(
            "Policy library",
            profile,
            buttons(
              link("View policies", "library"),
              v ? link("Revision history", "versions") : "",
            ),
          ),
        );
      break;
    case "projects":
      html =
        head(
          "Projects",
          "Manage the software, snapshots and evidence you assess.",
          ...(owner
            ? [b("Try demo", tryDemo), primary("Create project", "create")]
            : []),
        ) +
        table(
          "Your projects",
          ["Project", "Snapshot", "Assessments", "Action"],
          projects.map((a, i) => [
            esc(a.name),
            a.demo
              ? "Synthetic · read-only"
              : esc(a.evidence?.status || "No snapshot"),
            a.runs.length,
            link("Open project", () => choose(i, "overview")),
          ]),
        ) +
        (p ? history() : "");
      break;
    case "create":
      html =
        head(
          "Create project",
          "Start a local workspace for authorised requirements.",
        ) +
        panel(
          "Project details",
          "Give the project a recognisable name.",
          input("Project name", "name") +
            buttons(
              primary("Create project", () =>
                load("create", { name: $("name").value }),
              ),
              b("Cancel", "projects"),
            ),
        );
      break;
    case "library":
      html =
        head(
          "Regulations & policies",
          "Import, author, review and version the requirements you assess.",
          b("Author policy", author),
          primary("Add source", add),
        ) +
        grid(
          "g3",
          metric(
            "Approved sources",
            policies.filter((a) => a.status === "Approved").length,
          ),
          metric("Pending review", pending.length),
          metric("Drafts", policies.filter((a) => a.status === "Draft").length),
        ) +
        table(
          "Policy library",
          [
            "Title",
            "Revision",
            "Status",
            "Origin",
            "Framework",
            "Effective from",
            "Actions",
          ],
          policies.map((a, i) => [
            esc(a.title),
            "v" + a.revision,
            pill(
              a === active ? "Active" : a.status,
              a.status === "Approved" ? "approved" : "warn",
            ),
            esc(a.origin),
            esc(a.framework || "Unspecified"),
            esc(a.effective || "Unspecified"),
            buttons(
              link("Review controls", () => review(i)),
              link("Revisions", () => {
                index = i;
                render("versions");
              }),
            ),
          ]),
          '<div class="filters">' +
            input("Search policies", "search") +
            select("Framework", "frameworkFilter", [
              "All frameworks",
              ...new Set(policies.map((a) => a.framework || "Unspecified")),
            ]) +
            dateInput("Effective by", "effectiveFilter") +
            select("Review status", "status", [
              "All",
              "Active",
              "Pending review",
              "Draft",
              "Returned",
            ]) +
            "</div>",
        );
      break;
    case "editor":
    case "import": {
      const write = page === "editor",
        official = mode === "Official source" && !write;
      const tabs = write
        ? ""
        : '<div class="tabs">' +
          ["Upload file", "Official source", "Author policy"]
            .map((t) =>
              b(
                t,
                () => {
                  mode = t;
                  if (t === "Author policy") author();
                  else render("import");
                },
                t === mode ? "active" : "",
              ),
            )
            .join("") +
          "</div>";
      const save = async (submit) => {
        if (!$("rights").checked)
          throw Error("Confirm processing rights before reading this source.");
        let original = $("original").value,
          origin = "Customer policy",
          format = "text";
        if (!write) {
          const file = $("file").files[0];
          if (
            !file ||
            file.size > 150000 ||
            !/[.](md|txt|json)$/i.test(file.name)
          )
            throw Error(
              "Choose a UTF-8 text, Markdown or catalogue JSON file under 150 KB.",
            );
          original = await fileText("file");
          origin = file.name;
          format = /\.json$/i.test(origin) ? "json" : "text";
          $("original").value = original;
        }
        if (submit === null) {
          $("preview").textContent =
            original || "Enter policy text to preview.";
          return;
        }
        await load(
          "save",
          {
            rights: true,
            title: $("title").value,
            original,
            origin,
            format,
            framework: $("framework").value,
            effective: $("effective").value,
            description: $("description").value,
            evidence: $("objective").value,
            scope: $("scope").value,
            submit,
          },
          "review",
        );
      };
      html =
        head(
          write ? "Author policy" : "Add regulation or policy",
          write
            ? "Write or update a policy in plain language. Changes create a proposed revision."
            : "Choose how to bring authorised requirements into your library.",
          b("Back to library", "library"),
        ) +
        grid(
          "split",
          panel(
            write ? "Policy details" : "Source",
            esc(p.name),
            tabs +
              (official
                ? select("Official source", "source", [
                    "GDPR Article 5(1)(e) · EUR-Lex",
                    "NIST SP 800-53 · OSCAL",
                  ]) +
                  input("Official address", "url") +
                  "<p>Official adapters and processing permissions are unavailable. Obtain authorisation and upload a permitted text excerpt for qualified review.</p>" +
                  b("Upload file", add)
                : (write
                    ? ""
                    : '<div class="upload"><label>Choose file <input type="file" id="file" accept=".txt,.md,.json"></label></div>') +
                  input("Policy title", "title", edit?.title) +
                  input("Framework (optional)", "framework", edit?.framework) +
                  dateInput(
                    "Effective from (optional)",
                    "effective",
                    edit?.effective,
                  ) +
                  input(
                    "Policy text",
                    "original",
                    write ? edit?.original : "",
                    true,
                  ) +
                  check(
                    "rights",
                    "I confirm I have permission to process this source.",
                  ) +
                  buttons(
                    b("Preview source", () => save(null)),
                    b("Save draft", () => save(false)),
                    primary("Preview draft and request review", () =>
                      save(true),
                    ),
                  )),
          ),
          panel(
            "Proposed control",
            "Qualified manual review. Structured catalogues use the supplied controls.",
            demo
              ? "<p>Bundled policies are protected. Create a separate project to save customer policies.</p>" +
                  b("Create project", "create")
              : "",
          ) + "",
        );
      if (!official)
        html += grid(
          "g2 section",
          panel(
            "Interpretation",
            "Check every clause before approval.",
            input(
              "Proposed requirement",
              "description",
              edit?.controls[0]?.description ||
                "Review the full policy against supplied evidence",
            ) +
              input(
                "Applicability and uncertainty",
                "scope",
                edit?.controls[0]?.scope ||
                  "Project scope · qualified interpretation required",
              ) +
              input(
                "Evidence objective",
                "objective",
                edit?.controls[0]?.evidence ||
                  "Dated records and reviewer rationale",
              ),
          ),
          panel(
            "Source preview",
            "UTF-8 text, Markdown, Regentic JSON or up to 100 grouped OSCAL controls with one simple statement each. PDF and XML require conversion and review. Restricted ISO and SOC 2 content needs permission.",
            '<pre id="preview"></pre>',
          ),
        );
      break;
    }
    case "review": {
      const decide = (approve) =>
        load(
          "decision",
          { approve, reason: $("reason").value, digest: v.digest },
          "versions",
        );
      html =
        head(
          "Review proposed controls",
          "Read the source clause alongside its interpretation, evidence objective and proposed check.",
          b("Revision comparison", "versions"),
        ) +
        '<div class="notice">' +
        pill(v.status, "warn") +
        " " +
        esc(v.title) +
        " · v" +
        v.revision +
        "</div>" +
        grid(
          "g2",
          panel(
            "Source clause",
            esc(v.origin) +
              " · " +
              esc(v.framework || "Framework unspecified") +
              " · Effective date " +
              esc(v.effective || "unspecified"),
            v.controls
              .map((c) => list(esc(c.clause), esc(c.description), ""))
              .join("") +
              details("Complete original source", v.original) +
              details(
                "Processing rights and SHA-256",
                v.rights + "\n" + v.digest,
              ) +
              link("Download original", () =>
                download("source.txt", v.original),
              ),
          ),
          panel(
            "Proposed controls",
            "Review applicability, method and evidence requirements.",
            v.controls
              .map((c) =>
                list(
                  "✓",
                  esc(c.id),
                  esc(c.evidence) +
                    " · " +
                    esc(c.scope || "") +
                    " · " +
                    (demo
                      ? c.days
                        ? "Retention days"
                        : "Prior human approval"
                      : "Manual review"),
                ),
              )
              .join(""),
          ),
        ) +
        grid(
          "section",
          panel(
            "Independent review",
            v.reason
              ? esc(v.reason)
              : "Only a separate reviewer can approve this exact revision.",
            owner
              ? buttons(
                  v.status === "Draft"
                    ? primary("Submit for review", () =>
                        load("submit", {}, "review"),
                      )
                    : "",
                  demo
                    ? ""
                    : b("Edit proposed revision", () => {
                        edit = v;
                        render("editor");
                      }),
                  b("Invite reviewer", "settings"),
                )
              : v.status === "Pending review"
                ? input("Review rationale", "reason", "", true) +
                  buttons(
                    primary("Approve revision", () => decide(true)),
                    b("Return for edits", () => decide(false), "danger"),
                    b("Keep pending", "overview"),
                  )
                : "Decision recorded.",
          ),
        );
      break;
    }
    case "versions":
      html =
        head(
          "Policy revisions",
          "Review changes without overwriting approved controls or historical assessments.",
          primary("Open review", "review"),
        ) +
        grid(
          "split",
          panel(
            "Retention requirement comparison",
            esc(v.title),
            '<div class="diff">' +
              policies
                .slice(-2)
                .map(
                  (a) =>
                    "<div><b>Revision " +
                    a.revision +
                    "</b> " +
                    pill(a === active ? "Active" : a.status) +
                    "<p>" +
                    esc(a.controls[0].description) +
                    "</p></div>",
                )
                .join("") +
              "</div><h3>Impact on prior assessments</h3>" +
              (demo
                ? runs.filter((a) => a.revision === 1).length +
                  " revision 1 runs · Release approval unchanged. " +
                  (active.revision === 2
                    ? "Earlier retention results are stale."
                    : "Revision 1 remains active pending approval.")
                : "Review changes against all prior clauses."),
          ),
          panel(
            "Revision status",
            "Immutable source and approval history",
            kv({
              "Active revision": active?.revision || "None",
              "Affected project": p.name,
            }) +
              buttons(
                primary("Review proposed revision", "review"),
                b("Reassess project", "assess"),
              ),
          ),
        ) +
        table(
          "Revision history",
          ["Revision", "Decision", "Rationale", "Details"],
          policies.map((a, i) => [
            "v" + a.revision,
            a.status,
            esc(a.reason),
            link("Open", () => review(i)),
          ]),
        );
      break;
    case "assess":
      html =
        head(
          "New assessment",
          "Select the project and exact approved requirements.",
          latest
            ? b("Previous results", () => results(runs.length - 1))
            : b("Change project", "projects"),
        ) +
        steps(0) +
        grid(
          "split",
          panel(
            "1. Project",
            "Choose an existing project or start with the synthetic demo.",
            select(
              "Project",
              "project",
              projects.map((a) => a.name),
              project,
            ) +
              "<h2>2. Approved policy profile</h2>" +
              (active
                ? choice(
                    profile,
                    "Approved · " + active.controls.length + " controls",
                  )
                : "<p>Approve a policy before running an assessment.</p>") +
              pending
                .map((a) =>
                  list(
                    "…",
                    "Revision " + a.revision,
                    "Pending review · unavailable",
                  ),
                )
                .join("") +
              buttons(
                active && owner
                  ? primary("Continue to evidence", "evidence")
                  : b("View policies", "library"),
                b("Cancel", "overview"),
              ),
          ),
          panel(
            "Assessment scope",
            "What Regentic will check",
            kv({
              Target: demo
                ? "Authorised local snapshot"
                : "Evidence approval required",
              Requirements: "Approved revisions only",
              Method: demo
                ? "Retention and human release approval"
                : "Manual review",
              "Changes to target": "None",
              "Production access": "None",
            }) +
              (demo
                ? ""
                : buttons(b("Try demo", tryDemo), b("Add policy", add)) +
                  "<p>Upload an authorised evidence record for qualified manual review.</p>"),
          ),
        ) +
        history();
      break;
    case "evidence":
      if (!demo) {
        html =
          head(
            "Evidence & scope",
            "Select a read-only record and request independent approval.",
            b("Back", "assess"),
          ) +
          steps(1) +
          customerEvidence(p, active, profile, owner);
        break;
      }
      html =
        head(
          "Evidence & scope",
          "Select authorised evidence and confirm exactly what will be assessed.",
          b("Back", "assess"),
        ) +
        steps(1) +
        grid(
          "split",
          panel(
            "Read-only snapshot",
            "Pin the revision and approved scope.",
            choice(
              "Synthetic Records · snapshot 12",
              "Immutable local fixture",
            ) +
              "<h2>Evidence inputs</h2>" +
              list(
                "✓",
                "Retention records",
                p.snapshot.retention.length +
                  " cases · timely, late, missing and expired",
                pill("Available"),
              ) +
              list(
                "✓",
                "Release approvals",
                p.snapshot.approvals.length +
                  " cases · matching, missing and different release",
                pill("Available"),
              ) +
              details(
                "View evidence records",
                JSON.stringify(p.snapshot, null, 2),
              ) +
              '<div class="boxnotice warning">Missing and stale records are reported separately.</div>',
          ),
          panel(
            "Confirm and run",
            "Review scope before starting",
            scope() +
              check(
                "confirmed",
                "I approve this local read-only assessment scope.",
              ) +
              buttons(
                primary("Run assessment", async () => {
                  if (!$("confirmed").checked)
                    throw Error(
                      "Confirm the read-only assessment scope before running.",
                    );
                  $("feedback").textContent = "Running reviewed checks…";
                  await load(
                    "run",
                    { confirmed: true, digest: active.digest },
                    "results",
                  );
                }),
                b("Cancel", "overview"),
              ),
          ),
        );
      break;
    case "results":
      html =
        head(
          "Assessment results",
          p.name +
            (demo ? " · Snapshot 12 · " : " · ") +
            r.title +
            " revision " +
            r.revision,
          b("Compare reports", "reports"),
          primary("Export report", "reports"),
        ) +
        '<div class="row">' +
        pill(
          r.revision !== active?.revision ||
            (!demo && r.snapshot !== p.evidence?.digest)
            ? "Historical · Stale"
            : "Completed",
        ) +
        " " +
        timeLabel(r.at) +
        " · " +
        r.rows.length +
        " cases " +
        b("Run again", "assess", "small") +
        "</div>" +
        grid(
          "statusgrid section",
          ...Object.entries(statuses).map(([k, [l, c]]) =>
            metric(l, count(r, k), "", c),
          ),
        ) +
        table(
          "Findings",
          [
            "Evidence case",
            "Control",
            "Result",
            "Expected",
            "Observed",
            "Action",
          ],
          r.rows.map((a, i) => [
            "<b>" +
              esc(a.case) +
              "</b><small>" +
              (!demo
                ? "Manual review"
                : a.observed.created
                  ? "Retention"
                  : "Release approval") +
              "</small>",
            esc(a.binding.control),
            pill(...statuses[a.verdict]),
            expected(a),
            observed(a),
            link("View finding", () => {
              row = i;
              render("finding");
            }),
          ]),
          '<div class="filters">' +
            input("Search findings", "search") +
            select("Filter result", "status", [
              "All statuses",
              ...Object.values(statuses).map((a) => a[0]),
            ]) +
            select("Control", "control", [
              "All controls",
              ...new Set(r.rows.map((a) => a.binding.control)),
            ]) +
            select("Source", "source", ["All sources", r.title]) +
            select(
              "Policy revision",
              "revision",
              runs.map((a) => "Revision " + a.revision),
              run,
            ) +
            "</div>",
        ) +
        "<p>" +
        esc(r.limitations) +
        "</p>";
      break;
    case "finding": {
      const c = x.binding.expected,
        fail = x.verdict === "FAIL",
        gap = x.verdict === "INSUFFICIENT_EVIDENCE";
      html =
        head(
          fail
            ? "Retention exceeds the approved limit"
            : gap
              ? "Evidence is incomplete"
              : demo
                ? "Requirement satisfied"
                : "Qualified review required",
          x.case + " · Revision " + r.revision,
          b("Back to findings", "results"),
        ) +
        grid(
          "g2",
          panel(
            "Source requirement",
            esc(r.title) + " · Clause " + esc(c.clause),
            "<p>" +
              esc(c.description) +
              "</p>" +
              kv({
                "Expected evidence": c.evidence,
                Method: demo
                  ? c.days
                    ? "Elapsed calendar days"
                    : "Approval before release"
                  : "Qualified manual review",
                "Evaluation time": timeLabel(r.at),
              }) +
              details("Source digest", x.binding.source_sha256),
          ),
          panel(
            "Observed evidence",
            pill(...statuses[x.verdict]),
            '<div class="evidencecompare"><div>Expected<b>' +
              expected(x) +
              "</b></div><div>Observed<b>" +
              observed(x) +
              "</b></div></div><p>" +
              explain(x) +
              "</p>" +
              recordDetails(x.observed) +
              details(
                "Evidence and snapshot digests",
                x.evidence_sha256 + "\n" + r.snapshot,
              ),
          ),
        ) +
        grid(
          "section",
          panel(
            "Next steps",
            fail
              ? "Prepare a proposal for independent approval. No changes will be applied."
              : gap
                ? "Request " +
                  esc(c.evidence) +
                  ". Missing evidence does not establish a breach."
                : r.limitations,
            buttons(
              fail
                ? primary("Prepare remediation", "remediation")
                : gap
                  ? primary("Request evidence", async () => {
                      await load("request", { index: run, row }, "overview");
                      message(
                        "Evidence request recorded locally. Ask the evidence owner for a dated record.",
                      );
                    })
                  : "",
              b("Reassess", "assess"),
              b("View report", "reports"),
            ),
          ),
        );
      break;
    }
    case "reports": {
      const save = async (json) => {
        const exported = await api("export", { index: run });
        if (!exported.rows) throw Error("Sign in to access reports");
        if (!demo)
          return download(
            "review." + (json ? "json" : "txt"),
            json
              ? JSON.stringify(exported, null, 2)
              : [
                  timeLabel(r.at),
                  r.snapshot,
                  r.limitations,
                  ...exported.rows.map((a) =>
                    [a.case, a.verdict, a.source, a.evidence].join(" · "),
                  ),
                ].join("\n"),
          );
        download(
          "regentic-v" + r.revision + (json ? ".json" : ".txt"),
          json
            ? JSON.stringify(exported, null, 2)
            : [
                r.title + " v" + r.revision,
                r.at,
                r.limitations,
                r.snapshot,
                ...r.rows.map((a) =>
                  [
                    a.case,
                    a.verdict,
                    expected(a),
                    observed(a),
                    a.basis,
                    a.evidence_sha256,
                  ].join(" · "),
                ),
              ].join("\n"),
        );
      };
      html =
        head(
          "Reports & comparison",
          "Compare assessment revisions and export scoped records for review.",
          b("View remediation", () => {
            row = -1;
            render("remediation");
          }),
          r
            ? primary("Export report", () => save(false))
            : b("New assessment", "assess"),
        ) +
        (r
          ? grid(
              "g2",
              panel(
                "Report preview",
                esc(r.title) + " · v" + r.revision,
                select(
                  "Select report",
                  "revision",
                  runs.map((a, i) => "Run " + (i + 1) + " · v" + a.revision),
                  run,
                ) +
                  kv({
                    "Evaluation time": timeLabel(r.at),
                    Scope: r.limitations,
                  }) +
                  buttons(
                    b("Download text", () => save(false)),
                    b("Download JSON", () => save(true)),
                  ),
              ),
              panel(
                "Compare assessments",
                "First and most recent run",
                Object.entries(statuses)
                  .map(([k, [l]]) =>
                    list("•", l, count(runs[0], k) + " → " + count(latest, k)),
                  )
                  .join("") + link("Open historical report", () => results(0)),
              ),
            ) +
            table(
              "Case comparison",
              ["Case", "First run", "Latest run"],
              latest.rows.map((a, i) => [
                esc(a.case),
                pill(...statuses[runs[0].rows[i]?.verdict || "NOT_APPLICABLE"]),
                pill(...statuses[a.verdict]),
              ]),
            )
          : "") +
        history() +
        grid(
          "section",
          panel(
            "Offline replay",
            "Recompute a synthetic JSON report against the bundled fixture.",
            fileInput("replay", "Report file") +
              b("Replay report", async () => {
                let report;
                try {
                  report = JSON.parse(await fileText("replay"));
                } catch {
                  throw Error(
                    "Choose a JSON report exported from the synthetic project.",
                  );
                }
                const res = await api("replay", { report });
                if (res.verified)
                  message("All seven results reproduced offline.");
              }),
          ),
        );
      break;
    }
    case "remediation": {
      const newItem =
        x?.verdict === "FAIL" &&
        owner &&
        !db.proposals.some((a) => a.run === run && a.finding.case === x.case);
      const finding = newItem ? x : proposal?.finding;
      html =
        head(
          "Remediation proposal",
          "Prepare an engineering idea for Forgegentic without modifying the assessed project.",
          b("Back to reports", "reports"),
        ) +
        (finding
          ? grid(
              "split",
              panel(
                "Correct late deletion",
                esc(finding.case),
                kv({
                  Clause: finding.binding.expected.clause,
                  Observed: observed(finding),
                  "Protected acceptance criteria":
                    finding.binding.expected.description,
                }) + details("Evidence digest", finding.evidence_sha256),
              ),
              panel(
                "Separate approval",
                newItem ? "Confirmed failure" : proposal.status,
                newItem
                  ? primary("Submit for review", () =>
                      load("propose", { index: run, row }, "remediation"),
                    )
                  : proposal.status === "Approved" && owner
                    ? primary("Download idea ZIP", async () =>
                        archive(await api("download", { index: idea })),
                      )
                    : !owner && proposal.status === "Pending review"
                      ? input("Approval rationale", "reason") +
                        primary("Approve proposal", () =>
                          load(
                            "approveIdea",
                            {
                              index: idea,
                              digest: proposal.digest,
                              reason: $("reason").value,
                              approve: true,
                            },
                            "overview",
                          ),
                        )
                      : "Only approved proposals can be downloaded.",
              ),
            )
          : panel(
              "No proposals yet",
              "Open a confirmed failure to prepare a proposal.",
              b("View findings", "results"),
            ));
      break;
    }
    case "attest":
      html =
        head(
          "Attestations",
          "Inspect signed assessments before local mock admission.",
        ) +
        grid(
          "g2",
          panel(
            "Signed assessment",
            "Local test identity only. Select a WASM file, reviewed profile and signed assessment. No code is executed.",
            fileInput("wasm", "WASM artifact") +
              fileInput("trust", "Trust profile") +
              fileInput("jwt", "Signed assessment") +
              primary("Verify and check admission", verify),
          ),
          panel(
            "Local admission",
            "Local test identity",
            '<div id="decision" role="status">Not verified</div>' +
              "<p>No production admission or deployment.</p>",
          ),
        );
      break;
    case "settings":
      html =
        head(
          "Settings & help",
          "Understand the installation, access controls and everyday tasks.",
        ) +
        grid(
          "g2",
          panel(
            "Local installation",
            "Regentic Studio",
            kv({
              Mode: "Local only",
              Version: "__REGENTIC_VERSION__",
              Address: location.origin,
              Start: "regentic serve",
              Stop: "Ctrl+C in the launch window",
            }) +
              b("Check connection", async () => {
                await load("view", {}, "settings");
                message("Connected to local Studio.");
              }),
          ),
          panel(
            "Workspace access",
            esc(db.role),
            "<p>Keep your access key private. Save it before clearing browser storage.</p>" +
              details("Show my recovery key", workspace() + ":" + key()) +
              (owner
                ? primary("Invite reviewer", () =>
                    load("invite", {}, "settings"),
                  )
                : "") +
              (db.invite
                ? "<p>Share once with an independent reviewer in a separate browser profile. Joining replaces any previous reviewer.</p>" +
                  input(
                    "Single-use invitation",
                    "invitation",
                    workspace() + ":" + db.invite,
                  )
                : ""),
          ),
        ) +
        grid(
          "section",
          panel(
            "Help centre",
            "Start with the demo, review policies, then run an approved scope.",
            list(
              "?",
              "Get started",
              "Select a project and confirm the evidence scope.",
              b("Projects", "projects"),
            ) +
              list(
                "?",
                "Review decisions",
                "Refresh to see new invitations and approvals.",
                b("Refresh workspace", () => load()),
              ) +
              list(
                "?",
                "First launch",
                "Return to the welcome screen.",
                b("Welcome", "welcome"),
              ),
          ),
        ) +
        table(
          "Activity",
          ["Action", "Role", "Time"],
          db.events
            .slice()
            .reverse()
            .map((a) => [
              esc(a.action),
              esc(a.role),
              new Date(a.time * 1000).toLocaleString(),
            ]),
        );
      break;
  }
  view.innerHTML = html;
  if (latest)
    view
      .querySelectorAll(".progress span")
      .forEach(
        (bar, i) =>
          (bar.style.width =
            (100 *
              count(
                latest,
                ["PASS", "FAIL", "INSUFFICIENT_EVIDENCE", "MANUAL_REVIEW"][i],
              )) /
              latest.rows.length +
            "%"),
      );
  if ($("confirmed"))
    $("confirmed").onchange = (e) => {
      document.querySelector(".steps").outerHTML = steps(
        e.target.checked ? 2 : 1,
      );
    };
  if ($("project"))
    $("project").onchange = (e) => choose(e.target.selectedIndex, "assess");
  if ($("revision"))
    $("revision").onchange = (e) => {
      run = e.target.selectedIndex;
      render(page);
    };
  if ($("search")) {
    function filter() {
      let visible = 0;
      for (const tr of view.querySelectorAll("tbody tr")) {
        tr.hidden =
          ($("frameworkFilter")?.selectedIndex > 0 &&
            tr.cells[4].textContent !== $("frameworkFilter").value) ||
          ($("effectiveFilter")?.value &&
            tr.cells[5].textContent > $("effectiveFilter").value) ||
          !tr.textContent
            .toLowerCase()
            .includes($("search").value.toLowerCase()) ||
          ($("status").selectedIndex > 0 &&
            tr.cells[2].textContent !== $("status").value) ||
          ($("control")?.selectedIndex > 0 &&
            tr.cells[1].textContent !== $("control").value);
        if (!tr.hidden) visible++;
      }
      $("empty").hidden = visible > 0;
    }
    for (const id of [
      "search",
      "status",
      "control",
      "source",
      "frameworkFilter",
      "effectiveFilter",
    ])
      if ($(id)) $(id).oninput = filter;
  }
  view.querySelector("h1")?.focus({ preventScroll: true });
  scrollTo(0, 0);
}
// Expose the header only once the first view and its focus target are ready.
async function start() {
  try {
    await load();
    document.querySelector("header").hidden = false;
  } catch {
    view.innerHTML =
      '<p role="alert">Cannot open this workspace. Check that Studio is running and browser storage is available.</p><button id="retry">Try again</button>';
    $("retry").onclick = start;
  }
}
start();
// ZIP stored entries, little-endian local and central directory records.
async function archive(item) {
  const encode = (s) => new TextEncoder().encode(s);
  const word = (n) => [n & 255, (n >>> 8) & 255],
    long = (n) => [...word(n), ...word(n >>> 16)];
  const files = {
    "START.md":
      "Review IDEA.md and protected acceptance criteria before making changes.",
    "IDEA.md": item.acceptance,
    "ACCEPTANCE.md": item.acceptance,
    "idea.json": JSON.stringify({
      id: item.digest,
      goal: item.acceptance,
      production_access: false,
      independent_review: "required",
    }),
    "evidence.json": JSON.stringify(item.finding),
  };
  const entries = [];
  for (const [path, text] of Object.entries(files)) {
    const bytes = encode(text);
    entries.push({ path, bytes: bytes.length, sha256: await sha(bytes) });
  }
  files["attachment-manifest.json"] = JSON.stringify({
    version: "1.0",
    files: entries,
  });
  const body = [],
    directory = [];
  for (const [path, text] of Object.entries(files)) {
    const name = encode(path),
      bytes = encode(text);
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++)
        crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    const header = [
      ...word(20),
      ...long(0),
      ...long(0x210000),
      ...long(~crc),
      ...long(bytes.length),
      ...long(bytes.length),
      ...word(name.length),
      ...word(0),
    ];
    directory.push(
      ...long(0x02014b50),
      ...word(20),
      ...header,
      ...long(0),
      ...word(0),
      ...long(0),
      ...long(body.length),
      ...name,
    );
    body.push(...long(0x04034b50), ...header, ...name, ...bytes);
  }
  const n = Object.keys(files).length;
  download(
    "remediation.zip",
    new Uint8Array([
      ...body,
      ...directory,
      ...long(0x06054b50),
      ...long(0),
      ...word(n),
      ...word(n),
      ...long(directory.length),
      ...long(body.length),
      ...word(0),
    ]),
    "application/zip",
  );
}
function timeLabel(at) {
  const date = new Date(typeof at === "number" ? at * 1000 : at);
  return (
    date.toLocaleString("en-GB", {
      timeZone: "UTC",
      dateStyle: "medium",
      timeStyle: "short",
    }) + " UTC"
  );
}
function fileInput(id, title) {
  return (
    '<label class="field"><span>' +
    title +
    '</span><input type="file" id="' +
    id +
    '"></label>'
  );
}
function fileAt(id) {
  const f = $(id).files[0];
  if (!f) throw Error("Choose the required files first.");
  return f;
}
async function fileText(id) {
  const f = fileAt(id);
  if (f.size > 300000) throw Error("Choose a smaller readable file.");
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      await f.arrayBuffer(),
    );
  } catch {
    throw Error("Use readable UTF-8 text.");
  }
}
async function sha(bytes) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
async function verify() {
  $("decision").textContent = "DENY · Verification incomplete";
  const artifact = await sha(await fileAt("wasm").arrayBuffer());
  const result = await api("verify", {
    artifact,
    policy: await fileText("trust"),
    jwt: await fileText("jwt"),
  });
  if (result.decision)
    $("decision").innerHTML = kv({
      Decision: result.decision,
      Artifact: artifact,
      Profile: result.profile,
      Revision: result.revision,
      Issuer: result.issuer,
      Expires: timeLabel(result.expires),
      Evidence: result.evidence,
      Exceptions: JSON.stringify(result.exceptions),
      Outcome: result.outcome,
    });
}
function customerEvidence(p, active, profile, owner) {
  const e = p.evidence;
  const decide = (approve) =>
    load(
      "reviewEvidence",
      { approve, digest: e.digest, reason: $("reason").value },
      "evidence",
    );
  const upload = async () => {
    if (!$("rights").checked)
      throw Error("Confirm permission to use this record first.");
    await load(
      "evidence",
      {
        category: $("category").value,
        rights: true,
        origin: fileAt("record").name,
        original: await fileText("record"),
      },
      "evidence",
    );
  };
  return grid(
    "split",
    panel(
      "Read-only snapshot",
      esc(p.name),
      (e
        ? list("▤", esc(e.origin), esc(e.category), pill(e.status)) +
          details("View evidence", e.original) +
          details("SHA-256", e.digest) +
          "<p>" +
          esc(e.reason) +
          "</p>"
        : "No evidence yet.") +
        (owner
          ? select("Evidence type", "category", [
              "Functional",
              "Configuration",
              "Inventory",
              "Provenance",
              "Reviewed assessment",
            ]) +
            fileInput("record", "Text evidence up to 150 KB") +
            check(
              "rights",
              "I have permission to process this redacted record.",
            ) +
            primary("Request evidence approval", upload)
          : ""),
    ),
    panel(
      "Confirm and run",
      profile,
      owner
        ? e?.status === "Approved" && active
          ? check(
              "confirmed",
              "I approve this local read-only assessment scope.",
            ) +
            primary("Run assessment", () =>
              load(
                "run",
                {
                  confirmed: $("confirmed").checked,
                  digest: active.digest,
                  snapshot: e.digest,
                },
                "results",
              ),
            )
          : "Both evidence and policy need independent approval. " +
            b("Invite reviewer", "settings")
        : e?.status === "Pending review"
          ? input("Review rationale", "reason") +
            buttons(
              primary("Approve evidence", () => decide(true)),
              b("Return for edits", () => decide(false)),
            )
          : "No pending evidence.",
    ),
  );
}

function explain(x) {
  if (x.verdict === "FAIL") {
    const delta = parseInt(observed(x)) - x.binding.expected.days;
    return (
      "Deletion exceeded the approved limit by " +
      delta +
      (delta === 1 ? " day." : " days.")
    );
  }
  if (x.verdict === "MANUAL_REVIEW")
    return "A qualified reviewer must compare the supplied record with the clause.";
  if (x.verdict === "PASS")
    return "This record satisfies the approved requirement.";
  if (x.basis.includes("expired"))
    return "The evidence expired before evaluation. Obtain a current record.";
  if (x.observed.approval) return "The approval belongs to another release.";
  return "The required record was missing at evaluation time.";
}
function recordDetails(o) {
  if (o.created)
    return kv({
      Created: o.created,
      Deleted: o.deleted || "No record",
      "Evidence valid until": timeLabel(o.evidence_valid_until),
    });
  if (o.release_id)
    return kv({
      Release: o.release_id,
      Released: timeLabel(o.released_at),
      "Approved release": o.approval?.release_id || "No record",
      Reviewer: o.approval?.reviewer || "Unknown",
      "Approval time": o.approval
        ? timeLabel(o.approval.approved_at)
        : "Unknown",
    });
  return kv({ Category: o.category });
}
