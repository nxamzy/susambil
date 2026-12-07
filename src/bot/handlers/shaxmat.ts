/**
 * ♟ "Shaxmat turniri" — olimpiya tizimi (Telegram'ga ulash). Qoidalar sof:
 * `core/shaxmat.ts`; SQL: `core/shaxmatBaza.ts`.
 *
 * Oqim: guruhda `/turnir` → jonli yozilish xabari (Mafiya kabi, tahrirlanib
 * boradi) → tashkilotchi "🎲 Qur'a tashlash" → guruhga "kim kim bilan" e'loni
 * + har partiya alohida xabar (natija tugmalari bilan) + har o'yinchiga DM →
 * g'olib bosilgach "✅ Tasdiqlash" (xato bosish darrov raundni ochmasin) →
 * natijalar kiritilgach bot keyingi raund qur'asini O'ZI tashlaydi → chempion.
 * O'YIN: `faollik`, navbat, to'lovga yozilmaydi; ochko/reyting yo'q.
 */
import { randomUUID } from "node:crypto";
import { GrammyError, type Api, type Bot, type Context, type InlineKeyboard } from "grammy";
import type { User } from "../../db/index.js";
import { guruhId, kim, shaxsiy } from "../group.js";
import {
  partiyaKeyboard,
  partiyaTasdiqKeyboard,
  turnirBekorKeyboard,
  turnirKeyboard,
  turnirOdamlarKeyboard,
} from "../keyboards.js";
import {
  OYIN_ROYXATDAN_OTMAGAN,
  esc,
  TURNIR_GURUHDA,
  partiyaNatijaMatni,
  partiyaTasdiqMatni,
  turnirEloniMatni,
  turnirGolibMatni,
  turnirRaqibDM,
  turnirSovgaDM,
  turnirRaundMatni,
} from "../text.js";
import {
  faolOdamlar,
  faolTurnir,
  keyingiRaund,
  natijaKirit,
  odamniBoshqar,
  partiyaMsgId,
  partiyalar,
  partiyaniOl,
  qatnashchilar,
  qurniTashla,
  turnirgaQoshil,
  turnirniBekorQil,
  turnirniOchir,
  turnirniOl,
  sovgaQoy,
  turnirXabarId,
  turnirYarat,
  type Partiya,
  type Turnir,
} from "../../core/shaxmatBaza.js";
import { userOl } from "../../core/uydoshBaza.js";
import { TURNIR_MIN, ishtirokchiSoni, raundNomi, sovganiTozala, tasodifiySovga } from "../../core/shaxmat.js";

/** Xatoni qisqa yozadi — `ctx` ni hech qachon (unda bot tokeni bor). */
function xato(joy: string, e: unknown): void {
  console.error(`[shaxmat] ${joy}:`, e instanceof Error ? e.message : e);
}

/** "message is not modified" — zararsiz, jim o'tkaziladi. */
async function tahrirla(api: Api, chatId: number, msgId: number, matn: string, extra: object = {}): Promise<void> {
  try {
    await api.editMessageText(chatId, msgId, matn, { parse_mode: "HTML", ...extra });
  } catch (e) {
    if (e instanceof GrammyError && e.description.includes("message is not modified")) return;
    xato("tahrirlanmadi", e);
  }
}

function nomi(p: readonly Partiya[], raund: number): string {
  return raundNomi(ishtirokchiSoni(p.map((x) => ({ qora: x.qora_id }))), raund);
}

/**
 * Guruhdagi jonli yozilish xabarini yangilaydi; tugmalar faqat yozilish paytida.
 * `klaviatura` — yozilish paytida oddiy tugmalar o'rniga (masalan, odamlar ro'yxati).
 */
