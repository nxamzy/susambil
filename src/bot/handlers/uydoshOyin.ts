/**
 * 🎅 "Kim bu?" — uy guruhidagi o'yin (Telegram'ga ulash). Qoidalar sof:
 * `core/uydoshOyin.ts`; SQL: `core/uydoshOyinBaza.ts`.
 *
 * Oqim: `/oyin` (yoki Mini App'dagi `guruhOyini`) → 1-raund xabari →
 * a'zolar ism tugmasini bosadi (har kim bir marta; javobi faqat o'ziga
 * alert bilan ko'rinadi) → hamma javob bergach yoki "⏭ Keyingi" (≥3 javob)
 * bosilgach xabar oshkor qilinadi va keyingi raund keladi → 5-raunddan
 * keyin "🏆 O'yin yakuni". Bu O'YIN ICHIDAGI hisob, `faollik`ka yozilmaydi.
 */
import { randomUUID } from "node:crypto";
import type { Api, Bot, Context } from "grammy";
import { GrammyError } from "grammy";
import type { User } from "../../db/index.js";
import { guruhId, kim } from "../group.js";
import { oyinRaundKeyboard } from "../keyboards.js";
import {
  OYIN_ALLAQACHON,
  OYIN_GURUHDA,
  OYIN_ROYXATDAN_OTMAGAN,
  OYIN_TAYYOR_YOQ,
  oyinBoshlandiMatni,
  oyinOshkorMatni,
  oyinRaundMatni,
  oyinYakuniMatni,
} from "../text.js";
import {
  jimOyinlar,
  oyinBoshla,
  oyinJavoblari,
  oyinchilar,
  oyinniOl,
  oyinniTugat,
  oyindagiOchiqRaund,
  raundJavobi,
  raundJavoblarSoni,
  raundJavoblari,
  raundXabarId,
  raundYarat,
  raundniOl,
  raundniYop,
  ishlatilganEgalar,
  tayyorEgalar,
  type Oyin,
  type Raund,
} from "../../core/uydoshOyinBaza.js";
import {
  OYIN_JIM_SOAT,
  RAUNDLAR_SONI,
  egasiniTanla,
  misolQatori,
  misollarTanla,
  oyinHisobi,
  raundYopilsinmi,
  variantlarTanla,
} from "../../core/uydoshOyin.js";

export type OyinBoshlashNatijasi =
  | { ok: true }
  | { ok: false; sabab: "guruh_yoq" | "tayyor_yoq" | "allaqachon" | "yuborilmadi" };

/** "message is not modified" kabi zararsiz tahrirlash xatolari — jimgina o'tkaziladi. */
async function tahrirla(api: Api, chatId: number, msgId: number, matn: string, extra: object = {}): Promise<void> {
  try {
    await api.editMessageText(chatId, msgId, matn, { parse_mode: "HTML", ...extra });
  } catch (e) {
    if (e instanceof GrammyError && e.description.includes("message is not modified")) return;
    console.error("[uydoshOyin] tahrirlanmadi:", e instanceof Error ? e.message : e);
  }
}

function misollarMatni(r: Raund): string[] {
  return r.savollar.map((s) => misolQatori(s.kod, s.v)).filter((x): x is string => x !== null);
}

/** Raundni guruhga chiqaradi. `false` — chiqarib bo'lmadi yoki egasi qolmadi. */
async function raundniYubor(api: Api, oyin: Oyin, raqam: number): Promise<"ok" | "egasiz" | "xato"> {
  const [tayyorlar, ishlatilgan, faol] = await Promise.all([tayyorEgalar(), ishlatilganEgalar(oyin.id), oyinchilar()]);
  const urug = randomUUID();
  const egasiId = egasiniTanla(tayyorlar.map((t) => t.id), ishlatilgan, urug);
  const egasi = tayyorlar.find((t) => t.id === egasiId);
  if (!egasi) return "egasiz";

  const variantlar = variantlarTanla(egasi.id, faol.map((f) => f.id), urug);
  const savollar = misollarTanla(egasi.javoblar, urug).map((kod) => ({ kod, v: egasi.javoblar[kod]! }));
  const raund = await raundYarat(oyin.id, raqam, egasi.id, savollar, variantlar);
  if (!raund) return "xato";

  try {
    const xabar = await api.sendMessage(
      oyin.chat_id,
      oyinRaundMatni(raqam, oyin.raundlar_soni, misollarMatni(raund), 0),
      {
        parse_mode: "HTML",
        reply_markup: oyinRaundKeyboard(
          raund.id,
          variantlar.map((id) => ({ id, ism: faol.find((f) => f.id === id)?.ism ?? "?" })),
        ),
      },
    );
    await raundXabarId(raund.id, xabar.message_id);
    return "ok";
  } catch (e) {
    console.error("[uydoshOyin] raund yuborilmadi:", e instanceof Error ? e.message : e);
    return "xato";
  }
}

