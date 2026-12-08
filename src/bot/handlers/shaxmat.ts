/**
 * ♟ "Shaxmat turniri" — olimpiya tizimi (Telegram'ga ulash). Qoidalar sof:
 * `core/shaxmat.ts`; SQL: `core/shaxmatBaza.ts`.
 *
 * Oqim: tashkilotchi `/turnir` (yoki Mini App) bossa — hamma faol uy a'zosi o'zi
 * qatnashchi bo'ladi, 1-raund qur'asi shu zahoti tashlanadi va guruhga BITTA jonli
 * "jadval" xabari chiqadi (pin qilinadi, sovg'a/chempion eng tepada). Natijani FAQAT
 * tashkilotchi kiritadi — jadval tugmalari yoki Mini App orqali, tasdiq bosqichi bilan.
 * Raund to'lgach bot keyingisini O'ZI tashlaydi (guruhga qisqa e'lon + o'yinchilarga DM),
 * oxirida chempion e'loni. Har o'zgarishdan keyin jadval tahrirlanadi.
 * O'YIN: `faollik`, navbat, to'lovga yozilmaydi; ochko/reyting yo'q.
 */
import { randomUUID } from "node:crypto";
import { GrammyError, type Api, type Bot, type Context, type InlineKeyboard } from "grammy";
import type { User } from "../../db/index.js";
import { guruhId, kim, shaxsiy } from "../group.js";
import {
  turnirGolibKeyboard,
  turnirJadvalKeyboard,
  turnirPartiyalarKeyboard,
  turnirTasdiqKeyboard,
} from "../keyboards.js";
import {
  OYIN_ROYXATDAN_OTMAGAN,
  esc,
  TURNIR_GURUHDA,
  turnirGolibMatni,
  turnirJadvalMatni,
  turnirRaqibDM,
  turnirRaundMatni,
  turnirSovgaDM,
} from "../text.js";
import {
  barchaPartiyalar,
  faolTurnir,
  keyingiRaund,
  natijaKirit,
  oxirgiTurnir,
  partiyalar,
  partiyaniOl,
  qurniTashla,
  sovgaQoy,
  turnirBoshla,
  turnirniBekorQil,
  turnirniOchir,
  turnirniOl,
  turnirXabarId,
  type Partiya,
  type Turnir,
} from "../../core/shaxmatBaza.js";
import { userOl } from "../../core/uydoshBaza.js";
import {
  TURNIR_MIN,
  ishtirokchiSoni,
  raundNomi,
  raundlarniGuruhla,
  sovganiTozala,
  tasodifiySovga,
} from "../../core/shaxmat.js";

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

/** Jadvalni jim pin qiladi — bot admin bo'lmasa yoki huquqi yo'q bo'lsa turnir to'xtamasin. */
async function pinla(api: Api, chatId: number, msgId: number): Promise<void> {
  try {
    await api.pinChatMessage(chatId, msgId, { disable_notification: true });
  } catch (e) {
    xato("pin qilinmadi", e);
  }
}

async function pinniYech(api: Api, chatId: number, msgId: number): Promise<void> {
  try {
    await api.unpinChatMessage(chatId, msgId);
  } catch (e) {
    xato("pin yechilmadi", e);
  }
}

function nomi(p: readonly Partiya[], raund: number): string {
  return raundNomi(ishtirokchiSoni(p.map((x) => ({ qora: x.qora_id }))), raund);
}

/** Partiyaning hozirgi g'olib ismi (hal bo'lmagan bo'lsa — null). */
function golibIsmi(p: Partiya): string | null {
  if (p.golib_id === null) return null;
  return p.golib_id === p.oq_id ? p.oq_ism : p.golib_id === p.qora_id ? p.qora_ism : null;
}

/** Jadval matni: turnir + hamma partiyalar (chempion ismi ham partiyalardan olinadi — qo'shimcha so'rov yo'q). */
function jadvalMatni(t: Turnir, p: readonly Partiya[]): string {
  const golib =
    t.golib_id === null
      ? null
      : (p.find((x) => x.oq_id === t.golib_id)?.oq_ism ?? p.find((x) => x.qora_id === t.golib_id)?.qora_ism ?? null);
  return turnirJadvalMatni({
    egasi: t.egasi_ism,
    holat: t.holat,
    sovga: t.sovga,
    golib,
    raundlar: raundlarniGuruhla(p).map((r) => ({
      nomi: r.nomi,
      partiyalar: r.partiyalar.map((x) => ({
        oq: x.oq_ism,
        qora: x.qora_id === null ? null : x.qora_ism,
        golib: x.qora_id === null ? null : golibIsmi(x),
      })),
    })),
  });
}

