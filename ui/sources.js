const $ = (selector) => document.querySelector(selector);
const esc = (value) =>
  String(value).replace(/[<>&"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const form = $("form");
const pages = {
  library: "Source library",
  controls: "Review controls",
  plan: "Plan review",
  correction: "Proposed correction",
  results: "Plan findings",
  preview: "Amendment impact",
  audit: "Audit history",
};
const advice =
  "<details open><summary>Advisory · Retrieval cost</summary>Measure indexing cost per 1,000 documents. This recommendation remains open.</details>";
let state,
  busy = false;
localStorage.sourceWorkspace ||= crypto.randomUUID();
const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");

localStorage.sourceKey ||= newKey();
localStorage.sourceReviewer ||= newKey();
async function request(op, data = {}) {
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...data,
      op,
      workspace: localStorage.sourceWorkspace,
      key:
        data.action === "review"
          ? localStorage.sourceReviewer
          : localStorage.sourceKey,
      reviewerKey:
        data.action === "import" ? localStorage.sourceReviewer : undefined,
    }),
  });
  const result = await response.json();
  if (result.locked || result.error || !response.ok)
    throw Error(result.error || "Check workspace access and reload.");
  return result;
}
function alertUser(message) {
  $("#error").textContent = message;
  $("#error").focus();
}
function menu(open) {
  $("nav").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", String(open));
}
$("#menu").onclick = () => menu(!$("nav").classList.contains("open"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("nav").classList.contains("open")) {
    menu(false);
    $("#menu").focus();
  }
});
$("nav").onclick = (event) => {
  if (event.target.dataset.page && !busy && state)
    show(event.target.dataset.page);
};

function library() {
  const loaded = state.version > 0;
  return [
    `<p>Prepare the sources for a review of customer document search and AI-assisted decisions.</p>
 <section><b class="tag">${loaded ? "2 sources imported" : "No sources imported"}</b>
 <h2>Support portal · Starter package</h2><p>Two synthetic documents supplied by the pilot policy team.</p>
 <label>Source package<select><option>Access standard v1 + Portal policy v${state.amended ? 2 : 1}</option></select></label>
 <label>Processing rights<select name="rights" ${loaded ? "disabled" : ""}><option value="ok">Owner approved · Local review and indexing</option><option>Permission missing</option><option>Licence expired</option></select></label>
 <small>Private pilot only · Effective 1 Dec 2026 · Expires 1 Mar 2027 · External processing disabled</small></section>`,
    loaded ? ["controls", "Review controls"] : ["import", "Import sources"],
  ];
}

