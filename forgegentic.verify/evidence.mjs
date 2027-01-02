import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash, createPublicKey, verify } from "node:crypto";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE || "/opt/ux/node_modules/playwright-core",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (const width of [320, 1440]) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const wait = async (text) => {
      await p.getByText(text, { exact: false }).first().waitFor();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        text,
      );
    };
    async function enter(name) {
      const b = p.getByRole("button", { name, exact: true }).first();
      await b.waitFor();
      for (let i = 0; i < 50; i++) {
        if (await b.evaluate((e) => e === document.activeElement)) {
          assert(
            await b.evaluate(
              (e) => getComputedStyle(e).outlineStyle === "solid",
            ),
            name,
          );
          await p.keyboard.press("Enter");
          return;
        }
        await p.keyboard.press("Tab");
      }
      throw Error("Keyboard cannot reach " + name);
    }
    try {
      await p.goto("http://127.0.0.1:4173/");
      await wait("Compliance workspace");
      if (width === 320) {
        await enter("☰ Menu");
        await p.keyboard.press("Escape");
      }
      await enter("Start assessment");
      await wait("Repository assessment");
      const revision = p.getByRole("combobox", {
        name: "Revision",
        exact: true,
      });
      await revision.focus();
      await p.keyboard.press("l");
      await wait("Revision outside approved scope");
      assert(!(await p.getByText("Collect evidence").isVisible()));
      await p.waitForTimeout(1200);
      await p.keyboard.press("a");
      await enter("Collect evidence");
      await wait("Collection checkpoint");
      await enter("Pause collection");
      await wait("Collection paused");
      await p.reload();
      await enter("Open collection");
      await enter("Resume collection");
      await enter("Run reviewed checks");
      await wait("Assessment findings");
      await enter("Review exception");
      await wait("Review release permission");
      const reason = p.getByRole("textbox");
      await reason.fill("");
      await enter("Save decision");
      await wait("Explain your decision");
      assert(await reason.evaluate((e) => e === document.activeElement));
      await p.keyboard.type("Release job needs contents write for assets.");
      await enter("Save decision");
      await wait("Decision recorded");
      await enter("Export signed report");
      await wait("Signed report ready");
      const download = p.waitForEvent("download");
      await enter("Download signed report");
      const signed = JSON.parse(readFileSync(await (await download).path()));
      const key = createPublicKey({
        format: "jwk",
        key: {
          kty: "OKP",
          crv: "Ed25519",
          x: Buffer.from(signed.publicKey).toString("base64url"),
        },
      });
      assert(
        verify(
          null,
          Buffer.from(signed.payload),
          key,
          Buffer.from(signed.signature),
        ),
      );
      assert.equal(
        createHash("sha256").update(signed.payload).digest("hex"),
        signed.sha256,
      );
      assert(!signed.payload.includes("Release job needs"));
      const report = JSON.parse(signed.payload);
      assert.equal(report.review.choice, "Approve exception");
      assert.equal(
        report.results["Protected release"],
        "Insufficient evidence",
      );
      assert.equal(report.reads.exceptions.length, 3);
      await enter("Compare revisions");
      await wait("Disposable clone");
      await enter("Assess local copy");
      await wait("2 violations detected");
      await enter("Return to overview");
      await wait("Compliance workspace");
      const id = await p.evaluate(
        () => JSON.parse(localStorage.repositoryIdentity).workspace,
      );
      assert.deepEqual(
        JSON.parse(execFileSync(process.argv[2], ["repository-report", id])),
        signed,
      );
      assert.deepEqual(errors, []);
      console.log(
        width,
        "repository journey, redaction, Ed25519 and CLI parity passed",
      );
    } catch (e) {
      console.error(errors, await p.locator("body").innerText());
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