async function yakuniyHisob(api: Api, oyin: Oyin): Promise<void> {
  const hisob = oyinHisobi(await oyinJavoblari(oyin.id));
  await api.sendMessage(oyin.chat_id, oyinYakuniMatni(hisob), { parse_mode: "HTML" }).catch((e) =>
    console.error("[uydoshOyin] yakun yuborilmadi:", e instanceof Error ? e.message : e),
  );
}

/** Raund xabarini oshkor qiladi (tugmasiz). Raund allaqachon yopilgan bo'lsa chaqirilmaydi. */
async function oshkorQil(api: Api, oyin: Oyin, raund: Raund): Promise<void> {
  const [javoblar, odamlar] = await Promise.all([raundJavoblari(raund.id), oyinchilar()]);
  const egasi = odamlar.find((o) => o.id === raund.egasi_id)?.ism ?? "?";
  if (raund.msg_id === null) return;
  await tahrirla(
    api,
    oyin.chat_id,
    raund.msg_id,
    oyinOshkorMatni(
      raund.raqam,
      oyin.raundlar_soni,
      misollarMatni(raund),
      egasi,
      javoblar.filter((j) => j.togri).map((j) => j.ism),
      javoblar.length,
    ),
  );
}

/**
 * Raundni yopadi (atomik: parallel ikki chaqiruvdan faqat biri davom etadi),
 * oshkor qiladi va keyingisini chiqaradi yoki o'yinni tugatadi.
 */
async function raundniTugat(api: Api, raund: Raund): Promise<void> {
  if (!(await raundniYop(raund.id))) return;
  const oyin = await oyinniOl(raund.oyin_id);
  if (!oyin) return;
  await oshkorQil(api, oyin, raund);

  if (raund.raqam < oyin.raundlar_soni) {
    const n = await raundniYubor(api, oyin, raund.raqam + 1);
    if (n === "ok") return;
  }
  if (await oyinniTugat(oyin.id)) await yakuniyHisob(api, oyin);
}

/** Jim turgan (2 soat) o'yinlarni yopadi — `eslatmalarniTekshir` ichidan, arzon so'rov birinchi. */
export async function jimOyinlarniYop(api: Api): Promise<void> {
  for (const oyin of await jimOyinlar(OYIN_JIM_SOAT)) {
    const ochiq = await oyindagiOchiqRaund(oyin.id);
    if (ochiq && (await raundniYop(ochiq.id))) await oshkorQil(api, oyin, ochiq);
    if (await oyinniTugat(oyin.id)) await yakuniyHisob(api, oyin);
  }
}

export async function oyinniBoshlash(api: Api, boshlovchi: User): Promise<OyinBoshlashNatijasi> {
  const chatId = await guruhId();
  if (!chatId) return { ok: false, sabab: "guruh_yoq" };
  const tayyorlar = await tayyorEgalar();
  if (tayyorlar.length === 0) return { ok: false, sabab: "tayyor_yoq" };

  const oyin = await oyinBoshla(chatId, boshlovchi.id, Math.min(RAUNDLAR_SONI, tayyorlar.length));
  if (!oyin) return { ok: false, sabab: "allaqachon" };

  try {
    await api.sendMessage(chatId, oyinBoshlandiMatni(boshlovchi.ism, oyin.raundlar_soni), { parse_mode: "HTML" });
  } catch (e) {
    console.error("[uydoshOyin] e'lon yuborilmadi:", e instanceof Error ? e.message : e);
    await oyinniTugat(oyin.id);
    return { ok: false, sabab: "yuborilmadi" };
  }
  if ((await raundniYubor(api, oyin, 1)) !== "ok") {
    await oyinniTugat(oyin.id);
    return { ok: false, sabab: "yuborilmadi" };
  }
  return { ok: true };
}

