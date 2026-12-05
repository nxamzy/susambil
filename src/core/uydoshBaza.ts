/**
 * "🧍 Uydoshlar" — baza qismi. Qoidalar va matnlar `core/uydosh.ts` da
 * (sof, testlangan), bu yerda faqat o'qish/yozish.
 *
 * Ikki narsa TUZILMADA kafolatlangan, kodda emas:
 *   - bir odam bir egasi haqida bir marta o'ynaydi — `UNIQUE (egasi_id, oynovchi_id)`;
 *   - natija muzlatilgan — `kalit` test boshlanganda nusxalanadi.
 *
 * Har savolga javob `FOR UPDATE` ichida yoziladi: internet sekin bo'lib tugma
 * ikki marta bosilsa ham birinchi tanlov qoladi, ikkinchisi o'sha natijani
 * qaytaradi xolos (javobni "tuzatib" olib bo'lmaydi).
 */
import { sql, type User } from "../db/index.js";
import { SAVOLLAR, javoblarTayyormi, korinishniToldir, type Korinish } from "./uydosh.js";
import type { HisobotQatori } from "./uydoshQuti.js";

export type UydoshQator = {
  id: number;
  ism: string;
  xona: number | null;
  ulangan: boolean;
  korinish: Korinish;
  tayyor: boolean;
  topshirganlar: number;
  /** Men shu odam haqida: null — boshlamaganman */
  mening: { togri: number | null; tugadi: boolean } | null;
};

export async function uydoshlar(menId: number): Promise<UydoshQator[]> {
  const qatorlar = await sql<
    {
      id: number;
      ism: string;
      xona: number | null;
      ulangan: boolean;
      korinish: unknown;
      javoblar: unknown;
      topshirganlar: number;
      m_id: number | null;
      m_togri: number | null;
      m_tugadi: boolean | null;
    }[]
  >`
    SELECT u.id, u.ism, r.raqam AS xona, (u.telegram_id IS NOT NULL) AS ulangan,
           p.korinish, p.javoblar,
           (SELECT count(*)::int FROM uydosh_urinishlar x
             WHERE x.egasi_id = u.id AND x.tugadi IS NOT NULL) AS topshirganlar,
           m.id AS m_id, m.togri AS m_togri, (m.tugadi IS NOT NULL) AS m_tugadi
    FROM users u
    LEFT JOIN rooms r ON r.id = u.room_id
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    LEFT JOIN uydosh_urinishlar m ON m.egasi_id = u.id AND m.oynovchi_id = ${menId}
    WHERE u.faol
    ORDER BY r.raqam NULLS LAST, u.ism
  `;
  return qatorlar.map((q) => ({
    id: q.id,
    ism: q.ism,
    xona: q.xona,
    ulangan: q.ulangan,
    korinish: korinishniToldir(q.korinish),
    tayyor: javoblarTayyormi(q.javoblar),
    topshirganlar: q.topshirganlar,
    mening: q.m_id === null ? null : { togri: q.m_togri, tugadi: Boolean(q.m_tugadi) },
  }));
}

