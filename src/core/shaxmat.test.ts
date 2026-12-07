import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TURNIR_MIN,
  golibIdlar,
  ishtirokchiSoni,
  juftla,
  raundNomi,
  raundlarniGuruhla,
  raundTugadimi,
  sovganiTozala,
  tasodifiySovga,
  turnirTugadimi,
  VIRTUAL_SOVGALAR,
  type Juftlik,
} from "./shaxmat.js";

function hammasi(j: Juftlik[]): number[] {
  return j.flatMap((x) => (x.qora === null ? [x.oq] : [x.oq, x.qora])).sort((a, b) => a - b);
}

test("juftla: juft son — dam oluvchi yo'q, har id bir marta", () => {
  const j = juftla([1, 2, 3, 4, 5, 6], "a");
  assert.equal(j.length, 3);
  assert.ok(j.every((x) => x.qora !== null));
  assert.deepEqual(hammasi(j), [1, 2, 3, 4, 5, 6]);
});

test("juftla: toq son — aynan bitta dam oluvchi, oxirida", () => {
  for (const urug of ["a", "b", "c", "d"]) {
    const j = juftla([1, 2, 3, 4, 5], urug);
    assert.equal(j.filter((x) => x.qora === null).length, 1);
    assert.equal(j.at(-1)!.qora, null);
    assert.deepEqual(hammasi(j), [1, 2, 3, 4, 5]);
  }
});

test("juftla: dam olgan odam iloji bo'lsa qayta dam olmaydi", () => {
  for (let i = 0; i < 30; i++) {
    const j = juftla([1, 2, 3], `u${i}`, [1, 2]);
    assert.equal(j.find((x) => x.qora === null)!.oq, 3);
  }
  // Hammasi dam olgan bo'lsa ham — baribir bitta dam oluvchi bor.
  const j = juftla([1, 2, 3], "x", [1, 2, 3]);
  assert.equal(j.filter((x) => x.qora === null).length, 1);
});

test("juftla: bir xil urug' — bir xil qur'a; takror id bir marta", () => {
  assert.deepEqual(juftla([1, 2, 3, 4, 5, 6, 7], "s"), juftla([1, 2, 3, 4, 5, 6, 7], "s"));
  assert.deepEqual(hammasi(juftla([1, 1, 2, 3], "s")), [1, 2, 3]);
});

test("raundTugadimi va golibIdlar", () => {
  const p = [
    { oq_id: 1, qora_id: 2, golib_id: 2 },
    { oq_id: 3, qora_id: 4, golib_id: null },
    { oq_id: 5, qora_id: null, golib_id: 5 },
  ];
  assert.equal(raundTugadimi(p), false);
  assert.equal(raundTugadimi([]), false);
  const t = p.map((x) => (x.oq_id === 3 ? { ...x, golib_id: 3 } : x));
  assert.equal(raundTugadimi(t), true);
  assert.deepEqual(golibIdlar(t), [2, 3, 5]);
  // golib_id yozilmagan dam olish qatori ham hal deb hisoblanadi
  assert.equal(raundTugadimi([{ oq_id: 9, qora_id: null, golib_id: null }]), true);
  assert.deepEqual(golibIdlar([{ oq_id: 9, qora_id: null, golib_id: null }]), [9]);
});

test("raundNomi chegaralari", () => {
  assert.equal(raundNomi(2, 3), "Final");
  assert.equal(raundNomi(3, 1), "Yarim final");
  assert.equal(raundNomi(4, 1), "Yarim final");
  assert.equal(raundNomi(5, 1), "Chorak final");
  assert.equal(raundNomi(8, 1), "Chorak final");
  assert.equal(raundNomi(9, 1), "1-raund");
  assert.equal(raundNomi(16, 2), "2-raund");
  assert.equal(ishtirokchiSoni([{ qora: 1 }, { qora: null }]), 3);
});

test("3 kishi 2 raundda chempionga yetadi", () => {
  assert.equal(TURNIR_MIN, 3);
  let qolganlar = [10, 20, 30];
  const damOlganlar: number[] = [];
  let raund = 0;
  while (!turnirTugadimi(qolganlar.length)) {
    raund++;
    const j = juftla(qolganlar, `t:${raund}`, damOlganlar);
    for (const x of j) if (x.qora === null) damOlganlar.push(x.oq);
    // har partiyada oq yutadi deb hisoblaymiz
    qolganlar = golibIdlar(j.map((x) => ({ oq_id: x.oq, qora_id: x.qora, golib_id: x.oq })));
    assert.ok(raund < 10);
  }
  assert.equal(raund, 2);
  assert.equal(qolganlar.length, 1);
});

test("raundlarniGuruhla: raund bo'yicha guruhlaydi, tartiblaydi va nom beradi", () => {
  const p = [
    { raund: 2, qora_id: 3, id: 5 },
    { raund: 1, qora_id: 2, id: 1 },
    { raund: 1, qora_id: 4, id: 2 },
    { raund: 1, qora_id: null, id: 3 },
  ];
  const g = raundlarniGuruhla(p);
  assert.deepEqual(g.map((r) => r.raund), [1, 2]);
  assert.equal(g[0]!.nomi, "Chorak final"); // 2+2+1 = 5 kishi
  assert.deepEqual(g[0]!.partiyalar.map((x) => x.id), [1, 2, 3]);
  assert.equal(g[1]!.nomi, "Final");
});

test("raundlarniGuruhla: bo'sh ro'yxat — bo'sh tablo", () => {
  assert.deepEqual(raundlarniGuruhla([]), []);
});

test("sovganiTozala: bo'sh → null, bo'shliqlar yig'iladi, 100 belgigacha", () => {
  assert.equal(sovganiTozala(""), null);
  assert.equal(sovganiTozala("   \n "), null);
  assert.equal(sovganiTozala(null), null);
  assert.equal(sovganiTozala("  Pitsa   \n 🍕 "), "Pitsa 🍕");
  assert.equal(sovganiTozala("a".repeat(150))!.length, 100);
});

test("tasodifiySovga: ro'yxatdan oladi, chegaralarda ham", () => {
  assert.equal(tasodifiySovga(() => 0), VIRTUAL_SOVGALAR[0]);
  assert.equal(tasodifiySovga(() => 0.9999999), VIRTUAL_SOVGALAR[VIRTUAL_SOVGALAR.length - 1]);
  assert.ok(VIRTUAL_SOVGALAR.includes(tasodifiySovga()));
});