async function eloniniYangila(api: Api, id: number, klaviatura?: InlineKeyboard): Promise<void> {
  const t = await turnirniOl(id);
  if (!t || t.chat_id === null || t.guruh_msg_id === null) return;
  const q = await qatnashchilar(id);
  const golib = t.golib_id !== null ? ((await userOl(t.golib_id))?.ism ?? null) : null;
  await tahrirla(api, t.chat_id, t.guruh_msg_id, turnirEloniMatni(t.egasi_ism, q.map((x) => x.ism), t.holat, golib, t.sovga), {
    // Turnir ketayotganda faqat "✖️ Bekor qilish" qoladi; tugagach tugma yo'q.
    ...(t.holat === "yozilish"
      ? { reply_markup: klaviatura ?? turnirKeyboard(id) }
      : t.holat === "ketmoqda"
        ? { reply_markup: turnirBekorKeyboard(id) }
        : {}),
  });
}

/** Bitta partiya xabarini yuboradi (tugmalar bilan) va `msg_id`ni saqlaydi. */
async function partiyaniYubor(api: Api, chatId: number, p: Partiya, raundN: string): Promise<void> {
  if (p.qora_id === null || p.qora_ism === null) return;
  try {
    const m = await api.sendMessage(chatId, partiyaNatijaMatni(raundN, p.oq_ism, p.qora_ism, null), {
      parse_mode: "HTML",
      reply_markup: partiyaKeyboard(p.id, { id: p.oq_id, ism: p.oq_ism }, { id: p.qora_id, ism: p.qora_ism }),
    });
    await partiyaMsgId(p.id, m.message_id);
  } catch (e) {
    xato("partiya xabari yuborilmadi", e);
  }
}

/**
 * Raundni e'lon qiladi: guruhga "kim kim bilan", har partiyaga alohida xabar,
 * har o'yinchiga DM. Qaytaradi — DM yetmagan ismlar (tashkilotchiga alert uchun).
 */
async function raundniElonQil(api: Api, chatId: number, raund: number, p: Partiya[]): Promise<string[]> {
  const raundN = nomi(p, raund);
  try {
    await api.sendMessage(
      chatId,
      turnirRaundMatni(raundN, p.map((x) => ({ oq: x.oq_ism, qora: x.qora_ism }))),
      { parse_mode: "HTML" },
    );
  } catch (e) {
    xato("raund e'loni yuborilmadi", e);
  }
  for (const x of p) await partiyaniYubor(api, chatId, x, raundN);

  const yetmagan: string[] = [];
  for (const x of p) {
    const juft: { id: number; raqib: string | null; rang: "oq" | "qora" }[] = [
      { id: x.oq_id, raqib: x.qora_ism, rang: "oq" },
      ...(x.qora_id !== null ? [{ id: x.qora_id, raqib: x.oq_ism, rang: "qora" as const }] : []),
    ];
    for (const j of juft) {
      const odam = await userOl(j.id);
      const yetdi = odam ? await shaxsiy(api, odam, turnirRaqibDM(j.raqib, j.rang, raundN)) : false;
      if (!yetdi && odam) yetmagan.push(odam.ism);
    }
  }
  return yetmagan;
}

/** O'tgan raund partiya xabarlaridan tugmalarni olib tashlaydi (yakuniy matn qoladi). */
async function raundTugmalariniYop(api: Api, chatId: number, p: Partiya[], raund: number): Promise<void> {
  const raundN = nomi(p, raund);
  for (const x of p) {
    if (x.msg_id === null || x.qora_ism === null) continue;
    const golib = x.golib_id === x.oq_id ? x.oq_ism : x.golib_id === x.qora_id ? x.qora_ism : null;
    await tahrirla(api, chatId, x.msg_id, partiyaNatijaMatni(raundN, x.oq_ism, x.qora_ism, golib));
  }
}

/** DM HTML — ismlar `esc` qilinadi (avval xom ketardi: "<" bor ism DM'ni buzardi). */
function yetmaganMatni(ismlar: string[]): string {
  return `♟ Raqib haqidagi DM yetmadi (botga /start bosmagan bo'lishi mumkin): ${ismlar.map(esc).join(", ")}`;
}

