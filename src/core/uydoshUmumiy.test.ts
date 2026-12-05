import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UMUMIY_SAVOLLAR,
  engYuqorilar,
  ovozlarniSana,
  umumiySavolOl,
  unvonlarniHisobla,
  yetakchilar,
} from "./uydoshUmumiy.js";

test("12 ta savol: kodlar takrorlanmaydi, unvon bor, kerakli kodlar mavjud", () => {
  assert.equal(UMUMIY_SAVOLLAR.length, 12);
  assert.equal(new Set(UMUMIY_SAVOLLAR.map((s) => s.kod)).size, 12);
  for (const kod of ["hojatxona", "uyqu", "chekish", "oshpaz", "araz", "kasal", "ishchan", "faol"]) {
    assert.ok(umumiySavolOl(kod), kod);
  }
  assert.equal(umumiySavolOl("hojatxona")?.unvon, "🚽 Hojatxona qiroli");
  assert.equal(umumiySavolOl("yo'q"), undefined);
});

test("ovozlarni sanash: ko'p ovoz tepada, teng bo'lsa id kichigi", () => {
  assert.deepEqual(ovozlarniSana([5, 3, 5, 3, 9]), [
    { id: 3, ovoz: 2 },
    { id: 5, ovoz: 2 },
    { id: 9, ovoz: 1 },
  ]);
  assert.deepEqual(ovozlarniSana([]), []);
});

test("top 3 qirqiladi", () => {
  const s = ovozlarniSana([1, 1, 1, 2, 2, 3, 4]);
  assert.deepEqual(engYuqorilar(s).map((x) => x.id), [1, 2, 3]);
});

test("yetakchi: kamida 2 ovoz; tenglarning hammasi egasi", () => {
  assert.deepEqual(yetakchilar(ovozlarniSana([1, 2, 3])), []);
  assert.deepEqual(yetakchilar(ovozlarniSana([1, 1, 2])), [1]);
  assert.deepEqual(yetakchilar(ovozlarniSana([1, 1, 2, 2, 3])), [1, 2]);
  assert.deepEqual(yetakchilar([]), []);
});

test("unvonlar: faqat birinchi o'rin (>=2 ovoz), savollar tartibida", () => {
  const m = unvonlarniHisobla([
    { savolKod: "uyqu", kimgaId: 7 },
    { savolKod: "uyqu", kimgaId: 7 },
    { savolKod: "hojatxona", kimgaId: 7 },
    { savolKod: "hojatxona", kimgaId: 7 },
    { savolKod: "hojatxona", kimgaId: 8 },
    { savolKod: "oshpaz", kimgaId: 8 },
  ]);
  assert.deepEqual(m.get(7), ["🚽 Hojatxona qiroli", "😴 Uyqu chempioni"]);
  assert.equal(m.get(8), undefined);
});
