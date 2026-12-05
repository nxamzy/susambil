/**
 * 🎭 "Mafiya kechasi" — bugun kechqurun o'ynash uchun yig'ilish (Telegram'ga
 * ulash). Qoidalar sof: `core/uydoshMafiya.ts`; SQL: `core/uydoshMafiyaBaza.ts`.
 *
 * Guruhda BITTA jonli xabar (ro'yxat tahrirlanib boradi). Rollar FAQAT har
 * o'yinchining o'z DM'iga boradi — guruhga hech qachon.
 * (Eski `handlers/mafiya.ts` — Davra bo'limining alohida ro'yxati.)
 */
import { randomUUID } from "node:crypto";
import { GrammyError, type Api, type Bot, type Context } from "grammy";
import type { User } from "../../db/index.js";
import { guruhId, kim, shaxsiy } from "../group.js";
import { mafiyaKeyboard } from "../keyboards.js";
import {
  OYIN_ROYXATDAN_OTMAGAN,
  mafiyaEloniMatni,
  mafiyaEslatmaMatni,
  mafiyaRolMatni,
  mafiyaYigildiMatni,
} from "../text.js";
import {
  mafiyaEslatmaNomzodlari,
  mafiyaEslatmasiniEgalla,
  mafiyaniBekorQil,
  mafiyaniOl,
  mafiyaQatnashchilari,
  mafiyaXabarId,
  mafiyaYarat,
  mafiyaYigildiniQaytar,
  mafiyagaQoshil,
  rollarniBer,
} from "../../core/uydoshMafiyaBaza.js";
import { userOl } from "../../core/uydoshBaza.js";
import { MAFIYA_IZOH_MAX, eslatmaKeldimi, vaqtniTekshir } from "../../core/uydoshMafiya.js";
import { bugungiSana } from "../../core/vaqt.js";

export type MafiyaYaratNatijasi =
  | { ok: true; id: number }
  | { ok: false; status: number; xato: string };

/** Guruhdagi jonli xabarni yangilaydi (xato bo'lsa jim — ro'yxat bazada to'g'ri turibdi). */
export async function mafiyaXabariniYangila(api: Api, id: number): Promise<void> {
  const t = await mafiyaniOl(id);
  if (!t || t.chat_id === null || t.guruh_msg_id === null) return;
  const q = await mafiyaQatnashchilari(id);
  const tarqatildi = t.rollar_tarqatildi !== null;
  const soat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Tashkent" }).format(t.vaqt);
  try {
    await api.editMessageText(t.chat_id, t.guruh_msg_id, mafiyaEloniMatni(soat, t.izoh, q.map((x) => x.ism), tarqatildi), {
      parse_mode: "HTML",
      ...(tarqatildi ? {} : { reply_markup: mafiyaKeyboard(id) }),
    });
  } catch (e) {
    if (e instanceof GrammyError && e.description.includes("message is not modified")) return;
    console.error("[uydoshMafiya] xabar yangilanmadi:", e instanceof Error ? e.message : e);
  }
}

export async function mafiyaYaratish(api: Api, egasi: User, vaqt: unknown, izoh: unknown): Promise<MafiyaYaratNatijasi> {
  const v = vaqtniTekshir(vaqt);
  if (!v.ok) return { ok: false, status: 400, xato: v.xato };
  const izohMatn = typeof izoh === "string" ? izoh.trim() : "";
  if (izohMatn.length > MAFIYA_IZOH_MAX) return { ok: false, status: 400, xato: `Izoh ${MAFIYA_IZOH_MAX} belgidan oshmasin` };

  const chatId = await guruhId();
  if (!chatId) return { ok: false, status: 409, xato: "Uy guruhi hali botga ulanmagan" };

  const id = await mafiyaYarat(egasi.id, bugungiSana(), v.lahza, izohMatn, chatId);
  if (id === null) return { ok: false, status: 409, xato: "Bugun uchun Mafiya allaqachon e'lon qilingan" };

  try {
    const xabar = await api.sendMessage(chatId, mafiyaEloniMatni(v.soat, izohMatn, [egasi.ism]), {
      parse_mode: "HTML",
      reply_markup: mafiyaKeyboard(id),
    });
    await mafiyaXabarId(id, xabar.message_id);
  } catch (e) {
    console.error("[uydoshMafiya] e'lon yuborilmadi:", e instanceof Error ? e.message : e);
    await mafiyaniBekorQil(id);
    return { ok: false, status: 502, xato: "E'lonni guruhga yuborib bo'lmadi, qayta urinib ko'ring" };
  }
  return { ok: true, id };
}

export type MafiyaQoshilishNatijasi = { ok: true; soni: number } | { ok: false; status: number; xato: string };

