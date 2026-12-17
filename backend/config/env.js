import { z } from "zod";
export const env = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    JWT_SECRET: z.string().trim().min(32),
    FRONTEND_ORIGIN: z
      .url()
      .refine((v) => URL.canParse(v) && new URL(v).origin === v),
    AI_URL: z
      .url({ protocol: /^https?$/ })
      .refine((v) => URL.canParse(v) && new URL(v).origin === v),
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
  (secure && !env.AI_URL.startsWith("https://")) ||
  (secure && !env.MONGODB_URI.startsWith("mongodb+srv://")) ||
  (secure &&
    /[?&](tls=false|ssl=false|tlsInsecure=true|tlsAllowInvalidCertificates=true|tlsAllowInvalidHostnames=true)/i.test(
      env.MONGODB_URI,
    )) ||
  (secure && !env.FRONTEND_ORIGIN.startsWith("https://")) ||
  (!secure && env.CROSS_SITE)
)
  throw Error("Check secrets, HTTPS and cookie settings");
