import { test } from "node:test";
import assert from "node:assert/strict";
import { YUTUQ_KODLARI, yutuqlarniHisobla, type YutuqHisobi } from "./uydoshYutuq.js";

const BOSH: YutuqHisobi = {
  testlar: 0, tanishlar: 0, uydoshlar: 10, mukammal: 0, meniOynaganlar: 0, tilaklar: 0, maktublar: 0,
  chiroqKunlari: 0, mafiyaKechalari: 0, ovozlar: 0, umumiySavollar: 12, korinishSaqlangan: false, tabriknomalar: 0,
};
const ol = (h: YutuqHisobi, kod: string) => yutuqlarniHisobla(h).find((y) => y.kod === kod)!;

test("12 ta yutuq, kodlar takrorlanmaydi, boshida hech biri olinmagan", () => {
  const y = yutuqlarniHisobla(BOSH);
  assert.equal(y.length, 12);
  assert.equal(new Set(YUTUQ_KODLARI).size, 12);
  assert.ok(y.every((x) => !x.olindi && x.emoji && x.nom && x.izoh));
});

test("progress maqsaddan oshmaydi", () => {
  const y = ol({ ...BOSH, testlar: 9 }, "josus");
  assert.equal(y.progress, "5/5");
  assert.ok(y.olindi);
  assert.equal(ol({ ...BOSH, testlar: 3 }, "josus").progress, "3/5");
  assert.ok(!ol({ ...BOSH, testlar: 3 }, "josus").olindi);
});

test("birinchi qadam, bezakchi, afsona", () => {
  assert.ok(ol({ ...BOSH, testlar: 1 }, "birinchi_qadam").olindi);
  assert.ok(ol({ ...BOSH, korinishSaqlangan: true }, "bezakchi").olindi);
  assert.equal(ol(BOSH, "bezakchi").progress, "0/1");
  assert.ok(ol({ ...BOSH, mukammal: 1 }, "afsona").olindi);
});

test("hammani bilaman: har bir uydosh; uydosh yo'q bo'lsa ochilmaydi", () => {
  assert.equal(ol({ ...BOSH, tanishlar: 4 }, "hammani_bilaman").progress, "4/10");
  assert.ok(ol({ ...BOSH, tanishlar: 10 }, "hammani_bilaman").olindi);
  assert.ok(!ol({ ...BOSH, tanishlar: 0, uydoshlar: 0 }, "hammani_bilaman").olindi);
});

test("saylovchi: hamma savolga ovoz; qolganlari chegaralari", () => {
  assert.ok(ol({ ...BOSH, ovozlar: 12 }, "saylovchi").olindi);
  assert.ok(!ol({ ...BOSH, ovozlar: 11 }, "saylovchi").olindi);
  assert.ok(ol({ ...BOSH, meniOynaganlar: 5 }, "mashhur").olindi);
  assert.ok(ol({ ...BOSH, tilaklar: 3 }, "tilakchi").olindi);
  assert.ok(ol({ ...BOSH, maktublar: 1 }, "pochtachi").olindi);
  assert.ok(ol({ ...BOSH, chiroqKunlari: 7 }, "chiroqchi").olindi);
  assert.ok(ol({ ...BOSH, mafiyaKechalari: 3 }, "mafiyachi").olindi);
  assert.ok(ol({ ...BOSH, tabriknomalar: 3 }, "qorbobo").olindi);
});
