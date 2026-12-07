import { test } from "node:test";
import assert from "node:assert/strict";
import { partiyaTasdiqMatni, turnirEloniMatni } from "./text.js";

test("shaxmat: tasdiq matni — kim yutgani va kim tasdiqlashi, ismlar escape qilinadi", () => {
  const m = partiyaTasdiqMatni("Final", "Ali", "Vali", "Ali", "<Hasan>");
  assert.match(m, /Final/);
  assert.match(m, /Ali ⚪ — Vali ⚫/);
  assert.match(m, /❓ <b>Ali<\/b> yutdimi\? \(&lt;Hasan&gt; tasdiqlasin\)/);
});

test("shaxmat: tugagan e'londa chempion nomi chiqadi", () => {
  const m = turnirEloniMatni("Ali", ["Ali", "Vali"], "tugadi", "Vali & Co");
  assert.match(m, /🏁 Turnir tugadi\. Chempion: 🏆 <b>Vali &amp; Co<\/b>/);
});

test("shaxmat: chempion noma'lum bo'lsa — oddiy 'tugadi'", () => {
  const m = turnirEloniMatni("Ali", ["Ali"], "tugadi");
  assert.match(m, /🏁 Turnir tugadi\.$/);
});
