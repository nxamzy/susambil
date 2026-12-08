import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Api, InputFile } from "grammy";
import { config } from "../src/config.js";
import { sql, type User } from "../src/db/index.js";
import { initDataniTekshir } from "../src/core/initData.js";
import {
  DARAJALAR,
  KATALOG,
  SAVOLLAR,
  daraja,
  hazilGap,
  javoblarniTekshir,
  korinishniTekshir,
  natijaIzohi,
  savolOl,
  tabloTartibi,
  toldir,
} from "../src/core/uydosh.js";
import {
  GURUHGA_ORALIQ_SOAT,
  RASM_KUNLIK_LIMIT,
  RASM_TURLARI,
  TABRIKNOMA_KUNLIK_LIMIT,
  bugungiRasmlarSoni,
  bugungiTabriknomalarSoni,
  chiroqBugunmi,
  chiroqYoq,
  guruhgaJoylashniEgalla,
  guruhgaJoylashniQaytar,
  kelganMaktubIshoralari,
  kelganMaktublar,
  maktubOchir,
  maktubYoz,
  meniTopshirganlarSoni,
  odamXonasi,
  oyinchilarSoni,
  rasmIdsiniOl,
  rasmOl,
  rasmSaqla,
  tabriknomaYetdi,
  tabriknomaYoz,
  tilakOsganlar,
  tilakQoldirdimmi,
  tilakQoy,
  tilaklarSoni,
  tilaklarim,
  xonalarXomaki,
  yuborganMaktublar,
  type RasmTuri,
} from "../src/core/uydoshBaza.js";
import {
  javobBer,
  javoblarniSaqla,
  korinishniSaqla,
  ochilganSoni,
  profilJavoblari,
  tablo,
  testniBoshla,
  turtkiniEgalla,
  turtkiniQaytar,
  urinishniOl,
  uydoshlar,
} from "../src/core/uydoshBaza.js";
import { guruhId, shaxsiy } from "../src/bot/group.js";
import { deepLinkTugmasi, tilakJavobKeyboard, uydoshKeyboard } from "../src/bot/keyboards.js";
import {
  uydoshMaktubTushdiMatni,
  uydoshTabloGuruhIzohi,
  uydoshTabriknomaIzohi,
  uydoshTilakMatni,
  uydoshTopshirdiMatni,
  uydoshTurtkiMatni,
} from "../src/bot/text.js";
import { bugungiSana } from "../src/core/vaqt.js";
import {
  IZOH_MAX,
  MAKTUB_MAX,
  QUTI_OCHILISH,
  TABRIKNOMA_MATN_MAX,
  TILAK_MAX,
  YIL_YAKUNI_OCHILISH,
  ishoralarRoyxati,
  maktubOchiqmi,
  xonalarTartibi,
  yilYakuniOchiqmi,
} from "../src/core/uydoshQuti.js";
import { yilSlaydlari } from "../src/core/uydoshYilYakuni.js";
import { rasmniOqi } from "../src/core/uydoshRasm.js";
import { yilKirishi, yutuqHisobi } from "../src/core/uydoshStatistika.js";
import { yutuqlarniHisobla } from "../src/core/uydoshYutuq.js";
import {
  UMUMIY_SAVOLLAR,
  engYuqorilar,
  ovozlarniSana,
  umumiySavolOl,
  unvonlarniHisobla,
} from "../src/core/uydoshUmumiy.js";
import { meningOvozlarim, umumiyOvozBer, umumiyOvozlar } from "../src/core/uydoshUmumiyBaza.js";
import { bugungiMafiyalar, mafiyaQatnashchilari } from "../src/core/uydoshMafiyaBaza.js";
import { oyinSababMatni, oyinniBoshlash } from "../src/bot/handlers/uydoshOyin.js";
import { mafiyaQoshilish, mafiyaRollariniTarqat, mafiyaYaratish } from "../src/bot/handlers/uydoshMafiya.js";
import { turnirBoshlash, turnirNatija, turnirQura, turnirSovgaQoy } from "../src/bot/handlers/shaxmat.js";
import { barchaPartiyalar, oxirgiTurnir, qatnashchilar as turnirQatnashchilari } from "../src/core/shaxmatBaza.js";
import { raundlarniGuruhla, sovganiTozala } from "../src/core/shaxmat.js";

