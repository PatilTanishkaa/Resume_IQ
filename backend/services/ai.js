import { env } from "../config/env.js";
export async function aiReady() {
  try {
    const res = await fetch(new URL("/health", env.AI_URL), {
      headers: { "X-Service-Key": env.AI_SERVICE_KEY },
      signal: AbortSignal.timeout(2500),
      redirect: "error",
    });
    const body = await res.json();
    return res.ok && body.ok === true && body.service === "resumeiq-ai";
  } catch {
    return false;
  }
}
