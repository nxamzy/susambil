import { test } from "node:test";
import assert from "node:assert/strict";
import {
  KEYINGI_MIN_JAVOB,
  aralashtir,
  egasiniTanla,
  misolQatori,
  misollarTanla,
  oyinHisobi,
  oyinJimmi,
  raundYopilsinmi,
  variantlarTanla,
} from "./uydoshOyin.js";
import { SAVOLLAR } from "./uydosh.js";

test("aralashtirish deterministik va elementlarni saqlaydi", () => {
  const a = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.deepEqual(aralashtir(a, "x"), aralashtir(a, "x"));
  assert.deepEqual([...aralashtir(a, "x")].sort(), a);
  assert.deepEqual(a, [1, 2, 3, 4, 5, 6, 7, 8], "asl ro'yxat o'zgarmaydi");
  assert.notDeepEqual(aralashtir(a, "x"), aralashtir(a, "y"));
});

test("egasini tanlash: takrorlanmaydi, qolmasa null", () => {
  assert.equal(egasiniTanla([1, 2], [1], "u"), 2);
  assert.equal(egasiniTanla([1, 2], [1, 2], "u"), null);
  assert.equal(egasiniTanla([], [], "u"), null);
  for (let i = 0; i < 20; i++) assert.ok([3, 4, 5].includes(egasiniTanla([1, 2, 3, 4, 5], [1, 2], `s${i}`)!));
});

test("variantlar: egasi + 3 boshqa, takrorsiz, deterministik", () => {
  const faol = [1, 2, 3, 4, 5, 6, 7];
  const v = variantlarTanla(3, faol, "s");
  assert.equal(v.length, 4);
  assert.ok(v.includes(3));
  assert.equal(new Set(v).size, 4);
  assert.deepEqual(v, variantlarTanla(3, faol, "s"));
  assert.deepEqual([...variantlarTanla(1, [1, 2], "s")].sort(), [1, 2]);
});

test("misollar: 3 ta, faqat javobi bor savollardan", () => {
  const javoblar = Object.fromEntries(SAVOLLAR.map((s) => [s.kod, 0]));
  const m = misollarTanla(javoblar, "s");
  assert.equal(m.length, 3);
  assert.equal(new Set(m).size, 3);
  assert.deepEqual(misollarTanla({ turish: 1 }, "s"), ["turish"]);
});

test("misol qatori: emoji, yorliq va egasi tanlagan variant", () => {
  assert.equal(misolQatori("turish", 3), "⏰ Ertalab: Tushlikka yaqin 😴");
  assert.equal(misolQatori("yo'q", 0), null);
  assert.equal(misolQatori("turish", 99), null);
});

test("raund yopilishi: hamma javob bergan yoki keyingi (>=3 javob)", () => {
  assert.equal(raundYopilsinmi({ javoblar: 5, kerakli: 5, keyingiBosildi: false }), true);
  assert.equal(raundYopilsinmi({ javoblar: 4, kerakli: 5, keyingiBosildi: false }), false);
  assert.equal(raundYopilsinmi({ javoblar: KEYINGI_MIN_JAVOB, kerakli: 8, keyingiBosildi: true }), true);
  assert.equal(raundYopilsinmi({ javoblar: KEYINGI_MIN_JAVOB - 1, kerakli: 8, keyingiBosildi: true }), false);
  // kichik guruh: kerakli 2 bo'lsa 3 javob talab qilinmaydi
  assert.equal(raundYopilsinmi({ javoblar: 2, kerakli: 2, keyingiBosildi: false }), true);
  assert.equal(raundYopilsinmi({ javoblar: 0, kerakli: 0, keyingiBosildi: true }), false);
});

test("o'yin hisobi: ko'p topgan tepada, teng bo'lsa kam urinish, so'ng ism", () => {
  const h = oyinHisobi([
    { userId: 1, ism: "Ali", togri: true },
    { userId: 1, ism: "Ali", togri: false },
    { userId: 2, ism: "Vali", togri: true },
    { userId: 2, ism: "Vali", togri: true },
    { userId: 3, ism: "Gani", togri: true },
  ]);
  assert.deepEqual(h.map((x) => [x.ism, x.togri, x.jami]), [["Vali", 2, 2], ["Gani", 1, 1], ["Ali", 1, 2]]);
});

test("o'yin jimligi: 2 soatdan keyin", () => {
  const bosh = new Date("2026-12-10T10:00:00Z");
  assert.equal(oyinJimmi(bosh, new Date("2026-12-10T11:59:00Z")), false);
  assert.equal(oyinJimmi(bosh, new Date("2026-12-10T12:01:00Z")), true);
});