/** Men BOSHQALAR haqida nechta testni oxirigacha topshirganman — yopiq kiyimlar shundan ochiladi. */
export async function ochilganSoni(menId: number): Promise<number> {
  const [r] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM uydosh_urinishlar WHERE oynovchi_id = ${menId} AND tugadi IS NOT NULL
  `;
  return r?.n ?? 0;
}

export type TabloQator = { id: number; ism: string; korinish: Korinish; togri: number; jami: number; tugadi: string };

/** Egasi haqida testni TUGATGANLAR. Tartib — `tabloTartibi` (chaqiruvchida). */
export async function tablo(egasiId: number): Promise<TabloQator[]> {
  const q = await sql<{ id: number; ism: string; korinish: unknown; togri: number; jami: number; tugadi: Date }[]>`
    SELECT u.id, u.ism, p.korinish, x.togri,
           (SELECT count(*)::int FROM jsonb_object_keys(x.kalit)) AS jami, x.tugadi
    FROM uydosh_urinishlar x
    JOIN users u ON u.id = x.oynovchi_id
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    WHERE x.egasi_id = ${egasiId} AND x.tugadi IS NOT NULL
  `;
  return q.map((r) => ({
    id: r.id,
    ism: r.ism,
    korinish: korinishniToldir(r.korinish),
    togri: r.togri,
    jami: r.jami,
    tugadi: r.tugadi.toISOString(),
  }));
}

export async function profilJavoblari(userId: number): Promise<Record<string, number> | null> {
  const [r] = await sql<{ javoblar: Record<string, number> | null }[]>`
    SELECT javoblar FROM uydosh_profil WHERE user_id = ${userId}
  `;
  return r?.javoblar ?? null;
}

export async function korinishniSaqla(userId: number, korinish: Korinish): Promise<void> {
  await sql`
    INSERT INTO uydosh_profil (user_id, korinish) VALUES (${userId}, ${sql.json(korinish)})
    ON CONFLICT (user_id) DO UPDATE SET korinish = EXCLUDED.korinish, yangilandi = now()
  `;
}

export async function javoblarniSaqla(userId: number, javoblar: Record<string, number>): Promise<void> {
  await sql`
    INSERT INTO uydosh_profil (user_id, javoblar) VALUES (${userId}, ${sql.json(javoblar)})
    ON CONFLICT (user_id) DO UPDATE SET javoblar = EXCLUDED.javoblar, yangilandi = now()
  `;
}

export type Urinish = {
  id: number;
  kalit: Record<string, number>;
  javoblar: Record<string, number>;
  togri: number | null;
  tugadi: boolean;
};

function urinishniOqi(r: {
  id: number;
  kalit: Record<string, number>;
  javoblar: Record<string, number>;
  togri: number | null;
  tugadi: Date | null;
}): Urinish {
  return { id: r.id, kalit: r.kalit, javoblar: r.javoblar, togri: r.togri, tugadi: r.tugadi !== null };
}

export async function urinishniOl(egasiId: number, menId: number): Promise<Urinish | null> {
  const [r] = await sql<
    { id: number; kalit: Record<string, number>; javoblar: Record<string, number>; togri: number | null; tugadi: Date | null }[]
  >`
    SELECT id, kalit, javoblar, togri, tugadi FROM uydosh_urinishlar
    WHERE egasi_id = ${egasiId} AND oynovchi_id = ${menId}
  `;
  return r ? urinishniOqi(r) : null;
}

/**
 * Testni boshlaydi (yoki boshlanganini qaytaradi). Egasining javoblari shu
 * lahzada NUSXALANADI. Javoblari to'liq bo'lmasa — `null` (test yopiq).
 */
export async function testniBoshla(egasiId: number, menId: number): Promise<Urinish | null> {
  const mavjud = await urinishniOl(egasiId, menId);
  if (mavjud) return mavjud;
  const javoblar = await profilJavoblari(egasiId);
  if (!javoblarTayyormi(javoblar)) return null;
  // Faqat HOZIRGI savollar kaliti nusxalanadi — olib tashlangan savolning
  // eski javobi profilda qolgan bo'lsa ham testga tushmaydi.
  const kalit = Object.fromEntries(SAVOLLAR.map((s) => [s.kod, javoblar![s.kod]!]));
  await sql`
    INSERT INTO uydosh_urinishlar (egasi_id, oynovchi_id, kalit)
    VALUES (${egasiId}, ${menId}, ${sql.json(kalit)})
    ON CONFLICT (egasi_id, oynovchi_id) DO NOTHING
  `;
  return urinishniOl(egasiId, menId);
}

export type JavobNatija = {
  togrimi: boolean;
  togriVariant: number;
  /** Shu bosish testni yakunladimi (bildirishnoma faqat shunda ketadi) */
  yangiTugadi: boolean;
  tugadi: boolean;
  togri: number;
  jami: number;
  /** Ilgari javob berilgan savol qayta bosildi — birinchi tanlov qaytarildi */
  takror: boolean;
  tanlangan: number;
};

export async function javobBer(
  egasiId: number,
  menId: number,
  savolKod: string,
  variant: number,
): Promise<JavobNatija | null> {
  return sql.begin(async (tx) => {
    const [r] = await tx<
      { id: number; kalit: Record<string, number>; javoblar: Record<string, number>; togri: number | null; tugadi: Date | null }[]
    >`
      SELECT id, kalit, javoblar, togri, tugadi FROM uydosh_urinishlar
      WHERE egasi_id = ${egasiId} AND oynovchi_id = ${menId}
      FOR UPDATE
    `;
    if (!r || !(savolKod in r.kalit)) return null;
    const togriVariant = r.kalit[savolKod]!;
    const jami = Object.keys(r.kalit).length;
    const sanash = (j: Record<string, number>) =>
      Object.entries(r.kalit).filter(([k, v]) => j[k] === v).length;

    const oldingi = r.javoblar[savolKod];
    if (oldingi !== undefined || r.tugadi) {
      const tanlangan = oldingi ?? variant;
      return {
        togrimi: tanlangan === togriVariant,
        togriVariant,
        yangiTugadi: false,
        tugadi: r.tugadi !== null,
        togri: r.togri ?? sanash(r.javoblar),
        jami,
        takror: true,
        tanlangan,
      };
    }

    const javoblar = { ...r.javoblar, [savolKod]: variant };
    const hammasi = Object.keys(r.kalit).every((k) => k in javoblar);
    const togri = sanash(javoblar);
    await tx`
      UPDATE uydosh_urinishlar
      SET javoblar = ${tx.json(javoblar)},
          togri = ${hammasi ? togri : null},
          tugadi = ${hammasi ? tx`now()` : null}
      WHERE id = ${r.id}
    `;
    return {
      togrimi: variant === togriVariant,
      togriVariant,
      yangiTugadi: hammasi,
      tugadi: hammasi,
      togri,
      jami,
      takror: false,
      tanlangan: variant,
    };
  });
}

/**
 * "Savollaringga javob ber" turtkisi — egasiga `oraliqSoat` ichida ko'pi
 * bilan bir marta. `true` — hozir yuborish navbati shu chaqiruvga tegdi.
 */
export async function turtkiniEgalla(egasiId: number, oraliqSoat: number): Promise<boolean> {
  const r = await sql`
    INSERT INTO uydosh_profil (user_id, eslatildi) VALUES (${egasiId}, now())
    ON CONFLICT (user_id) DO UPDATE SET eslatildi = now()
    WHERE uydosh_profil.eslatildi IS NULL
       OR uydosh_profil.eslatildi < now() - make_interval(hours => ${oraliqSoat})
    RETURNING user_id
  `;
  return r.length > 0;
}

/** Turtki yetmasa — keyingi bosishda qayta urinsin. */
export async function turtkiniQaytar(egasiId: number): Promise<void> {
  await sql`UPDATE uydosh_profil SET eslatildi = NULL WHERE user_id = ${egasiId}`;
}

/* ======================================================================== */
/* 2-bosqich: tilak, quti, rasm, tabriknoma, chiroq, xonalar, hisobot       */
/* ======================================================================== */

/** Bugungi Toshkent kunining boshi (SQL tomonda) — kunlik limitlar shundan sanaladi. */
/** Funksiya, doimiy emas: postgres.js fragmentni kiritganda Query'ni o'zgartiradi (CLAUDE.md). */
const toshkentKunBoshi = () => sql`(date_trunc('day', now() AT TIME ZONE 'Asia/Tashkent') AT TIME ZONE 'Asia/Tashkent')`;

export type Odamcha = { id: number; ism: string; korinish: Korinish };

/** Faol uydoshlar orasida tayyor yoki kamida bitta test topshirgan odamlar soni (kirish sahifasidagi sanoq). */
export async function oyinchilarSoni(): Promise<number> {
  const q = await sql<{ javoblar: unknown; oynagan: number }[]>`
    SELECT p.javoblar,
           (SELECT count(*)::int FROM uydosh_urinishlar x
             WHERE x.oynovchi_id = u.id AND x.tugadi IS NOT NULL) AS oynagan
    FROM users u
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    WHERE u.faol
  `;
  return q.filter((r) => javoblarTayyormi(r.javoblar) || r.oynagan > 0).length;
}

/** Odamning hozirgi xonasi (raqam va id) — chiroq va "men" uchun. */
export async function odamXonasi(userId: number): Promise<{ id: number; raqam: number } | null> {
  const [r] = await sql<{ id: number; raqam: number }[]>`
    SELECT r.id, r.raqam FROM users u JOIN rooms r ON r.id = u.room_id WHERE u.id = ${userId}
  `;
  return r ?? null;
}

/* --- tilak --- */

/** Egasining tablosiga tilak osgan odamlar (id) — tablo qatorlarida 💌 belgisi uchun. Mazmuni YO'Q. */
export async function tilakOsganlar(egasiId: number): Promise<Set<number>> {
  const q = await sql<{ kimdan_id: number }[]>`SELECT kimdan_id FROM uydosh_tilaklar WHERE kimga_id = ${egasiId}`;
  return new Set(q.map((r) => r.kimdan_id));
}

export async function tilakQoldirdimmi(kimdanId: number, kimgaId: number): Promise<boolean> {
  const [r] = await sql`SELECT 1 FROM uydosh_tilaklar WHERE kimdan_id = ${kimdanId} AND kimga_id = ${kimgaId}`;
  return r !== undefined;
}

export async function tilaklarSoni(kimgaId: number): Promise<number> {
  const [r] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM uydosh_tilaklar WHERE kimga_id = ${kimgaId}`;
  return r?.n ?? 0;
}

