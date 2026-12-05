import { sql } from "../db/index.js";
import { bugungiSana, kunFarqi } from "./vaqt.js";

const SAVOLLAR = [
  "Kim eng ko'p uxlaydi?",
  "Kim ertalab eng erta turadi?",
  "Kim ertalab hammomda eng ko'p vaqt o'tkazadi?",
  "Kim eng ko'p ovqat pishiradi?",
  "Kim yangi retseptlarni eng ko'p sinab ko'radi?",
  "Kim hammaga choy damlab berishga birinchi bo'lib turadi?",
  "Kim hazilga eng tez arazlaydi?",
  "Kim arazdan keyin birinchi bo'lib gap boshlaydi?",
  "Kim eng ko'p ish qiladi?",
  "Kim kvartira ishlarida doim faol?",
  "Kim oshxonani eng tartibli qoldiradi?",
  "Kim idish yuvishga birinchi bo'lib kirishadi?",
  "Kim yordam kerak bo'lsa birinchi bo'lib yetib keladi?",
  "Kim hammadan ko'p sayrga chiqadi?",
  "Kim 'ikki og'iz gap' deb yarim soat gapiradi?",
  "Kim hammani ko'proq kuldiradi?",
  "Kim uyda eng ko'p musiqa qo'yadi?",
  "Kim juft paypog'ini eng ko'p qidiradi?",
  "Kim guruhga eng ko'p mem tashlaydi?",
  "Kim 'yana bitta qism' deb serialni tugatadi?",
  "Kim hammaga birga chiqishni eng ko'p taklif qiladi?",
  "Kim o'yin kechasi hammani yig'a oladi?",
  "Kim Mafiyada hammani ishontirib yuboradi?",
  "Kim 'hozir chiqaman' deb eng ko'p kutdiradi?",
] as const;

type GuruhSavoliVarianti = { id: number | null; ism: string };

export type GuruhSavoliHolat = {
  sana: string;
  savol: string;
  variantlar: (GuruhSavoliVarianti & { ovoz: number | null })[];
  meningTanlovim: { id: number | null } | null;
  jamiOvoz: number;
};

type SavolYozuvi = {
  savol: string;
  variantlar: GuruhSavoliVarianti[];
  mening_ovozim: boolean;
  mening_tanlovim: number | null;
  ovozlar: { id: number | null; soni: number }[] | null;
};

function kunSavoli(sana: string): string {
  const kun = kunFarqi("1970-01-01", sana);
  return SAVOLLAR[((kun % SAVOLLAR.length) + SAVOLLAR.length) % SAVOLLAR.length]!;
}

async function savolHolatiniOl(chatId: number, userId: number, sana: string): Promise<GuruhSavoliHolat | null> {
  // Shaxsiy tanlov va umumiy natija bitta SELECT suratidan chiqadi.
  // Ovoz bermagan foydalanuvchi uchun umumiy natija hisoblanmaydi.
  const [yozuv] = await sql<SavolYozuvi[]>`
    SELECT s.savol, s.variantlar,
      (mening.user_id IS NOT NULL) AS mening_ovozim,
      mening.tanlangan_id AS mening_tanlovim,
      CASE WHEN mening.user_id IS NOT NULL THEN (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'soni', soni)), '[]'::jsonb)
        FROM (
          SELECT tanlangan_id AS id, count(*)::int AS soni
          FROM guruh_savoli_ovozlari
          WHERE chat_id = s.chat_id AND sana = s.sana
          GROUP BY tanlangan_id
        ) AS natija
      ) END AS ovozlar
    FROM guruh_savollari s
    LEFT JOIN guruh_savoli_ovozlari mening
      ON mening.chat_id = s.chat_id AND mening.sana = s.sana AND mening.user_id = ${userId}
    WHERE s.chat_id = ${chatId} AND s.sana = ${sana}::date
  `;
  if (!yozuv) return null;

  const ovozlar = new Map(yozuv.ovozlar?.map(({ id, soni }) => [id, soni]));
  const variantlar = [...yozuv.variantlar, { id: null, ism: "Bilmayman" }].map((variant) => ({
    ...variant,
    ovoz: yozuv.mening_ovozim ? (ovozlar.get(variant.id) ?? 0) : null,
  }));

  return {
    sana,
    savol: yozuv.savol,
    variantlar,
    meningTanlovim: yozuv.mening_ovozim ? { id: yozuv.mening_tanlovim } : null,
    jamiOvoz: variantlar.reduce((jami, variant) => jami + (variant.ovoz ?? 0), 0),
  };
}

export async function guruhSavoliniOl(chatId: number, userId: number): Promise<GuruhSavoliHolat> {
  const sana = bugungiSana();
  const mavjud = await savolHolatiniOl(chatId, userId, sana);
  if (mavjud) return mavjud;

  // Birinchi ochilganda ism va nomzodlar saqlanadi. Kun o'rtasidagi ko'chish
  // yoki ism o'zgarishi berilgan ovozni boshqa variantga aylantirmaydi.
  await sql`
    INSERT INTO guruh_savollari (chat_id, sana, savol, variantlar)
    SELECT ${chatId}, ${sana}::date, ${kunSavoli(sana)},
      COALESCE(jsonb_agg(jsonb_build_object('id', id, 'ism', ism) ORDER BY lower(ism), id), '[]'::jsonb)
    FROM users WHERE faol AND telegram_id IS NOT NULL
    ON CONFLICT (chat_id, sana) DO NOTHING
  `;

  const savol = await savolHolatiniOl(chatId, userId, sana);
  if (!savol) throw new Error("Bugungi guruh savoli topilmadi.");
  return savol;
}

export async function guruhSavoligaOvozBer(
  chatId: number,
  userId: number,
  sana: string,
  tanlov: number | null,
): Promise<GuruhSavoliHolat | null> {
  if (sana !== bugungiSana() ||
      (tanlov !== null && (!Number.isInteger(tanlov) || tanlov < 1 || tanlov > 2_147_483_647))) {
    return null;
  }

  // Chat, kun va nomzod birga tekshiriladi. Takror yuborish yoki tanlovni
  // o'zgartirish ikkinchi ovoz yaratmaydi.
  const [ovoz] = await sql<{ yozildi: number }[]>`
    INSERT INTO guruh_savoli_ovozlari (chat_id, sana, user_id, tanlangan_id)
    SELECT s.chat_id, s.sana, u.id, ${tanlov}::int
    FROM guruh_savollari s
    JOIN users u ON u.id = ${userId} AND u.faol AND u.telegram_id IS NOT NULL
    WHERE s.chat_id = ${chatId} AND s.sana = ${sana}::date
      AND s.sana = (clock_timestamp() AT TIME ZONE 'Asia/Tashkent')::date
      AND (${tanlov}::int IS NULL OR s.variantlar @> jsonb_build_array(jsonb_build_object('id', ${tanlov}::int)))
    ON CONFLICT (chat_id, sana, user_id) DO UPDATE SET tanlangan_id = EXCLUDED.tanlangan_id
    RETURNING 1 AS yozildi
  `;
  if (!ovoz) return null;
  return savolHolatiniOl(chatId, userId, sana);
}
