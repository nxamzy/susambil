/**
 * "Kim ko'proq?" — baza qismi. Qoidalar (savollar, sanash, unvon) —
 * `core/uydoshUmumiy.ts`. Ovozlar ANONIM: bu fayldagi hech bir funksiya
 * "kim kimga ovoz bergan"ni boshqa odamga qaytarmaydi — faqat ovoz beruvchining
 * O'Z tanlovi (`meningOvozlarim`) va umumiy ovoz ro'yxati (kimga, ovoz beruvchisiz).
 */
import { sql } from "../db/index.js";

/** Ovozni yozadi yoki o'zgartiradi (har savolda bitta). */
export async function umumiyOvozBer(savolKod: string, kimId: number, kimgaId: number): Promise<void> {
  await sql`
    INSERT INTO uydosh_umumiy_ovozlar (savol_kod, kim_id, kimga_id) VALUES (${savolKod}, ${kimId}, ${kimgaId})
    ON CONFLICT (savol_kod, kim_id) DO UPDATE SET kimga_id = EXCLUDED.kimga_id, vaqt = now()
  `;
}

/** Mening tanlovlarim: savol kodi → kimga id. */
export async function meningOvozlarim(menId: number): Promise<Record<string, number>> {
  const q = await sql<{ savol_kod: string; kimga_id: number }[]>`
    SELECT savol_kod, kimga_id FROM uydosh_umumiy_ovozlar WHERE kim_id = ${menId}
  `;
  return Object.fromEntries(q.map((r) => [r.savol_kod, r.kimga_id]));
}

/**
 * Hamma ovozlar — FAQAT (savol, kimga): ovoz beruvchi tanlanmaydi ham.
 * Ikkala tomon ham faol bo'lishi shart (ketgan odamning ovozi va ketgan
 * odamga berilgan ovoz sanalmaydi).
 */
export async function umumiyOvozlar(): Promise<{ savolKod: string; kimgaId: number }[]> {
  const q = await sql<{ savol_kod: string; kimga_id: number }[]>`
    SELECT o.savol_kod, o.kimga_id
    FROM uydosh_umumiy_ovozlar o
    JOIN users a ON a.id = o.kim_id AND a.faol
    JOIN users b ON b.id = o.kimga_id AND b.faol
  `;
  return q.map((r) => ({ savolKod: r.savol_kod, kimgaId: r.kimga_id }));
}