/**
 * Tilak osadi yoki yangilaydi. `yangi` — birinchi marta; `ozgardi` — matn
 * oldingisidan farq qiladi (DM faqat ikkalasida ketadi: bir xil matnni qayta
 * yuborish egasini bezovta qilmasin).
 */
export async function tilakQoy(
  kimdanId: number,
  kimgaId: number,
  matn: string,
): Promise<{ id: number; yangi: boolean; ozgardi: boolean }> {
  const [r] = await sql<{ id: number; yangi: boolean; eski: string | null }[]>`
    WITH eski AS (
      SELECT matn FROM uydosh_tilaklar WHERE kimdan_id = ${kimdanId} AND kimga_id = ${kimgaId}
    )
    INSERT INTO uydosh_tilaklar (kimdan_id, kimga_id, matn) VALUES (${kimdanId}, ${kimgaId}, ${matn})
    ON CONFLICT (kimdan_id, kimga_id) DO UPDATE SET matn = EXCLUDED.matn, yangilandi = now()
    RETURNING id, (xmax = 0) AS yangi, (SELECT matn FROM eski) AS eski
  `;
  if (!r) throw new Error("tilak yozilmadi");
  return { id: r.id, yangi: r.yangi, ozgardi: r.yangi || r.eski !== matn };
}

