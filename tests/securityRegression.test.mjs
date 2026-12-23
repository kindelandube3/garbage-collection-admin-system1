import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("opt-out repository is scoped by company_id", () => {
  const src = read("src/repositories/customerRepository.ts");
  assert.match(src, /export async function setCustomerOptOutByNumber\(\s*companyId: string/);
  assert.match(src, /\.eq\("company_id", companyId\)/);
  assert.match(src, /\.eq\("whatsapp_number", cleaned\)/);
});

test("login route enforces rate limiting", () => {
  const src = read("src/app/api/auth/login/route.ts");
  assert.match(src, /checkLoginRateLimit/);
  assert.match(src, /status:\s*429/);
  assert.match(src, /Retry-After/);
});

test("staff role validation allows all supported roles", () => {
  const src = read("src/services/adminService.ts");
  assert.match(src, /admin, finance, operations, supervisor, support, fleet_manager/);
  assert.doesNotMatch(src, /Role must be admin, finance, or operations\./);
});