/**
 * Guruhdagi jonli jadvalni yangilaydi. Tugmalar faqat turnir ketayotganda
 * (`klaviatura` — odatdagi o'rniga, masalan partiyalar ro'yxati); tugagan yoki
 * bekor qilingan jadvalda tugma YO'Q: `editMessageText` `reply_markup`siz chaqirilsa
 * eski tugmalar olib tashlanadi (bo'sh `[[]]` klaviatura yuborilmaydi).
 */
export async function jadvalniYangila(api: Api, id: number, klaviatura?: InlineKeyboard): Promise<void> {
  const t = await turnirniOl(id);
  if (!t || t.chat_id === null || t.guruh_msg_id === null) return;
  const p = await barchaPartiyalar(id);
  await tahrirla(
    api,
    t.chat_id,
    t.guruh_msg_id,
    jadvalMatni(t, p),
    t.holat === "ketmoqda" ? { reply_markup: klaviatura ?? turnirJadvalKeyboard(id) } : {},
  );
}

/**
 * Joriy raund partiyalari tugmalari (dam oluvchisiz — unda natija kerak emas).
 * Turnir ketmayotgan bo'lsa — `undefined` (jadval odatdagi/yo'q tugma bilan qoladi).
 */
export async function joriyPartiyalarKlaviaturasi(id: number): Promise<InlineKeyboard | undefined> {
  const t = await turnirniOl(id);
  if (!t || t.holat !== "ketmoqda") return undefined;
  const p = await partiyalar(id, t.raund);
  return turnirPartiyalarKeyboard(
    id,
    p.flatMap((x) =>
      x.qora_id !== null && x.qora_ism !== null ? [{ id: x.id, oq: x.oq_ism, qora: x.qora_ism, golib: golibIsmi(x) }] : [],
    ),
  );
}

/**
 * Raund o'yinchilariga DM: raqibi va rangi. Qaytaradi — DM yetmagan ismlar
 * (tashkilotchiga ogohlantirish uchun).
 */
