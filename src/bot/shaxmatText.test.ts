import { test } from "node:test";
import assert from "node:assert/strict";
import { partiyaTasdiqMatni, turnirEloniMatni, turnirGolibMatni, turnirSovgaDM } from "./text.js";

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

test("shaxmat: e'londa sovg'a bo'lsa chiqadi (escape bilan), bo'lmasa yo'q", () => {
  const bor = turnirEloniMatni("Ali", ["Ali"], "yozilish", null, "Pitsa <3");
  assert.match(bor, /🎁 Sovg'a: <b>Pitsa &lt;3<\/b>/);
  const yoq = turnirEloniMatni("Ali", ["Ali"], "yozilish");
  assert.doesNotMatch(yoq, /🎁/);
});

test("shaxmat: chempion e'lonida sovg'a escape qilinadi, haqiqiy bo'lsa kim topshirishi", () => {
  const m = turnirGolibMatni("Vali", { oq: "Ali", qora: "Vali" }, "<b>Pitsa</b>", true, "Hasan", "Ali");
  assert.match(m, /🎁 Chempionga sovg'a: <b>&lt;b&gt;Pitsa&lt;\/b&gt;<\/b> \(Hasan topshiradi\)/);
  assert.match(m, /🥈 Finalchi Ali — faxriy finalchi 🎖/);
  const v = turnirGolibMatni("Vali", null, "🏆 Oltin kubok", false, "Hasan");
  assert.doesNotMatch(v, /topshiradi/);
  assert.doesNotMatch(v, /Finalchi/);
});

test("shaxmat: sovg'a DM — chempion sovg'ani, finalchi faxriy unvonni oladi", () => {
  assert.match(turnirSovgaDM("Pitsa & choy", true, false), /<b>Pitsa &amp; choy<\/b>/);
  assert.match(turnirSovgaDM("x", false, true), /faxriy finalchi/);
});
