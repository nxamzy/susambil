/**
 * 🧍 Uydoshlar: tilakka javob. Tilakni Mini App osadi (`api/uydosh.ts`),
 * egasiga DM'dagi "💬 Javob berish" tugmasi shu yerga olib keladi:
 * callback → `flow_state` qadami → matn → tilak egasiga DM.
 */
import { InlineKeyboard, type Bot, type Context } from "grammy";
import { kim, shaxsiy } from "../group.js";
import { holatOl, holatOrnat, holatTozala, sorovniEslat, sorovniOchir } from "../state.js";
import {
  UYDOSH_TILAK_JAVOB_ESKIRGAN,
  UYDOSH_TILAK_JAVOB_YUBORILDI,
  uydoshTilakJavobiMatni,
  uydoshTilakJavobSorovi,
} from "../text.js";
import { tilakkaJavobBer, tilakniOl, userOl } from "../../core/uydoshBaza.js";

export const TILAK_JAVOB_MAX = 300;

/** Javob matni keldi (`messages.ts` dispatch). */
export async function tilakJavobiKeldi(ctx: Context, tilakId: number, xom: string): Promise<void> {
  if (!ctx.from) return;
  const men = await kim(ctx.from.id);
  if (!men) return;

  const javob = xom.trim();
  if (javob.length < 1) {
    await ctx.reply("Bo'sh javob bo'lmaydi. Bir-ikki so'z yozing.");
    return;
  }
  if (javob.length > TILAK_JAVOB_MAX) {
    await ctx.reply(`Juda uzun — ${TILAK_JAVOB_MAX} belgigacha yozing.`);
    return;
  }

  const tilak = await tilakkaJavobBer(tilakId, men.id, javob);
  await sorovniOchir(ctx.api, await holatOl(ctx.from.id));
  await holatTozala(ctx.from.id);
  if (!tilak) {
    await ctx.reply(UYDOSH_TILAK_JAVOB_ESKIRGAN);
    return;
  }

  const yozgan = await userOl(tilak.kimdan_id);
  if (yozgan) await shaxsiy(ctx.api, yozgan, uydoshTilakJavobiMatni(men.ism, javob));
  await ctx.reply(UYDOSH_TILAK_JAVOB_YUBORILDI);
}

export function register(bot: Bot) {
  bot.callbackQuery(/^tilak_javob:(\d+)$/, async (ctx) => {
    const men = await kim(ctx.from.id);
    const tilak = men ? await tilakniOl(Number(ctx.match[1])) : null;
    // Faqat tablo EGASI javob bera oladi — boshqaning tugmasi bo'lsa ham.
    if (!men || !tilak || tilak.kimga_id !== men.id) {
      return ctx.answerCallbackQuery({ text: UYDOSH_TILAK_JAVOB_ESKIRGAN, show_alert: true }).catch(() => {});
    }
    await ctx.answerCallbackQuery().catch(() => {});

    const yozgan = await userOl(tilak.kimdan_id);
    const yangi = { tur: "tilak_javob", tilakId: tilak.id } as const;
    await holatOrnat(ctx.from.id, yangi);
    const xabar = await ctx.reply(uydoshTilakJavobSorovi(yozgan?.ism ?? "Uydosh", tilak.matn), {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text("✖️ Bekor qilish", "bekor"),
    });
    await sorovniEslat(ctx.from.id, yangi, xabar.chat.id, xabar.message_id);
  });
}