/** Natijadan keyin: raund to'lgan bo'lsa — keyingi raund yoki chempion. */
async function davomEttir(api: Api, t: Turnir): Promise<void> {
  if (t.chat_id === null) return;
  const n = await keyingiRaund(t.id, randomUUID());
  if (n.tur === "yoq") return;

  const otgan = await partiyalar(t.id, n.otgan);
  await raundTugmalariniYop(api, t.chat_id, otgan, n.otgan);

  if (n.tur === "raund") {
    const yetmagan = await raundniElonQil(api, t.chat_id, n.raund, n.partiyalar);
    if (yetmagan.length > 0) {
      const egasi = await userOl(t.egasi_id);
      if (egasi) {
        await shaxsiy(api, egasi, yetmaganMatni(yetmagan));
      }
    }
    return;
  }

  const golib = await userOl(n.golibId);
  const f = n.final;
  // Sovg'a turnir davomida /sovga bilan o'zgargan bo'lishi mumkin — yangidan o'qiladi.
  const yangi = (await turnirniOl(t.id)) ?? t;
  const haqiqiy = yangi.sovga !== null;
  const sovga = yangi.sovga ?? tasodifiySovga();
  const finalchiId = f && f.qora_id !== null ? (f.oq_id === n.golibId ? f.qora_id : f.oq_id) : null;
  const finalchi = finalchiId !== null ? await userOl(finalchiId) : null;
  try {
    await api.sendMessage(
      t.chat_id,
      turnirGolibMatni(
        golib?.ism ?? "?",
        f && f.qora_ism !== null ? { oq: f.oq_ism, qora: f.qora_ism } : null,
        sovga,
        haqiqiy,
        yangi.egasi_ism,
        finalchi?.ism ?? null,
      ),
      { parse_mode: "HTML" },
    );
  } catch (e) {
    xato("chempion e'loni yuborilmadi", e);
  }
  // Tabrik DM'lari — yetmasa jim, oqim to'xtamaydi.
  for (const [odam, finalchimi] of [[golib, false], [finalchi, true]] as const) {
    if (!odam) continue;
    try {
      await shaxsiy(api, odam, turnirSovgaDM(sovga, haqiqiy, finalchimi));
    } catch (e) {
      xato("sovg'a DM", e);
    }
  }
  await eloniniYangila(api, t.id);
}

/** Partiya xabarining hozirgi g'olib ismi (hal bo'lmagan bo'lsa — null). */
function golibIsmi(p: Partiya): string | null {
  if (p.golib_id === null) return null;
  return p.golib_id === p.oq_id ? p.oq_ism : p.golib_id === p.qora_id ? p.qora_ism : null;
}

async function alert(ctx: Context, text: string): Promise<void> {
  await ctx.answerCallbackQuery({ text, show_alert: true }).catch(() => {});
}

/** Hech bir handler tashqariga xato otmasin (webhook 500 → Telegram qayta yuboradi). */
function xavfsiz<C extends Context>(joy: string, fn: (ctx: C) => Promise<unknown>) {
  return async (ctx: C) => {
    try {
      await fn(ctx);
    } catch (e) {
      xato(joy, e);
      if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: "Xatolik, qayta urinib ko'ring" }).catch(() => {});
    }
  };
}

export type TurnirNatijasi<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; status: number; xato: string };

/** `/turnir` ham, Mini App ham shu funksiya bilan turnir ochadi. */
export async function turnirOchish(api: Api, u: User, sovga: string | null = null): Promise<TurnirNatijasi<{ id: number }>> {
  const chatId = await guruhId();
  if (chatId === null) return { ok: false, status: 409, xato: "Uy guruhi hali botga ulanmagan" };
  const id = await turnirYarat(u.id, chatId, sovga);
  if (id === null) return { ok: false, status: 409, xato: "Turnir allaqachon ochiq" };
  try {
    const m = await api.sendMessage(chatId, turnirEloniMatni(u.ism, [u.ism], "yozilish", null, sovga), {
      parse_mode: "HTML",
      reply_markup: turnirKeyboard(id),
    });
    await turnirXabarId(id, m.message_id);
  } catch (e) {
    xato("e'lon yuborilmadi", e);
    await turnirniOchir(id);
    return { ok: false, status: 502, xato: "E'lonni guruhga yuborib bo'lmadi, qayta urinib ko'ring" };
  }
  return { ok: true, id };
}

