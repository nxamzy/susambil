/**
 * "♟ Shaxmat turniri" — baza qismi. Qoidalar — `core/shaxmat.ts` (sof).
 *
 * Holatni o'zgartiradigan har funksiya (`qurniTashla`, `natijaKirit`,
 * `keyingiRaund`) avval TURNIR qatorini `FOR UPDATE` bilan qulflaydi — doim
 * shu tartibda (turnir → partiya), shuning uchun ikkita bir vaqtdagi bosish
 * bir-birini kutadi, deadlock bo'lmaydi va bir raund ikki marta yaratilmaydi.
 */
import type postgres from "postgres";
import { sql } from "../db/index.js";
import { TURNIR_MIN, golibIdlar, juftla, raundTugadimi, turnirTugadimi } from "./shaxmat.js";

export type TurnirHolati = "yozilish" | "ketmoqda" | "tugadi" | "bekor";

export type Turnir = {
  id: number;
  egasi_id: number;
  egasi_ism: string;
  chat_id: number | null;
  guruh_msg_id: number | null;
  holat: TurnirHolati;
  raund: number;
  golib_id: number | null;
  /** Tashkilotchi belgilagan sovg'a; null — virtual sovg'a beriladi. */
  sovga: string | null;
};

export type Partiya = {
  id: number;
  turnir_id: number;
  raund: number;
  oq_id: number;
  oq_ism: string;
  qora_id: number | null;
  qora_ism: string | null;
  golib_id: number | null;
  msg_id: number | null;
};

export type Qatnashchi = { id: number; ism: string };

/** Funksiya, doimiy emas (CLAUDE.md: postgres.js fragmentni kiritganda Query'ni o'zgartiradi). */
const turnirUstunlari = () => sql`t.id, t.egasi_id, u.ism AS egasi_ism, t.chat_id::float8 AS chat_id,
  t.guruh_msg_id, t.holat, t.raund, t.golib_id, t.sovga`;

const partiyaUstunlari = () => sql`p.id, p.turnir_id, p.raund, p.oq_id, oq.ism AS oq_ism, p.qora_id,
  qo.ism AS qora_ism, p.golib_id, p.msg_id`;

/** `chat_id` BIGINT string bo'lib keladi; ustunlarda float8 qilingan (Telegram id'lar 2^53 dan kichik). */
function turnirniTuzat(r: Turnir): Turnir {
  return { ...r, chat_id: r.chat_id === null ? null : Number(r.chat_id) };
}

/**
 * Turnir yaratadi va tashkilotchini darrov qatnashchi qiladi. Boshqa faol
 * turnir bor bo'lsa (qisman UNIQUE indeks) — `null`.
 */
export async function turnirYarat(egasiId: number, chatId: number, sovga: string | null = null): Promise<number | null> {
  return sql.begin(async (tx) => {
    const [t] = await tx<{ id: number }[]>`
      INSERT INTO shaxmat_turnir (egasi_id, chat_id, sovga) VALUES (${egasiId}, ${chatId}, ${sovga})
      ON CONFLICT DO NOTHING
      RETURNING id
    `;
    if (!t) return null;
    await tx`INSERT INTO shaxmat_qatnashchilar (turnir_id, user_id) VALUES (${t.id}, ${egasiId})`;
    return t.id;
  });
}

/** Sovg'ani qo'yadi/olib tashlaydi (`null`) — faqat tashkilotchi, faqat faol turnirda. */
export async function sovgaQoy(id: number, egasiId: number, matn: string | null): Promise<"ok" | "yoq"> {
  const r = await sql`
    UPDATE shaxmat_turnir SET sovga = ${matn}
    WHERE id = ${id} AND egasi_id = ${egasiId} AND holat IN ('yozilish', 'ketmoqda')
  `;
  return r.count > 0 ? "ok" : "yoq";
}

