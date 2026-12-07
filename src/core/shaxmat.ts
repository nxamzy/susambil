/**
 * "♟ Shaxmat turniri" — SOF qism: qur'a (juftlash), raund tugadimi, raund
 * nomi. Bazaga ham grammY'ga ham murojaat yo'q (SQL — `shaxmatBaza.ts`,
 * Telegram — `handlers/shaxmat.ts`).
 *
 * Olimpiya tizimi: har partiyadan faqat g'olib keyingi raundga o'tadi, oxirida
 * bitta chempion qoladi. Bu O'YIN — `faollik`, navbat, to'lovga yozilmaydi,
 * ochko/reyting/medal YO'Q (CLAUDE.md: "Ball/reyting … olib tashlandi").
 */
import { aralashtir } from "./uydoshOyin.js";

/** Qur'a tashlash uchun kamida shuncha qatnashchi kerak. */
export const TURNIR_MIN = 3;

export type Juftlik = { oq: number; qora: number | null };

/**
 * Raund juftliklari. Ro'yxat urug' bo'yicha aralashtiriladi (bir xil urug' —
 * bir xil qur'a, faqat test uchun muhim). Toq bo'lsa ROPPA-ROSA bitta odam
 * dam oladi (`qora: null`) — iloji bo'lsa avval dam olmaganlardan biri:
 * aks holda bir odam har raundda o'ynamay finalgacha chiqib ketishi mumkin edi.
 * Oq/qora ham urug' bo'yicha tasodifiy (ro'yxatda birinchi turgan oq bo'lavermasin).
 */
export function juftla(idlar: readonly number[], urug: string, damOlganlar: readonly number[] = []): Juftlik[] {
  const r = aralashtir([...new Set(idlar)], urug);
  const natija: Juftlik[] = [];
  if (r.length % 2 === 1) {
    const i = r.findIndex((id) => !damOlganlar.includes(id));
    const [dam] = r.splice(i === -1 ? 0 : i, 1);
    natija.push({ oq: dam!, qora: null });
  }
  for (let i = 0; i + 1 < r.length; i += 2) {
    const [oq, qora] = aralashtir([r[i]!, r[i + 1]!], `${urug}:rang:${i}`);
    natija.push({ oq: oq!, qora: qora! });
  }
  // Dam oluvchi e'londa oxirida tursin.
  return [...natija.filter((j) => j.qora !== null), ...natija.filter((j) => j.qora === null)];
}

export type PartiyaHolati = { oq_id: number; qora_id: number | null; golib_id: number | null };

/**
 * Raunddagi hamma partiya hal bo'ldimi. Dam olish qatori yozilishdayoq
 * `golib_id = oq_id` bilan keladi; baribir shu yerda ham hal deb hisoblanadi
 * (eski/yarim yozilgan qator raundni abadiy to'xtatib qo'ymasin).
 */
export function raundTugadimi(partiyalar: readonly PartiyaHolati[]): boolean {
  if (partiyalar.length === 0) return false;
  return partiyalar.every((p) => p.qora_id === null || p.golib_id !== null);
}

/** Keyingi raundga o'tganlar (partiyalar tartibida). */
export function golibIdlar(partiyalar: readonly PartiyaHolati[]): number[] {
  return partiyalar
    .map((p) => (p.qora_id === null ? p.oq_id : p.golib_id))
    .filter((id): id is number => id !== null);
}

export function turnirTugadimi(golibSoni: number): boolean {
  return golibSoni === 1;
}

/** Raundda nechta odam o'ynayotganiga qarab nomi. `raqam` — boshqa hollarda "N-raund". */
export function raundNomi(ishtirokchiSoni: number, raqam: number): string {
  if (ishtirokchiSoni === 2) return "Final";
  if (ishtirokchiSoni >= 3 && ishtirokchiSoni <= 4) return "Yarim final";
  if (ishtirokchiSoni >= 5 && ishtirokchiSoni <= 8) return "Chorak final";
  return `${raqam}-raund`;
}

/** Partiyalardan shu raund ishtirokchilari soni (dam oluvchi ham kiradi). */
export function ishtirokchiSoni(juftlar: readonly { qora: number | null }[]): number {
  return juftlar.reduce((n, j) => n + (j.qora === null ? 1 : 2), 0);
}

export type RaundGuruhi<T> = { raund: number; nomi: string; partiyalar: T[] };

/**
 * Tablo uchun: partiyalarni raund bo'yicha guruhlaydi (raund o'sish
 * tartibida) va har raundga `raundNomi` beradi.
 */
export function raundlarniGuruhla<T extends { raund: number; qora_id: number | null }>(
  partiyalar: readonly T[],
): RaundGuruhi<T>[] {
  const xarita = new Map<number, T[]>();
  for (const p of partiyalar) {
    const r = xarita.get(p.raund);
    if (r) r.push(p);
    else xarita.set(p.raund, [p]);
  }
  return [...xarita.keys()]
    .sort((a, b) => a - b)
    .map((raund) => {
      const ps = xarita.get(raund)!;
      return { raund, nomi: raundNomi(ishtirokchiSoni(ps.map((p) => ({ qora: p.qora_id }))), raund), partiyalar: ps };
    });
}

/** Sovg'a matni: bo'shliqlar yig'iladi, 100 belgigacha; bo'sh bo'lsa — null (virtual sovg'a). */
export function sovganiTozala(s: string | null | undefined): string | null {
  const t = [...(s ?? "").replace(/\s+/g, " ").trim()].slice(0, 100).join("").trim();
  return t === "" ? null : t;
}

/** Tashkilotchi sovg'a belgilamasa — shulardan biri (hazil, haqiqiy narsa emas). */
export const VIRTUAL_SOVGALAR: readonly string[] = [
  "👑 Shaxmat qiroli toji",
  "🏆 Oltin kubok",
  "🍫 Bir quti shokolad (virtual)",
  "⭐ Uyning eng aqlli odami unvoni",
  "🧠 Bir hafta \"grossmeyster\" deb chaqirilish huquqi",
  "🎖 Uy shaxmat ordeni",
];

export function tasodifiySovga(rnd: () => number = Math.random): string {
  const i = Math.min(VIRTUAL_SOVGALAR.length - 1, Math.floor(rnd() * VIRTUAL_SOVGALAR.length));
  return VIRTUAL_SOVGALAR[i]!;
}
