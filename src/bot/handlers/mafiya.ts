import { InlineKeyboard, type Api } from "grammy";
import {
  MAFIYA_BOSHLANISH_SOAT,
  MAFIYA_BOSHLANISH_VAQTI,
  mafiyaKechasiniElonQil,
  mafiyaKechasiniEslat,
} from "../../core/mafiya.js";
import { bugungiSana, toshkentSoat } from "../../core/vaqt.js";
import { guruhId } from "../group.js";
import { esc, sanaQatori } from "../text.js";

const TELEGRAM_MUDDAT_MS = 5_000;
type TelegramSignali = NonNullable<Parameters<Api["sendMessage"]>[3]>;

let botNomi: string | undefined;

function telegramMuddatSignali(): TelegramSignali {
  // grammY signalning "abort" hodisasini tinglaydi, uning turi esa
  // Node'dagi AbortSignal o'rniga o'z polifillidan olingan.
  return AbortSignal.timeout(TELEGRAM_MUDDAT_MS) as unknown as TelegramSignali;
}

export async function mafiyaIlovaEloniniYubor(api: Api, chatId: number): Promise<void> {
  if (chatId !== await guruhId()) return;
  const sana = bugungiSana();
  await mafiyaKechasiniElonQil(chatId, sana, async () => {
    const signal = telegramMuddatSignali();
    botNomi ??= (await api.getMe(signal)).username;
    const tugmalar = new InlineKeyboard().url("🕵️ Uydoshlarda Mafiyani ochish", `https://t.me/${botNomi}?start=mafiya`);
    const xabar = await api.sendMessage(chatId, [
      "<b>🕵️ Mafiya kechasi</b>",
      `${sanaQatori(sana)}, soat <b>${MAFIYA_BOSHLANISH_VAQTI}</b> (Toshkent vaqti).`,
      "",
      "O‘ynaysizmi? Uydoshlar ilovasida yoziling va kimlar borishini ko‘ring.",
    ].join("\n"), { parse_mode: "HTML", reply_markup: tugmalar }, signal);
    return xabar.message_id;
  });
}

export async function mafiyaEslatmalari(api: Api): Promise<void> {
  const hozir = new Date();
  const chatId = await guruhId();
  if (!chatId) return;

  if (toshkentSoat(hozir) < MAFIYA_BOSHLANISH_SOAT) {
    await mafiyaIlovaEloniniYubor(api, chatId);
    return;
  }

  await mafiyaKechasiniEslat(chatId, bugungiSana(hozir), async (xabarId, qatnashchilar) => {
    const ismlar = qatnashchilar.slice(0, 50).map((azo, tartib) => {
      const ism = esc([...azo.ism].slice(0, 40).join(""));
      const nom = azo.telegram_id ? `<a href="tg://user?id=${azo.telegram_id}">${ism}</a>` : ism;
      return `${tartib + 1}. ${nom}`;
    });
    const qolgan = qatnashchilar.length - ismlar.length;
    if (qolgan > 0) ismlar.push(`Yana ${qolgan} kishi`);

    await api.sendMessage(chatId, [
      "<b>🕵️ Mafiya vaqti bo‘ldi!</b>",
      "Ro‘yxatga yozilganlar, yig‘ilamiz!",
      "",
      `<b>Yozilganlar (${qatnashchilar.length})</b>`,
      ...ismlar,
    ].join("\n"), {
      parse_mode: "HTML",
      ...(xabarId === null ? {} : {
        reply_parameters: { message_id: xabarId, allow_sending_without_reply: true },
      }),
    }, telegramMuddatSignali());
  });
}
