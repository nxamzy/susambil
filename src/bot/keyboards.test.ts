import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_PANEL_TUGMA,
  bolimTugmasimi,
  MENING_NAVBATIM_TUGMA,
  MENYU,
  MUSOR_TUGMA,
  SHIKOYAT_TUGMA,
  turnirGolibKeyboard,
  turnirJadvalKeyboard,
  turnirPartiyalarKeyboard,
  turnirTasdiqKeyboard,
} from "./keyboards.js";

test("bo'lim: pastki menyuning har bir tugmasi — boshqa bo'limga o'tish", () => {
  for (const t of [...Object.values(MENYU), SHIKOYAT_TUGMA, ADMIN_PANEL_TUGMA, MENING_NAVBATIM_TUGMA, MUSOR_TUGMA]) {
    assert.ok(bolimTugmasimi(t), t);
  }
});

test("bo'lim: buyruq ham bo'lim almashishi", () => {
  assert.ok(bolimTugmasimi("/start"));
  assert.ok(bolimTugmasimi("/musor"));
});

test("bo'lim: jarayonga yozilgan oddiy matn bo'lim emas — eski xabarlar o'chmaydi", () => {
  for (const t of ["400000", "Bumaga tugadi", "Ali", "📋 Navbatlar"]) {
    assert.equal(bolimTugmasimi(t), false, t);
  }
});

/** Klaviaturadagi hamma tugma: [matn, callback_data]. */
function tugmalar(kb: { inline_keyboard: readonly (readonly object[])[] }): [string, string][] {
  return kb.inline_keyboard.flat().map((t) => {
    const x = t as { text: string; callback_data?: string };
    return [x.text, x.callback_data ?? ""];
  });
}

function qisqami(kb: { inline_keyboard: readonly (readonly object[])[] }): void {
  for (const [, data] of tugmalar(kb)) assert.ok(Buffer.byteLength(data) <= 64, data);
}

const KATTA = 2147483647;

test("shaxmat: jadval tugmalari — natija kiritish va bekor qilish", () => {
  const kb = turnirJadvalKeyboard(7);
  assert.deepEqual(tugmalar(kb), [
    ["✍️ Natija kiritish", "shaxmat_kirit:7"],
    ["✖️ Bekor qilish", "shaxmat_bekor:7"],
  ]);
  qisqami(turnirJadvalKeyboard(KATTA));
});

test("shaxmat: partiyalar tugmalari — ✅/⏳ va oxirida yopish", () => {
  const kb = turnirPartiyalarKeyboard(7, [
    { id: 11, oq: "Ali", qora: "Vali", golib: "Ali" },
    { id: 12, oq: "Hasan", qora: "Husan", golib: null },
  ]);
  assert.deepEqual(tugmalar(kb), [
    ["✅ Ali – Vali", "shaxmat_p:11"],
    ["⏳ Hasan – Husan", "shaxmat_p:12"],
    ["⬅️ Yopish", "shaxmat_jadval:7"],
  ]);
  // Har partiya o'z qatorida.
  assert.equal(kb.inline_keyboard.length, 3);
  qisqami(turnirPartiyalarKeyboard(KATTA, [{ id: KATTA, oq: "A", qora: "B", golib: null }]));
});

test("shaxmat: g'olib tugmalari — ikkala o'yinchi bir qatorda, ortga turnirning partiyalar ro'yxatiga", () => {
  const kb = turnirGolibKeyboard(7, 11, { id: 3, ism: "Ali" }, { id: 4, ism: "Vali" });
  assert.deepEqual(tugmalar(kb), [
    ["🏆 Ali", "shaxmat_natija:11:3"],
    ["🏆 Vali", "shaxmat_natija:11:4"],
    ["⬅️ Ortga", "shaxmat_kirit:7"],
  ]);
  assert.equal(kb.inline_keyboard.length, 2);
  qisqami(turnirGolibKeyboard(KATTA, KATTA, { id: KATTA, ism: "A" }, { id: KATTA, ism: "B" }));
});

test("shaxmat: tasdiq tugmalari — callback_data 64 baytdan oshmaydi", () => {
  const kb = turnirTasdiqKeyboard(KATTA, { id: KATTA, ism: "Ali" });
  assert.deepEqual(tugmalar(kb), [
    ["✅ Ha, Ali yutdi", `shaxmat_tasdiq:${KATTA}:${KATTA}`],
    ["⬅️ Ortga", `shaxmat_p:${KATTA}`],
  ]);
  qisqami(kb);
});