export type TilakQatori = {
  id: number;
  kimdan: Odamcha;
  matn: string;
  vaqt: string;
  javob: string | null;
};

/** Mening tablomdagi tilaklar — FAQAT egasiga (API shunday chaqiradi). Yangisi tepada. */
export async function tilaklarim(menId: number): Promise<TilakQatori[]> {
  const q = await sql<
    { id: number; kimdan_id: number; ism: string; korinish: unknown; matn: string; vaqt: Date; javob: string | null }[]
  >`
    SELECT t.id, t.kimdan_id, u.ism, p.korinish, t.matn, t.yangilandi AS vaqt, t.javob
    FROM uydosh_tilaklar t
    JOIN users u ON u.id = t.kimdan_id
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    WHERE t.kimga_id = ${menId}
    ORDER BY t.yangilandi DESC, t.id DESC
  `;
  return q.map((r) => ({
    id: r.id,
    kimdan: { id: r.kimdan_id, ism: r.ism, korinish: korinishniToldir(r.korinish) },
    matn: r.matn,
    vaqt: r.vaqt.toISOString(),
    javob: r.javob,
  }));
}

export type TilakToliq = { id: number; kimdan_id: number; kimga_id: number; matn: string; javob: string | null };

export async function tilakniOl(id: number): Promise<TilakToliq | null> {
  const [r] = await sql<TilakToliq[]>`
    SELECT id, kimdan_id, kimga_id, matn, javob FROM uydosh_tilaklar WHERE id = ${id}
  `;
  return r ?? null;
}

