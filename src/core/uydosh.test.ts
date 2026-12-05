import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAVOLLAR,
  KATALOG,
  daraja,
  hazilGap,
  javoblarniTekshir,
  javoblarTayyormi,
  korinishniTekshir,
  korinishniToldir,
  natijaIzohi,
  standartKorinish,
  tabloTartibi,
  toldir,
  variantOchiqmi,
} from "./uydosh.js";
import { initDataImzola, initDataniTekshir } from "./initData.js";

test("savollar: 10 ta, kodlar takrorlanmaydi, har birida kamida 4 variant", () => {
  assert.equal(SAVOLLAR.length, 10);
  assert.equal(new Set(SAVOLLAR.map((s) => s.kod)).size, 10);
  for (const s of SAVOLLAR) {
    assert.ok(s.variantlar.length >= 4, s.kod);
    assert.ok(s.u.includes("{ism}"), `${s.kod}: boshqalar matnida ism bo'lishi kerak`);
  }
});

test("sport savolida 'Uyda shug'ullanadi' varianti bor", () => {
  const sport = SAVOLLAR.find((s) => s.kod === "sport");
  assert.ok(sport?.variantlar.some((v) => v.startsWith("Uyda shug'ullanadi")));
});

test("katalog: id'lar har kategoriyada takrorlanmaydi, birinchi variant doim ochiq", () => {
  for (const k of KATALOG) {
    assert.equal(new Set(k.variantlar.map((v) => v.id)).size, k.variantlar.length, k.kod);
    assert.equal(k.variantlar[0]?.qulf ?? 0, 0, `${k.kod}: standart variant yopiq bo'lmasin`);
    assert.equal(k.variantlar[0]?.yokiDost, undefined, `${k.kod}: standart variantda yokiDost bo'lmasin`);
    assert.ok(variantOchiqmi(k.variantlar[0]!, 0, 0), `${k.kod}: standart variant 0 da ochiq`);
  }
});

test("korinishniTekshir: yopiq variant rad etiladi, ochilgach qabul qilinadi", () => {
  const r0 = korinishniTekshir({ bosh: "toj" }, 0);
  assert.equal(r0.ok, false);
  const r8 = korinishniTekshir({ bosh: "toj" }, 8);
  assert.ok(r8.ok && r8.korinish.bosh === "toj");
});

test("katalog: har kategoriyada belgi, guruh va oldindan bor; fon olib tashlangan", () => {
  const guruhlar = ["yuz", "soch", "kiyim", "narsa"];
  const oldindanlar = ["rang", "bosh", "tana", "xona"];
  assert.equal(new Set(KATALOG.map((k) => k.kod)).size, KATALOG.length);
  for (const k of KATALOG) {
    assert.ok(k.belgi.length > 0, `${k.kod}: belgi`);
    assert.ok(guruhlar.includes(k.guruh), `${k.kod}: guruh`);
    assert.ok(oldindanlar.includes(k.oldindan), `${k.kod}: oldindan`);
    if (k.oldindan === "rang" || k.oldindan === "xona") {
      for (const v of k.variantlar) assert.match(v.rang ?? "", /^#[0-9a-f]{6}$/i, `${k.kod}/${v.id}: rang`);
    }
  }
  assert.equal(KATALOG.some((k) => k.kod === "fon"), false);
  assert.deepEqual(KATALOG.find((k) => k.kod === "xona")?.variantlar.map((v) => v.id), [
    "kechki", "qishki", "choyxona", "neon", "bog", "kosmos",
  ]);
});

test("katalog: mavjud (bazada saqlangan) id'lar o'zgarmagan", () => {
  const bor = (kod: string, ...idlar: string[]) => {
    const ids = KATALOG.find((k) => k.kod === kod)?.variantlar.map((v) => v.id) ?? [];
    for (const id of idlar) assert.ok(ids.includes(id), `${kod}/${id} yo'qolgan`);
  };
  bor("soch", "qisqa", "yonga", "tikka", "jingalak", "kal", "chorlama", "uzun", "irokez");
  bor("soch_rang", "qora", "jigar", "malla", "sariq", "oq", "kok");
  bor("koz", "oddiy", "kulgan", "uyquchi", "jiddiy", "kozmunchoq");
  bor("moylov", "yoq", "moylov", "qalin_moylov", "qirqma", "echki", "toliq");
  bor("bosh", "yoq", "kepka", "doppi", "shapka", "quloqchin", "toj");
  bor("kiyim", "futbolka", "xudi", "koylak", "sport", "pijama", "chopon");
  bor("qol", "yoq", "telefon", "piyola", "kitob", "gantel", "supurgi");
});

test("variantOchiqmi: qulf YOKI yokiDost bilan ochiladi", () => {
  const v = { id: "x", nom: "X", qulf: 4, yokiDost: 2 };
  assert.equal(variantOchiqmi(v, 0, 0), false);
  assert.equal(variantOchiqmi(v, 3, 1), false);
  assert.equal(variantOchiqmi(v, 4, 0), true, "qulf yetdi");
  assert.equal(variantOchiqmi(v, 0, 2), true, "yokiDost yetdi");
  assert.equal(variantOchiqmi({ id: "y", nom: "Y", qulf: 3 }, 0, 99), false, "yokiDost yo'q — faqat qulf");
  assert.equal(variantOchiqmi({ id: "z", nom: "Z" }, 0, 0), true, "qulfsiz doim ochiq");
});

test("korinishniTekshir: topshirganlar (yokiDost) yopiq variantni ochadi", () => {
  // xona.bog: qulf 4, yokiDost 4
  assert.equal(korinishniTekshir({ xona: "bog" }, 0, 0).ok, false);
  assert.ok(korinishniTekshir({ xona: "bog" }, 0, 4).ok);
  assert.ok(korinishniTekshir({ xona: "bog" }, 4).ok);
  const r = korinishniTekshir({ xona: "kosmos" }, 1, 2);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.xato, /yoki 6 ta uydosh/, "xato matni ikkala yo'lni aytadi");
});