function sababMatni(s: Exclude<OyinBoshlashNatijasi, { ok: true }>["sabab"]): string {
  if (s === "allaqachon") return OYIN_ALLAQACHON;
  if (s === "tayyor_yoq") return OYIN_TAYYOR_YOQ;
  if (s === "guruh_yoq") return OYIN_GURUHDA;
  return "Xabarni guruhga yuborib bo'lmadi, birozdan keyin qayta urinib ko'ring.";
}
export { sababMatni as oyinSababMatni };

async function alert(ctx: Context, text: string): Promise<void> {
  await ctx.answerCallbackQuery({ text, show_alert: true }).catch(() => {});
}

export function register(bot: Bot) {
  bot.command("oyin", async (ctx) => {
    if (ctx.chat.type === "private") return ctx.reply(OYIN_GURUHDA);
    if (ctx.chat.id !== (await guruhId())) return;
    const u = await kim(ctx.from?.id);
    if (!u) return ctx.reply(OYIN_ROYXATDAN_OTMAGAN);
    const n = await oyinniBoshlash(ctx.api, u);
    if (!n.ok) return ctx.reply(sababMatni(n.sabab));
  });

  bot.callbackQuery(/^oyin_javob:(\d+):(\d+)$/, async (ctx) => {
    const u = await kim(ctx.from.id);
    if (!u) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
    const raund = await raundniOl(Number(ctx.match[1]));
    const oyin = raund ? await oyinniOl(raund.oyin_id) : null;
    // Tugma faqat o'yin ketayotgan guruhda ishlaydi.
    if (!raund || !oyin || ctx.chat?.id !== oyin.chat_id) return alert(ctx, "Bu raund topilmadi.");

    const n = await raundJavobi(raund.id, u.id, Number(ctx.match[2]));
    if (n.holat !== "yangi" && n.holat !== "takror") {
      return alert(
        ctx,
        n.holat === "yopiq" ? "Bu raund yopilgan ⏱" : n.holat === "egasi" ? "Bu sen haqingda 😄 Boshqalar topsin!" : "Bunday variant yo'q.",
      );
    }

    // Natija FAQAT bosgan odamga (alert) — guruhda hamma ko'rmasin.
    await alert(ctx, n.togri ? "✅ To'g'ri! Topding 🎯" : "❌ Yo'q, bu emas");
    if (n.holat !== "yangi") return;

    const odamlar = await oyinchilar();
    const kerakli = odamlar.filter((o) => o.id !== raund.egasi_id).length;
    if (raundYopilsinmi({ javoblar: n.soni, kerakli, keyingiBosildi: false })) return raundniTugat(ctx.api, raund);

    if (raund.msg_id !== null) {
      await tahrirla(ctx.api, oyin.chat_id, raund.msg_id, oyinRaundMatni(raund.raqam, oyin.raundlar_soni, misollarMatni(raund), n.soni), {
        reply_markup: oyinRaundKeyboard(
          raund.id,
          raund.variantlar.map((id) => ({ id, ism: odamlar.find((o) => o.id === id)?.ism ?? "?" })),
        ),
      });
    }
  });

  bot.callbackQuery(/^oyin_keyingi:(\d+)$/, async (ctx) => {
    const u = await kim(ctx.from.id);
    if (!u) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
    const raund = await raundniOl(Number(ctx.match[1]));
    const oyin = raund ? await oyinniOl(raund.oyin_id) : null;
    if (!raund || !oyin || ctx.chat?.id !== oyin.chat_id) return alert(ctx, "Bu raund topilmadi.");
    if (raund.holat !== "ochiq") return alert(ctx, "Bu raund yopilgan ⏱");

    const [soni, odamlar] = await Promise.all([raundJavoblarSoni(raund.id), oyinchilar()]);
    const kerakli = odamlar.filter((o) => o.id !== raund.egasi_id).length;
    if (!raundYopilsinmi({ javoblar: soni, kerakli, keyingiBosildi: true })) {
      return alert(ctx, `Hali javob kam — kamida 3 kishi javob bersin (hozir ${soni}).`);
    }
    await ctx.answerCallbackQuery().catch(() => {});
    await raundniTugat(ctx.api, raund);
  });
}