/** Egasi tilakka javob yozadi (faqat o'z tablosidagi). Qayta yozsa — almashadi. */
export async function tilakkaJavobBer(id: number, egasiId: number, javob: string): Promise<TilakToliq | null> {
  const [r] = await sql<TilakToliq[]>`
    UPDATE uydosh_tilaklar SET javob = ${javob}, javob_ts = now()
    WHERE id = ${id} AND kimga_id = ${egasiId}
    RETURNING id, kimdan_id, kimga_id, matn, javob
  `;
  return r ?? null;
}

/* --- Yangi yil qutisi --- */

export type MaktubQatori = { id: number; kimdan_id: number; oziga: boolean; imzosiz: boolean; xona: number | null };

/** Menga kelgan maktublar — faqat ishora uchun (matnsiz). */
export async function kelganMaktubIshoralari(menId: number): Promise<MaktubQatori[]> {
  return sql<MaktubQatori[]>`
    SELECT m.id, m.kimdan_id, (m.kimdan_id = m.kimga_id) AS oziga, m.imzosiz, r.raqam AS xona
    FROM uydosh_maktublar m
    JOIN users u ON u.id = m.kimdan_id
    LEFT JOIN rooms r ON r.id = u.room_id
    WHERE m.kimga_id = ${menId}
    ORDER BY m.id
  `;
}

export type KelganMaktub = {
  kimdan: Odamcha | null;
  matn: string;
  vaqt: string;
};

/** Quti OCHILGANDAN keyin: matnlar. Imzosiz bo'lsa `kimdan` null (o'zidan bo'lsa ism ko'rsatiladi). */
export async function kelganMaktublar(menId: number): Promise<KelganMaktub[]> {
  const q = await sql<
    { kimdan_id: number; oziga: boolean; imzosiz: boolean; ism: string; korinish: unknown; matn: string; vaqt: Date }[]
  >`
    SELECT m.kimdan_id, (m.kimdan_id = m.kimga_id) AS oziga, m.imzosiz, u.ism, p.korinish, m.matn, m.yangilandi AS vaqt
    FROM uydosh_maktublar m
    JOIN users u ON u.id = m.kimdan_id
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    WHERE m.kimga_id = ${menId}
    ORDER BY m.yangilandi, m.id
  `;
  return q.map((r) => ({
    kimdan:
      r.imzosiz && !r.oziga
        ? null
        : { id: r.kimdan_id, ism: r.ism, korinish: korinishniToldir(r.korinish) },
    matn: r.matn,
    vaqt: r.vaqt.toISOString(),
  }));
}

export type YuborganMaktub = { kimga: { id: number; ism: string }; matn: string; imzosiz: boolean };

export async function yuborganMaktublar(menId: number): Promise<YuborganMaktub[]> {
  const q = await sql<{ kimga_id: number; ism: string; matn: string; imzosiz: boolean }[]>`
    SELECT m.kimga_id, u.ism, m.matn, m.imzosiz
    FROM uydosh_maktublar m JOIN users u ON u.id = m.kimga_id
    WHERE m.kimdan_id = ${menId}
    ORDER BY m.id
  `;
  return q.map((r) => ({ kimga: { id: r.kimga_id, ism: r.ism }, matn: r.matn, imzosiz: r.imzosiz }));
}

