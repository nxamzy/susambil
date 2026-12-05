import { test } from "node:test";
import assert from "node:assert/strict";
import {
  QUTI_OCHILISH,
  hisobotKerakmi,
  hisobotXulosasi,
  ishora,
  ishoralarRoyxati,
  maktubOchiqmi,
  ochiqmi,
  xonalarTartibi,
  yilYakuniOchiqmi,
} from "./uydoshQuti.js";
import { asosiyHarakat, yilSlaydlari, type YilKirish } from "./uydoshYilYakuni.js";

test("quti 1-yanvar 00:00 Toshkentda ochiladi (31-dekabr 19:00 UTC)", () => {
  assert.equal(maktubOchiqmi(new Date("2026-12-31T18:59:59Z")), false);
  assert.equal(maktubOchiqmi(new Date("2026-12-31T19:00:00Z")), true);
  assert.equal(ochiqmi(QUTI_OCHILISH, new Date("2027-01-01T00:00:00+05:00")), true);
  assert.equal(yilYakuniOchiqmi(new Date("2026-12-27T18:59:00Z")), false);
  assert.equal(yilYakuniOchiqmi(new Date("2026-12-27T19:00:00Z")), true);
});

test("ishoralar: xona, sirli, o'zidan; tartib yuboruvchini oshkor qilmaydi", () => {
  assert.equal(ishora({ oziga: false, imzosiz: false, xona: 3 }), "🚪 3-xonadan kimdir");
  assert.equal(ishora({ oziga: false, imzosiz: true, xona: 3 }), "🕵️ Sirli kimdir");
  assert.equal(ishora({ oziga: true, imzosiz: true, xona: 3 }), "💌 O'zingdan");
  assert.equal(ishora({ oziga: false, imzosiz: false, xona: null }), "🚪 Uydoshlardan kimdir");
  const r = ishoralarRoyxati([
    { oziga: false, imzosiz: true, xona: 1 },
    { oziga: true, imzosiz: false, xona: 2 },
    { oziga: false, imzosiz: false, xona: 4 },
  ]);
  assert.equal(r.length, 3);
  assert.deepEqual(r, [...r].sort((a, b) => a.localeCompare(b)));
});

const T = (s: string) => new Date(s);

test("hisobot: 20:00 dan oldin yo'q, keyin bor", () => {
  const p = { oxirgiHisobot: null, oxirgiTugadi: T("2026-12-10T05:00:00Z"), tugatganlar: 2 };
  assert.equal(hisobotKerakmi({ ...p, hozir: T("2026-12-10T14:59:00Z") }), false); // 19:59 Toshkent
  assert.equal(hisobotKerakmi({ ...p, hozir: T("2026-12-10T15:00:00Z") }), true); // 20:00
});

test("hisobot: bir kunda bitta; yangi urinish bo'lmasa yo'q; 2 kishidan kam yo'q", () => {
  const hozir = T("2026-12-11T16:00:00Z"); // 21:00 Toshkent, 11-dekabr
  // Bugun yuborilgan
  assert.equal(
    hisobotKerakmi({ hozir, oxirgiHisobot: T("2026-12-11T15:10:00Z"), oxirgiTugadi: T("2026-12-11T15:30:00Z"), tugatganlar: 3 }),
    false,
  );
  // Kecha yuborilgan, undan keyin yangi urinish
  assert.equal(
    hisobotKerakmi({ hozir, oxirgiHisobot: T("2026-12-10T15:10:00Z"), oxirgiTugadi: T("2026-12-11T05:00:00Z"), tugatganlar: 3 }),
    true,
  );
  // Kecha yuborilgan, yangi urinish yo'q
  assert.equal(
    hisobotKerakmi({ hozir, oxirgiHisobot: T("2026-12-10T15:10:00Z"), oxirgiTugadi: T("2026-12-10T10:00:00Z"), tugatganlar: 3 }),
    false,
  );
  assert.equal(hisobotKerakmi({ hozir, oxirgiHisobot: null, oxirgiTugadi: T("2026-12-11T05:00:00Z"), tugatganlar: 1 }), false);
  // Toshkent sanasi: 10-dekabr 18:30 UTC = 23:30 Toshkent (kecha) -> bugun yana ketadi
  assert.equal(
    hisobotKerakmi({
      hozir: T("2026-12-11T15:30:00Z"),
      oxirgiHisobot: T("2026-12-10T18:30:00Z"),
      oxirgiTugadi: T("2026-12-11T10:00:00Z"),
      tugatganlar: 2,
    }),
    true,
  );
  // 10-dekabr 20:00 UTC = 11-dekabr 01:00 Toshkent (UTC bo'yicha kecha, Toshkent bo'yicha BUGUN) -> ketmaydi
  assert.equal(
    hisobotKerakmi({
      hozir: T("2026-12-11T15:30:00Z"),
      oxirgiHisobot: T("2026-12-10T20:00:00Z"),
      oxirgiTugadi: T("2026-12-11T10:00:00Z"),
      tugatganlar: 2,
    }),
    false,
  );
});

