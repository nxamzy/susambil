/**
 * "🎅 Kim bu?" guruh o'yini — baza qismi. Qoidalar — `core/uydoshOyin.ts` (sof).
 *
 * Bir guruhda bir vaqtda BITTA o'yin — qisman UNIQUE indeks (baza kafolati).
 * Har javob/yopish `FOR UPDATE` yoki atomik UPDATE ichida: tugma ikki marta
 * bosilsa yoki ikki kishi bir vaqtda "⏭ Keyingi" bossa ham raund bir marta yopiladi.
 */
import { sql } from "../db/index.js";
import { javoblarTayyormi } from "./uydosh.js";
import type { OyinJavobi } from "./uydoshOyin.js";

export type Oyin = {
  id: number;
  chat_id: number;
  boshlovchi_id: number;
  raundlar_soni: number;
  raund: number;
};

type OyinXom = Omit<Oyin, "chat_id"> & { chat_id: string };
const oyinniTuzat = (r: OyinXom): Oyin => ({ ...r, chat_id: Number(r.chat_id) });

/** O'yin boshlaydi. Guruhda ketayotgan o'yin bo'lsa — `null`. */
export async function oyinBoshla(chatId: number, boshlovchiId: number, raundlarSoni: number): Promise<Oyin | null> {
  const [r] = await sql<OyinXom[]>`
    INSERT INTO uydosh_oyinlar (chat_id, boshlovchi_id, raundlar_soni)
    VALUES (${chatId}, ${boshlovchiId}, ${raundlarSoni})
    ON CONFLICT DO NOTHING
    RETURNING id, chat_id::text AS chat_id, boshlovchi_id, raundlar_soni, raund
  `;
  return r ? oyinniTuzat(r) : null;
}

export async function oyinniOl(id: number): Promise<(Oyin & { holat: string }) | null> {
  const [r] = await sql<(OyinXom & { holat: string })[]>`
    SELECT id, chat_id::text AS chat_id, boshlovchi_id, raundlar_soni, raund, holat FROM uydosh_oyinlar WHERE id = ${id}
  `;
  return r ? { ...oyinniTuzat(r), holat: r.holat } : null;
}

/** Faol a'zolar (botga ulangan) — o'yinda ism tugmalari va "hamma javob berdi" shu bo'yicha. */
export async function oyinchilar(): Promise<{ id: number; ism: string }[]> {
  return sql<{ id: number; ism: string }[]>`SELECT id, ism FROM users WHERE faol AND telegram_id IS NOT NULL ORDER BY id`;
}

/** Savollariga to'liq javob bergan faol odamlar: id → javoblari. */
export async function tayyorEgalar(): Promise<{ id: number; javoblar: Record<string, number> }[]> {
  const q = await sql<{ id: number; javoblar: Record<string, number> | null }[]>`
    SELECT u.id, p.javoblar FROM users u JOIN uydosh_profil p ON p.user_id = u.id
    WHERE u.faol AND u.telegram_id IS NOT NULL ORDER BY u.id
  `;
  return q.filter((r) => javoblarTayyormi(r.javoblar)).map((r) => ({ id: r.id, javoblar: r.javoblar! }));
}

export async function ishlatilganEgalar(oyinId: number): Promise<number[]> {
  const q = await sql<{ egasi_id: number }[]>`SELECT egasi_id FROM uydosh_raundlar WHERE oyin_id = ${oyinId}`;
  return q.map((r) => r.egasi_id);
}

export type Raund = {
  id: number;
  oyin_id: number;
  raqam: number;
  egasi_id: number;
  /** Egasining O'SHA PAYTDAGI javoblari: `{ kod, v: variant indeksi }` — keyin o'zgartirsa raund matni o'zgarmasin */
  savollar: { kod: string; v: number }[];
  variantlar: number[];
  msg_id: number | null;
  holat: "ochiq" | "yopilgan";
};

/**
 * Keyingi raundni yaratadi — faqat o'yin ketayotgan va aynan oldingi raund
 * tugagan bo'lsa (`raund = raqam - 1`). Takroriy chaqiruv `null` oladi.
 */
export async function raundYarat(
  oyinId: number,
  raqam: number,
  egasiId: number,
  savollar: { kod: string; v: number }[],
  variantlar: number[],
): Promise<Raund | null> {
  return sql.begin(async (tx) => {
    const [o] = await tx<{ raund: number; holat: string }[]>`
      SELECT raund, holat FROM uydosh_oyinlar WHERE id = ${oyinId} FOR UPDATE
    `;
    if (!o || o.holat !== "ketyapti" || o.raund !== raqam - 1) return null;
    await tx`UPDATE uydosh_oyinlar SET raund = ${raqam}, oxirgi_ts = now() WHERE id = ${oyinId}`;
    const [r] = await tx<Raund[]>`
      INSERT INTO uydosh_raundlar (oyin_id, raqam, egasi_id, savollar, variantlar)
      VALUES (${oyinId}, ${raqam}, ${egasiId}, ${tx.json(savollar)}, ${tx.json(variantlar)})
      RETURNING id, oyin_id, raqam, egasi_id, savollar, variantlar, msg_id, holat
    `;
    return r ?? null;
  });
}

export async function raundXabarId(raundId: number, msgId: number): Promise<void> {
  await sql`UPDATE uydosh_raundlar SET msg_id = ${msgId} WHERE id = ${raundId}`;
}