/** Maktub yozadi/yangilaydi. `yangi` — birinchi marta (DM faqat shunda ketadi). */
export async function maktubYoz(
  kimdanId: number,
  kimgaId: number,
  matn: string,
  imzosiz: boolean,
): Promise<{ yangi: boolean }> {
  const [r] = await sql<{ yangi: boolean }[]>`
    INSERT INTO uydosh_maktublar (kimdan_id, kimga_id, matn, imzosiz)
    VALUES (${kimdanId}, ${kimgaId}, ${matn}, ${imzosiz})
    ON CONFLICT (kimdan_id, kimga_id)
    DO UPDATE SET matn = EXCLUDED.matn, imzosiz = EXCLUDED.imzosiz, yangilandi = now()
    RETURNING (xmax = 0) AS yangi
  `;
  return { yangi: r?.yangi ?? false };
}

export async function maktubOchir(kimdanId: number, kimgaId: number): Promise<boolean> {
  const r = await sql`DELETE FROM uydosh_maktublar WHERE kimdan_id = ${kimdanId} AND kimga_id = ${kimgaId} RETURNING id`;
  return r.length > 0;
}

/** Yangi yil qutisi ochilganda DM olishi kerak odamlar: kamida bitta maktub, DM hali ketmagan. */
export async function qutiNomzodlari(): Promise<{ id: number; ism: string; telegram_id: string | null; soni: number }[]> {
  return sql<{ id: number; ism: string; telegram_id: string | null; soni: number }[]>`
    SELECT u.id, u.ism, u.telegram_id, count(m.id)::int AS soni
    FROM users u
    JOIN uydosh_maktublar m ON m.kimga_id = u.id
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    WHERE u.faol AND u.telegram_id IS NOT NULL AND p.quti_ochildi_ts IS NULL
    GROUP BY u.id
    ORDER BY u.id
  `;
}

/** "Quting ochildi" DM ni BIR MARTA egallaydi (parallel chaqiruvda faqat biri `true` oladi). */
export async function qutiniEgalla(userId: number): Promise<boolean> {
  const r = await sql`
    INSERT INTO uydosh_profil (user_id, quti_ochildi_ts) VALUES (${userId}, now())
    ON CONFLICT (user_id) DO UPDATE SET quti_ochildi_ts = now()
    WHERE uydosh_profil.quti_ochildi_ts IS NULL
    RETURNING user_id
  `;
  return r.length > 0;
}

export async function qutiniQaytar(userId: number): Promise<void> {
  await sql`UPDATE uydosh_profil SET quti_ochildi_ts = NULL WHERE user_id = ${userId}`;
}

/* --- rasmlar --- */

export type RasmTuri = "story" | "tablo" | "natija" | "tabriknoma";
export const RASM_TURLARI: readonly RasmTuri[] = ["story", "tablo", "natija", "tabriknoma"];
export const RASM_KUNLIK_LIMIT = 30;

