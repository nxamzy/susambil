import { test } from "node:test";
import assert from "node:assert/strict";
import { RASM_MAX_BAYT, rasmniOqi } from "./uydoshRasm.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const url = (mime: string, b: Buffer) => `data:${mime};base64,${b.toString("base64")}`;

test("to'g'ri PNG va JPEG qabul qilinadi", () => {
  const p = rasmniOqi(url("image/png", PNG));
  assert.ok(p.ok && p.mime === "image/png" && p.bayt.equals(PNG));
  const j = rasmniOqi(url("image/jpeg", JPEG));
  assert.ok(j.ok && j.mime === "image/jpeg");
});

test("boshqa tur, noto'g'ri sarlavha, noto'g'ri baytlar rad etiladi", () => {
  assert.equal(rasmniOqi(url("image/gif", PNG)).ok, false);
  assert.equal(rasmniOqi(url("image/png", JPEG)).ok, false); // e'lon PNG, aslida JPEG
  assert.equal(rasmniOqi(url("image/jpeg", Buffer.from("<svg onload=x>"))).ok, false);
  assert.equal(rasmniOqi("rasm").ok, false);
  assert.equal(rasmniOqi(null).ok, false);
  assert.equal(rasmniOqi("data:image/png;base64,").ok, false);
  assert.equal(rasmniOqi("data:image/png;base64,@@@").ok, false);
});

test("hajm chegarasi: 2.5 MB dan katta rad etiladi", () => {
  const katta = Buffer.concat([PNG, Buffer.alloc(RASM_MAX_BAYT)]);
  assert.equal(rasmniOqi(url("image/png", katta)).ok, false);
  const chegarada = Buffer.concat([PNG, Buffer.alloc(RASM_MAX_BAYT - PNG.length)]);
  assert.equal(rasmniOqi(url("image/png", chegarada)).ok, true);
});