test("korinishniTekshir: eski `fon` tashlab yuboriladi, korinishniToldir ham ko'rmaydi", () => {
  const r = korinishniTekshir({ fon: "gilos", soch: "ikkiga" }, 0);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal("fon" in r.korinish, false);
    assert.equal(r.korinish.soch, "ikkiga");
  }
  assert.equal("fon" in korinishniToldir({ fon: "tun" }), false);
  assert.equal(korinishniToldir({ fon: "tun" }).xona, "kechki");
});

test("standartKorinish: hamma kategoriya, ogiz endi koz'dan mustaqil", () => {
  const k = standartKorinish();
  assert.equal(Object.keys(k).length, KATALOG.length);
  assert.equal(k.ogiz, "tabassum");
  assert.equal(k.shim, "kok_jinsi");
  assert.equal(k.oyoq, "krossovka");
});

test("korinishniTekshir: noma'lum variant — xato, noma'lum kategoriya — tashlanadi", () => {
  assert.equal(korinishniTekshir({ soch: "yoq_narsa" }, 10).ok, false);
  const r = korinishniTekshir({ qanot: "bor", soch: "jingalak" }, 0);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.korinish.soch, "jingalak");
    assert.equal("qanot" in r.korinish, false);
  }
});

test("korinishniToldir: buzuq qiymat standartga qaytadi", () => {
  const k = korinishniToldir({ soch: "yoq_narsa", koz: "kulgan" });
  assert.equal(k.soch, standartKorinish().soch);
  assert.equal(k.koz, "kulgan");
});

test("javoblarniTekshir: hamma savol shart, indeks chegarada", () => {
  const toliq = Object.fromEntries(SAVOLLAR.map((s) => [s.kod, 0]));
  assert.ok(javoblarniTekshir(toliq).ok);
  assert.ok(javoblarTayyormi(toliq));
  const { turish: _t, ...kam } = toliq;
  assert.equal(javoblarniTekshir(kam).ok, false);
  assert.equal(javoblarniTekshir({ ...toliq, sport: 5 }).ok, false);
  assert.ok(javoblarniTekshir({ ...toliq, sport: 4 }).ok);
  assert.equal(javoblarniTekshir({ ...toliq, turish: 1.5 }).ok, false);
});

test("hazilGap: bir xil urug' — bir xil gap, xatoda to'g'ri javob aytiladi", () => {
  const s = SAVOLLAR[0]!;
  const a = hazilGap(s, false, "Akbar", "9:00–11:00", "1:turish");
  assert.equal(a, hazilGap(s, false, "Akbar", "9:00–11:00", "1:turish"));
  assert.ok(a.includes("9:00–11:00") || !a.includes("{togri}"));
  assert.ok(!a.includes("{ism}"));
});

test("natijaIzohi: chegaralar", () => {
  assert.match(natijaIzohi(10, 10, "Ali"), /Afsona/);
  assert.match(natijaIzohi(0, 10, "Ali"), /bir uyda/);
  assert.match(natijaIzohi(7, 10, "Ali"), /yaxshi bilasan/);
});

test("daraja: topshirganlar soniga qarab, keyingisigacha qancha", () => {
  assert.deepEqual(daraja(0), { nom: "🌱 Notanish", keyingi: 2 });
  assert.deepEqual(daraja(4), { nom: "🤝 Do'st", keyingi: 3 });
  assert.deepEqual(daraja(10), { nom: "👑 Afsona", keyingi: null });
});

test("tabloTartibi: ko'p topgan tepada, tengda oldin topshirgan", () => {
  const t = tabloTartibi([
    { ism: "a", togri: 5, tugadi: "2026-12-05T10:00:00Z" },
    { ism: "b", togri: 7, tugadi: "2026-12-05T12:00:00Z" },
    { ism: "c", togri: 7, tugadi: "2026-12-05T11:00:00Z" },
  ]);
  assert.deepEqual(t.map((x) => x.ism), ["c", "b", "a"]);
});

test("toldir: ism va to'g'ri javob o'rniga qo'yiladi", () => {
  assert.equal(toldir("{ism}: {togri}", "Ali", "Osh"), "Ali: Osh");
});

test("initData: to'g'ri imzo qabul, buzilgani va eskirgani rad", () => {
  const token = "123:ABC";
  const hozir = 1_800_000_000;
  const qator = initDataImzola(
    { auth_date: String(hozir - 60), user: JSON.stringify({ id: 42, first_name: "Ali" }), query_id: "q" },
    token,
  );
  assert.equal(initDataniTekshir(qator, token, hozir)?.id, 42);
  assert.equal(initDataniTekshir(qator, "123:BOSHQA", hozir), null);
  assert.equal(initDataniTekshir(qator.replace("42", "43"), token, hozir), null);
  assert.equal(initDataniTekshir(qator, token, hozir + 2 * 24 * 3600), null);
  assert.equal(initDataniTekshir("", token, hozir), null);
});
