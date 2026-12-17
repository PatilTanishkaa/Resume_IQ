import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
const db = "resumeiq_test_" + randomUUID().replaceAll("-", "");
const origin = "http://localhost:5173";
Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: randomUUID(),
  AI_SERVICE_KEY: randomUUID(),
  AI_URL: "http://127.0.0.1:1",
  FRONTEND_ORIGIN: origin,
  MONGODB_URI: "mongodb://127.0.0.1:27017/" + db,
});
const { app } = await import("../app.js");
const { User, Profile } = await import("../models/index.js");
test("authentication and profile lifecycle on isolated local MongoDB", async (t) => {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 4000,
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === db)
      await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Promise.all([User.init(), Profile.init()]);
  await new Promise((resolve) =>
    server.listening ? resolve() : server.once("listening", resolve),
  );
  let cookie = "";
  async function call(method, path, status, body, from = origin) {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method,
        headers: {
          cookie,
          origin: from,
          "x-resumeiq": "1",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
    const response = await res.json();
    assert.equal(res.status, status, path + JSON.stringify(response.error));
    if (res.headers.has("set-cookie")) {
      assert.match(res.headers.get("set-cookie"), /HttpOnly/);
      cookie = res.headers.get("set-cookie").split(";")[0];
    }
    assert.ok(!JSON.stringify(response).includes("passwordHash"));
    return response.data;
  }
  const credentials = {
    email: " A@Example.org ",
    password: randomUUID() + "a2",
  };
  const signup = { ...credentials, name: "Alice" };
  await call("GET", "profile", 401);
  await call("POST", "auth/register", 403, signup, "https://other.example");
  await call("POST", "auth/register", 400, { ...signup, password: "123" });
  assert.equal(
    (await call("POST", "auth/register", 201, signup)).email,
    "a@example.org",
  );
  await call("POST", "auth/register", 409, {
    ...signup,
    email: "a@example.org",
  });
  assert.equal((await call("GET", "auth/me", 200)).name, "Alice");
  const fact = {
    id: randomUUID(),
    section: "Projects",
    fields: { "Project name": "Compiler" },
    confirmed: true,
  };
  const put = (revision, facts, status = 200) =>
    call("PUT", "profile", status, { revision, facts });
  await put(null, [{ ...fact, independentlyVerified: true }], 400);
  await put(null, [fact, fact], 400);
  const first = await put(null, [fact]);
  assert.equal(first.completion, 17);
  assert.ok(first.facts[0].confirmedAt);
  assert.equal(first.facts[0].independentlyVerified, false);
  fact.fields.Description = "First release";
  fact.confirmed = false;
  const edited = await put(first.revision, [fact]);
  assert.equal(edited.facts[0].id, fact.id);
  assert.equal(edited.completion, 0);
  await put(first.revision, [], 409);
  const replay = cookie;
  await call("POST", "auth/logout", 200);
  cookie = replay;
  await call("GET", "auth/me", 401);
  await call("POST", "auth/register", 201, {
    ...signup,
    email: "b@example.org",
  });
  assert.deepEqual((await call("GET", "profile", 200)).facts, []);
  await put(edited.revision, [], 409);
  await call("DELETE", "profile", 409, { revision: edited.revision });
  await call("POST", "auth/login", 401, {
    ...credentials,
    password: credentials.password + "b",
  });
  await call("POST", "auth/login", 200, credentials);
  assert.equal(
    (await call("GET", "profile", 200)).facts[0].fields.Description,
    "First release",
  );
  await call("DELETE", "profile", 200, { revision: edited.revision });
  assert.equal((await call("GET", "profile", 200)).revision, null);
});
