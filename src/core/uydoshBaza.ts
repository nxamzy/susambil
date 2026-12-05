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
import { sql } from "../db/index.js";
import { SAVOLLAR, javoblarTayyormi, korinishniToldir, type Korinish } from "./uydosh.js";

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
