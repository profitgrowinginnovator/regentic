import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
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
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const visible = async (value) => {
      await page.getByText(value).first().waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    };
    const press = (k) => page.keyboard.press(k);
    const tab = async (target) => {
      await target.waitFor();
      for (let i = 0; i < 40; i++) {
        if (await target.evaluate((el) => el === document.activeElement))
          return;
        await press("Tab");
      }
      assert.fail("Unreachable " + target);
    };
    const hit = async (name) => {
      await tab(page.getByRole("button", { name, exact: true }).last());
      assert(
        await page.evaluate(
          () =>
            getComputedStyle(document.activeElement).outlineStyle === "solid",
        ),
      );
      await press("Enter");
    };
    const select = async (label, key) => {
      await tab(page.getByLabel(label));
      // macOS opens a native picker on ArrowDown. Use option initials instead.
      if (process.platform === "darwin") {
        const shortcuts = label === "Processing rights"
          ? {ArrowDown:"p", End:"l", Home:"o"}
          : {ArrowDown:"n", End:"u", Home:"y"};
        key = key === "Control+a" ? "Meta+a" : shortcuts[key] || key;
      }
      await press(key);
    };
    await page.goto("http://127.0.0.1:4173/sources");
    await visible("No sources imported");
    if (width === 390) {
      await hit("Menu");
      await press("Escape");
      assert.equal(
        await page.locator("#menu").getAttribute("aria-expanded"),
        "false",
      );
      await hit("Menu");
    }
    await hit("Controls");
    await visible("No sources yet");
    await hit("Sources");
    for (const key of ["ArrowDown", "End"]) {
      await select("Processing rights", key);
      await hit("Import sources");
      await visible("No documents were read");
    }
    await select("Processing rights", "Home");
    await hit("Import sources");
    await visible("Access isolation");
    const review = () => hit("Approve selected controls");
    await select("Review rationale", "Control+a");
    await press("Backspace");
    await review();
    await visible("Explain your decision");
    await select("Review rationale", "Control+a");
    await page.keyboard.type("Restricted records <owner>");
    await hit("Reject selected");
    await visible("Plan review paused");
    await select("Applicability for Human approval", "ArrowDown");
    await review();
    await visible("Excluded · NO");
    await select("Applicability for Human approval", "End");
    await review();
    await visible("Pending · UNKNOWN");
    await select("Applicability for Human approval", "Home");
    await tab(page.locator("summary"));
    await press("Enter");
    await select("Approve search mapping", "Space");
    await review();
    await visible("2 mandatory gaps");
    await visible("TEST-01");
    await visible("TEST-02");
    await page.screenshot({
      path:
        (process.env.REG_SCREENSHOTS || "/tmp") +
        "/source-plan-" +
        width +
        ".png",
      fullPage: true,
    });
    await hit("Review correction");
    await select("Confirm private pilot", "Space");
    await hit("Approve and recheck");
    await visible("must confirm");
    await select("Confirm private pilot", "Space");
    await hit("Approve and recheck");
    await visible("2 gaps resolved");
    await visible("Deployment and live evidence remain unassessed");
    await page.reload();
    await visible("2 gaps resolved");
    await hit("Preview amendment");
    await visible("Amendment impact");
    await hit("Cancel");
    await hit("Preview amendment");
    await hit("Apply amendment");
    await visible("Plan v2 needs review");
    await visible("AC-03 remains eligible");
    await visible("Restricted records <owner>");
    const env = await page.evaluate(() => ({
      REG_WORKSPACE: localStorage.sourceWorkspace,
      REG_TOKEN: localStorage.sourceKey,
    }));
    const data = JSON.parse(
      execFileSync(process.argv[2], ["sources"], {
        env: { ...process.env, ...env },
      }),
    );
    assert.equal(data.eligibility["HA-04"], "Pending");
    assert.equal(data.mapping.scope, "search");
    assert.deepEqual(
      data.reports.map((r) => r.rows.map((x) => x.verdict)),
      [
        ["FAIL", "FAIL"],
        ["PASS", "PASS"],
      ],
    );
    assert.deepEqual(errors, []);
    console.log(
      "Source review, denials, amendment, CLI report parity passed",
      width,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
