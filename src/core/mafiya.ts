import type { TransactionSql } from "postgres";
import { sql } from "../db/index.js";
import { bugungiSana, toshkentSoat } from "./vaqt.js";

export const MAFIYA_BOSHLANISH_SOAT = 21;
export const MAFIYA_BOSHLANISH_VAQTI = `${MAFIYA_BOSHLANISH_SOAT}:00`;

export function mafiyaYozilishOchiqmi(sana: string, hozir = new Date()): boolean {
  return sana === bugungiSana(hozir) && toshkentSoat(hozir) < MAFIYA_BOSHLANISH_SOAT;
}

type MafiyaKechasi = {
  id: number;
  guruh_msg_id: number | null;
};

type MafiyaQatnashchi = { user_id: number; ism: string; telegram_id: string | null };

export type MafiyaIlovaHolati = {
  sana: string;
  soat: string;
  ochiq: boolean;
  meningArizam: boolean;
  qatnashchilar: { ism: string }[];
};

function qatnashchilarniOl(ulanish: typeof sql | TransactionSql, chatId: number, sana: string) {
  return ulanish<MafiyaQatnashchi[]>`
    SELECT q.user_id, u.ism, u.telegram_id
    FROM mafiya_kechalari k
    JOIN mafiya_qatnashuv q ON q.kecha_id = k.id
    JOIN users u ON u.id = q.user_id
    WHERE k.chat_id = ${chatId} AND k.sana = ${sana}
    ORDER BY q.yozildi, q.user_id
  `;
}

function ilovaHolati(sana: string, userId: number, qatnashchilar: MafiyaQatnashchi[]): MafiyaIlovaHolati {
  return {
    sana,
    soat: MAFIYA_BOSHLANISH_VAQTI,
    ochiq: mafiyaYozilishOchiqmi(sana),
    meningArizam: qatnashchilar.some((azo) => azo.user_id === userId),
    qatnashchilar: qatnashchilar.map(({ ism }) => ({ ism })),
  };
}

export async function mafiyaHolatiniOl(chatId: number, userId: number): Promise<MafiyaIlovaHolati> {
  const sana = bugungiSana();
  return ilovaHolati(sana, userId, await qatnashchilarniOl(sql, chatId, sana));
}

export async function mafiyaIlovadaYozil(
  chatId: number,
  userId: number,
  sana: string,
  yozilish: boolean,
): Promise<MafiyaIlovaHolati | null> {
  if (!mafiyaYozilishOchiqmi(sana)) return null;

  return sql.begin(async (ulanish) => {
    if (yozilish) {
      await ulanish`
        INSERT INTO mafiya_kechalari (chat_id, sana) VALUES (${chatId}, ${sana})
        ON CONFLICT (chat_id, sana) DO NOTHING
      `;
    }
    // Ro'yxat, e'lon va eslatma bir xil kechani navbatma-navbat o'zgartiradi.
    const [kecha] = await ulanish<{ id: number }[]>`
      SELECT id FROM mafiya_kechalari
      WHERE chat_id = ${chatId} AND sana = ${sana}
      FOR UPDATE
    `;
    if (!mafiyaYozilishOchiqmi(sana)) return null;
    if (!kecha) return ilovaHolati(sana, userId, []);

    if (yozilish) {
      await ulanish`
        INSERT INTO mafiya_qatnashuv (kecha_id, user_id) VALUES (${kecha.id}, ${userId})
        ON CONFLICT (kecha_id, user_id) DO NOTHING
      `;
    } else {
      await ulanish`
        DELETE FROM mafiya_qatnashuv WHERE kecha_id = ${kecha.id} AND user_id = ${userId}
      `;
    }
    return ilovaHolati(sana, userId, await qatnashchilarniOl(ulanish, chatId, sana));
  });
}

export async function mafiyaKechasiniElonQil(
  chatId: number,
  sana: string,
  yubor: () => Promise<number>,
): Promise<void> {
  if (!mafiyaYozilishOchiqmi(sana)) return;

  // Ariza avval o'z tranzaksiyasida saqlanadi. Telegram e'lonni qabul
  // qilmasa, ariza qoladi va xabarni cron qayta yuborishga urinadi.
  await sql.begin(async (ulanish) => {
    const [kecha] = await ulanish<{ id: number }[]>`
      SELECT id FROM mafiya_kechalari
      WHERE chat_id = ${chatId} AND sana = ${sana} AND guruh_msg_id IS NULL
      FOR UPDATE
    `;
    if (!kecha || !mafiyaYozilishOchiqmi(sana)) return;
    if ((await qatnashchilarniOl(ulanish, chatId, sana)).length === 0) return;

    const xabarId = await yubor();
    await ulanish`UPDATE mafiya_kechalari SET guruh_msg_id = ${xabarId} WHERE id = ${kecha.id}`;
  });
}

export async function mafiyaKechasiniEslat(
  chatId: number,
  sana: string,
  eslat: (xabarId: number | null, qatnashchilar: MafiyaQatnashchi[]) => Promise<void>,
): Promise<void> {
  await sql.begin(async (ulanish) => {
    const [kecha] = await ulanish<MafiyaKechasi[]>`
      SELECT id, guruh_msg_id FROM mafiya_kechalari
      WHERE chat_id = ${chatId} AND sana = ${sana} AND eslatildi IS NULL
      FOR UPDATE
    `;
    const hozir = new Date();
    if (!kecha || sana !== bugungiSana(hozir) ||
        mafiyaYozilishOchiqmi(sana, hozir)) return;

    const qatnashchilar = await qatnashchilarniOl(ulanish, chatId, sana);
    if (qatnashchilar.length > 0) await eslat(kecha.guruh_msg_id, qatnashchilar);
    await ulanish`UPDATE mafiya_kechalari SET eslatildi = now() WHERE id = ${kecha.id}`;
  });
}
