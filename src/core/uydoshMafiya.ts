/**
 * "🎭 Mafiya kechasi" — SOF qoidalar: vaqtni tekshirish, rollarni
 * tarqatish, "jamoa yig'ildi" va eslatma sharti. SQL — `uydoshMafiyaBaza.ts`,
 * Telegram — `handlers/uydoshMafiya.ts`.
 *
 * Eski `core/mafiya.ts` (Davra bo'limi: kuniga bitta ro'yxat, 21:00 da yopiladi)
 * dan ALOHIDA: bu yerda egasi vaqtni o'zi tanlaydi va rollar tarqatiladi.
 */
import { bugungiSana } from "./vaqt.js";
import { aralashtir } from "./uydoshOyin.js";

export type MafiyaRoli = "mafiya" | "komissar" | "doktor" | "tinch";

/** "Jamoa yig'ildi" xabari shuncha kishidan keyin (bir marta). */
export const JAMOA_MIN = 6;
/** Rollarni tarqatish uchun eng kamida shuncha kishi. */
export const ROL_MIN = 4;
/** Boshlanishdan necha daqiqa oldin DM eslatma. */
export const ESLATMA_DAQIQA = 30;
export const MAFIYA_IZOH_MAX = 120;

export function vaqtniTekshir(
  vaqt: unknown,
  hozir: Date = new Date(),
): { ok: true; lahza: Date; soat: string } | { ok: false; xato: string } {
  if (typeof vaqt !== "string") return { ok: false, xato: "Vaqtni HH:MM ko'rinishida yozing" };
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(vaqt.trim());
  if (!m) return { ok: false, xato: "Vaqtni HH:MM ko'rinishida yozing" };
  const soat = `${m[1]!.padStart(2, "0")}:${m[2]}`;
  // Toshkent doim UTC+5 (yozgi vaqt yo'q) — shuning uchun ofset qat'iy.
  const lahza = new Date(`${bugungiSana(hozir)}T${soat}:00+05:00`);
  if (lahza.getTime() <= hozir.getTime()) return { ok: false, xato: "Bu vaqt allaqachon o'tib ketgan — kelajakdagi vaqt tanlang" };
  return { ok: true, lahza, soat };
}

export function mafiyaSoni(n: number): number {
  return Math.max(1, Math.floor(n / 4));
}

/**
 * Rollar: ~4 kishiga 1 mafiya, 1 komissar, 1 doktor, qolgani tinch aholi.
 * Urug'ga qarab DETERMINISTIK aralashtiriladi (qayta chaqirilsa bir xil).
 * 4 kishidan kam bo'lsa — `null` (o'yin ma'nosiz).
 */
export function rollarniTarqat(idlar: readonly number[], urug: string): { id: number; rol: MafiyaRoli }[] | null {
  if (idlar.length < ROL_MIN) return null;
  const mafiya = mafiyaSoni(idlar.length);
  const rollar: MafiyaRoli[] = [
    ...Array<MafiyaRoli>(mafiya).fill("mafiya"),
    "komissar",
    "doktor",
    ...Array<MafiyaRoli>(idlar.length - mafiya - 2).fill("tinch"),
  ];
  const aralash = aralashtir(rollar, `${urug}:rol`);
  return idlar.map((id, i) => ({ id, rol: aralash[i]! }));
}

export function jamoaYigildimi(n: number): boolean {
  return n >= JAMOA_MIN;
}

/** Boshlanishiga `ESLATMA_DAQIQA` daqiqa yoki kamroq qoldi, lekin hali boshlanmagan. */
export function eslatmaKeldimi(vaqt: Date, hozir: Date = new Date()): boolean {
  const qoldi = vaqt.getTime() - hozir.getTime();
  return qoldi > 0 && qoldi <= ESLATMA_DAQIQA * 60_000;
}