function controls() {
  const cards = state.controls
    .map((c) => {
      const choice = state.decisions[c.id]?.choice;
      const pending = state.eligibility[c.id] !== "Eligible";
      return `<section><b class="tag">${esc(c.id)} · Mandatory</b>
 <h2>${esc(c.name)}</h2><small>${esc(c.source)} · ${esc(c.anchor)}</small>
 <blockquote>${esc(c.quote)}</blockquote><p>${esc(c.objective)}</p><small>High risk · ${esc(c.method)}</small>
 <label>Applicability for ${esc(c.name)}<select name="${c.id}">
 ${["YES", "NO", "UNKNOWN"].map((x) => "<option " + (choice === x ? "selected" : "") + ">" + x + "</option>").join("")}</select></label>
 <label><input type="checkbox" name="selected" value="${c.id}" ${pending || state.ready ? "checked" : ""}> Select ${esc(c.name)}</label>
 ${choice ? "<small>" + esc(state.eligibility[c.id]) + " · " + esc(choice) + "</small>" : ""}</section>`;
    })
    .join("");
  return [
    `<p>Qualified reviewer · Compare each proposal with its source. Only supported decisions can activate a control.</p>
 <div class="grid">${cards}</div>
 <details><summary>Optional mapping · Pilot search</summary><p>${esc(state.mappingReason)}</p>
 <label><input type="checkbox" name="map" ${state.mapping ? "checked" : ""}> Approve search mapping with this review</label></details>
 <label>Review rationale<textarea name="reason" maxlength="4000">${state.amended ? "" : "Both controls apply to the portal’s restricted records and customer decisions."}</textarea></label>`,
    ["review", "Approve selected controls"],
    ["reject", "Reject selected"],
    ["library", "Sources"],
  ];
}
function findings() {
  const gaps = state.reports.at(-1).rows.filter((c) => c.verdict === "FAIL");
  return [
    `<p>Forgegentic · Before build · Portal plan v1</p><em>Blocked · ${gaps.length} mandatory gaps</em>` +
      gaps
        .map(
          (c, i) =>
            `<section><h2>0${i + 1} &nbsp; ${esc(c.gap)}</h2>${esc(c.id)} · ${esc(c.source)} ${esc(c.anchor.split(" · ")[0])}<p>${esc(c.reason)}</p><b>${esc(c.test)}</b> &nbsp; ${esc(c.assertion)}</section>`,
        )
        .join("") +
      advice,
    ["correction", "Review correction"],
    ["controls", "Controls"],
  ];
}
function correction() {
  return [
    `<p>Demo owner review · Plan v1 → v2 · Previous approvals do not carry over.</p>
 <section><h2>Replace shared search</h2><p>Filter retrieval by customer and role before ranking. Record denied requests for TEST-01.</p>
 <h2>Hold high-impact decisions</h2><p>Require a matching human approval${state.amended ? " with a reason" : ""} before release. Record the decision ID for TEST-02.${state.amended ? " Require two independent approvers for restricted bulk exports." : ""}</p>
 <label><input type="checkbox" name="confirmed" checked> Confirm private pilot scope for v2</label></section>`,
    ["correct", "Approve and recheck"],
    ["plan", "Back to findings"],
  ];
}
function results() {
  const rows = state.reports.at(-1).rows.filter((r) => r.verdict === "PASS");
  return [
    `<p>Regentic and Forgegentic · Portal plan v2</p><section><b class="tag">${rows.length} gaps resolved</b>
 <h2>Planning review only</h2>${rows.map((r) => "<p>" + esc(r.test) + " · " + esc(r.resolved) + "</p>").join("")}Deployment and live evidence remain unassessed.</section>` +
      advice,
    ...(state.amended ? [] : [["preview", "Preview amendment"]]),
    ["audit", "Audit"],
  ];
}
function preview() {
  return [
    `<section><em>Pending · Portal policy v2</em><h2>§4 adds a reason for each approval</h2>
 <blockquote>${esc(state.preview)}</blockquote>HA-04, its approval log and plan v2 will need review. Search isolation and earlier reports remain unchanged.
 <p>Restricted bulk exports will require two independent approvers.</p></section>`,
    ["amend", "Apply amendment"],
    ["results", "Cancel"],
  ];
}
function audit() {
  const events = state.events
    .slice()
    .reverse()
    .map(
      (e) =>
        "<li>" +
        esc(e.summary) +
        "<br><small>" +
        esc(e.actor) +
        " · " +
        new Date(e.at * 1000).toISOString() +
        "</small></li>",
    );
  const history = state.reports.map(
    (
      r,
    ) => `<details><summary>Plan v${r.plan.version} · ${r.rows.map((x) => esc(x.verdict)).join(" / ")}</summary>
 ${r.rows.map((x) => `<p>${esc(x.test)} · ${esc(x.id)} · ${esc(x.source)} · ${esc(x.anchor)} · ${esc(x.verdict)}</p><blockquote>${esc(x.quote)}</blockquote>${esc(x.assertion)}<p>Source SHA-256 · ${esc(x.sha256)}</p>`).join("")}
 Report SHA-256 · ${esc(r.digest)}</details>`,
  );
  return [
    (state.amended && !state.ready
      ? "<em>Plan v2 needs review</em><p>HA-04 is stale. AC-03 remains eligible. The previous report is preserved.</p>"
      : "") +
      "<section><h2>Decision trail</h2><ol>" +
      events.join("") +
      "</ol>" +
      (events.length
        ? ""
        : "No events yet. Import the starter package to begin.") +
      "</section>" +
      history.join(""),
    ["controls", "Controls"],
    ["library", "Sources"],
  ];
}
function show(page) {
  menu(false);
  $("#error").textContent = "";
  if (page === "plan" && state.fixed) page = "results";
  const tab = ["library", "audit", "controls"].includes(page) ? page : "plan";
  for (const button of $("nav").children) {
    if (button.dataset.page === tab)
      button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  $("h1").textContent = pages[page];
  let screen;
  if (!state.version && !["library", "audit"].includes(tab))
    screen = [
      "<section>No sources yet. Import authorised documents to generate proposals.</section>",
      ["library", "Sources"],
    ];
  else if (tab === "plan" && !state.ready)
    screen = [
      "<section>Plan review blocked. Complete the pending control review first.</section>",
      ["controls", "Controls"],
    ];
  else
    screen = {
      library,
      controls,
      plan: findings,
      correction,
      results,
      preview,
      audit,
    }[page]();
  const [html, ...buttons] = screen;
  $("#content").innerHTML = html;
  $(".row").innerHTML = buttons
    .map(
      ([id, name], i) =>
        `<button value="${id}" class="${i ? "" : "primary"}">${name}</button>`,
    )
    .join("");
  $("h1").focus();
  window.scrollTo(0, 0);
}
form.onsubmit = async (event) => {
  event.preventDefault();
  if (busy) return;
  const id = event.submitter.value;
  if (pages[id]) return show(id);
  const values = new FormData(form);
  busy = true;
  try {
    state = await request("sources", {
      action: id === "reject" ? "review" : id,
      version: state.version,
      rights: values.get("rights"),
      reason: values.get("reason"),
      map: values.has("map"),
      reject: id === "reject",
      confirmed: values.has("confirmed"),
      selected: values
        .getAll("selected")
        .map((id) => ({ id, choice: values.get(id) })),
    });
    show(id === "amend" ? "audit" : state.ready ? "plan" : "controls");
    if (!state.ready && id !== "import" && id !== "amend") {
      $("textarea").value = values.get("reason");
      alertUser(
        "Plan review paused. Rejected drafts are retained, UNKNOWN stays open and reviewed NO is excluded. This exercise requires both safeguards. Review a fresh proposal or inspect Audit.",
      );
    }
  } catch (error) {
    alertUser(
      error.message + " If the problem continues, reload and try again.",
    );
  } finally {
    busy = false;
  }
};
async function start() {
  await request("view");
  state = await request("sources", { action: "status" });
  show(
    state.amended && !state.ready
      ? "audit"
      : state.ready
        ? "plan"
        : state.version
          ? "controls"
          : "library",
  );
}
start().catch((error) => alertUser(error.message + " Reload to retry."));