/**
 * "🧍 Uydoshlar" Mini App'ining yagona API'si (`public/uydosh/`).
 *
 * Bitta funksiya, ichida `amal` bo'yicha tarmoqlanish — Vercel Hobby rejada
 * funksiyalar soni cheklangan, har amalga alohida fayl ochish isrof.
 *
 * Kim so'rayapti — FAQAT `X-Init-Data` imzosidan (`core/initData.ts`).
 * Mijoz yuborgan hech qanday id "men" sifatida qabul qilinmaydi; natijani
 * ham server hisoblaydi, mijoz faqat tanlagan variant raqamini yuboradi
 * (`submissions.ball` bilan bir xil qoida: client never sends a score).
 *
 * `sql.end()` YO'Q — `api/cron.ts` izohiga qarang.
 */

/** "Savollaringga javob ber" turtkisi bitta egasiga shuncha soatda bir martadan ko'p emas. */
const TURTKI_ORALIQ_SOAT = 12;

type Javob = { status: number; body: unknown };

const xato = (status: number, matn: string): Javob => ({ status, body: { xato: matn } });

async function menKimman(req: VercelRequest): Promise<User | null> {
  const raw = req.headers["x-init-data"];
  const initData = Array.isArray(raw) ? raw[0] : raw;
  const tg = initDataniTekshir(initData ?? "", config.botToken, Math.floor(Date.now() / 1000));
  if (!tg) return null;
  const [u] = await sql<User[]>`SELECT * FROM users WHERE telegram_id = ${tg.id} AND faol`;
  return u ?? null;
}

async function odamOl(id: unknown): Promise<User | null> {
  if (typeof id !== "number" || !Number.isInteger(id)) return null;
  const [u] = await sql<User[]>`SELECT * FROM users WHERE id = ${id} AND faol`;
  return u ?? null;
}

/** Testdagi savollar — FAQAT matn va variantlar, to'g'ri javobsiz. */
function savollarKorinishi(ism: string, kalit: Record<string, number>) {
  return SAVOLLAR.filter((s) => s.kod in kalit).map((s) => ({
    kod: s.kod,
    matn: toldir(s.u, ism),
    variantlar: s.variantlar,
  }));
}

/** Allaqachon javob berilgan savollar natijasi — testni davom ettirish va yakuniy ko'rinish uchun. */
function berilganlar(kalit: Record<string, number>, javoblar: Record<string, number>) {
  const r: Record<string, { tanlangan: number; togriVariant: number; togrimi: boolean }> = {};
  for (const [kod, tanlangan] of Object.entries(javoblar)) {
    const togriVariant = kalit[kod];
    if (togriVariant === undefined) continue;
    r[kod] = { tanlangan, togriVariant, togrimi: tanlangan === togriVariant };
  }
  return r;
}


/** Bot username — o'zgarmas, shuning uchun modul darajasida keshlanadi (getMe har so'rovda emas). */
let botNomiKesh: string | undefined;
async function botNomi(api: Api): Promise<string | null> {
  if (botNomiKesh) return botNomiKesh;
  try {
    const me = await Promise.race([
      api.getMe(),
      new Promise<never>((_, rad) => setTimeout(() => rad(new Error("getMe vaqti tugadi")), 5000)),
    ]);
    botNomiKesh = me.username;
    return botNomiKesh ?? null;
  } catch (e) {
    console.error("[uydosh] getMe:", e instanceof Error ? e.message : e);
    return null;
  }
}

const deepLinkOl = (nom: string | null, id: number) => (nom ? `https://t.me/${nom}?start=uydosh_${id}` : "");

/** `rasmSaqla` qaytaradigan ochiq manzil — host Mini App manzilidan (`config.uydoshUrl`). */
const rasmManzili = (id: string) => `${new URL(config.uydoshUrl).origin}/api/uydosh?rasm=${id}`;

/** Odamning unvonlari: id → ["🚽 Hojatxona qiroli", ...] (birinchi o'rin, >= 2 ovoz). */
async function unvonlarXaritasi(): Promise<Map<number, string[]>> {
  return unvonlarniHisobla(await umumiyOvozlar());
}

/** `matn` — 1..max belgi (kesilgan). Noto'g'ri bo'lsa `null`. */
function matnOl(x: unknown, max: number, bosh = false): string | null {
  if (typeof x !== "string") return null;
  const t = x.trim();
  if (t.length > max || (!bosh && t.length < 1)) return null;
  return t;
}

