import { z } from "zod";
export const env = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    JWT_SECRET: z.string().trim().min(32),
    FRONTEND_ORIGIN: z.url().refine((v) => new URL(v).origin === v),
    AI_URL: z.url(),
    AI_SERVICE_KEY: z.string().trim().min(32),
    NODE_ENV: z
      .enum(["production", "development", "test"])
      .default("development"),
    CROSS_SITE: z.stringbool().default(false),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  })
  .parse(process.env);
export const secure = env.NODE_ENV === "production";
if (
  env.JWT_SECRET === env.AI_SERVICE_KEY ||
  (secure && !env.FRONTEND_ORIGIN.startsWith("https://")) ||
  (!secure && env.CROSS_SITE)
)
  throw Error("Check secrets, HTTPS and cookie settings");
