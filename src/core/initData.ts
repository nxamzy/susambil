/**
 * Telegram Mini App `initData` imzosini tekshirish — SOF funksiya.
 *
 * Mini App (`public/uydosh/`) har so'rovda Telegram bergan `initData`
 * qatorini yuboradi. Unga ISHONILMAYDI: `hash` bot tokenidan olingan kalit
 * bilan qayta hisoblanadi (Telegram hujjatidagi algoritm), mos kelsa —
 * `user.id` haqiqatan shu odamniki. Aks holda istalgan kishi brauzerdan
 * `user.id` ni almashtirib, boshqa odam nomidan javob bera olardi.
 *
 * `auth_date` eskirishi ham tekshiriladi: o'g'irlangan qator abadiy
 * yaramasin. 24 soat — Mini App oynasi ochiq qolib ketsa ham ishlasin.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const INIT_DATA_MAX_YOSH_SONIYA = 24 * 60 * 60;

export type InitFoydalanuvchi = { id: number; first_name?: string; username?: string };

export function initDataniTekshir(
  initData: string,
  botToken: string,
  hozirSoniya: number,
  maxYosh = INIT_DATA_MAX_YOSH_SONIYA,
): InitFoydalanuvchi | null {
  if (!initData) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  p.delete("hash");

  const qatorlar = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort();
  const kalit = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hisoblangan = createHmac("sha256", kalit).update(qatorlar.join("\n")).digest();
  if (!timingSafeEqual(hisoblangan, Buffer.from(hash, "hex"))) return null;

  const auth = Number(p.get("auth_date"));
  if (!Number.isFinite(auth) || hozirSoniya - auth > maxYosh || auth - hozirSoniya > 300) return null;

  try {
    const u = JSON.parse(p.get("user") ?? "") as InitFoydalanuvchi;
    return typeof u?.id === "number" ? u : null;
  } catch {
    return null;
  }
}

/** Test va lokal sinov uchun — xuddi Telegram kabi imzolangan qator yasaydi. */
export function initDataImzola(maydonlar: Record<string, string>, botToken: string): string {
  const qatorlar = Object.entries(maydonlar).map(([k, v]) => `${k}=${v}`).sort();
  const kalit = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", kalit).update(qatorlar.join("\n")).digest("hex");
  const p = new URLSearchParams(maydonlar);
  p.set("hash", hash);
  return p.toString();
}
