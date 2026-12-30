import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE || "/opt/ux/node_modules/playwright-core",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.setDefaultTimeout(3500);
    page.on("pageerror", console.error);
    const visible = (text) =>
      page.getByText(text, { exact: false }).first().waitFor();
    const click = async (name) => {
      const b = page.getByRole("button", { name, exact: true }).last();
      await b.waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      for (
        let i = 0;
        i < 50 && !(await b.evaluate((e) => e === document.activeElement));
        i++
      )
        await page.keyboard.press("Tab");
      assert(await b.evaluate((e) => e === document.activeElement), name);
      await page.keyboard.press("Enter");
    };
    try {
      await page.goto("http://127.0.0.1:4173/invoice");
      if (width === 390) {
        await click("Menu");
        await page.keyboard.press("Escape");
        assert.equal(
          await page.locator("#menu").getAttribute("aria-expanded"),
          "false",
        );
        await click("Menu");
      }
      await click("Reports & comparison");
      await visible("No completed reports");
      await click("Review migration");
      await click("Preview files");
      await visible("Choose a workspace");
      await page.locator("#cli").setInputFiles({
        name: "project.json",
        mimeType: "application/json",
        buffer: Buffer.from('{"id":"legacy","sources":[]}'),
      });
      await page
        .locator("#studio")
        .setInputFiles({
          name: "workspace.json",
          mimeType: "application/json",
          buffer: Buffer.from(
            JSON.stringify({
              projects: [{ id: "legacy", name: "December", policies: [{revision:1},{revision:2}], runs: [{rows:[{case:"prior-31", verdict:"FAIL"}]}] }],
            }),
          ),
        });
      await click("Preview files");
      await click("Keep projects separate");
      await click("Migrate copies");
      await click("Restore backup");
      await visible("Backup restored");
      await visible("Originals restored");
      await click("Back to workspace");
      await page.reload();
      await page.getByText("studio/legacy · December").press("Enter");
      await page.getByText("Historical run 1", {exact:true}).press("Enter");
      await visible("prior-31");
      await visible("FAIL");
      const name = page.getByLabel("Project name");
      await name.fill(" ");
      await click("Create project");
      await visible("Enter a project");
      await name.fill("Northwind " + width);
      await click("Create project");
      await click("Try self-approval");
      await visible("Self-approval blocked");
      const limit = page.getByLabel("Amount ceiling in pounds");
      await limit.fill("0");
      await click("Invite reviewer");
      await visible("whole number");
      await limit.fill("1250");
      await click("Invite reviewer");
      await click("Return for changes");
      await visible("Draft returned");
      await click("Invite reviewer");
      await click("Approve policy");
      await page
        .getByLabel("Evidence sample")
        .selectOption({ label: "Other subject" });
      await visible("Account 67");
      await click("Request proof");
      await visible("Assessment blocked");
      await click("Receive matching proof");
      await click("Approve evidence");
      await click("Run assessment");
      await visible("Manual review");
      await click("Review delivery note");
      await click("Leave pending");
      await click("Review delivery note");
      const reason = page.getByLabel("Rationale");
      await reason.fill("");
      await click("Record decision");
      await visible("Explain your decision");
      await reason.fill("Private rationale");
      await click("Record decision");
      await visible("Report R-01");
      await page.reload();
      await visible("Private rationale");
      await click("Preview JSON");
      await visible("Redacted JSON");
      assert.deepEqual(
        JSON.parse(
          await page.locator("#output pre").textContent(),
        ).findings.map((f) => f.result),
        ["FAIL", "PASS", "PASS"],
      );
      await click("Revise limit");
      await visible("Invoice policy");
      await page.getByText("Control IDs and invoice evidence").click();
      const controls = ["Amount", "Consent", "Delivery note"].map(
        (name) => page.getByLabel(name + " control ID"),
      );
      const ids = await Promise.all(controls.map((c) => c.inputValue()));
      for (let i = 0; i < 3; i++) await controls[i].fill(ids[(i + 2) % 3]);
      await click("Invite reviewer");
      await visible("Control ID already belongs to another rule");
      for (let i = 0; i < 3; i++) await controls[i].fill(ids[i]);
      await click("Invite reviewer");
      await visible("Previous approval is stale");
      await click("Approve policy");
      await click("Approve evidence");
      await click("Run assessment");
      await click("Review delivery note");
      await click("Record decision");
      await visible("Report R-02");
      await click("Compare runs");
      await visible("Run 1 → Run 2");
      await visible("Amount changed from Fail to Pass");
      await visible("Consent unchanged");
      await visible("Delivery note unchanged");
      const changes = await page.evaluate(() => {
        const a = p.history[0], b = p.history[1];
        const other = structuredClone(a);
        other.evidence.invoice += "-other";
        const reordered = structuredClone(b);
        reordered.findings.reverse();
        return compareCases([a, other], [other, reordered])
          .filter(({ finding, before }) => finding.result !== before?.result)
          .map(({ kind }) => kind);
      });
      assert.deepEqual(changes, [0]);
      await click("Try altered input");
      await visible("Evidence digest mismatch");
      await click("Replay originals");
      await visible("Canonical findings match");
      await click("CLI receipt");
      await visible("CLI report");
      const env = {
        ...process.env,
        ...(await page.evaluate(() => ({
          REG_WORKSPACE: localStorage.invoiceWorkspace,
          REG_TOKEN: localStorage.invoiceKey,
        }))),
      };
      const cli = JSON.parse(
        execFileSync(
          (process.env.WORK || "/work") + "/target/debug/regentic",
          ["invoice", "report"],
          { env, encoding: "utf8" },
        ),
      );
      assert.equal(cli.run, 2);
      await visible(cli.digest);
      for (const type of ["JSON", "text"]) {
        await click("Preview " + type);
        await visible("Redacted " + type);
        const out = await page.locator("#output pre").textContent();
        assert(
          !out.includes("Private rationale") && !out.includes("Receipt D-18"),
        );
        if (type === "JSON")
          assert.deepEqual(
            JSON.parse(out).findings.map((f) => f.result),
            ["PASS", "PASS", "PASS"],
          );
      }
      console.log("Invoice review passed", width);
    } catch (e) {
      console.error(await page.locator("body").innerText());
      throw e;
    }
    await page.close();
  }
  const owner = await browser.newPage(),
    reviewer = await browser.newPage();
  for (const page of [owner, reviewer]) {
    page.setDefaultTimeout(4000);
    await page.goto("http://127.0.0.1:4173/invoice");
    await page.getByLabel("Project name").waitFor();
  }
  const press = (page, name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const show = (page, name) =>
    page.getByText(name, { exact: false }).first().waitFor();
  const bound = 1000 + Math.floor(Math.random() * 8000);
  await owner.getByLabel("Project name").fill("Procurement " + bound);
  await press(owner, "Create project");
  await owner.getByLabel("Amount ceiling in pounds").fill(String(bound));
  await owner.getByText("Control IDs and invoice evidence").click();
  await owner.getByLabel("Amount control ID").fill("BOUND-" + bound);
  await owner.getByLabel("Invoice ID").fill("IN-" + bound);
  await owner.getByLabel("Subject", { exact: true }).fill("customer");
  await press(owner, "Invite on another device profile");
  await show(owner, "enter this invitation");
  const invite = (await owner.getByRole("status").textContent())
    .split(" ")
    .at(-1);
  await press(owner, "Approve policy");
  await show(owner, "Ask your invited reviewer");
  await reviewer.getByText("Project access", { exact: true }).click();
  await reviewer.getByLabel("Reviewer invitation").fill(invite);
  await press(reviewer, "Join review");
  await show(reviewer, "BOUND-" + bound);
  await press(reviewer, "Approve policy");
  await show(reviewer, "Evidence and scope");
  const env = {
    ...process.env,
    ...(await owner.evaluate(() => ({
      REG_WORKSPACE: localStorage.invoiceWorkspace,
      REG_TOKEN: localStorage.invoiceKey,
    }))),
  };
  const call = (...args) =>
    JSON.parse(
      execFileSync(
        (process.env.WORK || "/work") + "/target/debug/regentic",
        ["invoice", ...args],
        { env, encoding: "utf8" },
      ),
    );
  const evidence = {
    invoice: "IN-" + bound,
    subject: "customer",
    amount: bound,
    consentSubject: "another",
    consent: true,
    note: "New replacement stock",
  };
  const dir = mkdtempSync(join(tmpdir(), "invoice-"));
  const path = join(dir, "upload.json");
  writeFileSync(path, JSON.stringify(evidence));
  const receipt = call("upload", path);
  await reviewer.reload();
  await show(reviewer, "New replacement stock");
  await press(reviewer, "Approve evidence");
  await show(reviewer, "Ready to assess");
  await owner.reload();
  await press(owner, "Run assessment");
  await show(owner, "Insufficient evidence");
  await press(owner, "Request matching proof");
  await show(owner, "Evidence requested · Open");
  await reviewer.reload();
  await press(reviewer, "Review delivery note");
  await reviewer.getByLabel("Decision").selectOption("FAIL");
  await reviewer.getByLabel("Rationale").fill("Missing cost centre");
  await press(reviewer, "Record decision");
  await show(reviewer, "Report R-01");
  const report = call("report");
  assert.equal(report.project, receipt.id);
  assert.equal(report.findings[0].id, "BOUND-" + bound);
  assert.deepEqual(
    report.findings.map((f) => f.result),
    ["PASS", "INSUFFICIENT_EVIDENCE", "FAIL"],
  );
  console.log(
    "Separate profiles, CLI upload, custom bound and mismatched consent passed",
    bound,
  );
} finally {
  await browser.close();
}
