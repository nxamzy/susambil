import { test } from "node:test";
import assert from "node:assert/strict";
import { turnirGolibMatni, turnirJadvalMatni, turnirRaqibDM, turnirRaundMatni, turnirSovgaDM } from "./text.js";

const RAUNDLAR = [
  {
    nomi: "Chorak final",
    partiyalar: [
      { oq: "Ali", qora: "Vali", golib: "Vali" },
      { oq: "Hasan", qora: "Husan", golib: null },
      { oq: "Sami", qora: null, golib: null },
    ],
  },
  { nomi: "Yarim final", partiyalar: [{ oq: "Vali", qora: "Sami", golib: null }] },
];

test("shaxmat: jadval — ketmoqda: 1-qator sarlavha, 2-qator sovg'a, ostida raundlar va footer", () => {
  const m = turnirJadvalMatni({ egasi: "Jamshid", holat: "ketmoqda", sovga: "Pitsa 🍕", golib: null, raundlar: RAUNDLAR });
  const q = m.split("\n");
  assert.equal(q[0], "♟ <b>Shaxmat turniri</b>");
  assert.equal(q[1], "🎁 Sovg'a: <b>Pitsa 🍕</b>");
  assert.equal(q[2], "");
  assert.equal(q[3], "<b>Chorak final</b>");
  assert.equal(q[q.length - 1], "<i>Natijani tashkilotchi (Jamshid) kiritadi. Durang bo'lsa — qayta o'ynanglar.</i>");
});

test("shaxmat: jadval — sovg'a belgilanmagan bo'lsa virtual deyiladi va /sovga eslatiladi", () => {
  const m = turnirJadvalMatni({ egasi: "Jamshid", holat: "ketmoqda", sovga: null, golib: null, raundlar: [] });
  assert.equal(m.split("\n")[1], "🎁 Sovg'a: virtual 😄 <i>(tashkilotchi /sovga bilan belgilaydi)</i>");
});

test("shaxmat: jadval — partiya qatorlari: hal bo'lgan, kutilayotgan va dam oluvchi", () => {
  const m = turnirJadvalMatni({ egasi: "J", holat: "ketmoqda", sovga: null, golib: null, raundlar: RAUNDLAR });
  // g'olib qalin, yutqazgan chizilgan (g'olib qora yoki oq bo'lishidan qat'i nazar)
  assert.match(m, /^🏆 <b>Vali<\/b> — <s>Ali<\/s>$/m);
  assert.match(m, /^⏳ Hasan — Husan$/m);
  assert.match(m, /^😴 Sami — dam oladi$/m);
  assert.match(m, /^⏳ Vali — Sami$/m);
  // oq yutgan bo'lsa ham yutqazgan — qora
  const oq = turnirJadvalMatni({
    egasi: "J", holat: "ketmoqda", sovga: null, golib: null,
    raundlar: [{ nomi: "Final", partiyalar: [{ oq: "Ali", qora: "Vali", golib: "Ali" }] }],
  });
  assert.match(oq, /^🏆 <b>Ali<\/b> — <s>Vali<\/s>$/m);
  // raundlar orasida bo'sh qator
  assert.match(m, /Sami — dam oladi\n\n<b>Yarim final<\/b>/);
});

test("shaxmat: jadval — tugadi: 1-qator chempion, keyin sovg'a, keyin 'tugadi'; footer — rahmat", () => {
  const m = turnirJadvalMatni({
    egasi: "J", holat: "tugadi", sovga: "Pitsa", golib: "Vali",
    raundlar: [{ nomi: "Final", partiyalar: [{ oq: "Ali", qora: "Vali", golib: "Vali" }] }],
  });
  const q = m.split("\n");
  assert.equal(q[0], "🏆 <b>Chempion: Vali</b>");
  assert.equal(q[1], "🎁 Sovg'a: <b>Pitsa</b>");
  assert.equal(q[2], "♟ Shaxmat turniri tugadi");
  assert.equal(q[q.length - 1], "Hammaga rahmat ♟");
  assert.doesNotMatch(m, /Natijani tashkilotchi/);
  const v = turnirJadvalMatni({ egasi: "J", holat: "tugadi", sovga: null, golib: "Vali", raundlar: [] });
  assert.equal(v.split("\n")[1], "🎁 Virtual sovg'a");
});

