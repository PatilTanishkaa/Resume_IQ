// Run from the repository root after installing Playwright in .local.
import { chromium } from "../.local/node_modules/playwright/index.mjs";
import mongoose from "../backend/node_modules/mongoose/index.js";
import { spawn } from "node:child_process";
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
  console.log("Database and authenticated AI health passed");
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  for (const width of [1440, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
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
    await page.getByRole("checkbox").check();
    await click("Save entry");
    await page.getByText("Campus project").waitFor();
    await check(page);
    await click("Edit");
    await fill("Description", "Updated");
    assert.equal(await page.getByRole("checkbox").isChecked(), false);
    await click("Save entry");
    await page.getByText(/Draft .*Manual/).waitFor();
    await page.getByLabel("Account menu").click();
    await click("Log out");
    await page.waitForURL("**/login");
    await login();
    await click("Sign in");
    await page.getByText("Welcome, Sample").waitFor();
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


