import assert from "node:assert/strict";
import { test } from "node:test";
import { yutuqlarniHisobla, type YutuqlarHisobi } from "./yutuqlar.js";

const boshHisob: YutuqlarHisobi = { vazifa: 0, navbat: 0, tasdiq: 0, musor: 0, narsa: 0, mafiya: 0 };

test("harakat bo‘lmasa, birorta yutuq ochilmaydi", () => {
  const yutuqlar = yutuqlarniHisobla(boshHisob);

  assert.equal(yutuqlar.length, 8);
  assert.ok(yutuqlar.every((yutuq) => !yutuq.ochildi && yutuq.bajarildi === 0));
});

test("yutuq mezonga yetganda ochiladi va ko‘rsatiladigan hisob mezondan oshmaydi", () => {
  const yutuqlar = yutuqlarniHisobla({ ...boshHisob, vazifa: 8, musor: 3, narsa: 2, mafiya: 1 });
  const natijalar = Object.fromEntries(yutuqlar.map((yutuq) => [yutuq.kod, yutuq]));

  assert.deepEqual(yutuqlar.filter((yutuq) => yutuq.ochildi).map((yutuq) => yutuq.kod), [
    "birinchi_vazifa", "ozodalik_ustasi", "musor_navbatchisi", "kechki_jamoa",
  ]);
  assert.equal(natijalar.ozodalik_ustasi?.bajarildi, 5);
  assert.equal(natijalar.uy_gamxori?.bajarildi, 2);
  assert.equal(natijalar.mafiya_oqshomlari?.ochildi, false);
});

test("Mini App uchun har bir yutuq nomi va mezoni mavjud", () => {
  const yutuqlar = yutuqlarniHisobla(boshHisob);
  assert.ok(yutuqlar.every(({ nom, izoh, kerak }) => nom.length > 0 && izoh.length > 0 && kerak > 0));
});