test("shaxmat: jadval — bekor qilingan turnir sarlavhasi", () => {
  const m = turnirJadvalMatni({ egasi: "J", holat: "bekor", sovga: "Pitsa", golib: null, raundlar: RAUNDLAR });
  assert.equal(m.split("\n")[0], "✖️ <b>Shaxmat turniri bekor qilindi</b>");
  assert.doesNotMatch(m, /Natijani tashkilotchi/);
});

test("shaxmat: jadval — ismlar va sovg'a HTML'dan tozalanadi", () => {
  for (const holat of ["ketmoqda", "tugadi"] as const) {
    const m = turnirJadvalMatni({
      egasi: "<Egasi>", holat, sovga: "Pitsa <3 & choy", golib: "<Vali>",
      raundlar: [{ nomi: "Final", partiyalar: [{ oq: "<Ali>", qora: "<Vali>", golib: "<Vali>" }, { oq: "<Dam>", qora: null, golib: null }] }],
    });
    assert.ok(!/<(Ali|Vali|Dam|Egasi)>/.test(m), m);
    assert.match(m, /Pitsa &lt;3 &amp; choy/);
    assert.match(m, /&lt;Ali&gt;/);
    assert.match(m, /&lt;Dam&gt; — dam oladi/);
  }
  assert.match(
    turnirJadvalMatni({ egasi: "<Egasi>", holat: "ketmoqda", sovga: null, golib: null, raundlar: [] }),
    /\(&lt;Egasi&gt;\)/,
  );
});

test("shaxmat: jadval — ball, ochko, medal so'zlari yo'q (reyting emas, o'yin)", () => {
  for (const holat of ["yozilish", "ketmoqda", "tugadi", "bekor"] as const) {
    const m = turnirJadvalMatni({ egasi: "J", holat, sovga: "Pitsa", golib: "Vali", raundlar: RAUNDLAR });
    assert.doesNotMatch(m, /ball|ochko|medal|🥇|🥈|🥉/i, holat);
  }
});

test("shaxmat: jadval — juda uzun bo'lsa Telegram chegarasidan oshmaydi", () => {
  const partiyalar = Array.from({ length: 400 }, (_, i) => ({ oq: `Odam-${i}-a`, qora: `Odam-${i}-b`, golib: null }));
  const m = turnirJadvalMatni({ egasi: "J", holat: "ketmoqda", sovga: null, golib: null, raundlar: [{ nomi: "1-raund", partiyalar }] });
  assert.ok(m.length <= 4096);
});

test("shaxmat: raund e'loni — jadval pin qilingani aytiladi, tugmalar haqida gap yo'q", () => {
  const m = turnirRaundMatni("Final", [{ oq: "Ali", qora: "Vali" }, { oq: "<Dam>", qora: null }]);
  assert.match(m, /📌 To'liq jadval guruhda pin qilingan\./);
  assert.match(m, /Durang bo'lsa/);
  assert.doesNotMatch(m, /tugma/);
  assert.match(m, /&lt;Dam&gt; — dam oladi/);
});

test("shaxmat: raqib DM — natijani tashkilotchiga aytish, ismlar escape qilinadi", () => {
  const m = turnirRaqibDM("<Vali>", "oq", "Final");
  assert.match(m, /raqibing — <b>&lt;Vali&gt;<\/b>/);
  assert.match(m, /O'ynab bo'lgach natijani tashkilotchiga ayting\.$/);
  assert.match(turnirRaqibDM(null, "oq", "Final"), /dam olasan/);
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
