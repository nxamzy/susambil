/**
 * Uydoshlar statistikasi — yutuqlar va "Yil yakuni" uchun sonlar. Hammasi
 * mavjud jadvallardan HAR O'QISHDA hisoblanadi (agregat ustun yo'q). Qoidalar
 * — sof `uydoshYutuq.ts` / `uydoshYilYakuni.ts`.
 */
import { sql } from "../db/index.js";
import { UMUMIY_SAVOLLAR } from "./uydoshUmumiy.js";
import type { YutuqHisobi } from "./uydoshYutuq.js";
import type { YilKirish } from "./uydoshYilYakuni.js";
import { YIL_YAKUNI_YILI } from "./uydoshQuti.js";

export async function yutuqHisobi(userId: number): Promise<YutuqHisobi> {
  const [r] = await sql<
    {
      testlar: number;
      tanishlar: number;
      uydoshlar: number;
      mukammal: number;
      meni_oynaganlar: number;
      tilaklar: number;
      maktublar: number;
      chiroq_kunlari: number;
      mafiya_kechalari: number;
      ovozlar: number;
      korinish_saqlangan: boolean;
      tabriknomalar: number;
    }[]
  >`
    SELECT
      (SELECT count(*)::int FROM uydosh_urinishlar x WHERE x.oynovchi_id = ${userId} AND x.tugadi IS NOT NULL) AS testlar,
      (SELECT count(DISTINCT x.egasi_id)::int FROM uydosh_urinishlar x
         JOIN users e ON e.id = x.egasi_id AND e.faol
        WHERE x.oynovchi_id = ${userId} AND x.tugadi IS NOT NULL) AS tanishlar,
      (SELECT count(*)::int FROM users WHERE faol AND id <> ${userId}) AS uydoshlar,
      (SELECT count(*)::int FROM uydosh_urinishlar x
        WHERE x.oynovchi_id = ${userId} AND x.tugadi IS NOT NULL
          AND x.togri = (SELECT count(*)::int FROM jsonb_object_keys(x.kalit))) AS mukammal,
      (SELECT count(*)::int FROM uydosh_urinishlar x WHERE x.egasi_id = ${userId} AND x.tugadi IS NOT NULL) AS meni_oynaganlar,
      (SELECT count(*)::int FROM uydosh_tilaklar WHERE kimdan_id = ${userId}) AS tilaklar,
      (SELECT count(*)::int FROM uydosh_maktublar WHERE kimdan_id = ${userId}) AS maktublar,
      (SELECT count(*)::int FROM uydosh_chiroqlar WHERE user_id = ${userId}) AS chiroq_kunlari,
      (SELECT count(*)::int FROM uydosh_mafiya_qatnashchilar WHERE user_id = ${userId}) AS mafiya_kechalari,
      (SELECT count(*)::int FROM uydosh_umumiy_ovozlar WHERE kim_id = ${userId}
         AND savol_kod = ANY(${UMUMIY_SAVOLLAR.map((s) => s.kod)}::text[])) AS ovozlar,
      EXISTS (SELECT 1 FROM uydosh_profil WHERE user_id = ${userId} AND korinish <> '{}'::jsonb) AS korinish_saqlangan,
      (SELECT count(*)::int FROM uydosh_tabriknomalar WHERE kimdan_id = ${userId}) AS tabriknomalar
  `;
  return {
    testlar: r?.testlar ?? 0,
    tanishlar: r?.tanishlar ?? 0,
    uydoshlar: r?.uydoshlar ?? 0,
    mukammal: r?.mukammal ?? 0,
    meniOynaganlar: r?.meni_oynaganlar ?? 0,
    tilaklar: r?.tilaklar ?? 0,
    maktublar: r?.maktublar ?? 0,
    chiroqKunlari: r?.chiroq_kunlari ?? 0,
    mafiyaKechalari: r?.mafiya_kechalari ?? 0,
    ovozlar: r?.ovozlar ?? 0,
    umumiySavollar: UMUMIY_SAVOLLAR.length,
    korinishSaqlangan: r?.korinish_saqlangan ?? false,
    tabriknomalar: r?.tabriknomalar ?? 0,
  };
}

/** Bir yil chegarasi — Toshkent kalendari (`created_at` UTC lahza, shuning uchun aniq ofset). */
export async function yilKirishi(userId: number, ism: string, yil: number = YIL_YAKUNI_YILI): Promise<YilKirish> {
  const boshi = new Date(`${yil}-01-01T00:00:00+05:00`);
  const oxiri = new Date(`${yil + 1}-01-01T00:00:00+05:00`);

  const faollik = await sql<{ tur: string; n: number }[]>`
    SELECT tur, count(*)::int AS n FROM faollik
    WHERE user_id = ${userId} AND created_at >= ${boshi} AND created_at < ${oxiri}
    GROUP BY tur
  `;
  const [m] = await sql<{ musor: number; navbat: number; meni: number; men: number; tilak: number; maktub: number }[]>`
    SELECT
      (SELECT count(*)::int FROM musor_kunlari WHERE user_id = ${userId} AND holat = 'bajarildi'
         AND bajarildi_ts >= ${boshi} AND bajarildi_ts < ${oxiri}) AS musor,
      (SELECT count(*)::int FROM submissions WHERE user_id = ${userId} AND tur = 'navbat' AND NOT bekor
         AND created_at >= ${boshi} AND created_at < ${oxiri}) AS navbat,
      (SELECT count(*)::int FROM uydosh_urinishlar WHERE egasi_id = ${userId} AND tugadi IS NOT NULL) AS meni,
      (SELECT count(*)::int FROM uydosh_urinishlar WHERE oynovchi_id = ${userId} AND tugadi IS NOT NULL) AS men,
      (SELECT count(*)::int FROM uydosh_tilaklar WHERE kimdan_id = ${userId}) AS tilak,
      (SELECT count(*)::int FROM uydosh_maktublar WHERE kimdan_id = ${userId}) AS maktub
  `;
  const [yaxshi] = await sql<{ ism: string; togri: number; jami: number }[]>`
    SELECT u.ism, x.togri, (SELECT count(*)::int FROM jsonb_object_keys(x.kalit)) AS jami
    FROM uydosh_urinishlar x JOIN users u ON u.id = x.oynovchi_id
    WHERE x.egasi_id = ${userId} AND x.tugadi IS NOT NULL
    ORDER BY x.togri DESC, x.tugadi LIMIT 1
  `;
  const [bilaman] = await sql<{ ism: string; togri: number; jami: number }[]>`
    SELECT u.ism, x.togri, (SELECT count(*)::int FROM jsonb_object_keys(x.kalit)) AS jami
    FROM uydosh_urinishlar x JOIN users u ON u.id = x.egasi_id
    WHERE x.oynovchi_id = ${userId} AND x.tugadi IS NOT NULL
    ORDER BY x.togri DESC, x.tugadi LIMIT 1
  `;
  return {
    ism,
    faollik: Object.fromEntries(faollik.map((f) => [f.tur, f.n])),
    musorBajarilgan: m?.musor ?? 0,
    navbatTopshirgan: m?.navbat ?? 0,
    meniOynaganlar: m?.meni ?? 0,
    menOynaganlar: m?.men ?? 0,
    meniBiladi: yaxshi ?? null,
    menBilaman: bilaman ?? null,
    tilaklar: m?.tilak ?? 0,
    maktublar: m?.maktub ?? 0,
  };
}
