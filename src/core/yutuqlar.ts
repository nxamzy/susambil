import { sql } from "../db/index.js";
import { MAFIYA_BOSHLANISH_SOAT } from "./mafiya.js";

export type YutuqlarHisobi = {
  vazifa: number;
  navbat: number;
  tasdiq: number;
  musor: number;
  narsa: number;
  mafiya: number;
};

const YUTUQLAR = [
  { kod: "birinchi_vazifa", hisob: "vazifa", kerak: 1, nom: "🧽 Birinchi vazifa", izoh: "Birinchi navbat vazifasini tugating." },
  { kod: "ozodalik_ustasi", hisob: "vazifa", kerak: 5, nom: "✨ Ozodalik ustasi", izoh: "Beshta navbat vazifasini tugating." },
  { kod: "navbatchi", hisob: "navbat", kerak: 1, nom: "🧹 Navbatchi", izoh: "Siz topshirgan birinchi navbat tasdiqlansin." },
  { kod: "ishonchli_uydosh", hisob: "tasdiq", kerak: 3, nom: "🤝 Ishonchli uydosh", izoh: "Siz tasdiqlagan uchta navbat yakunlansin." },
  { kod: "musor_navbatchisi", hisob: "musor", kerak: 3, nom: "♻️ Musor navbatchisi", izoh: "Musor navbatini uch marta bajaring." },
  { kod: "uy_gamxori", hisob: "narsa", kerak: 3, nom: "🛒 Uy g‘amxo‘ri", izoh: "Uy ro‘yxatiga uch marta narsa qo‘shing yoki tugaganini belgilang." },
  { kod: "kechki_jamoa", hisob: "mafiya", kerak: 1, nom: "🎭 Kechki jamoa", izoh: "Birinchi Mafiya kechasiga yoziling." },
  { kod: "mafiya_oqshomlari", hisob: "mafiya", kerak: 3, nom: "🌙 Mafiya oqshomlari", izoh: "Uchta Mafiya kechasiga yoziling." },
] as const satisfies readonly {
  kod: string;
  hisob: keyof YutuqlarHisobi;
  kerak: number;
  nom: string;
  izoh: string;
}[];

export type Yutuq = {
  kod: (typeof YUTUQLAR)[number]["kod"];
  nom: string;
  izoh: string;
  bajarildi: number;
  kerak: number;
  ochildi: boolean;
};

export function yutuqlarniHisobla(hisob: YutuqlarHisobi): Yutuq[] {
  return YUTUQLAR.map(({ kod, hisob: amal, kerak, nom, izoh }) => ({
    kod,
    nom,
    izoh,
    bajarildi: Math.min(hisob[amal], kerak),
    kerak,
    ochildi: hisob[amal] >= kerak,
  }));
}

export async function yutuqlarniOl(userId: number): Promise<Yutuq[]> {
  // Vazifa va ro'yxatdagi kichik harakatlar faollikda saqlanadi.
  // Navbat va musor uchun yakuniy natijani asl yozuvlardan olamiz.
  const [hisob] = await sql<YutuqlarHisobi[]>`
    SELECT f.vazifa, f.narsa,
      (SELECT count(DISTINCT s.turn_id)::int
       FROM submissions s
       WHERE s.user_id = ${userId} AND s.tur = 'navbat' AND s.holat = 'tasdiqlandi' AND NOT s.bekor) AS navbat,
      (SELECT count(DISTINCT s.turn_id)::int
       FROM confirmations c JOIN submissions s ON s.id = c.submission_id
       WHERE c.user_id = ${userId} AND s.tur = 'navbat' AND s.holat = 'tasdiqlandi' AND NOT s.bekor) AS tasdiq,
      (SELECT count(*)::int FROM musor_kunlari m
       WHERE m.user_id = ${userId} AND m.holat = 'bajarildi') AS musor,
      (SELECT count(*)::int FROM mafiya_qatnashuv q JOIN mafiya_kechalari k ON k.id = q.kecha_id
       WHERE q.user_id = ${userId}
         AND k.sana + make_time(${MAFIYA_BOSHLANISH_SOAT}::int, 0, 0) <= (now() AT TIME ZONE 'Asia/Tashkent')) AS mafiya
    FROM (
      SELECT count(*) FILTER (WHERE tur = 'vazifa')::int AS vazifa,
             count(*) FILTER (WHERE tur IN ('narsa', 'narsa_qosh'))::int AS narsa
      FROM faollik WHERE user_id = ${userId} AND tur IN ('vazifa', 'narsa', 'narsa_qosh')
    ) f
  `;
  if (!hisob) throw new Error("Yutuqlar tarixi topilmadi.");
  return yutuqlarniHisobla(hisob);
}