export async function raundniOl(id: number): Promise<Raund | null> {
  const [r] = await sql<Raund[]>`
    SELECT id, oyin_id, raqam, egasi_id, savollar, variantlar, msg_id, holat FROM uydosh_raundlar WHERE id = ${id}
  `;
  return r ?? null;
}

export type JavobNatijasi =
  | { holat: "yopiq" | "xato" | "egasi" }
  | { holat: "yangi" | "takror"; togri: boolean; soni: number };

/** Bitta odamning bitta raunddagi javobi — BIR MARTA (birinchi tanlov qoladi). */
export async function raundJavobi(raundId: number, userId: number, tanlanganId: number): Promise<JavobNatijasi> {
  return sql.begin(async (tx) => {
    const [r] = await tx<{ egasi_id: number; variantlar: number[]; holat: string; oyin_id: number }[]>`
      SELECT egasi_id, variantlar, holat, oyin_id FROM uydosh_raundlar WHERE id = ${raundId} FOR UPDATE
    `;
    if (!r || r.holat !== "ochiq") return { holat: "yopiq" as const };
    if (r.egasi_id === userId) return { holat: "egasi" as const };
    if (!r.variantlar.includes(tanlanganId)) return { holat: "xato" as const };

    const [oldingi] = await tx<{ togri: boolean }[]>`
      SELECT togri FROM uydosh_raund_javoblari WHERE raund_id = ${raundId} AND user_id = ${userId}
    `;
    let togri: boolean;
    let yangi: boolean;
    if (oldingi) {
      togri = oldingi.togri;
      yangi = false;
    } else {
      togri = tanlanganId === r.egasi_id;
      yangi = true;
      await tx`
        INSERT INTO uydosh_raund_javoblari (raund_id, user_id, tanlangan_id, togri)
        VALUES (${raundId}, ${userId}, ${tanlanganId}, ${togri})
      `;
      await tx`UPDATE uydosh_oyinlar SET oxirgi_ts = now() WHERE id = ${r.oyin_id}`;
    }
    const [c] = await tx<{ n: number }[]>`SELECT count(*)::int AS n FROM uydosh_raund_javoblari WHERE raund_id = ${raundId}`;
    return { holat: yangi ? ("yangi" as const) : ("takror" as const), togri, soni: c?.n ?? 0 };
  });
}

export async function raundJavoblarSoni(raundId: number): Promise<number> {
  const [c] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM uydosh_raund_javoblari WHERE raund_id = ${raundId}`;
  return c?.n ?? 0;
}

/** Raundni ATOMIK yopadi: faqat hali ochiq bo'lsa `true` (ikki marta yopish/oshkor qilish bo'lmaydi). */
export async function raundniYop(raundId: number): Promise<boolean> {
  const r = await sql`UPDATE uydosh_raundlar SET holat = 'yopilgan' WHERE id = ${raundId} AND holat = 'ochiq' RETURNING id`;
  return r.length > 0;
}

/** Raund natijasi: kim nimani tanlagan va to'g'rimi (oshkor qilish uchun). */
export async function raundJavoblari(raundId: number): Promise<{ user_id: number; ism: string; togri: boolean }[]> {
  return sql<{ user_id: number; ism: string; togri: boolean }[]>`
    SELECT j.user_id, u.ism, j.togri FROM uydosh_raund_javoblari j JOIN users u ON u.id = j.user_id
    WHERE j.raund_id = ${raundId} ORDER BY j.vaqt, j.user_id
  `;
}

export async function oyinJavoblari(oyinId: number): Promise<OyinJavobi[]> {
  const q = await sql<{ user_id: number; ism: string; togri: boolean }[]>`
    SELECT j.user_id, u.ism, j.togri
    FROM uydosh_raund_javoblari j
    JOIN uydosh_raundlar r ON r.id = j.raund_id
    JOIN users u ON u.id = j.user_id
    WHERE r.oyin_id = ${oyinId}
  `;
  return q.map((x) => ({ userId: x.user_id, ism: x.ism, togri: x.togri }));
}

/** O'yinni ATOMIK tugatadi — faqat ketayotgan bo'lsa `true`. */
export async function oyinniTugat(oyinId: number): Promise<boolean> {
  const r = await sql`
    UPDATE uydosh_oyinlar SET holat = 'tugadi', tugadi_ts = now() WHERE id = ${oyinId} AND holat = 'ketyapti' RETURNING id
  `;
  return r.length > 0;
}

/** 2 soatdan beri jim turgan ketayotgan o'yinlar. Arzon: qisman indeks bo'yicha. */
export async function jimOyinlar(soat: number): Promise<Oyin[]> {
  const q = await sql<OyinXom[]>`
    SELECT id, chat_id::text AS chat_id, boshlovchi_id, raundlar_soni, raund FROM uydosh_oyinlar
    WHERE holat = 'ketyapti' AND oxirgi_ts < now() - make_interval(hours => ${soat})
  `;
  return q.map(oyinniTuzat);
}

export async function oyindagiOchiqRaund(oyinId: number): Promise<Raund | null> {
  const [r] = await sql<Raund[]>`
    SELECT id, oyin_id, raqam, egasi_id, savollar, variantlar, msg_id, holat FROM uydosh_raundlar
    WHERE oyin_id = ${oyinId} AND holat = 'ochiq' ORDER BY raqam DESC LIMIT 1
  `;
  return r ?? null;
}