export async function turnirXabarId(id: number, msgId: number): Promise<void> {
  await sql`UPDATE shaxmat_turnir SET guruh_msg_id = ${msgId} WHERE id = ${id}`;
}

/** Guruhga chiqmagan e'lon bazada "faol" bo'lib osilib qolmasin — keyingi /turnir'ni to'sardi. */
export async function turnirniOchir(id: number): Promise<void> {
  await sql`DELETE FROM shaxmat_turnir WHERE id = ${id} AND guruh_msg_id IS NULL`;
}

export type BekorNatijasi = "ok" | "yoq" | "egasi_emas" | "yopiq";

/** Faqat tashkilotchi, faqat faol turnirni. */
export async function turnirniBekorQil(id: number, kimId: number): Promise<BekorNatijasi> {
  return sql.begin(async (tx) => {
    const [t] = await tx<{ egasi_id: number; holat: TurnirHolati }[]>`
      SELECT egasi_id, holat FROM shaxmat_turnir WHERE id = ${id} FOR UPDATE
    `;
    if (!t) return "yoq" as const;
    if (t.egasi_id !== kimId) return "egasi_emas" as const;
    if (t.holat !== "yozilish" && t.holat !== "ketmoqda") return "yopiq" as const;
    await tx`UPDATE shaxmat_turnir SET holat = 'bekor' WHERE id = ${id}`;
    return "ok" as const;
  });
}

export async function turnirniOl(id: number): Promise<Turnir | null> {
  const [r] = await sql<Turnir[]>`
    SELECT ${turnirUstunlari()} FROM shaxmat_turnir t JOIN users u ON u.id = t.egasi_id WHERE t.id = ${id}
  `;
  return r ? turnirniTuzat(r) : null;
}

export async function faolTurnir(): Promise<Turnir | null> {
  const [r] = await sql<Turnir[]>`
    SELECT ${turnirUstunlari()} FROM shaxmat_turnir t JOIN users u ON u.id = t.egasi_id
    WHERE t.holat IN ('yozilish', 'ketmoqda') ORDER BY t.id DESC LIMIT 1
  `;
  return r ? turnirniTuzat(r) : null;
}

export async function qatnashchilar(id: number): Promise<Qatnashchi[]> {
  return sql<Qatnashchi[]>`
    SELECT u.id, u.ism FROM shaxmat_qatnashchilar q JOIN users u ON u.id = q.user_id
    WHERE q.turnir_id = ${id} ORDER BY q.qoshildi, u.id
  `;
}

export type QoshilishNatijasi = { holat: "yoq" } | { holat: "yopiq" } | { holat: "ok"; ozgardi: boolean };

/** Qo'shiladi / chiqadi — faqat qur'a tashlanmaguncha. */
export async function turnirgaQoshil(id: number, userId: number, ha: boolean): Promise<QoshilishNatijasi> {
  return sql.begin(async (tx) => {
    const [t] = await tx<{ holat: TurnirHolati }[]>`SELECT holat FROM shaxmat_turnir WHERE id = ${id} FOR UPDATE`;
    if (!t) return { holat: "yoq" as const };
    if (t.holat !== "yozilish") return { holat: "yopiq" as const };
    const r = ha
      ? await tx`
          INSERT INTO shaxmat_qatnashchilar (turnir_id, user_id) VALUES (${id}, ${userId})
          ON CONFLICT (turnir_id, user_id) DO NOTHING RETURNING user_id
        `
      : await tx`DELETE FROM shaxmat_qatnashchilar WHERE turnir_id = ${id} AND user_id = ${userId} RETURNING user_id`;
    return { holat: "ok" as const, ozgardi: r.length > 0 };
  });
}

export type OdamBoshqarNatijasi =
  | "yoq"
  | "egasi_emas"
  | "yopiq"
  | "ozi"
  | "odam_yoq"
  | { holat: "ok"; ozgardi: boolean };

