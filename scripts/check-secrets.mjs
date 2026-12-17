// Compare values in memory. Print filenames only.
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { parseEnv } from "node:util";
const secrets = [];
for (const service of ["ai-service", "backend", "frontend"]) {
  const path = service + "/.env";
  if (existsSync(path))
    for (const [key, value] of Object.entries(
      parseEnv(readFileSync(path, "utf8")),
    )) {
      if (
        (/KEY|SECRET|TOKEN|PASSWORD/.test(key) && value.length >= 8) ||
        /mongodb.*@/.test(value)
      )
        secrets.push(value);
    }
}
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 32000000 });
const risky =
  /(?:-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|mongodb(?:\+srv)?:\/\/[^/\s]+:[^/\s]+@|AIza[0-9A-Za-z_-]{35}|gh[pousr]_[A-Za-z0-9]{30,})/;
let count = 0;
function check(path, text) {
  count++;
  if (
    risky.test(text) ||
    secrets.some((key) => text.includes(key)) ||
    /(^|\/)\.env($|\.(?!example))/.test(path)
  ) {
    console.error("Review", path);
    process.exitCode = 1;
  }
}
for (const file of git("ls-files", "-co", "--exclude-standard", "-z")
  .split("\0")
  .filter(Boolean)) {
  if (existsSync(file)) check(file, readFileSync(file, "utf8"));
}
for (const commit of git("rev-list", "--all").trim().split("\n")) {
  check(commit, git("show", "--format=", "--no-ext-diff", commit));
}
check("index", git("diff", "--cached"));
if (!existsSync("frontend/dist")) throw Error("Build frontend first");
for (const file of readdirSync("frontend/dist/assets"))
  check(file, readFileSync("frontend/dist/assets/" + file, "utf8"));
check("index.html", readFileSync("frontend/dist/index.html", "utf8"));
console.log("Checked", count, "inputs");
