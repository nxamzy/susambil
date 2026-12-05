/**
 * "🎭 Mafiya kechasi" — baza qismi. Qoidalar — `core/uydoshMafiya.ts` (sof).
 * Rol (`uydosh_mafiya_qatnashchilar.rol`) MAXFIY: bu fayldagi o'qish
 * funksiyalari uni faqat `rollarniTarqat` natijasi sifatida bir marta
 * qaytaradi (DM yuborish uchun), ro'yxatlarda esa umuman tanlamaydi.
 */
import { sql } from "../db/index.js";
import { bugungiSana } from "./vaqt.js";
import { korinishniToldir, type Korinish } from "./uydosh.js";
import { jamoaYigildimi, rollarniTarqat, ROL_MIN, type MafiyaRoli } from "./uydoshMafiya.js";

export type MafiyaTadbiri = {
  id: number;
  egasi_id: number;
  egasi_ism: string;
  sana: string;
  vaqt: Date;
  izoh: string;
  chat_id: number | null;
  guruh_msg_id: number | null;
  rollar_tarqatildi: Date | null;
};

/** Funksiya, doimiy emas (CLAUDE.md: postgres.js fragmentni kiritganda Query'ni o'zgartiradi). */
const ustunlar = () => sql`m.id, m.egasi_id, u.ism AS egasi_ism, to_char(m.sana, 'YYYY-MM-DD') AS sana, m.vaqt, m.izoh,
  m.chat_id::float8 AS chat_id, m.guruh_msg_id, m.rollar_tarqatildi`;

export type MafiyaQatnashchi = { id: number; ism: string; telegram_id: string | null; korinish: Korinish };

/** Tadbir yaratadi va egasini darrov qo'shadi. Bugungi tadbir bor bo'lsa — `null`. */
export async function mafiyaYarat(
  egasiId: number,
  sana: string,
  vaqt: Date,
  izoh: string,
  chatId: number | null,
): Promise<number | null> {
  return sql.begin(async (tx) => {
    const [m] = await tx<{ id: number }[]>`
      INSERT INTO uydosh_mafiya (egasi_id, sana, vaqt, izoh, chat_id)
      VALUES (${egasiId}, ${sana}, ${vaqt}, ${izoh}, ${chatId})
      ON CONFLICT (sana) DO NOTHING
      RETURNING id
    `;
    if (!m) return null;
    await tx`INSERT INTO uydosh_mafiya_qatnashchilar (mafiya_id, user_id) VALUES (${m.id}, ${egasiId})`;
    return m.id;
  });
}

export async function mafiyaXabarId(id: number, msgId: number): Promise<void> {
  await sql`UPDATE uydosh_mafiya SET guruh_msg_id = ${msgId} WHERE id = ${id}`;
}

/** Yuborib bo'lmagan e'lon bazada osilib qolmasin: xabarsiz tadbirni o'chiradi. */
export async function mafiyaniBekorQil(id: number): Promise<void> {
  await sql`DELETE FROM uydosh_mafiya WHERE id = ${id} AND guruh_msg_id IS NULL`;
}

export async function mafiyaniOl(id: number): Promise<MafiyaTadbiri | null> {
  const [r] = await sql<MafiyaTadbiri[]>`
    SELECT ${ustunlar()} FROM uydosh_mafiya m JOIN users u ON u.id = m.egasi_id WHERE m.id = ${id}
  `;
  return r ? tadbirniTuzat(r) : null;
}

/** Bugungi tadbir(lar). */
export async function bugungiMafiyalar(sana: string = bugungiSana()): Promise<MafiyaTadbiri[]> {
  const q = await sql<MafiyaTadbiri[]>`
    SELECT ${ustunlar()} FROM uydosh_mafiya m JOIN users u ON u.id = m.egasi_id
    WHERE m.sana = ${sana} ORDER BY m.vaqt
  `;
  return q.map(tadbirniTuzat);
}

/** `chat_id` BIGINT string bo'lib keladi; USTUNLAR ichida float8 qilingan (Telegram id'lar 2^53 dan kichik). */
function tadbirniTuzat(r: MafiyaTadbiri): MafiyaTadbiri {
  return { ...r, chat_id: r.chat_id === null ? null : Number(r.chat_id) };
}

export async function mafiyaQatnashchilari(id: number): Promise<MafiyaQatnashchi[]> {
  const q = await sql<{ id: number; ism: string; telegram_id: string | null; korinish: unknown }[]>`
    SELECT u.id, u.ism, u.telegram_id::text AS telegram_id, p.korinish
    FROM uydosh_mafiya_qatnashchilar q
    JOIN users u ON u.id = q.user_id
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    WHERE q.mafiya_id = ${id}
    ORDER BY q.qoshildi, u.id
  `;
  return q.map((r) => ({ id: r.id, ism: r.ism, telegram_id: r.telegram_id, korinish: korinishniToldir(r.korinish) }));
}

export type QoshilishNatijasi =
  | { holat: "yoq" }
  | { holat: "yopiq" }
  | { holat: "ok"; soni: number; /** Shu o'zgarish jamoani YIG'DI (bir marta) */ yigildi: boolean; ozgardi: boolean };

/**
 * Qo'shiladi / chiqadi. Rollar tarqatilgach yoki tadbir o'tgan kunniki
 * bo'lsa — "yopiq". "Jamoa yig'ildi" lahzasi (`yiguldi_ts`) shu yerda BIR
 * MARTA egallanadi — chaqiruvchi faqat `yigildi` bo'lsa xabar yuboradi.
 */
