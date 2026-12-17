import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const secret = () => randomBytes(32).toString("hex");
const key = secret();
const paths = ["backend", "ai-service", "frontend"];
if (paths.some((p) => existsSync(p + "/.env")))
  throw Error(
    "Existing environment found. Configure manually to preserve your settings.",
  );
for (const path of paths) {
  const content = readFileSync(path + "/.env.example", "utf8")
    .replace("AI_SERVICE_KEY=", "AI_SERVICE_KEY=" + key)
    .replace("JWT_SECRET=", "JWT_SECRET=" + secret());
  writeFileSync(path + "/.env", content, { flag: "wx", mode: 0o600 });
}
