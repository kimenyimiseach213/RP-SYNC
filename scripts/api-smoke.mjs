import assert from "node:assert/strict";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const baseUrl = (process.env.SMOKE_BASE_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
let createdNoticeId;
let adminCookie;
let smokeUnitId;
let smokeCohortId;

async function request(path, { method = "GET", body, rawBody, cookie } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined && rawBody === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: rawBody === undefined ? body === undefined ? undefined : JSON.stringify(body) : rawBody,
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { response, data };
}

function sessionCookie(response) {
  const header = response.headers.get("set-cookie") || "";
  const cookie = header.split(";")[0];
  assert.match(cookie, /^rps_session=.+/, "login must set the session cookie");
  return cookie;
}

async function expectStatus(path, expected, options) {
  const { response, data } = await request(path, options);
  assert.equal(response.status, expected, `${options?.method || "GET"} ${path}: ${JSON.stringify(data)}`);
  return data;
}

try {
  const structure = await expectStatus("/api/structure", 200);
  assert.ok(Array.isArray(structure.units) && Array.isArray(structure.cohorts), "structure should return units and cohorts");
  console.log("PASS public structure endpoint");

  const adminLogin = await request("/api/auth/login", { method: "POST", body: { email: "admin@rp.ac.rw", password: "Password123!" } });
  assert.equal(adminLogin.response.status, 200, `admin login: ${JSON.stringify(adminLogin.data)}`);
  adminCookie = sessionCookie(adminLogin.response);
  console.log("PASS bcrypt login and session cookie");

  const smokeName = `API Smoke ${Date.now()}`;
  const createdUnit = await expectStatus("/api/structure", 201, {
    method: "POST", cookie: adminCookie,
    body: { action: "unit", name: smokeName, type: "ACADEMIC" },
  });
  smokeUnitId = createdUnit.unit.id;
  const createdCohort = await expectStatus("/api/structure", 201, {
    method: "POST", cookie: adminCookie,
    body: { action: "cohort", name: "Smoke Year 1", unitId: smokeUnitId },
  });
  smokeCohortId = createdCohort.cohort.id;
  await expectStatus("/api/structure", 200, { method: "DELETE", cookie: adminCookie, body: { id: smokeCohortId, type: "cohort" } });
  smokeCohortId = undefined;
  await expectStatus("/api/structure", 200, { method: "DELETE", cookie: adminCookie, body: { id: smokeUnitId, type: "unit" } });
  smokeUnitId = undefined;
  console.log("PASS protected department and class create/delete");

  await expectStatus("/api/notices", 200, { cookie: adminCookie });
  const created = await expectStatus("/api/notices", 201, {
    method: "POST", cookie: adminCookie,
    body: { title: "API smoke notice", body: "Temporary API verification notice.", audience: "ENTIRE_COLLEGE", type: "GENERAL", urgency: "NORMAL" },
  });
  createdNoticeId = created.noticeId;
  assert.ok(createdNoticeId, "create response should return noticeId");
  const malformed = await request("/api/notices", { method: "POST", cookie: adminCookie, rawBody: "{" });
  assert.equal(malformed.response.status, 400, "malformed JSON should return 400");
  console.log("PASS notice create and list");

  await expectStatus(`/api/notices/${createdNoticeId}`, 200, { cookie: adminCookie });
  await expectStatus(`/api/notices/${createdNoticeId}`, 200, { method: "PATCH", cookie: adminCookie, body: { title: "Updated API smoke notice" } });
  await expectStatus(`/api/notices/${createdNoticeId}`, 200, { method: "PUT", cookie: adminCookie, body: { title: "Replaced API smoke notice", body: "Temporary API verification notice after PUT." } });
  console.log("PASS notice read, PATCH, and PUT");

  const studentLogin = await request("/api/auth/login", { method: "POST", body: { email: "student.it@rp.ac.rw", password: "Password123!" } });
  assert.equal(studentLogin.response.status, 200, `student login: ${JSON.stringify(studentLogin.data)}`);
  const studentCookie = sessionCookie(studentLogin.response);
  await expectStatus("/api/notices", 200, { cookie: studentCookie });
  await expectStatus("/api/notices", 403, { method: "POST", cookie: studentCookie, body: { title: "Should fail", body: "Students cannot publish.", audience: "ENTIRE_COLLEGE" } });
  const receipt = await expectStatus("/api/receipts", 200, { method: "PATCH", cookie: studentCookie, body: { noticeId: createdNoticeId, acknowledge: true } });
  assert.equal(receipt.ok, true);
  console.log("PASS role authorization and receipt acknowledgement");

  await expectStatus("/api/notices", 401);
  await expectStatus(`/api/notices/${createdNoticeId}`, 204, { method: "DELETE", cookie: adminCookie });
  await expectStatus(`/api/notices/${createdNoticeId}`, 404, { cookie: adminCookie });
  createdNoticeId = undefined;
  console.log("PASS authentication and notice delete");
} finally {
  if (createdNoticeId) {
    await request(`/api/notices/${createdNoticeId}`, { method: "DELETE", cookie: adminCookie }).catch(() => {});
  }
  if (smokeCohortId) await request("/api/structure", { method: "DELETE", cookie: adminCookie, body: { id: smokeCohortId, type: "cohort" } }).catch(() => {});
  if (smokeUnitId) await request("/api/structure", { method: "DELETE", cookie: adminCookie, body: { id: smokeUnitId, type: "unit" } }).catch(() => {});
}

console.log(`API smoke checks passed at ${baseUrl}`);
