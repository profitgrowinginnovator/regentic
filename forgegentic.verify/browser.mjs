import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE || "/opt/ux/node_modules/playwright-core",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const url = "http://127.0.0.1:4173/catalogue";
const width = Number(process.argv[2] || 390);
const errors = [];
async function session() {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 1000 },
  });
  page.setDefaultTimeout(5500);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  // Hold the initial workspace request until the actual shell is present.
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api",
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto(url);
  assert.equal(await page.locator("#menu").isVisible(), false);
  assert.equal(await page.locator("#account").isVisible(), false);
  release();
  return page;
}
let p;
const button = (name) => p.getByRole("button", { name, exact: true }).first();
async function click(name) {
  const btn = button(name);
  await btn.focus();
  assert(await btn.evaluate((e) => document.activeElement === e), name);
  await btn.press("Enter");
}
async function see(text) {
  await p.getByText(text, { exact: false }).first().waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    text,
  );
  if (process.env.REG_SCREENSHOTS)
    await p.screenshot({
      path:
        process.env.REG_SCREENSHOTS +
        "/" +
        width +
        "-" +
        text.replace(/[^a-z0-9]+/gi, "-") +
        ".png",
      mask: [p.locator("#invitation,#invite")],
    });
  console.log(width, text);
}
async function nav(name) {
  if (width === 390) await click("Open navigation");
  await click(name);
}
async function assess() {
  await click("New assessment");
  await click("Continue to evidence");
  await click("Run assessment");
  await see("Confirm the read-only");
  await p.getByRole("checkbox").check();
  await click("Run assessment");
  await see("Assessment results");
}
try {
  p = await session();
  await see("Welcome to Regentic");
  if (width === 390) {
    await click("Open navigation");
    await p.keyboard.press("Escape");
    assert(
      await button("Open navigation").evaluate(
        (b) => b === document.activeElement,
      ),
    );
  }
  await click("Try demo");
  await see("Compliance workspace");
  await assess();
  const counts = () => p.locator(".statusgrid .metric").allTextContents();
  assert.deepEqual(await counts(), ["2", "1", "4", "0", "0", "0"]);
  await p
    .getByLabel("Filter result")
    .selectOption({ label: "Insufficient evidence" });
  assert.equal(await p.locator("tbody tr:visible").count(), 4);
  await click("View finding");
  await see("Evidence is incomplete");
  await click("Request evidence");
  await see("Evidence request recorded");
  await click("Open assessment");
  await see("Assessment results");
  await p.getByLabel("Search findings").fill("late-31");
  await click("View finding");
  await see("31 days");
  await click("Prepare remediation");
  await click("Submit for review");
  await see("Pending review");
  await nav("Settings & help");
  await click("Invite reviewer");
  const invite = await p.getByLabel("Single-use invitation").inputValue();
  const owner = p;
  p = await session();
  await p.getByLabel("Invitation or saved access key").fill(invite);
  await click("Sign in");
  await see("Compliance workspace");
  await click("Review");
  await click("Approve revision");
  await see("Complete all required fields");
  await p
    .getByLabel("Review rationale")
    .fill("Checked against synthetic fixture");
  await click("Approve revision");
  await see("Policy revisions");
  await nav("Overview");
  await click("Review");
  await p
    .getByLabel("Approval rationale")
    .fill("Acceptance and evidence reviewed");
  await click("Approve proposal");
  await see("No pending decisions");
  const reviewer = p;
  p = owner;
  await p.reload();
  await see("Compliance workspace");
  await assess();
  assert.deepEqual(await counts(), ["1", "2", "4", "0", "0", "0"]);
  await click("Compare reports");
  await see("Case comparison");
  const dl = p.waitForEvent("download");
  await click("Download JSON");
  const report = JSON.parse(
    await (
      await (await dl).createReadStream()
    )
      .toArray()
      .then((parts) => Buffer.concat(parts).toString()),
  );
  assert.equal(report.rows.length, 7);
  await p.getByLabel("Report file").setInputFiles({
    name: "offline.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(report)),
  });
  await click("Replay report");
  await see("All seven results reproduced offline");
  await click("View remediation");
  const zip = p.waitForEvent("download");
  await click("Download idea ZIP");
  const downloaded = await zip;
  assert.equal(downloaded.suggestedFilename(), "remediation.zip");
  const { execFileSync } = await import("node:child_process");
  const zipPath = await downloaded.path();
  execFileSync("unzip", ["-t", zipPath]);
  assert.match(
    execFileSync("unzip", ["-p", zipPath, "ACCEPTANCE.md"], {
      encoding: "utf8",
    }),
    /30 days/,
  );
  await nav("Projects");
  await click("Create project");
  await click("Create project");
  await see("Complete all required fields");
  await p.getByLabel("Project name").fill("Records archive");
  await click("Create project");
  await see("Compliance workspace");
  await nav("Regulations & policies");
  await click("Author policy");
  await p.getByLabel("Policy title").fill("Archive policy");
  await p.getByLabel("Policy text").fill("Keep records.\nReview monthly.");
  await click("Save draft");
  await see("Confirm processing rights");
  await p.getByRole("checkbox").check();
  await click("Save draft");
  await see("Review proposed controls");
  await click("Submit for review");
  await see("Pending review");
  p = reviewer;
  await p.reload();
  await click("Review");
  await p.getByLabel("Review rationale").fill("Specify a deadline");
  await click("Return for edits");
  await see("Returned");

  p = owner;
  await nav("Regulations & policies");
  await click("Add source");
  await click("Official source");
  await see("Official adapters");
  await click("Upload file");
  await p.getByLabel("Policy title").fill("Archive revision");
  await p.getByLabel("Choose file").setInputFiles({
    name: "source.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("unsupported"),
  });
  await p.getByRole("checkbox").check();
  await click("Preview source");
  await see("Choose a UTF-8");
  await p.getByLabel("Choose file").setInputFiles("fixtures/policy.json");
  await click("Preview source");
  await see("SYNTHETIC-POLICY");
  await click("Preview draft and request review");
  await see("Review proposed controls");
  p = reviewer;
  await p.reload();
  await click("Review");
  await p
    .getByLabel("Review rationale")
    .fill("Checked the catalogue and scope");
  await click("Approve revision");
  await see("Policy revisions");
  p = owner;
  await p.reload();
  await nav("New assessment");
  await p
    .getByLabel("Project", { exact: true })
    .selectOption({ label: "Records archive" });
  await click("Continue to evidence");
  await p.getByLabel("Text evidence").setInputFiles("fixtures/excerpt.txt");
  await p.getByRole("checkbox").check();
  await click("Request evidence approval");
  await see("Pending review");
  p = reviewer;
  await p.reload();
  await click("Review evidence");
  await p.getByLabel("Review rationale").fill("Applicable synthetic source");
  await click("Approve evidence");
  await see("Approved");
  p = owner;
  await p.reload();
  await nav("New assessment");
  await p
    .getByLabel("Project", { exact: true })
    .selectOption({ label: "Records archive" });
  await click("Continue to evidence");
  await p.getByLabel("I approve this local").check();
  await click("Run assessment");
  await see("Assessment results");
  assert.deepEqual(await counts(), ["0", "0", "0", "2", "0", "0"]);
  await nav("Attestations");
  await click("Verify and check admission");
  await see("Choose the required files");
  if (process.env.REG_SIGNED) {
    const dir = process.env.REG_SIGNED + "/";
    await p.getByLabel("WASM artifact").setInputFiles(dir + "module");
    await p.getByLabel("Trust profile").setInputFiles(dir + "current-policy");
    await p
      .getByLabel("Signed assessment", { exact: true })
      .setInputFiles(dir + "historical.jwt");
    await click("Verify and check admission");
    await see("ADMIT");
    await p.getByLabel("WASM artifact").setInputFiles("fixtures/excerpt.txt");
    await click("Verify and check admission");
    await p.getByText("DENY", { exact: true }).waitFor();
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.error((await p?.locator("body").innerText())?.slice(-550));
  throw e;
} finally {
  await browser.close();
}
