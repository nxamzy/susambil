/**
 * Guruh o'yini "🎅 Kim bu?" — SOF qism: raund tanlash, aralashtirish,
 * misollar matni, yopilish sharti, yakuniy hisob. Bazaga ham grammY'ga ham
 * murojaat yo'q (SQL — `uydoshOyinBaza.ts`, Telegram — `handlers/uydoshOyin.ts`).
 *
 * Bu O'YIN ICHIDAGI hisob (bitta o'yin — bir necha raund): `faollik` yoki
 * navbat reytingi EMAS, hech qayerga yozilmaydi va o'yin tugagach yo'qoladi.
 */
import { SAVOLLAR, xeshTanla } from "./uydosh.js";

/** Bitta o'yindagi raundlar soni (tayyor odam kam bo'lsa — undan kam). */
export const RAUNDLAR_SONI = 5;
/** Har raundda egasi haqida nechta misol. */
export const MISOL_SONI = 3;
/** Har raundda nechta ism tugmasi (egasi + boshqalar). */
export const VARIANT_SONI = 4;
/** "⏭ Keyingi" faqat shuncha javobdan keyin ishlaydi. */
export const KEYINGI_MIN_JAVOB = 3;
/** O'yin shuncha soat jim tursa yopiladi. */
export const OYIN_JIM_SOAT = 2;

/** Deterministik tasodifiy sonlar (FNV-1a urug'idan mulberry32) — bir xil urug' = bir xil tartib. */
function urugdanGenerator(urug: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < urug.length; i++) {
    h ^= urug.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let a = h;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates, urug'ga qarab DETERMINISTIK (asl ro'yxat o'zgarmaydi). */
export function aralashtir<T>(royxat: readonly T[], urug: string): T[] {
  const r = [...royxat];
  const tasodif = urugdanGenerator(urug);
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(tasodif() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

/** Hali tushmagan tayyor egalaridan birini tanlaydi; qolmasa `null`. */
export function egasiniTanla(tayyorlar: readonly number[], ishlatilgan: readonly number[], urug: string): number | null {
  const bosh = tayyorlar.filter((id) => !ishlatilgan.includes(id));
  return bosh.length === 0 ? null : xeshTanla(bosh, urug);
}

/**
 * 4 ta ism: egasi + boshqalardan 3 ta, aralashtirilgan. Faol odam 4 tadan
 * kam bo'lsa — borlari (kamida 2). Ro'yxat saqlanadi: tugma tartibi
 * har tahrirlashda bir xil bo'lishi kerak.
 */
export function variantlarTanla(egasi: number, faollar: readonly number[], urug: string): number[] {
  const boshqalar = aralashtir(faollar.filter((id) => id !== egasi), `${urug}:b`).slice(0, VARIANT_SONI - 1);
  return aralashtir([egasi, ...boshqalar], `${urug}:v`);
}

/** Egasining javoblaridan 3 ta savolni tanlaydi (savol kodlari). */
export function misollarTanla(javoblar: Record<string, number>, urug: string): string[] {
  const mavjud = SAVOLLAR.filter((s) => typeof javoblar[s.kod] === "number").map((s) => s.kod);
  return aralashtir(mavjud, `${urug}:m`).slice(0, MISOL_SONI);
}

/** Misol uchun qisqa belgi: emoji + yorliq. Yangi savol qo'shilsa ham chiqaveradi. */
const MISOL_YORLIQ: Record<string, [string, string]> = {
  turish: ["⏰", "Ertalab"],
  uxlash: ["🌙", "Kechasi"],
  pul: ["💰", "Pulga munosabati"],
  uyga: ["🏠", "Uyga kelib birinchi"],
  musor: ["🗑", "Musor navbati kelsa"],
  sport: ["💪", "Sport"],
  damolish: ["🛋", "Dam olish kuni"],
  ovqat: ["🍳", "Oshxonada"],
  ichimlik: ["🥤", "Ko'proq ichadi"],
  orzu: ["✨", "Eng katta orzusi"],
};

/** "⏰ Ertalab: Tushlikka yaqin 😴" — 3-shaxsda, egasining TANLAGAN varianti. */
export function misolQatori(kod: string, variantIndeks: number): string | null {
  const s = SAVOLLAR.find((x) => x.kod === kod);
  const matn = s?.variantlar[variantIndeks];
  if (!s || matn === undefined) return null;
  const [emoji, yorliq] = MISOL_YORLIQ[kod] ?? ["❓", s.kod];
  return `${emoji} ${yorliq}: ${matn}`;
}

/**
 * Raund yopilsinmi: hamma kerakli odam javob bergan, yoki kimdir
 * "⏭ Keyingi" bosgan va kamida `KEYINGI_MIN_JAVOB` javob bor.
 * `kerakli` — javob berishi MUMKIN odamlar soni (egasidan tashqari).
 */
export function raundYopilsinmi(p: { javoblar: number; kerakli: number; keyingiBosildi: boolean }): boolean {
  if (p.kerakli > 0 && p.javoblar >= p.kerakli) return true;
  return p.keyingiBosildi && p.javoblar >= Math.min(KEYINGI_MIN_JAVOB, Math.max(1, p.kerakli));
}

export type OyinJavobi = { userId: number; ism: string; togri: boolean };
export type OyinBali = { userId: number; ism: string; togri: number; jami: number };

/** O'yin hisobi: ko'p topgan tepada; teng bo'lsa ism bo'yicha (barqaror). Faqat javob bergan odamlar. */
export function oyinHisobi(javoblar: readonly OyinJavobi[]): OyinBali[] {
  const m = new Map<number, OyinBali>();
  for (const j of javoblar) {
    const q = m.get(j.userId) ?? { userId: j.userId, ism: j.ism, togri: 0, jami: 0 };
    q.jami += 1;
    if (j.togri) q.togri += 1;
    m.set(j.userId, q);
  }
  return [...m.values()].sort((a, b) => b.togri - a.togri || a.jami - b.jami || a.ism.localeCompare(b.ism));
}

/** O'yin jim turib qoldimi. */
export function oyinJimmi(oxirgiTs: Date, hozir: Date = new Date()): boolean {
  return hozir.getTime() - oxirgiTs.getTime() > OYIN_JIM_SOAT * 3_600_000;
}
