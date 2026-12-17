// Run from the repository root after installing Playwright in .local.
import { chromium } from "../.local/node_modules/playwright/index.mjs";
import mongoose from "../backend/node_modules/mongoose/index.js";
import { spawn } from "node:child_process";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const db = "resumeiq_smoke_" + randomUUID().replaceAll("-", "");
const url = "mongodb://127.0.0.1:27017/" + db;
const processes = [];
const key = randomUUID();
const origin = "http://localhost:15173";
function run(cwd, exe, args, env) {
  const child = spawn(exe, args, {
    cwd,
    stdio: "inherit",
    windowsHide: true,
    env: { ...process.env, ...env },
  });
  processes.push(child);
}
let browser;
async function ready(url) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {}
    await sleep(500);
  }
  throw Error("Startup timeout " + url);
}
async function check(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  assert.equal(overflow, false, page.url());
}
try {
  run(
    "ai-service",
    process.platform === "win32"
      ? ".venv/Scripts/python.exe"
      : ".venv/bin/python",
    ["-m", "app.main"],
    { AI_SERVICE_KEY: key, PORT: "18000" },
  );
  run("backend", process.execPath, ["server.js"], {
    NODE_ENV: "test",
    MONGODB_URI: url,
    FRONTEND_ORIGIN: origin,
    JWT_SECRET: randomUUID(),
    AI_SERVICE_KEY: key,
    AI_URL: "http://127.0.0.1:18000",
    PORT: "15000",
  });
  run("frontend", process.execPath, ["node_modules/vite/bin/vite.js"], {
    VITE_PORT: "15173",
    VITE_API_URL: "http://localhost:15000/api",
  });
  await ready(origin);
  const health = await (
    await ready("http://localhost:15000/api/health")
  ).json();
  assert.deepEqual(health.data, { database: true, ai: true });
  const buffer = execFileSync(
    process.platform === "win32"
      ? "ai-service/.venv/Scripts/python.exe"
      : "ai-service/.venv/bin/python",
    [
      "-c",
      "import pymupdf,sys; doc=pymupdf.open(); page=doc.new_page(); page.insert_text((50,50),'Sample Student\\nstudent@example.org\\nSkills\\nPython SQL\\nEducation\\nGraduation year: 2025\\nProjects\\nBuilt reports with Python');sys.stdout.buffer.write(doc.tobytes())",
    ],
  );
  console.log("Database and authenticated AI health passed");
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  for (const width of [1440, 375]) {
    // Both runs use the same loopback IP. Allow the rate window to reset.
    if (width === 375) await sleep(61000);
    const context = await browser.newContext({
      viewport: { width, height: 850 },
    });
    const page = await context.newPage();
    const capture = async (tab, name) => {
      await tab.evaluate(() => document.fonts.ready);
      await tab.screenshot({
        path: "docs/screenshots/" + name + "-" + width + ".png",
        animations: "disabled",
      });
    };
    page.setDefaultTimeout(30000);
    page.on("pageerror", (e) => console.error(e.message));
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const fill = (name, value) =>
      page.getByLabel(name, { exact: false }).first().fill(value);
    await page.goto(origin + "/dashboard");
    await page.waitForURL("**/login");
    await page.goto(origin);
    await page.getByText("Every opportunity.").waitFor();
    await capture(page, "landing");
    await check(page);
    await click("Use dark theme");
    await page.reload();
    await page.getByLabel("Use light theme").waitFor();
    await click("Use light theme");
    await page.getByRole("link", { name: "Get Started" }).first().click();
    const password = randomUUID() + "a2";
    const login = async () => {
      await fill("Email", width + "@example.org");
      await page.locator("#password").fill(password);
    };
    await fill("Full name", "Sample Student");
    await click("Create account");
    assert.equal(
      await page.locator("form").evaluate((form) => form.checkValidity()),
      false,
    );
    await login();
    await click("Create account");
    await page.getByText("Welcome, Sample").waitFor();
    await check(page);
    await page.reload();
    await page.getByText("Welcome, Sample").waitFor();
    if (width < 800) await click("Open menu");
    await page
      .getByRole("link", { name: "Master Career Profile", exact: true })
      .click();
    await click("Add Projects");
    await check(page);
    await fill("Project name", "Campus project");
    const tags = page.getByRole("combobox", { name: "Technologies" });
    await tags.fill("pyth");
    await tags.press("ArrowDown");
    await tags.press("Enter");
    await tags.fill("python");
    await tags.press("Enter");
    assert.equal(
      await page.getByRole("button", { name: "Remove Python" }).count(),
      1,
    );
    await tags.fill("CustomTool");
    await page.getByText(/Add custom/).click();
    await page.getByRole("button", { name: "Remove CustomTool" }).click();
    await page.getByRole("checkbox").check();
    await click("Save entry");
    await page.getByText("Campus project").waitFor();
    await check(page);
    await click("Edit");
    await page.getByRole("button", { name: "Remove Python" }).waitFor();
    await fill("Description", "Updated");
    assert.equal(await page.getByRole("checkbox").isChecked(), false);
    await page.getByRole("checkbox").check();
    await click("Save entry");
    await page.getByText("Campus project").waitFor();
    await page.getByLabel("Account menu").click();
    await click("Log out");
    await page.waitForURL("**/login");
    await login();
    await click("Sign in");
    await page.getByText("Welcome, Sample").waitFor();
    await page.goto(origin + "/dashboard/ats");
    page.setDefaultTimeout(100000);
    const input = page.locator("input[type=file]");
    await input.setInputFiles({
      name: "example.pdf",
      mimeType: "application/pdf",
      buffer,
    });
    page.on("dialog", (dialog) => dialog.accept());
    await page.getByLabel("Job description", { exact: true }).waitFor();
    assert.equal(await page.getByLabel("Resume text").count(), 0);
    await page
      .getByLabel("Job description")
      .fill(
        "Company: Example\nJob title: Data Analyst\nRequired: Python, SQL\nPreferred: Tableau\nGraduation year: 2026\nResponsibilities: Built reports with Python",
      );
    await click("View match report");
    await page.getByText("ResumeIQ estimate", { exact: true }).waitFor();
    await page.getByRole("button", { name: /Not demonstrated/ }).click();
    await page.getByText("Tableau", { exact: true }).first().waitFor();
    assert.equal(await page.getByText(/cosine|algorithm version/i).count(), 0);
    await page.getByRole("button", { name: /^All \(/ }).click();
    await page.getByText("Eligibility · Does not meet requirement").waitFor();
    await capture(page, "analysis");
    await check(page);
    await click("Save report");
    await page.getByText("Unsave report").waitFor();
    await page.reload();
    await page.getByRole("button", { name: /Data Analyst .*100/ }).click();
    await page.getByText("Unsave report").waitFor();
    const api = "http://localhost:15000/api";
    const headers = { Origin: origin, "X-ResumeIQ": "1" };
    const other = await browser.newContext();
    assert.equal(
      (
        await other.request.post(api + "/auth/register", {
          headers,
          data: {
            name: "Other",
            email: "other" + width + "@example.org",
            password,
          },
        })
      ).status(),
      201,
    );
    const reports = async () => {
      const response = await page.request.get(api + "/ats/reports");
      assert.equal(response.status(), 200);
      return (await response.json()).data;
    };
    const [row] = await reports();
    const original = async () =>
      (await (await page.request.get(api + "/resumes/" + row.resumeId)).json())
        .data.original;
    const source = await original();
    const doc = (
      await (await page.request.get(api + "/resumes/" + row.resumeId)).json()
    ).data;
    assert.equal(doc.confirmed, false);
    const repeat = await page.request.post(api + "/resumes/upload", {
      headers: { ...headers, "X-Store-Text": "yes" },
      multipart: {
        file: { name: "example.pdf", mimeType: "application/pdf", buffer },
      },
    });
    assert.equal((await repeat.json()).data._id, row.resumeId);
    const job = (
      await (await page.request.get(api + "/jobs/" + row.jobId)).json()
    ).data;
    assert.equal(
      (
        await (
          await page.request.post(api + "/jobs/analyze", {
            headers,
            data: { text: job.text },
          })
        ).json()
      ).data._id,
      row.jobId,
    );
    for (const path of [
      "/ats/reports/" + row._id,
      "/resumes/" + row.resumeId,
      "/jobs/" + row.jobId,
    ]) {
      assert.equal((await other.request.get(api + path)).status(), 404);
      assert.equal(
        (await other.request.delete(api + path, { headers })).status(),
        404,
      );
    }
    const data = { resumeId: row.resumeId, jobId: row.jobId };
    assert.equal(
      (
        await other.request.post(api + "/ats/analyze", { headers, data })
      ).status(),
      404,
    );
    assert.equal(
      (
        await (
          await page.request.post(api + "/ats/analyze", { headers, data })
        ).json()
      ).data._id,
      row._id,
    );
    assert.equal(
      (
        await other.request.post(api + "/resumes/upload", {
          headers: { ...headers, "X-Store-Text": "yes" },
          multipart: {
            file: {
              name: "fake.pdf",
              mimeType: "application/pdf",
              buffer: Buffer.from("invalid"),
            },
          },
        })
      ).status(),
      415,
    );
    const studio = await page.context().newPage();
    studio.setDefaultTimeout(18000);
    studio.on("dialog", (dialog) => dialog.accept());
    studio.on("pageerror", (e) => console.error(e.message));
    studio.on("response", (response) => {
      if (response.status() >= 400)
        console.log(
          "Studio response",
          response.status(),
          new URL(response.url()).pathname,
        );
    });
    const press = (name) =>
      studio.getByRole("button", { name, exact: true }).click();
    await studio.goto(origin + "/dashboard/tailor?report=" + row._id);
    await press("Generate suggestions");
    await press("Skip");
    await press("Reset");
    await studio.getByText("Edit", { exact: true }).click();
    await studio
      .getByLabel("Edited suggestion")
      .fill("Python and invented 500% sales");
    await press("Save edit");
    await studio.getByText(/Manual verification required/).waitFor();
    await press("Reset");
    await press("Accept");
    await capture(studio, "tailor");
    await studio.getByText("approved", { exact: true }).waitFor();

    if (width === 375)
      await studio.getByLabel("How to apply").selectOption("0");
    await press("Create version and rescore");
    await studio.getByText("Preview and download").click();
    await check(studio);
    for (const format of ["PDF", "DOCX"]) {
      const download = studio.waitForEvent("download");
      await press("Download " + format);
      assert.equal(await (await download).failure(), null);
    }
    const versions = (
      await (await page.request.get(api + "/resumes/versions")).json()
    ).data;
    assert.equal(versions.length, 2);
    const version = versions.find((v) => v.after);
    assert.equal(version.before.algorithm, version.after.algorithm);
    assert.equal(version.approved.length, 1);
    assert.equal(
      version.blocks.some((b) =>
        b.entries.includes("Built reports with Python"),
      ),
      width !== 375,
    );
    assert.ok(
      version.blocks.some((b) => b.entries.includes("Graduation year: 2025")),
    );
    assert.equal(await original(), source);
    assert(!JSON.stringify(version.blocks).includes("500%"));
    assert.equal(
      (
        await other.request.get(
          api + "/resumes/versions/" + version._id + "/export",
        )
      ).status(),
      404,
    );
    assert.equal(
      (
        await other.request.get(api + "/tailor/suggestions/" + row._id)
      ).status(),
      404,
    );
    await press("Duplicate / restore as new");
    await studio
      .getByText("Resume history")
      .locator("select")
      .locator("option")
      .nth(3)
      .waitFor({ state: "attached" });
    await studio.goto(origin + "/dashboard/companies");
    await press("Research company");
    await studio.getByText(/search not requested/).waitFor();
    await press("Save report");
    await studio.getByText("Unsave report").waitFor();
    await check(studio);
    await studio.goto(origin + "/dashboard/applications");
    await studio.getByLabel("Job description").selectOption(row.jobId);
    await studio.getByLabel("Resume version").selectOption(version._id);
    await studio.getByLabel("ATS report").selectOption(row._id);
    await press("Save application");
    await press("Edit");
    await studio
      .getByRole("combobox", { name: /Status/ })
      .selectOption("Applied");
    await press("Save changes");
    await studio
      .locator(".pill")
      .getByText("Applied")
      .or(studio.locator("span.pill").filter({ hasText: "Applied" }))
      .first()
      .waitFor();
    await check(studio);
    await press("Delete");
    await studio.getByText("No matching applications yet.").waitFor();
    await studio.goto(origin + "/dashboard/builder");
    await studio.getByRole("button", { name: "Save draft" }).waitFor();
    await check(studio);
    await studio.goto(origin + "/privacy");
    await studio.getByRole("heading", { name: "Privacy policy" }).waitFor();
    await check(studio);
    await studio.close();
    await other.close();
    // The two synthetic accounts share a loopback IP. Wait for the current window before cleanup.
    const probe = await page.request.get(api + "/auth/me");
    if (Number(probe.headers()["x-ratelimit-remaining"]) < 14)
      await sleep(61000);
    await click("Delete report");
    await page.getByText("No reports on this page.").waitFor();
    assert.equal((await reports()).length, 0);
    for (const path of ["/resumes/" + row.resumeId, "/jobs/" + row.jobId]) {
      assert.equal(
        (await page.request.delete(api + path, { headers })).status(),
        200,
      );
      assert.equal((await page.request.get(api + path)).status(), 404);
    }
    await page.goto(origin + "/dashboard/settings");
    await page.getByText("Delete account", { exact: true }).click();
    await page.getByLabel("Current password").fill(password);
    await page.getByLabel("Type DELETE").fill("DELETE");
    await check(page);
    await click("Permanently delete account");
    await page.waitForURL("**/login");
    assert.equal((await page.request.get(api + "/auth/me")).status(), 401);
    console.log("Browser passed at width", width);
    await page.close();
  }
} finally {
  await browser?.close();
  for (const p of processes) p.kill();
  await mongoose.connect(url, { serverSelectionTimeoutMS: 3000 });
  if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