export async function mafiyagaQoshil(id: number, userId: number, ha: boolean): Promise<QoshilishNatijasi> {
  return sql.begin(async (tx) => {
    const [m] = await tx<{ sana: string; rollar_tarqatildi: Date | null; yiguldi_ts: Date | null }[]>`
      SELECT to_char(sana, 'YYYY-MM-DD') AS sana, rollar_tarqatildi, yiguldi_ts
      FROM uydosh_mafiya WHERE id = ${id} FOR UPDATE
    `;
    if (!m) return { holat: "yoq" as const };
    if (m.rollar_tarqatildi || m.sana !== bugungiSana()) return { holat: "yopiq" as const };

    let ozgardi: boolean;
    if (ha) {
      const r = await tx`
        INSERT INTO uydosh_mafiya_qatnashchilar (mafiya_id, user_id) VALUES (${id}, ${userId})
        ON CONFLICT (mafiya_id, user_id) DO NOTHING RETURNING user_id
      `;
      ozgardi = r.length > 0;
    } else {
      const r = await tx`
        DELETE FROM uydosh_mafiya_qatnashchilar WHERE mafiya_id = ${id} AND user_id = ${userId} RETURNING user_id
      `;
      ozgardi = r.length > 0;
    }
    const [c] = await tx<{ n: number }[]>`
      SELECT count(*)::int AS n FROM uydosh_mafiya_qatnashchilar WHERE mafiya_id = ${id}
    `;
    const soni = c?.n ?? 0;
    let yigildi = false;
    if (ha && !m.yiguldi_ts && jamoaYigildimi(soni)) {
      await tx`UPDATE uydosh_mafiya SET yiguldi_ts = now() WHERE id = ${id}`;
      yigildi = true;
    }
    return { holat: "ok" as const, soni, yigildi, ozgardi };
  });
}

/** "Jamoa yig'ildi" xabari yetmadi — keyingi qo'shilishda qayta urinsin. */
export async function mafiyaYigildiniQaytar(id: number): Promise<void> {
  await sql`UPDATE uydosh_mafiya SET yiguldi_ts = NULL WHERE id = ${id}`;
}

export type RolBerildi = { id: number; ism: string; telegram_id: string | null; rol: MafiyaRoli };
export type RolNatijasi =
  | { holat: "yoq" }
  | { holat: "egasi_emas" }
  | { holat: "kam" }
  | { holat: "allaqachon" }
  | { holat: "ok"; rollar: RolBerildi[] };

/**
 * Faqat egasi, kamida 4 kishi bo'lganda, BIR MARTA. Rollar tranzaksiyada
 * yoziladi (`rollar_tarqatildi` bilan birga) — yarim yozilgan holat bo'lmaydi.
 * `urug` — chaqiruvchi bergan tasodifiy matn (qayta chaqirilganda baribir
 * "allaqachon" bo'ladi, shuning uchun determinizm faqat testda kerak).
 */
export async function rollarniBer(id: number, egasiId: number, urug: string): Promise<RolNatijasi> {
  return sql.begin(async (tx) => {
    const [m] = await tx<{ egasi_id: number; rollar_tarqatildi: Date | null }[]>`
      SELECT egasi_id, rollar_tarqatildi FROM uydosh_mafiya WHERE id = ${id} FOR UPDATE
    `;
    if (!m) return { holat: "yoq" as const };
    if (m.egasi_id !== egasiId) return { holat: "egasi_emas" as const };
    if (m.rollar_tarqatildi) return { holat: "allaqachon" as const };

    const q = await tx<{ id: number; ism: string; telegram_id: string | null }[]>`
      SELECT u.id, u.ism, u.telegram_id::text AS telegram_id
      FROM uydosh_mafiya_qatnashchilar q JOIN users u ON u.id = q.user_id
      WHERE q.mafiya_id = ${id} ORDER BY q.qoshildi, u.id
    `;
    const taqsim = rollarniTarqat(q.map((x) => x.id), `${id}:${urug}`);
    if (!taqsim || q.length < ROL_MIN) return { holat: "kam" as const };

    const rollar: RolBerildi[] = [];
    for (const t of taqsim) {
      await tx`UPDATE uydosh_mafiya_qatnashchilar SET rol = ${t.rol} WHERE mafiya_id = ${id} AND user_id = ${t.id}`;
      const odam = q.find((x) => x.id === t.id)!;
      rollar.push({ ...odam, rol: t.rol });
    }
    await tx`UPDATE uydosh_mafiya SET rollar_tarqatildi = now() WHERE id = ${id}`;
    return { holat: "ok" as const, rollar };
  });
}

/** 30 daqiqa eslatmasiga nomzod tadbirlar (hali boshlanmagan, eslatma ketmagan). Vaqt qoidasi — sof `eslatmaKeldimi`. */
export async function mafiyaEslatmaNomzodlari(sana: string): Promise<{ id: number; vaqt: Date }[]> {
  return sql<{ id: number; vaqt: Date }[]>`
    SELECT id, vaqt FROM uydosh_mafiya
    WHERE sana = ${sana} AND eslatma_ketdi IS NULL AND vaqt > now()
  `;
}

export async function mafiyaEslatmasiniEgalla(id: number): Promise<boolean> {
  const r = await sql`
    UPDATE uydosh_mafiya SET eslatma_ketdi = now() WHERE id = ${id} AND eslatma_ketdi IS NULL RETURNING id
  `;
  return r.length > 0;
}

/** Men qo'shilgan Mafiya kechalari soni (yutuq uchun). */
export async function mafiyaKechalariSoni(userId: number): Promise<number> {
  const [r] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM uydosh_mafiya_qatnashchilar WHERE user_id = ${userId}
  `;
  return r?.n ?? 0;
}