/**
 * Tashkilotchi boshqa odamni qo'shadi/chiqaradi (u "✋ Qatnashaman" bosmagan
 * bo'lsa ham). Faqat yozilish paytida; tashkilotchi o'zini chiqara olmaydi.
 */
export async function odamniBoshqar(id: number, egasiId: number, userId: number, ha: boolean): Promise<OdamBoshqarNatijasi> {
  return sql.begin(async (tx) => {
    const [t] = await tx<{ egasi_id: number; holat: TurnirHolati }[]>`
      SELECT egasi_id, holat FROM shaxmat_turnir WHERE id = ${id} FOR UPDATE
    `;
    if (!t) return "yoq" as const;
    if (t.egasi_id !== egasiId) return "egasi_emas" as const;
    if (t.holat !== "yozilish") return "yopiq" as const;
    if (userId === egasiId && !ha) return "ozi" as const;
    const [u] = await tx<{ id: number }[]>`SELECT id FROM users WHERE id = ${userId} AND faol`;
    if (!u) return "odam_yoq" as const;
    const r = ha
      ? await tx`
          INSERT INTO shaxmat_qatnashchilar (turnir_id, user_id) VALUES (${id}, ${userId})
          ON CONFLICT (turnir_id, user_id) DO NOTHING RETURNING user_id
        `
      : await tx`DELETE FROM shaxmat_qatnashchilar WHERE turnir_id = ${id} AND user_id = ${userId} RETURNING user_id`;
    return { holat: "ok" as const, ozgardi: r.length > 0 };
  });
}

/** Tashkilotchi tanlashi uchun — hamma faol uy a'zolari. */
export async function faolOdamlar(): Promise<Qatnashchi[]> {
  return sql<Qatnashchi[]>`SELECT id, ism FROM users WHERE faol ORDER BY ism, id`;
}

/** Mini App tablosi: faol turnir, bo'lmasa oxirgi TUGAGAN (bekor qilingan emas). */
export async function oxirgiTurnir(): Promise<Turnir | null> {
  const faol = await faolTurnir();
  if (faol) return faol;
  const [r] = await sql<Turnir[]>`
    SELECT ${turnirUstunlari()} FROM shaxmat_turnir t JOIN users u ON u.id = t.egasi_id
    WHERE t.holat = 'tugadi' ORDER BY t.id DESC LIMIT 1
  `;
  return r ? turnirniTuzat(r) : null;
}

/** `sql` ham, tranzaksiya ichidagi `tx` ham (`core/tolov.ts` dagi kabi). */
type Baza = postgres.ISql;

async function raundPartiyalari(tx: Baza, id: number, raund: number): Promise<Partiya[]> {
  return tx<Partiya[]>`
    SELECT ${partiyaUstunlari()} FROM shaxmat_partiyalar p
    JOIN users oq ON oq.id = p.oq_id LEFT JOIN users qo ON qo.id = p.qora_id
    WHERE p.turnir_id = ${id} AND p.raund = ${raund}
    ORDER BY (p.qora_id IS NULL), p.id
  `;
}

export async function partiyalar(id: number, raund: number): Promise<Partiya[]> {
  return raundPartiyalari(sql, id, raund);
}

/** Tablo uchun — hamma raundlar partiyalari (raund, keyin id tartibida). */
export async function barchaPartiyalar(id: number): Promise<Partiya[]> {
  return sql<Partiya[]>`
    SELECT ${partiyaUstunlari()} FROM shaxmat_partiyalar p
    JOIN users oq ON oq.id = p.oq_id LEFT JOIN users qo ON qo.id = p.qora_id
    WHERE p.turnir_id = ${id}
    ORDER BY p.raund, (p.qora_id IS NULL), p.id
  `;
}

export async function partiyaniOl(pid: number): Promise<Partiya | null> {
  const [r] = await sql<Partiya[]>`
    SELECT ${partiyaUstunlari()} FROM shaxmat_partiyalar p
    JOIN users oq ON oq.id = p.oq_id LEFT JOIN users qo ON qo.id = p.qora_id
    WHERE p.id = ${pid}
  `;
  return r ?? null;
}

