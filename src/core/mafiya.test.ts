import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mafiyaYozilishOchiqmi } from "./mafiya.js";

test("Mafiyaga yozilish Toshkent bo'yicha soat 21:00 da yopiladi", () => {
  assert.equal(mafiyaYozilishOchiqmi("2026-12-05", new Date("2026-12-05T15:59:59Z")), true);
  assert.equal(mafiyaYozilishOchiqmi("2026-12-05", new Date("2026-12-05T16:00:00Z")), false);
});

test("Toshkentda yangi kun kirgach faqat yangi kunning ro'yxati ochiq", () => {
  const hozir = new Date("2026-12-05T19:00:00Z");
  assert.equal(mafiyaYozilishOchiqmi("2026-12-05", hozir), false);
  assert.equal(mafiyaYozilishOchiqmi("2026-12-06", hozir), true);
});