/** Bitta "Kim ko'proq?" savolining ko'rinishi (top 3, ovoz beruvchisiz). */
function umumiySavolKorinishi(
  s: (typeof UMUMIY_SAVOLLAR)[number],
  ovozlar: { savolKod: string; kimgaId: number }[],
  odamlar: { id: number; ism: string; korinish: unknown }[],
  menOvozim: number | null,
) {
  const shuSavol = ovozlar.filter((o) => o.savolKod === s.kod).map((o) => o.kimgaId);
  const natija = engYuqorilar(ovozlarniSana(shuSavol)).flatMap((x) => {
    const o = odamlar.find((q) => q.id === x.id);
    return o ? [{ id: o.id, ism: o.ism, korinish: o.korinish, ovoz: x.ovoz }] : [];
  });
  return { kod: s.kod, matn: s.matn, unvon: s.unvon, menOvozim, natija, jamiOvoz: shuSavol.length };
}

function yutuqlarKorinishi(h: Awaited<ReturnType<typeof yutuqHisobi>>) {
  return yutuqlarniHisobla(h);
}

async function amalniBajar(men: User, amal: string, b: Record<string, unknown>): Promise<Javob> {
  const api = new Api(config.botToken);
  switch (amal) {
    case "holat": {
      const bugun = bugungiSana();
      const [odamlar, ochilgan, tablom, tilakchilar, xona, ovozlar, yutuq, bot, guruh, oyinchi, ishoralar, tilakSoni, chiroq, xonalarXom] =
        await Promise.all([
          uydoshlar(men.id),
          ochilganSoni(men.id),
          tablo(men.id),
          tilakOsganlar(men.id),
          odamXonasi(men.id),
          unvonlarXaritasi(),
          yutuqHisobi(men.id),
          botNomi(api),
          guruhId(),
          oyinchilarSoni(),
          kelganMaktubIshoralari(men.id),
          tilaklarSoni(men.id),
          chiroqBugunmi(men.id, bugun),
          xonalarXomaki(),
        ]);
      const menQator = odamlar.find((o) => o.id === men.id);
      const d = daraja(menQator?.topshirganlar ?? 0);
      const quti = maktubOchiqmi();
      return {
        status: 200,
        body: {
          men: {
            id: men.id,
            ism: men.ism,
            xona: xona?.raqam ?? null,
            ochilgan,
            topshirganlar: menQator?.topshirganlar ?? 0,
            tayyor: menQator?.tayyor ?? false,
            korinish: menQator?.korinish ?? null,
            daraja: d.nom,
            keyingiDaraja: d.keyingi,
            unvonlar: ovozlar.get(men.id) ?? [],
            yutuqlar: yutuqlarKorinishi(yutuq),
          },
          odamlar: odamlar.map((o) => ({ ...o, daraja: daraja(o.topshirganlar).nom, unvonlar: ovozlar.get(o.id) ?? [] })),
          katalog: KATALOG,
          darajalar: DARAJALAR,
          savollarSoni: SAVOLLAR.length,
          tablom: tabloTartibi(tablom).map((q, i) => ({ ...q, orin: i + 1, tilak: tilakchilar.has(q.id) })),
          oyinchilar: oyinchi,
          quti: {
            ochilish: QUTI_OCHILISH,
            ochiq: quti,
            soni: ishoralar.length,
            // Ochilishdan OLDIN faqat ishora (xona/sirli/o'zingdan) — matn ham, ism ham yo'q.
            ishoralar: quti ? [] : ishoralarRoyxati(ishoralar),
          },
          tilaklarSoni: tilakSoni,
          xonalar: xonalarTartibi(xonalarXom),
          chiroqBugun: chiroq,
          yilYakuni: { ochilish: YIL_YAKUNI_OCHILISH, ochiq: yilYakuniOchiqmi() },
          deepLink: deepLinkOl(bot, men.id),
          guruhBor: guruh !== null,
        },
      };
    }

    case "profil": {
      const egasi = await odamOl(b.id);
      if (!egasi) return xato(404, "Bunday uydosh topilmadi");
      const [odamlar, qatorlar, urinish, tilakchilar, tilakQoldirdi, unvonlar, yutuq] = await Promise.all([
        uydoshlar(men.id),
        tablo(egasi.id),
        egasi.id === men.id ? Promise.resolve(null) : urinishniOl(egasi.id, men.id),
        tilakOsganlar(egasi.id),
        egasi.id === men.id ? Promise.resolve(false) : tilakQoldirdimmi(men.id, egasi.id),
        unvonlarXaritasi(),
        yutuqHisobi(egasi.id),
      ]);
      const odam = odamlar.find((o) => o.id === egasi.id);
      if (!odam) return xato(404, "Bunday uydosh topilmadi");
      // `tilak` — faqat 💌 belgisi (shu odam egasining tablosiga tilak osgan); mazmuni YO'Q.
      const tartib = tabloTartibi(qatorlar).map((q, i) => ({ ...q, orin: i + 1, tilak: tilakchilar.has(q.id) }));
      const d = daraja(odam.topshirganlar);
      return {
        status: 200,
        body: {
          // yutuqlar odam ichida ham: Mini App profil javonini `odam.yutuqlar` dan o'qiydi.
          odam: { ...odam, daraja: d.nom, keyingiDaraja: d.keyingi, unvonlar: unvonlar.get(egasi.id) ?? [], yutuqlar: yutuqlarKorinishi(yutuq) },
          tablo: tartib,
          menmi: egasi.id === men.id,
          tilakQoldirdim: tilakQoldirdi,
          yutuqlar: yutuqlarKorinishi(yutuq),
          // Javoblarni faqat test TUGAGACH ko'rsatamiz — yarim yo'lda emas.
          mening: urinish
            ? {
                tugadi: urinish.tugadi,
                togri: urinish.togri,
                jami: Object.keys(urinish.kalit).length,
                berilgan: urinish.tugadi ? berilganlar(urinish.kalit, urinish.javoblar) : null,
                savollar: urinish.tugadi ? savollarKorinishi(egasi.ism, urinish.kalit) : null,
              }
            : null,
        },
      };
    }

    case "savollarim": {
      const javoblar = await profilJavoblari(men.id);
      return {
        status: 200,
        body: {
          savollar: SAVOLLAR.map((s) => ({ kod: s.kod, matn: s.men, variantlar: s.variantlar })),
          javoblar: javoblar ?? {},
        },
      };
    }

    case "javoblarim": {
      const t = javoblarniTekshir(b.javoblar);
      if (!t.ok) return xato(400, t.xato);
      await javoblarniSaqla(men.id, t.javoblar);
      return { status: 200, body: { ok: true } };
    }

    case "korinish": {
      const [ochilgan, topshirganlar] = await Promise.all([ochilganSoni(men.id), meniTopshirganlarSoni(men.id)]);
      const t = korinishniTekshir(b.korinish, ochilgan, topshirganlar);
      if (!t.ok) return xato(400, t.xato);
      await korinishniSaqla(men.id, t.korinish);
      return { status: 200, body: { ok: true, korinish: t.korinish } };
    }

    case "testBoshla": {
      const egasi = await odamOl(b.id);
      if (!egasi) return xato(404, "Bunday uydosh topilmadi");
      if (egasi.id === men.id) return xato(400, "O'zing haqingda o'ynay olmaysan 😄");
      const u = await testniBoshla(egasi.id, men.id);
      if (!u) return xato(409, `${egasi.ism} hali o'zi haqidagi savollarga javob bermagan`);
      return {
        status: 200,
        body: {
          ism: egasi.ism,
          savollar: savollarKorinishi(egasi.ism, u.kalit),
          berilgan: berilganlar(u.kalit, u.javoblar),
          tugadi: u.tugadi,
          togri: u.togri,
        },
      };
    }

    case "javob": {
      const egasi = await odamOl(b.id);
      const savol = typeof b.kod === "string" ? savolOl(b.kod) : undefined;
      const variant = b.variant;
      if (!egasi || !savol || typeof variant !== "number" || !Number.isInteger(variant)) {
        return xato(400, "Noto'g'ri so'rov");
      }
      if (variant < 0 || variant >= savol.variantlar.length) return xato(400, "Bunday variant yo'q");
      const n = await javobBer(egasi.id, men.id, savol.kod, variant);
      if (!n) return xato(409, "Avval testni boshlang");

      const togriMatn = savol.variantlar[n.togriVariant] ?? "";
      const hazil = hazilGap(savol, n.togrimi, egasi.ism, togriMatn, `${men.id}:${egasi.id}:${savol.kod}`);

      if (n.yangiTugadi) await egasigaXabar(egasi, men, n.togri, n.jami);

      return {
        status: 200,
        body: {
          togrimi: n.togrimi,
          togriVariant: n.togriVariant,
          tanlangan: n.tanlangan,
          hazil,
          tugadi: n.tugadi,
          togri: n.togri,
          jami: n.jami,
          izoh: n.tugadi ? natijaIzohi(n.togri, n.jami, egasi.ism) : null,
        },
      };
    }

    case "turtki": {
      const egasi = await odamOl(b.id);
      if (!egasi || egasi.id === men.id) return xato(400, "Noto'g'ri so'rov");
      const javoblar = await profilJavoblari(egasi.id);
      if (javoblarniTekshir(javoblar).ok) return { status: 200, body: { ok: true, kerakEmas: true } };
      if (!(await turtkiniEgalla(egasi.id, TURTKI_ORALIQ_SOAT))) {
        return { status: 200, body: { ok: true, yaqindaEslatilgan: true } };
      }
      const yetdi = await shaxsiy(new Api(config.botToken), egasi, uydoshTurtkiMatni(men.ism), {
        reply_markup: uydoshKeyboard(config.uydoshUrl, "📝 Savollarimga javob berish"),
      });
      if (!yetdi) await turtkiniQaytar(egasi.id);
      return { status: 200, body: { ok: true, yetdi } };
    }

    case "tilakOsish": {
      const egasi = await odamOl(b.id);
      if (!egasi) return xato(404, "Bunday uydosh topilmadi");
      if (egasi.id === men.id) return xato(400, "O'z tablongga tilak osib bo'lmaydi 😄");
      const matn = matnOl(b.matn, TILAK_MAX);
      if (!matn) return xato(400, `Tilak 1–${TILAK_MAX} belgi bo'lsin`);
      const t = await tilakQoy(men.id, egasi.id, matn);
      // DM yetmasa ham tilak bazada — o'ynovchi bildirishnomaga bog'liq emas.
      if (t.ozgardi) {
        await shaxsiy(api, egasi, uydoshTilakMatni(men.ism, matn, !t.yangi), { reply_markup: tilakJavobKeyboard(t.id) });
      }
      return { status: 200, body: { ok: true } };
    }

    // Faqat MENING tablomdagi tilaklar — mazmuni boshqaga hech qachon chiqmaydi.
    case "tilaklarim":
      return { status: 200, body: await tilaklarim(men.id) };

    case "maktubYoz": {
      const kimga = await odamOl(b.kimga);
      if (!kimga) return xato(404, "Bunday uydosh topilmadi");
      const matn = matnOl(b.matn, MAKTUB_MAX);
      if (!matn) return xato(400, `Maktub 1–${MAKTUB_MAX} belgi bo'lsin`);
      if (maktubOchiqmi()) return xato(409, "Quti allaqachon ochilgan — endi maktub yozib bo'lmaydi");
      const r = await maktubYoz(men.id, kimga.id, matn, b.imzosiz === true);
      if (r.yangi) await shaxsiy(api, kimga, uydoshMaktubTushdiMatni());
      return { status: 200, body: { ok: true } };
    }

    case "maktubOchir": {
      const kimga = await odamOl(b.kimga);
      if (!kimga) return xato(404, "Bunday uydosh topilmadi");
      if (maktubOchiqmi()) return xato(409, "Quti allaqachon ochilgan");
      await maktubOchir(men.id, kimga.id);
      return { status: 200, body: { ok: true } };
    }

    case "maktublarim": {
      const ochiq = maktubOchiqmi();
      const yuborgan = await yuborganMaktublar(men.id);
      // Ochilishdan oldin: faqat son va ishoralar (ism ham, matn ham yo'q).
      let kelgan: unknown;
      if (ochiq) {
        kelgan = await kelganMaktublar(men.id);
      } else {
        const ishoralar = await kelganMaktubIshoralari(men.id);
        kelgan = { soni: ishoralar.length, ishoralar: ishoralarRoyxati(ishoralar) };
      }
      return { status: 200, body: { ochiq, ochilish: QUTI_OCHILISH, kelgan, yuborgan } };
    }

    case "rasmSaqla": {
      const turi = b.turi as RasmTuri;
      if (!RASM_TURLARI.includes(turi)) return xato(400, "Noma'lum rasm turi");
      const r = rasmniOqi(b.rasm);
      if (!r.ok) return xato(400, r.xato);
      if ((await bugungiRasmlarSoni(men.id)) >= RASM_KUNLIK_LIMIT) {
        return xato(429, `Bugun ${RASM_KUNLIK_LIMIT} ta rasm saqlandi — ertaga qayta urinib ko'ring`);
      }
      const id = await rasmSaqla(men.id, turi, r.mime, r.bayt);
      return { status: 200, body: { url: rasmManzili(id) } };
    }

    case "guruhgaJoyla": {
      const id = rasmIdsiniOl(b.rasm);
      const rasm = id ? await rasmOl(id) : null;
      // Faqat o'zining rasmi — boshqaning rasmini guruhga chiqarib bo'lmasin.
      if (!rasm || rasm.user_id !== men.id) return xato(404, "Rasm topilmadi");
      const chat = await guruhId();
      if (!chat) return xato(409, "Uy guruhi hali botga ulanmagan");
      if (!(await guruhgaJoylashniEgalla(men.id, GURUHGA_ORALIQ_SOAT))) {
        return xato(429, `Guruhga ${GURUHGA_ORALIQ_SOAT} soatda bir martagina joylash mumkin`);
      }
      try {
        const nom = await botNomi(api);
        await api.sendPhoto(chat, new InputFile(rasm.bayt, rasm.mime === "image/png" ? "tablo.png" : "tablo.jpg"), {
          caption: uydoshTabloGuruhIzohi(men.ism),
          parse_mode: "HTML",
          ...(nom ? { reply_markup: deepLinkTugmasi(deepLinkOl(nom, men.id), "🎯 O'ynash") } : {}),
        });
      } catch (e) {
        console.error("[uydosh] guruhga joylanmadi:", e instanceof Error ? e.message : e);
        await guruhgaJoylashniQaytar(men.id);
        return xato(502, "Rasmni guruhga yuborib bo'lmadi, birozdan keyin qayta urinib ko'ring");
      }
      return { status: 200, body: { ok: true } };
    }

    case "tabriknoma": {
      const kimga = await odamOl(b.kimga);
      if (!kimga) return xato(404, "Bunday uydosh topilmadi");
      if (kimga.id === men.id) return xato(400, "O'zingga tabriknoma yubormaysan 😄");
      const matn = matnOl(b.matn ?? "", TABRIKNOMA_MATN_MAX, true);
      if (matn === null) return xato(400, `Matn ${TABRIKNOMA_MATN_MAX} belgidan oshmasin`);
      const id = rasmIdsiniOl(b.rasm);
      const rasm = id ? await rasmOl(id) : null;
      if (!id || !rasm || rasm.user_id !== men.id) return xato(404, "Rasm topilmadi");
      if ((await bugungiTabriknomalarSoni(men.id)) >= TABRIKNOMA_KUNLIK_LIMIT) {
        return xato(429, `Bugun ${TABRIKNOMA_KUNLIK_LIMIT} ta tabriknoma yubordingiz — ertaga davom eting`);
      }
      const tid = await tabriknomaYoz(men.id, kimga.id, id, matn);
      let yetdi = false;
      if (kimga.telegram_id) {
        try {
          await api.sendPhoto(Number(kimga.telegram_id), new InputFile(rasm.bayt, rasm.mime === "image/png" ? "tabriknoma.png" : "tabriknoma.jpg"), {
            caption: uydoshTabriknomaIzohi(men.ism, matn),
            parse_mode: "HTML",
            reply_markup: uydoshKeyboard(config.uydoshUrl, "🧍 Uydoshlarni ochish"),
          });
          yetdi = true;
          await tabriknomaYetdi(tid);
        } catch (e) {
          console.error(`[uydosh] tabriknoma yetmadi (id=${kimga.id}):`, e instanceof Error ? e.message : e);
        }
      }
      return { status: 200, body: { ok: true, yetdi } };
    }

    case "chiroqYoq": {
      const xona = await odamXonasi(men.id);
      const yangi = await chiroqYoq(men.id, xona?.id ?? null, bugungiSana());
      return { status: 200, body: { ok: true, yangi, xonalar: xonalarTartibi(await xonalarXomaki()) } };
    }

    case "guruhOyini": {
      const n = await oyinniBoshlash(api, men);
      if (n.ok) return { status: 200, body: { ok: true } };
      return xato(n.sabab === "yuborilmadi" ? 502 : 409, oyinSababMatni(n.sabab));
    }

    case "yilYakuni": {
      if (!yilYakuniOchiqmi()) return { status: 200, body: { ochiq: false, ochilish: YIL_YAKUNI_OCHILISH } };
      return { status: 200, body: { ochiq: true, slaydlar: yilSlaydlari(await yilKirishi(men.id, men.ism)) } };
    }

    case "umumiy": {
      const [odamlar, ovozlar, mening] = await Promise.all([uydoshlar(men.id), umumiyOvozlar(), meningOvozlarim(men.id)]);
      return {
        status: 200,
        body: { savollar: UMUMIY_SAVOLLAR.map((s) => umumiySavolKorinishi(s, ovozlar, odamlar, mening[s.kod] ?? null)) },
      };
    }

    case "umumiyOvoz": {
      const savol = typeof b.kod === "string" ? umumiySavolOl(b.kod) : undefined;
      const kimga = await odamOl(b.kimga);
      if (!savol) return xato(400, "Bunday savol yo'q");
      if (!kimga) return xato(404, "Bunday uydosh topilmadi");
      if (kimga.id === men.id) return xato(400, "O'zingga ovoz bera olmaysan 😄");
      await umumiyOvozBer(savol.kod, men.id, kimga.id);
      const [odamlar, ovozlar] = await Promise.all([uydoshlar(men.id), umumiyOvozlar()]);
      const k = umumiySavolKorinishi(savol, ovozlar, odamlar, kimga.id);
      return { status: 200, body: { ok: true, natija: k.natija, jamiOvoz: k.jamiOvoz, menOvozim: kimga.id } };
    }

    case "mafiyaYarat": {
      const n = await mafiyaYaratish(api, men, b.vaqt, b.izoh);
      return n.ok ? { status: 200, body: { ok: true, id: n.id } } : xato(n.status, n.xato);
    }

    case "mafiya": {
      const tadbirlar = await Promise.all(
        (await bugungiMafiyalar()).map(async (t) => {
          const q = await mafiyaQatnashchilari(t.id);
          return {
            id: t.id,
            vaqt: t.vaqt.toISOString(),
            soat: new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Tashkent" }).format(t.vaqt),
            izoh: t.izoh,
            egasi: { id: t.egasi_id, ism: t.egasi_ism },
            // Rollar bu yerda YO'Q — faqat har o'yinchining o'z DM'ida.
            qatnashchilar: q.map((x) => ({ id: x.id, ism: x.ism, korinish: x.korinish })),
            menQoshildimmi: q.some((x) => x.id === men.id),
            menEgasimi: t.egasi_id === men.id,
            rollarTarqatildi: t.rollar_tarqatildi !== null,
          };
        }),
      );
      return { status: 200, body: { tadbirlar, tadbir: tadbirlar[0] ?? null } };
    }

    case "mafiyaQoshil": {
      if (typeof b.id !== "number" || !Number.isInteger(b.id) || typeof b.ha !== "boolean") return xato(400, "Noto'g'ri so'rov");
      const n = await mafiyaQoshilish(api, b.id, men, b.ha);
      return n.ok ? { status: 200, body: { ok: true, soni: n.soni } } : xato(n.status, n.xato);
    }

    case "mafiyaRollar": {
      if (typeof b.id !== "number" || !Number.isInteger(b.id)) return xato(400, "Noto'g'ri so'rov");
      const n = await mafiyaRollariniTarqat(api, b.id, men);
      return n.ok
        ? { status: 200, body: { ok: true, yetdi: n.yetdi, jami: n.jami, yetmaganlar: n.yetmaganlar } }
        : xato(n.status, n.xato);
    }

    // ♟ Shaxmat turniri: tablo, boshlash (hamma faol uy a'zosi o'zi qatnashadi), natija kiritish.
    // Natijani FAQAT tashkilotchi kiritadi — guruhdagi tugmalar bilan bir xil funksiya (`turnirNatija`).
    case "shaxmat": {
      const t = await oxirgiTurnir();
      if (!t) return { status: 200, body: { turnir: null } };
      const [q, p] = await Promise.all([turnirQatnashchilari(t.id), barchaPartiyalar(t.id)]);
      const ismi = (id: number | null) => (id === null ? null : (q.find((x) => x.id === id)?.ism ?? null));
      return {
        status: 200,
        body: {
          turnir: {
            id: t.id,
            holat: t.holat,
            raund: t.raund,
            egasi: { id: t.egasi_id, ism: t.egasi_ism },
            golib: t.golib_id !== null ? { id: t.golib_id, ism: ismi(t.golib_id) ?? "?" } : null,
            sovga: t.sovga,
            qatnashchilar: q.map((x) => ({ id: x.id, ism: x.ism })),
            raundlar: raundlarniGuruhla(p).map((r) => ({
              raund: r.raund,
              nomi: r.nomi,
              // Natija faqat joriy raundda kiritiladi/o'zgartiriladi (keyingisi tashlangach o'tmish o'zgarmaydi).
              joriy: r.raund === t.raund && t.holat === "ketmoqda",
              partiyalar: r.partiyalar.map((x) => ({
                id: x.id,
                oq: { id: x.oq_id, ism: x.oq_ism },
                qora: x.qora_id !== null ? { id: x.qora_id, ism: x.qora_ism ?? "?" } : null,
                golibId: x.golib_id,
              })),
            })),
            menEgasimi: t.egasi_id === men.id,
          },
        },
      };
    }

    case "shaxmatOch": {
      if (b.sovga !== undefined && b.sovga !== null && (typeof b.sovga !== "string" || b.sovga.length > 500)) {
        return xato(400, "Noto'g'ri so'rov");
      }
      const n = await turnirBoshlash(api, men, sovganiTozala(typeof b.sovga === "string" ? b.sovga : null));
      return n.ok ? { status: 200, body: { ok: true, id: n.id } } : xato(n.status, n.xato);
    }

    // Eski (yozilish bosqichli) turnir uchun qur'a.
    case "shaxmatQura": {
      if (typeof b.id !== "number" || !Number.isInteger(b.id)) return xato(400, "Noto'g'ri so'rov");
      const n = await turnirQura(api, b.id, men);
      return n.ok ? { status: 200, body: { ok: true } } : xato(n.status, n.xato);
    }

    case "shaxmatNatija": {
      if (
        typeof b.pid !== "number" || !Number.isInteger(b.pid) ||
        typeof b.golibId !== "number" || !Number.isInteger(b.golibId)
      ) return xato(400, "Noto'g'ri so'rov");
      const n = await turnirNatija(api, men, b.pid, b.golibId);
      return n.ok ? { status: 200, body: { ok: true } } : xato(n.status, n.xato);
    }

    case "shaxmatSovga": {
      if (
        typeof b.id !== "number" || !Number.isInteger(b.id) ||
        (b.matn !== null && typeof b.matn !== "string") || (typeof b.matn === "string" && b.matn.length > 500)
      ) return xato(400, "Noto'g'ri so'rov");
      const n = await turnirSovgaQoy(api, b.id, men, b.matn);
      return n.ok ? { status: 200, body: { ok: true, sovga: n.sovga } } : xato(n.status, n.xato);
    }

    default:
      return xato(400, "Noma'lum amal");
  }
}