async function raundDMlari(api: Api, raundN: string, p: readonly Partiya[]): Promise<string[]> {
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

/** DM HTML — ismlar `esc` qilinadi (avval xom ketardi: "<" bor ism DM'ni buzardi). */
function yetmaganMatni(ismlar: string[]): string {
  return `♟ Raqib haqidagi DM yetmadi (botga /start bosmagan bo'lishi mumkin): ${ismlar.map(esc).join(", ")}`;
}

/** Raund DM'lari + yetmaganlar haqida tashkilotchiga bitta xabar (hech kimga yetmasa jim). */
async function raundniXabarQil(api: Api, egasiId: number, raundN: string, p: readonly Partiya[]): Promise<void> {
  const yetmagan = await raundDMlari(api, raundN, p);
  if (yetmagan.length === 0) return;
  const egasi = await userOl(egasiId);
  if (egasi) await shaxsiy(api, egasi, yetmaganMatni(yetmagan));
}

/** Natijadan keyin: raund to'lgan bo'lsa — keyingi raund yoki chempion. */
async function davomEttir(api: Api, t: Turnir): Promise<void> {
  if (t.chat_id === null) return;
  const n = await keyingiRaund(t.id, randomUUID());
  if (n.tur === "yoq") return;

  if (n.tur === "raund") {
    // Faqat 2-raunddan: 1-raund juftliklari jadvalning o'zida turibdi.
    const raundN = nomi(n.partiyalar, n.raund);
    try {
      await api.sendMessage(
        t.chat_id,
        turnirRaundMatni(raundN, n.partiyalar.map((x) => ({ oq: x.oq_ism, qora: x.qora_ism }))),
        { parse_mode: "HTML" },
      );
    } catch (e) {
      xato("raund e'loni yuborilmadi", e);
    }
    await raundniXabarQil(api, t.egasi_id, raundN, n.partiyalar);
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
  // Jadvalni (chempion tepada) chaqiruvchi `turnirNatija` oxirida yangilaydi; pin o'z joyida qoladi.
}

async function alert(ctx: Context, text: string): Promise<void> {
  await ctx.answerCallbackQuery({ text, show_alert: true }).catch(() => {});
}

/** Alert ko'rsatib `null` qaytaradi — tekshiruv funksiyalari bitta qatorda chiqib ketsin. */
async function rad(ctx: Context, text: string): Promise<null> {
  await alert(ctx, text);
  return null;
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

/**
 * `/turnir` ham, Mini App ham shu funksiya bilan turnirni BOSHLAYDI: hamma faol uy
 * a'zosi qatnashchi, 1-raund qur'asi tashlangan, jadval guruhda pin qilingan.
 */
export async function turnirBoshlash(api: Api, u: User, sovga: string | null = null): Promise<TurnirNatijasi<{ id: number }>> {
  const chatId = await guruhId();
  if (chatId === null) return { ok: false, status: 409, xato: "Uy guruhi hali botga ulanmagan" };

  // Oldingi (tugagan) turnir jadvali pin'da turibdi — yangisi chiqqach u yechiladi.
  const oldingi = await oxirgiTurnir();
  const eskiMsgId = oldingi?.holat === "tugadi" ? oldingi.guruh_msg_id : null;

  const n = await turnirBoshla(u.id, chatId, sovga, randomUUID());
  if (n.holat === "bor") return { ok: false, status: 409, xato: "Turnir allaqachon ketmoqda — guruhda /turnir" };
  if (n.holat === "kam") return { ok: false, status: 409, xato: `Kamida ${TURNIR_MIN} faol uy a'zosi kerak` };

  const t = await turnirniOl(n.id);
  try {
    const m = await api.sendMessage(chatId, t ? jadvalMatni(t, n.partiyalar) : "♟ Shaxmat turniri", {
      parse_mode: "HTML",
      reply_markup: turnirJadvalKeyboard(n.id),
    });
    await turnirXabarId(n.id, m.message_id);
    await pinla(api, chatId, m.message_id);
  } catch (e) {
    xato("jadval yuborilmadi", e);
    await turnirniOchir(n.id);
    return { ok: false, status: 502, xato: "Jadvalni guruhga yuborib bo'lmadi, qayta urinib ko'ring" };
  }
  if (eskiMsgId !== null) await pinniYech(api, chatId, eskiMsgId);

  await raundniXabarQil(api, u.id, nomi(n.partiyalar, 1), n.partiyalar);
  return { ok: true, id: n.id };
}

const QURA_XATO = {
  yoq: { status: 404, xato: "Bunday turnir topilmadi." },
  egasi_emas: { status: 403, xato: "Qur'ani faqat tashkilotchi tashlaydi." },
  allaqachon: { status: 409, xato: "Qur'a allaqachon tashlangan." },
} as const;

/**
 * Eski (`yozilish` bosqichli) turnir uchun qur'a — yangilari `turnirBoshlash` bilan
 * darrov boshlanadi. Hamma faol uy a'zosi qo'shiladi (`qurniTashla`); keyin eski
 * yozilish xabari jadvalga aylanadi va pin qilinadi.
 */
export async function turnirQura(api: Api, id: number, men: User): Promise<TurnirNatijasi<{ id: number }>> {
  const n = await qurniTashla(id, men.id, randomUUID());
  if (n.holat === "kam") return { ok: false, status: 409, xato: `Kamida ${TURNIR_MIN} faol uy a'zosi kerak (hozir ${n.soni}).` };
  if (n.holat !== "ok") return { ok: false, ...QURA_XATO[n.holat] };

  await jadvalniYangila(api, id);
  const t = await turnirniOl(id);
  if (t && t.chat_id !== null && t.guruh_msg_id !== null) await pinla(api, t.chat_id, t.guruh_msg_id);
  await raundniXabarQil(api, men.id, nomi(n.partiyalar, 1), n.partiyalar);
  return { ok: true, id };
}

/** Sovg'ani qo'yadi (`matn = null` — olib tashlaydi, virtual bo'ladi). Guruhdagi `/sovga` ham, Mini App ham. */
export async function turnirSovgaQoy(api: Api, id: number, men: User, matn: string | null): Promise<TurnirNatijasi<{ sovga: string | null }>> {
  const toza = sovganiTozala(matn);
  const n = await sovgaQoy(id, men.id, toza);
  if (n !== "ok") return { ok: false, status: 403, xato: "Sovg'ani faqat faol turnir tashkilotchisi belgilaydi." };
  await jadvalniYangila(api, id);
  return { ok: true, sovga: toza };
}

const NATIJA_XATO: Record<string, { status: number; xato: string }> = {
  yoq: { status: 404, xato: "Bu partiya topilmadi." },
  yopiq: { status: 409, xato: "Turnir tugagan yoki bekor qilingan." },
  eski: { status: 409, xato: "Bu raund allaqachon yopilgan — keyingi raund ketmoqda." },
  dam: { status: 409, xato: "Bu dam olish, natija kerak emas 😴" },
  ruxsat_yoq: { status: 403, xato: "Natijani faqat tashkilotchi kiritadi." },
  notogri: { status: 400, xato: "G'olib shu partiya o'yinchilaridan biri bo'lishi kerak." },
};

function natijaXatosi(holat: string): { status: number; xato: string } {
  return NATIJA_XATO[holat] ?? { status: 500, xato: "Xatolik." };
}

/**
 * Natijani yozadi (faqat tashkilotchi, faqat joriy raund), raund to'lgan bo'lsa keyingisini
 * tashlaydi / chempionni e'lon qiladi va jadvalni BIR marta yangilaydi. `klaviaturaQur` —
 * guruhda tashkilotchi partiyalar ro'yxatida qolsin (o'zgarishdan KEYIN quriladi).
 * Guruh tugmasi ham, Mini App ham shu funksiyadan o'tadi.
 */
export async function turnirNatija(
  api: Api,
  men: User,
  pid: number,
  golibId: number,
  klaviaturaQur?: () => Promise<InlineKeyboard | undefined>,
): Promise<TurnirNatijasi<{ ozgardi: boolean }>> {
  const n = await natijaKirit(pid, golibId, men.id);
  if (n.holat !== "ok") return { ok: false, ...natijaXatosi(n.holat) };
  const p = await partiyaniOl(pid);
  const t = p ? await turnirniOl(p.turnir_id) : null;
  if (!t) return { ok: false, ...natijaXatosi("yoq") };
  try {
    // `ozgardi` bo'lmasa ham: avvalgi urinishda keyingi raund yaratilmay qolgan bo'lsa, shu bosish tiklaydi.
    await davomEttir(api, t);
  } finally {
    // Davom yiqilsa ham yozilgan natija jadvalda ko'rinsin.
    await jadvalniYangila(api, t.id, klaviaturaQur ? await klaviaturaQur() : undefined);
  }
  return { ok: true, ozgardi: n.ozgardi };
}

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
      if (bor?.holat === "ketmoqda") {
        // Jadval yangi xabar sifatida pastga chiqadi va jonli xabarga aylanadi (`guruh_msg_id` ko'chadi):
        // eski nusxa yuqorida qolib ketmasin. Eskisidan tugma va pin olinadi.
        const m = await ctx.reply(jadvalMatni(bor, await barchaPartiyalar(bor.id)), {
          parse_mode: "HTML",
          reply_markup: turnirJadvalKeyboard(bor.id),
        });
        if (bor.guruh_msg_id !== null) {
          await ctx.api.editMessageReplyMarkup(chatId, bor.guruh_msg_id).catch(() => {});
          await pinniYech(ctx.api, chatId, bor.guruh_msg_id);
        }
        await turnirXabarId(bor.id, m.message_id);
        await pinla(ctx.api, chatId, m.message_id);
        return;
      }
      if (bor) {
        // Eski `yozilish` turnir: qur'ani faqat tashkilotchi tashlaydi.
        if (bor.egasi_id !== u.id) {
          return ctx.reply("Turnir hali boshlanmagan — tashkilotchi /turnir bossa qur'a tashlanadi.");
        }
        const n = await turnirQura(ctx.api, bor.id, u);
        if (!n.ok) await ctx.reply(n.xato);
        return;
      }

      const n = await turnirBoshlash(ctx.api, u, sovganiTozala(typeof ctx.match === "string" ? ctx.match : null));
      if (!n.ok) await ctx.reply(n.xato);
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

  /**
   * Tugmalar uchun umumiy tekshiruv: turnir bor, shu guruhniki, bosgan odam — tashkilotchi.
   * Aks holda alert ko'rsatiladi va `null` qaytadi. `faqatKetmoqda` — natija kiritiladigan tugmalar.
   */
  async function egasiTurnir(
    ctx: Context,
    id: number,
    faqatKetmoqda: boolean,
    egasiXatosi: (egasi: string) => string = (e) => `Natijani faqat tashkilotchi (${e}) kiritadi.`,
  ): Promise<{ men: User; t: Turnir & { chat_id: number } } | null> {
    const men = await kim(ctx.from?.id);
    if (!men) return rad(ctx, OYIN_ROYXATDAN_OTMAGAN);
    const t = await turnirniOl(id);
    if (!t || t.chat_id === null || ctx.chat?.id !== t.chat_id) return rad(ctx, "Bunday turnir topilmadi.");
    if (t.egasi_id !== men.id) return rad(ctx, egasiXatosi(t.egasi_ism));
    if (faqatKetmoqda && t.holat !== "ketmoqda") return rad(ctx, NATIJA_XATO.yopiq!.xato);
    return { men, t: { ...t, chat_id: t.chat_id } };
  }

  /**
   * Partiya tugmalari uchun: tashkilotchi, turnir ketmoqda, partiya JORIY raundniki va dam olish emas.
   * `golibId` berilsa — u shu partiya o'yinchisi bo'lishi ham tekshiriladi.
   */
  async function joriyPartiya(
    ctx: Context,
    pid: number,
    golibId?: number,
  ): Promise<{ men: User; t: Turnir & { chat_id: number }; p: Partiya & { qora_id: number; qora_ism: string } } | null> {
    const p = await partiyaniOl(pid);
    if (!p) return rad(ctx, NATIJA_XATO.yoq!.xato);
    const x = await egasiTurnir(ctx, p.turnir_id, true);
    if (!x) return null;
    if (p.raund !== x.t.raund) return rad(ctx, NATIJA_XATO.eski!.xato);
    if (p.qora_id === null || p.qora_ism === null) return rad(ctx, NATIJA_XATO.dam!.xato);
    if (golibId !== undefined && golibId !== p.oq_id && golibId !== p.qora_id) {
      return rad(ctx, NATIJA_XATO.notogri!.xato);
    }
    return { men: x.men, t: x.t, p: { ...p, qora_id: p.qora_id, qora_ism: p.qora_ism } };
  }

  /** Tugma bosilgan xabarning tugmalarini almashtiradi (o'zgarmagan bo'lsa jim). */
  async function tugmalarniAlmashtir(ctx: Context, klaviatura: InlineKeyboard): Promise<void> {
    await ctx.editMessageReplyMarkup({ reply_markup: klaviatura }).catch((e) => {
      if (!(e instanceof GrammyError && e.description.includes("message is not modified"))) xato("tugmalar almashmadi", e);
    });
  }

  // "✍️ Natija kiritish": jadval tugmalari o'rniga joriy raund partiyalari.
  bot.callbackQuery(
    /^shaxmat_kirit:(\d+)$/,
    xavfsiz("kirit", async (ctx) => {
      const id = Number(ctx.match[1]);
      if (!(await egasiTurnir(ctx, id, true))) return;
      const kb = await joriyPartiyalarKlaviaturasi(id);
      if (!kb) return alert(ctx, NATIJA_XATO.yopiq!.xato);
      await ctx.answerCallbackQuery({ text: "Qaysi partiya? 👇" }).catch(() => {});
      await tugmalarniAlmashtir(ctx, kb);
    }),
  );

  // "⬅️ Yopish": jadval o'z tugmalariga qaytadi.
  bot.callbackQuery(
    /^shaxmat_jadval:(\d+)$/,
    xavfsiz("jadval", async (ctx) => {
      const id = Number(ctx.match[1]);
      if (!(await egasiTurnir(ctx, id, false))) return;
      await ctx.answerCallbackQuery().catch(() => {});
      await jadvalniYangila(ctx.api, id);
    }),
  );

  // Partiya tanlandi → kim yutdi?
  bot.callbackQuery(
    /^shaxmat_p:(\d+)$/,
    xavfsiz("partiya", async (ctx) => {
      const x = await joriyPartiya(ctx, Number(ctx.match[1]));
      if (!x) return;
      const { t, p } = x;
      await ctx.answerCallbackQuery({ text: "Kim yutdi?" }).catch(() => {});
      await tugmalarniAlmashtir(
        ctx,
        turnirGolibKeyboard(t.id, p.id, { id: p.oq_id, ism: p.oq_ism }, { id: p.qora_id, ism: p.qora_ism }),
      );
    }),
  );

  // 1-bosqich: g'olib bosildi → hali yozilmaydi, faqat tasdiq so'raladi.
  bot.callbackQuery(
    /^shaxmat_natija:(\d+):(\d+)$/,
    xavfsiz("natija", async (ctx) => {
      const pid = Number(ctx.match[1]);
      const golibId = Number(ctx.match[2]);
      const x = await joriyPartiya(ctx, pid, golibId);
      if (!x) return;
      const { men, t, p } = x;

      const n = await natijaKirit(pid, golibId, men.id, true);
      if (n.holat !== "ok") return alert(ctx, natijaXatosi(n.holat).xato);
      if (!n.ozgardi) {
        await ctx.answerCallbackQuery({ text: "Bu natija allaqachon yozilgan" }).catch(() => {});
        // Avvalgi urinishda keyingi raund yaratilmay qolgan bo'lsa, shu bosish tiklaydi; partiyalar ro'yxati qaytadi.
        await turnirNatija(ctx.api, men, pid, golibId, () => joriyPartiyalarKlaviaturasi(t.id));
        return;
      }
      await ctx.answerCallbackQuery({ text: "Tasdiqlang 👇" }).catch(() => {});
      const golib = golibId === p.oq_id ? { id: p.oq_id, ism: p.oq_ism } : { id: p.qora_id, ism: p.qora_ism };
      await tugmalarniAlmashtir(ctx, turnirTasdiqKeyboard(pid, golib));
    }),
  );

  // 2-bosqich: "✅ Ha" → natija yoziladi, raund to'lsa — keyingisi/chempion, jadval yangilanadi.
  bot.callbackQuery(
    /^shaxmat_tasdiq:(\d+):(\d+)$/,
    xavfsiz("tasdiq", async (ctx) => {
      const pid = Number(ctx.match[1]);
      const golibId = Number(ctx.match[2]);
      const x = await joriyPartiya(ctx, pid, golibId);
      if (!x) return;
      // Tekshiruvlar o'tdi — keyingi ish (DM'lar) uzoq bo'lishi mumkin, tugma aylanib turmasin.
      await ctx.answerCallbackQuery({ text: "✅ Natija yozildi" }).catch(() => {});
      const n = await turnirNatija(ctx.api, x.men, pid, golibId, () => joriyPartiyalarKlaviaturasi(x.t.id));
      if (!n.ok) xato("tasdiq yozilmadi", new Error(n.xato));
    }),
  );

  bot.callbackQuery(
    /^shaxmat_bekor:(\d+)$/,
    xavfsiz("bekor", async (ctx) => {
      const id = Number(ctx.match[1]);
      const x = await egasiTurnir(ctx, id, false, (e) => `Turnirni faqat tashkilotchi (${e}) bekor qiladi.`);
      if (!x) return;
      const n = await turnirniBekorQil(id, x.men.id);
      if (n === "yoq") return alert(ctx, "Bunday turnir topilmadi.");
      if (n === "egasi_emas") return alert(ctx, "Turnirni faqat tashkilotchi bekor qiladi.");
      if (n === "yopiq") return alert(ctx, "Turnir allaqachon yopilgan.");
      await ctx.answerCallbackQuery({ text: "✖️ Turnir bekor qilindi" }).catch(() => {});
      await jadvalniYangila(ctx.api, id);
      if (x.t.guruh_msg_id !== null) await pinniYech(ctx.api, x.t.chat_id, x.t.guruh_msg_id);
      try {
        await ctx.api.sendMessage(x.t.chat_id, "✖️ Shaxmat turniri bekor qilindi.");
      } catch (e) {
        xato("bekor e'loni yuborilmadi", e);
      }
    }),
  );

  // OXIRIDA (yuqoridagilardan keyin): eski xabarlarda `shaxmat_qosh`, `shaxmat_qura`, `shaxmat_odamlar`,
  // `shaxmat_ortga` kabi endi yo'q tugmalar qolgan — jim qolmasin.
  bot.callbackQuery(
    /^shaxmat_/,
    xavfsiz("eski tugma", async (ctx) => {
      await alert(ctx, "Bu tugma eskirgan — guruhda /turnir yozing.");
    }),
  );
}
