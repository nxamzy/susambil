/**
 * Mini App yuborgan rasm (dataURL) ni tekshirish — SOF. Mijozga ishonilmaydi:
 * turi, hajmi va haqiqiy baytlari (JPEG/PNG sarlavhasi) tekshiriladi, aks
 * holda istalgan fayl "rasm" bo'lib bazaga va Telegram'ga ketardi.
 */

/** Dekodlangan rasm hajmi chegarasi (bayt). */
export const RASM_MAX_BAYT = 2.5 * 1024 * 1024;

export type RasmNatijasi = { ok: true; mime: "image/jpeg" | "image/png"; bayt: Buffer } | { ok: false; xato: string };

export function rasmniOqi(kirish: unknown): RasmNatijasi {
  if (typeof kirish !== "string") return { ok: false, xato: "Rasm yuborilmadi" };
  // Katta satrda regexni emas, sarlavhani qo'lda ajratamiz (qayta-qayta orqaga qaytish yo'q).
  const vergul = kirish.indexOf(",");
  if (vergul < 0 || vergul > 40) return { ok: false, xato: "Rasm formati noto'g'ri" };
  const bosh = kirish.slice(0, vergul);
  const m = /^data:(image\/(?:jpeg|png));base64$/.exec(bosh);
  if (!m) return { ok: false, xato: "Faqat JPEG yoki PNG rasm qabul qilinadi" };
  const mime = m[1] as "image/jpeg" | "image/png";

  const matn = kirish.slice(vergul + 1);
  // Dekodlashdan OLDIN taxminiy hajm: ulkan satr xotirani to'ldirmasin.
  if (matn.length > Math.ceil((RASM_MAX_BAYT * 4) / 3) + 8) return { ok: false, xato: "Rasm juda katta (2.5 MB gacha)" };
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(matn)) return { ok: false, xato: "Rasm formati noto'g'ri" };

  const bayt = Buffer.from(matn, "base64");
  if (bayt.length === 0) return { ok: false, xato: "Rasm bo'sh" };
  if (bayt.length > RASM_MAX_BAYT) return { ok: false, xato: "Rasm juda katta (2.5 MB gacha)" };

  const jpeg = bayt[0] === 0xff && bayt[1] === 0xd8 && bayt[2] === 0xff;
  const png = bayt[0] === 0x89 && bayt[1] === 0x50 && bayt[2] === 0x4e && bayt[3] === 0x47;
  if ((mime === "image/jpeg" && !jpeg) || (mime === "image/png" && !png)) {
    return { ok: false, xato: "Fayl e'lon qilingan rasm turiga mos emas" };
  }
  return { ok: true, mime, bayt };
}