/** O'zi qo'shiladi/chiqadi — guruh tugmasi ham, Mini App ham. */
export async function turnirQoshilish(api: Api, id: number, men: User, ha: boolean): Promise<TurnirNatijasi<{ ozgardi: boolean }>> {
  const n = await turnirgaQoshil(id, men.id, ha);
  if (n.holat === "yoq") return { ok: false, status: 404, xato: "Bunday turnir topilmadi." };
  if (n.holat === "yopiq") return { ok: false, status: 409, xato: "Yozilish yopilgan — qur'a tashlangan." };
  if (n.ozgardi) await eloniniYangila(api, id);
  return { ok: true, ozgardi: n.ozgardi };
}

const ODAM_XATO: Record<string, { status: number; xato: string }> = {
  yoq: { status: 404, xato: "Bunday turnir topilmadi." },
  egasi_emas: { status: 403, xato: "Odam qo'shishni faqat tashkilotchi qiladi." },
  yopiq: { status: 409, xato: "Yozilish yopilgan — qur'a tashlangan." },
  ozi: { status: 409, xato: "Tashkilotchi o'zini chiqara olmaydi." },
  odam_yoq: { status: 404, xato: "Bunday uy a'zosi topilmadi." },
};

/**
 * Tashkilotchi boshqa odamni qo'shadi/chiqaradi. Qo'shilganga DM (yetmasa jim).
 * `klaviaturaQur` — guruhda odamlar ro'yxati ochiq qolsin (o'zgarishdan KEYIN quriladi).
 */
export async function turnirOdamBoshqar(
  api: Api,
  id: number,
  men: User,
  userId: number,
  ha: boolean,
  klaviaturaQur?: () => Promise<InlineKeyboard>,
): Promise<TurnirNatijasi<{ ozgardi: boolean }>> {
  const n = await odamniBoshqar(id, men.id, userId, ha);
  if (typeof n === "string") return { ok: false, ...(ODAM_XATO[n] ?? { status: 500, xato: "Xatolik." }) };
  if (n.ozgardi) {
    await eloniniYangila(api, id, klaviaturaQur ? await klaviaturaQur() : undefined);
    if (ha && userId !== men.id) {
      try {
        const odam = await userOl(userId);
        if (odam) await shaxsiy(api, odam, `♟ ${esc(men.ism)} sizni shaxmat turniriga qo'shdi. Qur'a guruhda tashlanadi.`);
      } catch (e) {
        xato("qo'shildi DM", e);
      }
    }
  }
  return { ok: true, ozgardi: n.ozgardi };
}

/** Sovg'ani qo'yadi (`matn = null` — olib tashlaydi, virtual bo'ladi). Guruhdagi `/sovga` ham, Mini App ham. */
export async function turnirSovgaQoy(api: Api, id: number, men: User, matn: string | null): Promise<TurnirNatijasi<{ sovga: string | null }>> {
  const toza = sovganiTozala(matn);
  const n = await sovgaQoy(id, men.id, toza);
  if (n !== "ok") return { ok: false, status: 403, xato: "Sovg'ani faqat faol turnir tashkilotchisi belgilaydi." };
  await eloniniYangila(api, id);
  return { ok: true, sovga: toza };
}

/** Odamlar ro'yxati klaviaturasi (hozirgi qatnashchilar ✅ bilan). */
async function odamlarKlaviaturasi(id: number): Promise<InlineKeyboard> {
  const [odamlar, q] = await Promise.all([faolOdamlar(), qatnashchilar(id)]);
  return turnirOdamlarKeyboard(id, odamlar, q.map((x) => x.id));
}

const NATIJA_XATO: Record<string, string> = {
  yoq: "Bu partiya topilmadi.",
  yopiq: "Turnir tugagan yoki bekor qilingan.",
  eski: "Bu raund allaqachon yopilgan — keyingi raund ketmoqda.",
  dam: "Bu dam olish, natija kerak emas 😴",
  ruxsat_yoq: "Natijani faqat shu partiya o'yinchilari yoki tashkilotchi kiritadi.",
  notogri: "G'olib shu partiya o'yinchilaridan biri bo'lishi kerak.",
  hal_qilingan: "Natija allaqachon kiritilgan. Xato bo'lsa — tashkilotchi o'zgartiradi.",
};