/** Juftliklarni yozadi; dam oluvchi qator darrov hal (`golib_id = oq_id`). */
async function raundniYoz(tx: Baza, id: number, raund: number, juftlar: ReturnType<typeof juftla>): Promise<void> {
  for (const j of juftlar) {
    if (j.qora === null) {
      await tx`
        INSERT INTO shaxmat_partiyalar (turnir_id, raund, oq_id, golib_id, hal_qilindi)
        VALUES (${id}, ${raund}, ${j.oq}, ${j.oq}, now())
      `;
    } else {
      await tx`INSERT INTO shaxmat_partiyalar (turnir_id, raund, oq_id, qora_id) VALUES (${id}, ${raund}, ${j.oq}, ${j.qora})`;
    }
  }
  await tx`UPDATE shaxmat_turnir SET raund = ${raund}, holat = 'ketmoqda' WHERE id = ${id}`;
}

export type QuraNatijasi =
  | { holat: "yoq" }
  | { holat: "egasi_emas" }
  | { holat: "kam"; soni: number }
  | { holat: "allaqachon" }
  | { holat: "ok"; partiyalar: Partiya[] };

/**
 * Qur'a: faqat tashkilotchi, kamida `TURNIR_MIN` kishi, BIR MARTA. 1-raund
 * juftliklari va `holat='ketmoqda'` bitta tranzaksiyada — yarim qur'a bo'lmaydi.
 */
export async function qurniTashla(id: number, egasiId: number, urug: string): Promise<QuraNatijasi> {
  return sql.begin(async (tx) => {
    const [t] = await tx<{ egasi_id: number; holat: TurnirHolati }[]>`
      SELECT egasi_id, holat FROM shaxmat_turnir WHERE id = ${id} FOR UPDATE
    `;
    if (!t) return { holat: "yoq" as const };
    if (t.egasi_id !== egasiId) return { holat: "egasi_emas" as const };
    if (t.holat !== "yozilish") return { holat: "allaqachon" as const };
    const q = await tx<{ user_id: number }[]>`
      SELECT user_id FROM shaxmat_qatnashchilar WHERE turnir_id = ${id} ORDER BY qoshildi, user_id
    `;
    if (q.length < TURNIR_MIN) return { holat: "kam" as const, soni: q.length };
    await raundniYoz(tx, id, 1, juftla(q.map((x) => x.user_id), `${id}:1:${urug}`));
    return { holat: "ok" as const, partiyalar: await raundPartiyalari(tx, id, 1) };
  });
}

export type NatijaHolati = "yoq" | "yopiq" | "eski" | "ruxsat_yoq" | "notogri" | "hal_qilingan" | "dam";
export type NatijaNatijasi = { holat: NatijaHolati } | { holat: "ok"; ozgardi: boolean };

/**
 * Partiya natijasi. Kirita oladi: shu partiyaning ikki o'yinchisi yoki
 * tashkilotchi. Hal bo'lgan partiyani faqat tashkilotchi o'zgartiradi va
 * faqat joriy raundda — keyingi raund qur'asi tashlangach o'tmish o'zgarmaydi.
 * `faqatTekshir` — hamma tekshiruvlar bajariladi, lekin yozilmaydi (tasdiq
 * so'rashdan oldin: `ozgardi` — natija haqiqatan o'zgaradimi).
 */