test("hisobot xulosasi: eng yaxshi, eng kam, o'rtacha, teng holat", () => {
  const x = hisobotXulosasi([
    { ism: "Ali", togri: 9, jami: 10, tugadi: "2026-12-10T10:00:00Z" },
    { ism: "Vali", togri: 2, jami: 10, tugadi: "2026-12-10T11:00:00Z" },
    { ism: "Gani", togri: 5, jami: 10, tugadi: "2026-12-10T12:00:00Z" },
  ])!;
  assert.equal(x.eng.ism, "Ali");
  assert.equal(x.kam.ism, "Vali");
  assert.equal(x.ortacha, 5.3);
  assert.equal(x.soni, 3);
  assert.equal(x.teng, false);
  const t = hisobotXulosasi([
    { ism: "A", togri: 4, jami: 10, tugadi: "2026-12-10T10:00:00Z" },
    { ism: "B", togri: 4, jami: 10, tugadi: "2026-12-10T11:00:00Z" },
  ])!;
  assert.equal(t.teng, true);
  assert.equal(t.eng.ism, "A");
  assert.equal(t.kam.ism, "B");
  assert.equal(hisobotXulosasi([]), null);
});

test("xonalar tartibi: jami kamayishi, teng bo'lsa raqam", () => {
  const r = xonalarTartibi([
    { raqam: 2, chiroq: 3, testlar: 1 },
    { raqam: 1, chiroq: 2, testlar: 2 },
    { raqam: 3, chiroq: 9, testlar: 0 },
  ]);
  assert.deepEqual(r.map((x) => [x.raqam, x.jami]), [[3, 9], [1, 4], [2, 4]]);
});

const KIRISH: YilKirish = {
  ism: "Ali", faollik: { navbat: 4, tasdiq: 9, tolov: 50, vazifa: 2 }, musorBajarilgan: 6, navbatTopshirgan: 4,
  meniOynaganlar: 7, menOynaganlar: 3, meniBiladi: { ism: "Vali", togri: 9, jami: 10 },
  menBilaman: { ism: "Gani", togri: 8, jami: 10 }, tilaklar: 2, maktublar: 1,
};

test("yil yakuni: 5–8 slayd, har birida maydonlar to'liq", () => {
  const toliq = yilSlaydlari(KIRISH);
  assert.equal(toliq.length, 8);
  const bosh = yilSlaydlari({
    ism: "Bo'sh", faollik: {}, musorBajarilgan: 0, navbatTopshirgan: 0, meniOynaganlar: 0, menOynaganlar: 0,
    meniBiladi: null, menBilaman: null, tilaklar: 0, maktublar: 0,
  });
  assert.equal(bosh.length, 5);
  for (const s of [...toliq, ...bosh]) {
    assert.ok(s.emoji && s.sarlavha && s.izoh);
    assert.equal(typeof s.raqam, "number");
  }
});

test("yil yakuni: to'lov harakati hisobga ham, matnga ham kirmaydi", () => {
  assert.deepEqual(asosiyHarakat({ tolov: 99, tasdiq: 3 }), { tur: "tasdiq", soni: 3 });
  assert.equal(asosiyHarakat({ tolov: 5 }), null);
  const s = yilSlaydlari(KIRISH).find((x) => x.sarlavha === "Botdagi harakatlaring")!;
  assert.equal(s.raqam, 4 + 9 + 2); // tolov: 50 hisobga olinmaydi
  assert.ok(!/to'lov/i.test(JSON.stringify(yilSlaydlari(KIRISH))));
});