export async function bugungiRasmlarSoni(userId: number): Promise<number> {
  const [r] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM uydosh_rasmlar
    WHERE user_id = ${userId} AND created_at >= ${toshkentKunBoshi()}
  `;
  return r?.n ?? 0;
}

export async function rasmSaqla(userId: number, turi: RasmTuri, mime: string, bayt: Buffer): Promise<string> {
  const [r] = await sql<{ id: string }[]>`
    INSERT INTO uydosh_rasmlar (user_id, turi, mime, bayt) VALUES (${userId}, ${turi}, ${mime}, ${bayt})
    RETURNING id
  `;
  if (!r) throw new Error("rasm saqlanmadi");
  return r.id;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Matndan (URL yoki uuid) rasm id sini ajratadi; noto'g'ri bo'lsa `null` (bazaga uuid bo'lmagan matn bormasin). */
export function rasmIdsiniOl(kirish: unknown): string | null {
  if (typeof kirish !== "string") return null;
  const m = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s*$/i.exec(kirish.trim());
  return m && UUID.test(m[1]!) ? m[1]!.toLowerCase() : null;
}

export type RasmBaytlari = { user_id: number; mime: string; bayt: Buffer };

export async function rasmOl(id: string): Promise<RasmBaytlari | null> {
  if (!UUID.test(id)) return null;
  const [r] = await sql<RasmBaytlari[]>`SELECT user_id, mime, bayt FROM uydosh_rasmlar WHERE id = ${id}`;
  return r ?? null;
}

/* --- guruhga joylash (6 soatlik limit) --- */

export const GURUHGA_ORALIQ_SOAT = 6;

export async function guruhgaJoylashniEgalla(userId: number, oraliqSoat: number): Promise<boolean> {
  const r = await sql`
    INSERT INTO uydosh_profil (user_id, guruhga_joylandi) VALUES (${userId}, now())
    ON CONFLICT (user_id) DO UPDATE SET guruhga_joylandi = now()
    WHERE uydosh_profil.guruhga_joylandi IS NULL
       OR uydosh_profil.guruhga_joylandi < now() - make_interval(hours => ${oraliqSoat})
    RETURNING user_id
  `;
  return r.length > 0;
}

export async function guruhgaJoylashniQaytar(userId: number): Promise<void> {
  await sql`UPDATE uydosh_profil SET guruhga_joylandi = NULL WHERE user_id = ${userId}`;
}

/* --- tabriknoma --- */

export const TABRIKNOMA_KUNLIK_LIMIT = 10;

export async function bugungiTabriknomalarSoni(userId: number): Promise<number> {
  const [r] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM uydosh_tabriknomalar
    WHERE kimdan_id = ${userId} AND created_at >= ${toshkentKunBoshi()}
  `;
  return r?.n ?? 0;
}

export async function tabriknomaYoz(kimdanId: number, kimgaId: number, rasmId: string, matn: string): Promise<number> {
  const [r] = await sql<{ id: number }[]>`
    INSERT INTO uydosh_tabriknomalar (kimdan_id, kimga_id, rasm_id, matn)
    VALUES (${kimdanId}, ${kimgaId}, ${rasmId}, ${matn})
    RETURNING id
  `;
  if (!r) throw new Error("tabriknoma yozilmadi");
  return r.id;
}

export async function tabriknomaYetdi(id: number): Promise<void> {
  await sql`UPDATE uydosh_tabriknomalar SET yetdi = TRUE WHERE id = ${id}`;
}

/* --- chiroq va xonalar musobaqasi --- */

/** `true` — bugungi chiroq hozir yoqildi, `false` — bugun allaqachon yoqilgan (qayta yoqib bo'lmaydi). */
export async function chiroqYoq(userId: number, roomId: number | null, sana: string): Promise<boolean> {
  const r = await sql`
    INSERT INTO uydosh_chiroqlar (user_id, sana, room_id) VALUES (${userId}, ${sana}, ${roomId})
    ON CONFLICT (user_id, sana) DO NOTHING
    RETURNING user_id
  `;
  return r.length > 0;
}

export async function chiroqBugunmi(userId: number, sana: string): Promise<boolean> {
  const [r] = await sql`SELECT 1 FROM uydosh_chiroqlar WHERE user_id = ${userId} AND sana = ${sana}`;
  return r !== undefined;
}

/**
 * Xonalar xomaki: `chiroq` — shu xonaga YOQILGAN chiroqlar (bosilgan paytdagi
 * xona, muzlatilgan); `testlar` — shu xonaning HOZIRGI a'zolari topshirgan
 * tugallangan testlar. Faqat faol a'zosi bor xonalar. Tartib — `xonalarTartibi`.
 */
export async function xonalarXomaki(): Promise<{ raqam: number; chiroq: number; testlar: number }[]> {
  return sql<{ raqam: number; chiroq: number; testlar: number }[]>`
    SELECT r.raqam,
           (SELECT count(*)::int FROM uydosh_chiroqlar c WHERE c.room_id = r.id) AS chiroq,
           (SELECT count(*)::int FROM uydosh_urinishlar x
              JOIN users o ON o.id = x.oynovchi_id
             WHERE o.room_id = r.id AND o.faol AND x.tugadi IS NOT NULL) AS testlar
    FROM rooms r
    WHERE EXISTS (SELECT 1 FROM users u WHERE u.room_id = r.id AND u.faol)
    ORDER BY r.raqam
  `;
}

