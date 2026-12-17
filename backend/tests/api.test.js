import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
const db = "resumeiq_test_" + randomUUID().replaceAll("-", "");
const origin = "http://localhost:5173";
Object.assign(process.env, {
  NODE_ENV: "test",
  AI_DAILY_LIMIT: "1",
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
  for (const route of [
    "resumes/versions",
    "companies/reports",
    "applications",
    "tailor/suggestions/000000000000000000000000",
  ])
    await call("GET", route, 401);
  await call("GET", "resumes", 401);
  await call("GET", "ats/reports", 401);
  await call("POST", "ats/analyze", 401, {});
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
  const snapshot = await call("POST", "resumes/versions", 200, {
    title: "Original",
    draft: true,
    blocks: [{ heading: "Projects", entries: ["Compiler"] }],
  });
  fact.fields.Description = "First release";
  fact.confirmed = false;
  const edited = await put(first.revision, [fact]);
  assert.equal(edited.facts[0].id, fact.id);
  assert.equal(edited.completion, 0);
  await put(first.revision, [], 409);
  const replay = cookie;
  const { Job } = await import("../models/intelligence.js");
  const { Usage } = await import("../models/studio.js");
  const user = await call("GET", "auth/me", 200);
  const job = await Job.create({
    userId: user.id,
    company: "Example",
    title: "Assistant",
    text: "Required: Python",
    requirements: { required: ["Python"], fields: {} },
  });
  await Usage.init();
  const query = {
    company: "Example",
    jobId: job.id,
    confirmed: true,
    external: true,
  };
  await call("POST", "companies/research", 400, { ...query, confirmed: false });
  await call("POST", "companies/research", 503, query);
  await call("POST", "companies/research", 429, query);
  await call("POST", "resumes/versions", 422, {
    title: "Original",
    draft: true,
    blocks: [
      {
        heading: "Projects",
        entries: [Object.values(edited.facts[0].fields).join(" | ")],
      },
    ],
  });
  await call("GET", "resumes/versions/" + snapshot._id + "/export", 409);
  const restored = await call("POST", "resumes/versions", 200, {
    title: "Copy",
    parentId: snapshot._id,
    draft: false,
    blocks: snapshot.blocks,
  });
  assert.equal(restored.parentId, snapshot._id);
  assert.equal(
    (await call("GET", "resumes/versions/" + snapshot._id, 200)).title,
    "Original",
  );
  await call("DELETE", "resumes/versions/" + restored._id, 200);
  const listing = {
    company: "Example",
    title: "Assistant",
    url: "",
    status: "Interested",
  };
  const appRow = await call("POST", "applications", 200, listing);
  assert.equal(
    (
      await call("PATCH", "applications/" + appRow._id, 200, {
        ...listing,
        status: "Interview",
      })
    ).status,
    "Interview",
  );
  await call("DELETE", "applications/" + appRow._id, 200);
  await call("GET", "applications/" + appRow._id, 404);
  await call("POST", "applications", 400, {
    company: "Example",
    title: "Student",
    status: "Applied",
    url: "javascript:alert(1)",
  });
  await call("POST", "companies/research", 400, {
    company: "Example",
    confirmed: false,
  });
  await call("POST", "resumes/versions", 422, {
    title: "Fake",
    draft: false,
    blocks: [{ heading: "Skills", entries: ["Unsupported"] }],
  });
  await call("POST", "jobs/analyze", 400, { text: "x" });
  await call("POST", "jobs/analyze", 503, { text: "Required: JavaScript" });
  await call("POST", "resumes/upload", 400, {});
  await call("POST", "auth/logout", 200);
  cookie = replay;
  await call("GET", "auth/me", 401);
  await call("POST", "auth/register", 201, {
    ...signup,
    email: "b@example.org",
  });
  assert.deepEqual((await call("GET", "profile", 200)).facts, []);
  await call("GET", "resumes/versions/" + snapshot._id, 404);
  await call("POST", "companies/research", 404, query);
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
  await call("DELETE", "auth/account", 403, {
    password: "Incorrect123!",
    confirm: "DELETE",
  });
  const session = cookie;
  await call("DELETE", "auth/account", 200, {
    password: credentials.password,
    confirm: "DELETE",
  });
  cookie = session;
  await call("GET", "auth/me", 401);
  for (const model of Object.values(mongoose.models)) {
    const field =
      model === Profile ? "owner" : model === User ? "_id" : "userId";
    assert.equal(
      await model.countDocuments({ [field]: user.id }),
      0,
      model.modelName,
    );
  }
  assert.equal(await User.countDocuments({ email: "b@example.org" }), 1);
});