/** Guruh tugmasi ham, Mini App ham shu funksiyani chaqiradi — mantiq bitta. */
export async function mafiyaQoshilish(api: Api, id: number, men: User, ha: boolean): Promise<MafiyaQoshilishNatijasi> {
  const n = await mafiyagaQoshil(id, men.id, ha);
  if (n.holat === "yoq") return { ok: false, status: 404, xato: "Bunday Mafiya topilmadi" };
  if (n.holat === "yopiq") return { ok: false, status: 409, xato: "Bu Mafiya uchun yozilish yopilgan" };

  if (n.ozgardi) await mafiyaXabariniYangila(api, id);
  if (n.yigildi) {
    const t = await mafiyaniOl(id);
    try {
      if (t?.chat_id != null) await api.sendMessage(t.chat_id, mafiyaYigildiMatni(n.soni), { parse_mode: "HTML" });
    } catch (e) {
      console.error("[uydoshMafiya] 'jamoa yig'ildi' yuborilmadi:", e instanceof Error ? e.message : e);
      await mafiyaYigildiniQaytar(id); // keyingi qo'shilishda qayta urinadi
    }
  }
  return { ok: true, soni: n.soni };
}

export type MafiyaRolNatijasi =
  | { ok: true; yetdi: number; jami: number; yetmaganlar: string[] }
  | { ok: false; status: number; xato: string };

/** Faqat egasi: rollarni tarqatadi, har bir o'yinchiga DM, guruhdagi xabar "Rollar tarqatildi 🤫". */
export async function mafiyaRollariniTarqat(api: Api, id: number, men: User): Promise<MafiyaRolNatijasi> {
  const n = await rollarniBer(id, men.id, randomUUID());
  if (n.holat === "yoq") return { ok: false, status: 404, xato: "Bunday Mafiya topilmadi" };
  if (n.holat === "egasi_emas") return { ok: false, status: 403, xato: "Rollarni faqat e'lon qilgan odam tarqatadi" };
  if (n.holat === "allaqachon") return { ok: false, status: 409, xato: "Rollar allaqachon tarqatilgan" };
  if (n.holat === "kam") return { ok: false, status: 409, xato: "Rollar uchun kamida 4 kishi kerak" };

  const t = await mafiyaniOl(id);
  const soat = t
    ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Tashkent" }).format(t.vaqt)
    : "";
  const yetmagan: string[] = [];
  for (const r of n.rollar) {
    const odam = await userOl(r.id);
    const yetdi = odam ? await shaxsiy(api, odam, mafiyaRolMatni(r.rol, soat)) : false;
    if (!yetdi) yetmagan.push(r.ism);
  }
  await mafiyaXabariniYangila(api, id);
  return { ok: true, yetdi: n.rollar.length - yetmagan.length, jami: n.rollar.length, yetmaganlar: yetmagan };
}

/**
 * Boshlanishiga 30 daqiqa qolganda har ishtirokchiga BIR MARTA DM. Arzon
 * tekshiruv (bugungi eslatilmagan tadbirlar) birinchi; egallash atomik.
 */
export async function uydoshMafiyaEslatmalari(api: Api): Promise<void> {
  const hozir = new Date();
  for (const t of await mafiyaEslatmaNomzodlari(bugungiSana(hozir))) {
    if (!eslatmaKeldimi(t.vaqt, hozir)) continue;
    if (!(await mafiyaEslatmasiniEgalla(t.id))) continue;
    const soat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Tashkent" }).format(t.vaqt);
    for (const q of await mafiyaQatnashchilari(t.id)) {
      const odam = await userOl(q.id);
      if (odam) await shaxsiy(api, odam, mafiyaEslatmaMatni(soat));
    }
  }
}

async function alert(ctx: Context, text: string): Promise<void> {
  await ctx.answerCallbackQuery({ text, show_alert: true }).catch(() => {});
}

export function register(bot: Bot) {
  // Guruh a'zosi (ro'yxatdan o'tgan) — boshqalar bosolmaydi.
  const qoshChiq = (ha: boolean) => async (ctx: Context & { match: string | RegExpMatchArray }) => {
    const men = await kim(ctx.from?.id);
    if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
    const n = await mafiyaQoshilish(ctx.api, Number(ctx.match[1]), men, ha);
    if (!n.ok) return alert(ctx, n.xato);
    await ctx.answerCallbackQuery({ text: ha ? "✋ Qo'shilding!" : "🚪 Chiqding" }).catch(() => {});
  };
  bot.callbackQuery(/^umafiya_qosh:(\d+)$/, qoshChiq(true));
  bot.callbackQuery(/^umafiya_chiq:(\d+)$/, qoshChiq(false));

  bot.callbackQuery(/^umafiya_rol:(\d+)$/, async (ctx) => {
    const men = await kim(ctx.from.id);
    if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
    const n = await mafiyaRollariniTarqat(ctx.api, Number(ctx.match[1]), men);
    if (!n.ok) return alert(ctx, n.xato);
    await alert(
      ctx,
      n.yetmaganlar.length === 0
        ? `✅ Rollar ${n.jami} kishiga yuborildi 🤫`
        : `Rollar ${n.yetdi}/${n.jami} kishiga yetdi. Yetmadi (botga /start bosmagan bo'lishi mumkin): ${n.yetmaganlar.join(", ")}`,
    );
  });
}