export async function natijaKirit(
  pid: number,
  golibId: number,
  kimId: number,
  faqatTekshir = false,
): Promise<NatijaNatijasi> {
  return sql.begin(async (tx) => {
    const [p0] = await tx<{ turnir_id: number }[]>`SELECT turnir_id FROM shaxmat_partiyalar WHERE id = ${pid}`;
    if (!p0) return { holat: "yoq" as const };
    // Tartib: avval turnir, keyin partiya (keyingiRaund ham shunday qulflaydi).
    const [t] = await tx<{ egasi_id: number; holat: TurnirHolati; raund: number }[]>`
      SELECT egasi_id, holat, raund FROM shaxmat_turnir WHERE id = ${p0.turnir_id} FOR UPDATE
    `;
    const [p] = await tx<{ raund: number; oq_id: number; qora_id: number | null; golib_id: number | null }[]>`
      SELECT raund, oq_id, qora_id, golib_id FROM shaxmat_partiyalar WHERE id = ${pid} FOR UPDATE
    `;
    if (!t || !p) return { holat: "yoq" as const };
    if (t.holat !== "ketmoqda") return { holat: "yopiq" as const };
    if (p.raund !== t.raund) return { holat: "eski" as const };
    if (p.qora_id === null) return { holat: "dam" as const };
    const egasi = t.egasi_id === kimId;
    if (!egasi && kimId !== p.oq_id && kimId !== p.qora_id) return { holat: "ruxsat_yoq" as const };
    if (golibId !== p.oq_id && golibId !== p.qora_id) return { holat: "notogri" as const };
    if (p.golib_id !== null && !egasi) return { holat: "hal_qilingan" as const };
    if (p.golib_id === golibId) return { holat: "ok" as const, ozgardi: false };
    if (faqatTekshir) return { holat: "ok" as const, ozgardi: true };
    await tx`
      UPDATE shaxmat_partiyalar SET golib_id = ${golibId}, kiritdi_id = ${kimId}, hal_qilindi = now()
      WHERE id = ${pid}
    `;
    return { holat: "ok" as const, ozgardi: true };
  });
}

export type KeyingiNatija =
  | { tur: "yoq" }
  | { tur: "raund"; otgan: number; raund: number; partiyalar: Partiya[] }
  | { tur: "tugadi"; otgan: number; golibId: number; final: Partiya | null };

/**
 * Joriy raund to'liq hal bo'lsa — keyingisini yaratadi yoki chempionni
 * yozadi. Turnir qatori qulflangani uchun bir vaqtdagi ikki natija ikkinchi
 * marta raund yaratmaydi: ikkinchisi yangi (hal bo'lmagan) raundni ko'rib "yoq" oladi.
 */
export async function keyingiRaund(id: number, urug: string): Promise<KeyingiNatija> {
  return sql.begin(async (tx) => {
    const [t] = await tx<{ holat: TurnirHolati; raund: number }[]>`
      SELECT holat, raund FROM shaxmat_turnir WHERE id = ${id} FOR UPDATE
    `;
    if (!t || t.holat !== "ketmoqda") return { tur: "yoq" as const };
    const joriy = await raundPartiyalari(tx, id, t.raund);
    if (!raundTugadimi(joriy)) return { tur: "yoq" as const };

    const golib = golibIdlar(joriy);
    if (turnirTugadimi(golib.length)) {
      await tx`UPDATE shaxmat_turnir SET holat = 'tugadi', golib_id = ${golib[0]!} WHERE id = ${id}`;
      return { tur: "tugadi" as const, otgan: t.raund, golibId: golib[0]!, final: joriy.find((p) => p.qora_id !== null) ?? null };
    }
    const dam = await tx<{ oq_id: number }[]>`
      SELECT oq_id FROM shaxmat_partiyalar WHERE turnir_id = ${id} AND qora_id IS NULL
    `;
    const yangi = t.raund + 1;
    await raundniYoz(tx, id, yangi, juftla(golib, `${id}:${yangi}:${urug}`, dam.map((d) => d.oq_id)));
    return { tur: "raund" as const, otgan: t.raund, raund: yangi, partiyalar: await raundPartiyalari(tx, id, yangi) };
  });
}

export async function partiyaMsgId(pid: number, msgId: number): Promise<void> {
  await sql`UPDATE shaxmat_partiyalar SET msg_id = ${msgId} WHERE id = ${pid}`;
}