/* --- tablo hisoboti (bot DM) --- */

export type HisobotNomzod = {
  id: number;
  ism: string;
  telegram_id: string;
  soni: number;
  oxirgi: Date;
  hisobot_ts: Date | null;
};

/**
 * Hisobot olishi MUMKIN egalar: kamida 2 kishi tugatgan va oxirgi hisobotdan
 * keyin yangi tugatish bor. Vaqt/kun qoidasi — sof `hisobotKerakmi` (chaqiruvchida);
 * bu so'rov esa arzon oldindan saralash.
 */
export async function hisobotNomzodlari(): Promise<HisobotNomzod[]> {
  return sql<HisobotNomzod[]>`
    SELECT u.id, u.ism, u.telegram_id::text AS telegram_id, count(*)::int AS soni,
           max(x.tugadi) AS oxirgi, p.hisobot_ts
    FROM users u
    JOIN uydosh_urinishlar x ON x.egasi_id = u.id AND x.tugadi IS NOT NULL
    LEFT JOIN uydosh_profil p ON p.user_id = u.id
    WHERE u.faol AND u.telegram_id IS NOT NULL
    GROUP BY u.id, p.hisobot_ts
    HAVING count(*) >= 2 AND (p.hisobot_ts IS NULL OR max(x.tugadi) > p.hisobot_ts)
    ORDER BY u.id
  `;
}

export async function hisobotQatorlari(egasiId: number): Promise<HisobotQatori[]> {
  const q = await sql<{ ism: string; togri: number; jami: number; tugadi: Date }[]>`
    SELECT u.ism, x.togri, (SELECT count(*)::int FROM jsonb_object_keys(x.kalit)) AS jami, x.tugadi
    FROM uydosh_urinishlar x JOIN users u ON u.id = x.oynovchi_id
    WHERE x.egasi_id = ${egasiId} AND x.tugadi IS NOT NULL
  `;
  return q.map((r) => ({ ism: r.ism, togri: r.togri, jami: r.jami, tugadi: r.tugadi.toISOString() }));
}

/** Hisobotni BIR MARTA egallaydi: hisobot_ts hali `eski` bo'lsa. Parallel chaqiruvda faqat biri `true`. */
export async function hisobotniEgalla(userId: number, eski: Date | null): Promise<boolean> {
  const r = await sql`
    INSERT INTO uydosh_profil (user_id, hisobot_ts) VALUES (${userId}, now())
    ON CONFLICT (user_id) DO UPDATE SET hisobot_ts = now()
    WHERE uydosh_profil.hisobot_ts IS NOT DISTINCT FROM ${eski}::timestamptz
    RETURNING user_id
  `;
  return r.length > 0;
}

/** Yetmagan hisobot — keyingi chaqiruvda qayta urinsin. */
export async function hisobotniQaytar(userId: number, eski: Date | null): Promise<void> {
  await sql`UPDATE uydosh_profil SET hisobot_ts = ${eski}::timestamptz WHERE user_id = ${userId}`;
}

/** Faol odam (id bo'yicha) — DM yuborish uchun to'liq `User`. */
export async function userOl(id: number): Promise<User | null> {
  const [u] = await sql<User[]>`SELECT * FROM users WHERE id = ${id} AND faol`;
  return u ?? null;
}

/** Men haqimda testni oxirigacha topshirganlar soni — `yokiDost` qulflari va daraja shundan. */
export async function meniTopshirganlarSoni(userId: number): Promise<number> {
  const [r] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM uydosh_urinishlar WHERE egasi_id = ${userId} AND tugadi IS NOT NULL
  `;
  return r?.n ?? 0;
}
