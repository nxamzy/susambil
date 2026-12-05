import { test } from "node:test";
import assert from "node:assert/strict";
import { eslatmaKeldimi, jamoaYigildimi, mafiyaSoni, rollarniTarqat, vaqtniTekshir } from "./uydoshMafiya.js";

const HOZIR = new Date("2026-12-10T10:00:00Z"); // 15:00 Toshkent

test("vaqt: HH:MM, bugun, kelajakda", () => {
  const ok = vaqtniTekshir("21:00", HOZIR);
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.soat, "21:00");
    assert.equal(ok.lahza.toISOString(), "2026-12-10T16:00:00.000Z");
  }
  assert.ok(vaqtniTekshir("9:05", new Date("2026-12-10T01:00:00Z")).ok);
  assert.equal(vaqtniTekshir("14:59", HOZIR).ok, false); // o'tgan
  assert.equal(vaqtniTekshir("15:00", HOZIR).ok, false); // aynan hozir
  assert.equal(vaqtniTekshir("24:00", HOZIR).ok, false);
  assert.equal(vaqtniTekshir("21-00", HOZIR).ok, false);
  assert.equal(vaqtniTekshir(2100, HOZIR).ok, false);
});

test("Toshkent sanasi: UTC bo'yicha kecha bo'lsa ham Toshkent kuni olinadi", () => {
  // 11-dekabr 02:00 Toshkent = 10-dekabr 21:00 UTC
  const r = vaqtniTekshir("03:00", new Date("2026-12-10T21:00:00Z"));
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.lahza.toISOString(), "2026-12-10T22:00:00.000Z");
});

test("rollar: ~4 kishiga 1 mafiya, 1 komissar, 1 doktor, qolgani tinch", () => {
  const sanash = (n: number) => {
    const r = rollarniTarqat(Array.from({ length: n }, (_, i) => i + 1), "s")!;
    const m: Record<string, number> = {};
    for (const x of r) m[x.rol] = (m[x.rol] ?? 0) + 1;
    return m;
  };
  assert.deepEqual(sanash(4), { mafiya: 1, komissar: 1, doktor: 1, tinch: 1 });
  assert.deepEqual(sanash(8), { mafiya: 2, komissar: 1, doktor: 1, tinch: 4 });
  assert.deepEqual(sanash(11), { mafiya: 2, komissar: 1, doktor: 1, tinch: 7 });
  assert.equal(mafiyaSoni(12), 3);
  assert.equal(rollarniTarqat([1, 2, 3], "s"), null);
});

test("rollar deterministik, har odamga aynan bitta rol", () => {
  const idlar = [10, 20, 30, 40, 50, 60];
  const a = rollarniTarqat(idlar, "x")!;
  assert.deepEqual(a, rollarniTarqat(idlar, "x"));
  assert.deepEqual(a.map((r) => r.id), idlar);
  assert.notDeepEqual(a.map((r) => r.rol), rollarniTarqat(idlar, "boshqa")!.map((r) => r.rol));
});

test("jamoa va eslatma shartlari", () => {
  assert.equal(jamoaYigildimi(5), false);
  assert.equal(jamoaYigildimi(6), true);
  const v = new Date("2026-12-10T16:00:00Z");
  assert.equal(eslatmaKeldimi(v, new Date("2026-12-10T15:29:00Z")), false);
  assert.equal(eslatmaKeldimi(v, new Date("2026-12-10T15:30:00Z")), true);
  assert.equal(eslatmaKeldimi(v, new Date("2026-12-10T15:59:00Z")), true);
  assert.equal(eslatmaKeldimi(v, new Date("2026-12-10T16:00:01Z")), false);
});