export function register(bot: Bot) {
  bot.command(
    "turnir",
    xavfsiz("/turnir", async (ctx) => {
      if (ctx.chat.type === "private") return ctx.reply(TURNIR_GURUHDA);
      const chatId = await guruhId();
      if (ctx.chat.id !== chatId || chatId === null) return;
      const u = await kim(ctx.from?.id);
      if (!u) return ctx.reply(OYIN_ROYXATDAN_OTMAGAN);

      const bor = await faolTurnir();
      if (bor) {
        const q = await qatnashchilar(bor.id);
        const m = await ctx.reply(`Turnir allaqachon ochiq 👇\n\n${turnirEloniMatni(bor.egasi_ism, q.map((x) => x.ism), bor.holat, null, bor.sovga)}`, {
          parse_mode: "HTML",
          ...(bor.holat === "yozilish" ? { reply_markup: turnirKeyboard(bor.id) } : {}),
        });
        if (bor.holat === "yozilish") {
          // Jonli xabar yangisiga ko'chadi: avval tugmali nusxa matni eskirib qolardi
          // (tahrir faqat eski `guruh_msg_id`ga borardi). Eskisidan tugmalar olinadi.
          if (bor.guruh_msg_id !== null) {
            await ctx.api.editMessageReplyMarkup(chatId, bor.guruh_msg_id).catch(() => {});
          }
          await turnirXabarId(bor.id, m.message_id);
        }
        if (bor.holat === "ketmoqda") {
          const p = await partiyalar(bor.id, bor.raund);
          const raundN = nomi(p, bor.raund);
          if (u.id !== bor.egasi_id) {
            // Boshqalarga faqat joriy raund "kim kim bilan" — partiya xabarlari ko'paymasin.
            await ctx.reply(turnirRaundMatni(raundN, p.map((x) => ({ oq: x.oq_ism, qora: x.qora_ism }))), {
              parse_mode: "HTML",
            });
            return;
          }
          // Tashkilotchi: hal bo'lmagan partiyalar qayta chiqadi (xabar yo'qolgan bo'lsa ham
          // turnir to'xtab qolmasin). Eski nusxadan tugmalar olinadi — jonli tugma bitta qoladi.
          for (const x of p) {
            if (x.golib_id !== null || x.qora_ism === null) continue;
            if (x.msg_id !== null) await tahrirla(ctx.api, chatId, x.msg_id, partiyaNatijaMatni(raundN, x.oq_ism, x.qora_ism, null));
            await partiyaniYubor(ctx.api, chatId, x, raundN);
          }
        }
        return;
      }

      const n = await turnirOchish(ctx.api, u, sovganiTozala(typeof ctx.match === "string" ? ctx.match : null));
      if (!n.ok && n.status === 409) await ctx.reply("Turnir allaqachon ochiq — /turnir ni qayta bosing.");
    }),
  );

  // `/sovga Pitsa 🍕` — chempion sovg'asi; bo'sh `/sovga` — olib tashlanadi (virtual bo'ladi).
  bot.command(
    "sovga",
    xavfsiz("/sovga", async (ctx) => {
      if (ctx.chat.type === "private") return ctx.reply(TURNIR_GURUHDA);
      const chatId = await guruhId();
      if (ctx.chat.id !== chatId || chatId === null) return;
      const u = await kim(ctx.from?.id);
      if (!u) return ctx.reply(OYIN_ROYXATDAN_OTMAGAN);
      const t = await faolTurnir();
      if (!t) return ctx.reply("Hozir faol turnir yo'q — avval /turnir <sovg'a> bilan oching.");
      if (t.egasi_id !== u.id) return ctx.reply("Sovg'ani faqat turnir tashkilotchisi belgilaydi.");
      const n = await turnirSovgaQoy(ctx.api, t.id, u, typeof ctx.match === "string" ? ctx.match : null);
      if (!n.ok) return ctx.reply(n.xato);
      await ctx.reply(
        n.sovga ? `🎁 Chempion sovg'asi: <b>${esc(n.sovga)}</b>` : "🎁 Sovg'a olib tashlandi — chempionga virtual sovg'a bo'ladi.",
        { parse_mode: "HTML" },
      );
    }),
  );

  const qoshChiq = (ha: boolean) =>
    xavfsiz<Context & { match: string | RegExpMatchArray }>("qo'shilish", async (ctx) => {
      const men = await kim(ctx.from?.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const n = await turnirQoshilish(ctx.api, Number(ctx.match[1]), men, ha);
      if (!n.ok) return alert(ctx, n.xato);
      await ctx.answerCallbackQuery({ text: ha ? "✋ Qo'shilding!" : "🚪 Chiqding" }).catch(() => {});
    });
  bot.callbackQuery(/^shaxmat_qosh:(\d+)$/, qoshChiq(true));
  bot.callbackQuery(/^shaxmat_chiq:(\d+)$/, qoshChiq(false));

  // "➕ Odam qo'shish": e'lon tugmalari o'rniga uy a'zolari ro'yxati (faqat tashkilotchi).
  bot.callbackQuery(
    /^shaxmat_odamlar:(\d+)$/,
    xavfsiz("odamlar", async (ctx) => {
      const men = await kim(ctx.from.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const id = Number(ctx.match[1]);
      const t = await turnirniOl(id);
      if (!t) return alert(ctx, "Bunday turnir topilmadi.");
      if (t.egasi_id !== men.id) return alert(ctx, "Odam qo'shishni faqat tashkilotchi qiladi.");
      if (t.holat !== "yozilish") return alert(ctx, "Yozilish yopilgan — qur'a tashlangan.");
      await ctx.answerCallbackQuery({ text: "Kimni qo'shamiz? Bosing — qo'shiladi/chiqadi" }).catch(() => {});
      await ctx.editMessageReplyMarkup({ reply_markup: await odamlarKlaviaturasi(id) }).catch((e) => {
        if (!(e instanceof GrammyError && e.description.includes("message is not modified"))) xato("odamlar ro'yxati", e);
      });
    }),
  );

  bot.callbackQuery(
    /^shaxmat_odam:(\d+):(\d+)$/,
    xavfsiz("odam", async (ctx) => {
      const men = await kim(ctx.from.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const id = Number(ctx.match[1]);
      const userId = Number(ctx.match[2]);
      const bormi = (await qatnashchilar(id)).some((x) => x.id === userId);
      // Matn va ro'yxat (✅ belgilari) yangilanadi; ro'yxat ochiq qoladi.
      const n = await turnirOdamBoshqar(ctx.api, id, men, userId, !bormi, () => odamlarKlaviaturasi(id));
      if (!n.ok) return alert(ctx, n.xato);
      await ctx.answerCallbackQuery({ text: bormi ? "🚪 Chiqarildi" : "✅ Qo'shildi" }).catch(() => {});
    }),
  );

  bot.callbackQuery(
    /^shaxmat_odamlar_yop:(\d+)$/,
    xavfsiz("odamlar yop", async (ctx) => {
      await ctx.answerCallbackQuery().catch(() => {});
      await eloniniYangila(ctx.api, Number(ctx.match[1]));
    }),
  );

  bot.callbackQuery(
    /^shaxmat_qura:(\d+)$/,
    xavfsiz("qur'a", async (ctx) => {
      const men = await kim(ctx.from.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const id = Number(ctx.match[1]);
      const n = await qurniTashla(id, men.id, randomUUID());
      if (n.holat === "yoq") return alert(ctx, "Bunday turnir topilmadi.");
      if (n.holat === "egasi_emas") return alert(ctx, "Qur'ani faqat tashkilotchi tashlaydi.");
      if (n.holat === "allaqachon") return alert(ctx, "Qur'a allaqachon tashlangan.");
      if (n.holat === "kam") return alert(ctx, `Kamida ${TURNIR_MIN} kishi kerak (hozir ${n.soni}).`);

      await ctx.answerCallbackQuery({ text: "🎲 Qur'a tashlandi!" }).catch(() => {});
      await eloniniYangila(ctx.api, id);
      const t = await turnirniOl(id);
      if (!t || t.chat_id === null) return;
      const yetmagan = await raundniElonQil(ctx.api, t.chat_id, 1, n.partiyalar);
      if (yetmagan.length > 0) {
        await shaxsiy(ctx.api, men, yetmaganMatni(yetmagan));
      }
    }),
  );

  /** Natija tugmalari uchun umumiy tekshiruv: partiya + turnir, faqat turnir guruhida. */
  async function partiyaVaTurnir(ctx: Context, pid: number): Promise<{ p: Partiya; t: Turnir & { chat_id: number } } | null> {
    const p = await partiyaniOl(pid);
    const t = p ? await turnirniOl(p.turnir_id) : null;
    if (!p || !t || t.chat_id === null || ctx.chat?.id !== t.chat_id) return null;
    return { p, t: { ...t, chat_id: t.chat_id } };
  }

  // 1-bosqich: g'olib bosildi → hali yozilmaydi, faqat tasdiq so'raladi.
  bot.callbackQuery(
    /^shaxmat_natija:(\d+):(\d+)$/,
    xavfsiz("natija", async (ctx) => {
      const men = await kim(ctx.from.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const pid = Number(ctx.match[1]);
      const golibId = Number(ctx.match[2]);
      const pt = await partiyaVaTurnir(ctx, pid);
      if (!pt) return alert(ctx, NATIJA_XATO.yoq!);
      const { p, t } = pt;

      const n = await natijaKirit(pid, golibId, men.id, true);
      if (n.holat !== "ok") return alert(ctx, NATIJA_XATO[n.holat] ?? "Xatolik.");
      if (!n.ozgardi) {
        await ctx.answerCallbackQuery({ text: "Bu natija allaqachon yozilgan" }).catch(() => {});
        // Avvalgi urinishda keyingi raund yaratilmay qolgan bo'lsa, shu bosish tiklaydi.
        return davomEttir(ctx.api, t);
      }
      // Tasdiq bosilgan xabarning o'zida so'raladi.
      const msgId = ctx.callbackQuery.message?.message_id ?? p.msg_id;
      if (msgId === null || msgId === undefined) return alert(ctx, NATIJA_XATO.yoq!);
      await ctx.answerCallbackQuery().catch(() => {});
      const golib = golibId === p.oq_id ? p.oq_ism : (p.qora_ism ?? "?");
      const raundN = nomi(await partiyalar(t.id, p.raund), p.raund);
      await tahrirla(ctx.api, t.chat_id, msgId, partiyaTasdiqMatni(raundN, p.oq_ism, p.qora_ism ?? "?", golib, men.ism), {
        reply_markup: partiyaTasdiqKeyboard(pid, golibId),
      });
    }),
  );

  // 2-bosqich: "✅ Tasdiqlash" → natija yoziladi, raund to'lsa — keyingisi/chempion.
  bot.callbackQuery(
    /^shaxmat_tasdiq:(\d+):(\d+)$/,
    xavfsiz("tasdiq", async (ctx) => {
      const men = await kim(ctx.from.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const pid = Number(ctx.match[1]);
      const pt = await partiyaVaTurnir(ctx, pid);
      if (!pt) return alert(ctx, NATIJA_XATO.yoq!);
      const { t } = pt;

      const n = await natijaKirit(pid, Number(ctx.match[2]), men.id);
      if (n.holat !== "ok") return alert(ctx, NATIJA_XATO[n.holat] ?? "Xatolik.");
      await ctx.answerCallbackQuery({ text: "✅ Natija yozildi" }).catch(() => {});

      const p = await partiyaniOl(pid);
      if (p && p.qora_id !== null && p.qora_ism !== null) {
        const msgId = ctx.callbackQuery.message?.message_id ?? p.msg_id;
        if (msgId !== null && msgId !== undefined) {
          const raundN = nomi(await partiyalar(t.id, p.raund), p.raund);
          // Tugmalar qoladi: raund yopilguncha tashkilotchi xatoni tuzata oladi.
          await tahrirla(ctx.api, t.chat_id, msgId, partiyaNatijaMatni(raundN, p.oq_ism, p.qora_ism, golibIsmi(p)), {
            reply_markup: partiyaKeyboard(p.id, { id: p.oq_id, ism: p.oq_ism }, { id: p.qora_id, ism: p.qora_ism }),
          });
        }
      }
      // `ozgardi` bo'lmasa ham: avvalgi urinishda keyingi raund yaratilmay qolgan bo'lsa, shu bosish tiklaydi.
      await davomEttir(ctx.api, t);
    }),
  );

  // "↩️ Ortga": tasdiqdan voz kechish — partiya xabari avvalgi holatiga qaytadi.
  bot.callbackQuery(
    /^shaxmat_ortga:(\d+)$/,
    xavfsiz("ortga", async (ctx) => {
      const men = await kim(ctx.from.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const pt = await partiyaVaTurnir(ctx, Number(ctx.match[1]));
      if (!pt) return alert(ctx, NATIJA_XATO.yoq!);
      const { p, t } = pt;
      if (men.id !== t.egasi_id && men.id !== p.oq_id && men.id !== p.qora_id) return alert(ctx, NATIJA_XATO.ruxsat_yoq!);
      await ctx.answerCallbackQuery({ text: "↩️ Bekor qilindi" }).catch(() => {});
      if (t.holat !== "ketmoqda" || p.raund !== t.raund || p.qora_id === null || p.qora_ism === null) return;
      const msgId = ctx.callbackQuery.message?.message_id ?? p.msg_id;
      if (msgId === null || msgId === undefined) return;
      const raundN = nomi(await partiyalar(t.id, p.raund), p.raund);
      await tahrirla(ctx.api, t.chat_id, msgId, partiyaNatijaMatni(raundN, p.oq_ism, p.qora_ism, golibIsmi(p)), {
        reply_markup: partiyaKeyboard(p.id, { id: p.oq_id, ism: p.oq_ism }, { id: p.qora_id, ism: p.qora_ism }),
      });
    }),
  );

  bot.callbackQuery(
    /^shaxmat_bekor:(\d+)$/,
    xavfsiz("bekor", async (ctx) => {
      const men = await kim(ctx.from.id);
      if (!men) return alert(ctx, OYIN_ROYXATDAN_OTMAGAN);
      const id = Number(ctx.match[1]);
      const n = await turnirniBekorQil(id, men.id);
      if (n === "yoq") return alert(ctx, "Bunday turnir topilmadi.");
      if (n === "egasi_emas") return alert(ctx, "Turnirni faqat tashkilotchi bekor qiladi.");
      if (n === "yopiq") return alert(ctx, "Turnir allaqachon yopilgan.");
      await ctx.answerCallbackQuery({ text: "✖️ Turnir bekor qilindi" }).catch(() => {});
      await eloniniYangila(ctx.api, id);

      const t = await turnirniOl(id);
      if (!t || t.chat_id === null || t.raund <= 0) return;
      // Qur'adan keyin bekor: joriy raund partiyalaridan tugmalar olinadi va guruhga aytiladi.
      const p = await partiyalar(id, t.raund);
      const raundN = nomi(p, t.raund);
      for (const x of p) {
        if (x.msg_id === null || x.qora_ism === null) continue;
        await tahrirla(
          ctx.api,
          t.chat_id,
          x.msg_id,
          `${partiyaNatijaMatni(raundN, x.oq_ism, x.qora_ism, golibIsmi(x))}\n✖️ Turnir bekor qilindi`,
        );
      }
      try {
        await ctx.api.sendMessage(t.chat_id, "✖️ Shaxmat turniri bekor qilindi.");
      } catch (e) {
        xato("bekor e'loni yuborilmadi", e);
      }
    }),
  );
}