/**
 * Test tugaganda egasiga DM. Xato bo'lsa ham javob qaytaveradi — o'ynovchi
 * o'z natijasini ko'rishi bildirishnomaga bog'liq bo'lmasin.
 */
async function egasigaXabar(egasi: User, men: User, togri: number, jami: number): Promise<void> {
  try {
    const orin = tabloTartibi(await tablo(egasi.id)).findIndex((q) => q.id === men.id) + 1;
    await shaxsiy(new Api(config.botToken), egasi, uydoshTopshirdiMatni(men.ism, togri, jami, orin), {
      reply_markup: uydoshKeyboard(config.uydoshUrl, "🧍 Tablomni ko'rish", egasi.id),
    });
  } catch (e) {
    console.error("[uydosh] egasiga xabar:", e instanceof Error ? e.message : e);
  }
}

/**
 * GET /api/uydosh?rasm=<uuid> — autentifikatsiyasiz: Telegram story serverlari
 * rasmni o'zi yuklab oladi. Himoya — uuid topib bo'lmasligi (`gen_random_uuid`).
 * Rasm o'zgarmaydi (id = mazmun), shuning uchun uzoq kesh.
 */
async function rasmniBer(req: VercelRequest, res: VercelResponse) {
  const id = rasmIdsiniOl(typeof req.query.rasm === "string" ? req.query.rasm : "");
  const r = id ? await rasmOl(id) : null;
  if (!r) return res.status(404).json({ xato: "Rasm topilmadi" });
  res.setHeader("Content-Type", r.mime);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).send(r.bayt);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET" && req.query.rasm !== undefined) {
    try {
      return await rasmniBer(req, res);
    } catch (e) {
      console.error("[uydosh] rasm:", e instanceof Error ? `${e.name}: ${e.message}` : e);
      return res.status(500).json({ xato: "Serverda xato" });
    }
  }
  if (req.method !== "POST") return res.status(405).json({ xato: "faqat POST" });
  try {
    const men = await menKimman(req);
    if (!men) {
      return res.status(401).json({ xato: "Botda /start bosib ro'yxatdan o'ting, keyin qayta oching" });
    }
    const b = (typeof req.body === "object" && req.body ? req.body : {}) as Record<string, unknown>;
    const r = await amalniBajar(men, String(b.amal ?? ""), b);
    return res.status(r.status).json(r.body);
  } catch (e) {
    console.error("[uydosh]", e instanceof Error ? `${e.name}: ${e.message}` : e);
    return res.status(500).json({ xato: "Serverda xato, birozdan keyin qayta urinib ko'ring" });
  }
}
