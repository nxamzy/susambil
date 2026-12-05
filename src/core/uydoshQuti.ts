/**
 * Uydoshlar: Yangi yil qutisi, tablo hisoboti va xonalar musobaqasi —
 * SOF qoidalar (bazasiz, `config`siz). SQL — `uydoshBaza.ts`.
 */
import { bugungiSana, toshkentSoat } from "./vaqt.js";

/** Quti ochiladigan lahza — 1-yanvar 00:00 Toshkent (UTC+5, yozgi vaqt yo'q). */
export const QUTI_OCHILISH = "2027-01-01T00:00:00+05:00";
/** "Yil yakuni" slaydlari ochiladigan lahza. */
export const YIL_YAKUNI_OCHILISH = "2026-12-28T00:00:00+05:00";
/** Yil yakuni qaysi yil bo'yicha hisoblanadi. */
export const YIL_YAKUNI_YILI = 2026;

/** `ochilish` (ISO) o'tdimi. */
export function ochiqmi(ochilish: string, hozir: Date = new Date()): boolean {
  return hozir.getTime() >= new Date(ochilish).getTime();
}

export const maktubOchiqmi = (hozir: Date = new Date()) => ochiqmi(QUTI_OCHILISH, hozir);
export const yilYakuniOchiqmi = (hozir: Date = new Date()) => ochiqmi(YIL_YAKUNI_OCHILISH, hozir);

export const MAKTUB_MAX = 1000;
export const TILAK_MAX = 200;
export const TABRIKNOMA_MATN_MAX = 300;
export const IZOH_MAX = 1000;

/**
 * Ochilishdan OLDIN egasiga ko'rinadigan ishora — maktub mazmuni emas, faqat
 * "kimdandir" degan taxmin: 🚪 xona (imzosiz bo'lmasa), 🕵️ sirli (imzosiz),
 * 💌 o'zidan. Tartib — matn bo'yicha: yuborilgan tartib ham sirni ochmasin.
 */
export function ishora(m: { oziga: boolean; imzosiz: boolean; xona: number | null }): string {
  if (m.oziga) return "💌 O'zingdan";
  if (m.imzosiz) return "🕵️ Sirli kimdir";
  return m.xona === null ? "🚪 Uydoshlardan kimdir" : `🚪 ${m.xona}-xonadan kimdir`;
}

export function ishoralarRoyxati(
  maktublar: readonly { oziga: boolean; imzosiz: boolean; xona: number | null }[],
): string[] {
  return maktublar.map(ishora).sort((a, b) => a.localeCompare(b));
}

/* ------------------------------------------------------------------------ */
/* Tablo hisoboti                                                           */
/* ------------------------------------------------------------------------ */

/** Hisobot shu soatdan (Toshkent) keyin ketadi. */
export const HISOBOT_SOATI = 20;
/** Hisobot uchun eng kamida shuncha kishi o'ynagan bo'lishi kerak. */
export const HISOBOT_MIN_ODAM = 2;

/**
 * "Tablo hisoboti" hozir ketishi kerakmi. Hammasi holatdan: oxirgi hisobot
 * lahzasi va oxirgi tugallangan urinish — bayroq emas, shuning uchun
 * `eslatmalarniTekshir` necha marta chaqirilsa ham bir kunda bitta.
 *  - 20:00 (Toshkent) dan keyin;
 *  - bugun hisobot ketmagan (Toshkent sanasi bo'yicha);
 *  - oxirgi hisobotdan keyin YANGI tugallangan urinish bor (yoki hisobot hali yo'q);
 *  - kamida 2 kishi o'ynagan.
 */
export function hisobotKerakmi(p: {
  hozir: Date;
  oxirgiHisobot: Date | null;
  oxirgiTugadi: Date | null;
  tugatganlar: number;
}): boolean {
  if (toshkentSoat(p.hozir) < HISOBOT_SOATI) return false;
  if (p.tugatganlar < HISOBOT_MIN_ODAM || !p.oxirgiTugadi) return false;
  if (p.oxirgiHisobot) {
    if (bugungiSana(p.oxirgiHisobot) === bugungiSana(p.hozir)) return false;
    if (p.oxirgiTugadi.getTime() <= p.oxirgiHisobot.getTime()) return false;
  }
  return true;
}

export type HisobotQatori = { ism: string; togri: number; jami: number; tugadi: string };
export type HisobotXulosasi = {
  soni: number;
  eng: HisobotQatori;
  kam: HisobotQatori;
  /** O'rtacha to'g'ri javob (bir kasr bilan, 0..jami) */
  ortacha: number;
  jami: number;
  /** Hamma bir xil topgan — "eng yaxshi/eng kam" ma'nosiz */
  teng: boolean;
};

/**
 * Tugallangan urinishlardan xulosa. Teng bo'lsa kim OLDIN topshirgan
 * "eng yaxshi" (tabloning o'zi bilan bir xil qoida), eng KEYIN topshirgani
 * "eng kam" bo'ladi.
 */
export function hisobotXulosasi(qatorlar: readonly HisobotQatori[]): HisobotXulosasi | null {
  if (qatorlar.length === 0) return null;
  const tartib = [...qatorlar].sort((a, b) => b.togri - a.togri || a.tugadi.localeCompare(b.tugadi));
  const eng = tartib[0]!;
  const kam = tartib.slice().sort((a, b) => a.togri - b.togri || b.tugadi.localeCompare(a.tugadi))[0]!;
  const yigindi = qatorlar.reduce((s, q) => s + q.togri, 0);
  return {
    soni: qatorlar.length,
    eng,
    kam,
    ortacha: Math.round((yigindi / qatorlar.length) * 10) / 10,
    jami: eng.jami,
    teng: eng.togri === kam.togri,
  };
}

/* ------------------------------------------------------------------------ */
/* Xonalar musobaqasi                                                       */
/* ------------------------------------------------------------------------ */

export type XonaBall = { raqam: number; chiroq: number; testlar: number; jami: number };

/** `jami = chiroq + testlar`; kamayish tartibida, teng bo'lsa xona raqami. */
export function xonalarTartibi(
  xonalar: readonly { raqam: number; chiroq: number; testlar: number }[],
): XonaBall[] {
  return xonalar
    .map((x) => ({ ...x, jami: x.chiroq + x.testlar }))
    .sort((a, b) => b.jami - a.jami || a.raqam - b.raqam);
}
