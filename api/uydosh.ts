import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Api } from "grammy";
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
import { shaxsiy } from "../src/bot/group.js";
import { uydoshKeyboard } from "../src/bot/keyboards.js";
import { uydoshTopshirdiMatni, uydoshTurtkiMatni } from "../src/bot/text.js";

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

async function amalniBajar(men: User, amal: string, b: Record<string, unknown>): Promise<Javob> {
  switch (amal) {
    case "holat": {
      const [odamlar, ochilgan] = await Promise.all([uydoshlar(men.id), ochilganSoni(men.id)]);
      return {
        status: 200,
        body: {
          men: { id: men.id, ism: men.ism, ochilgan },
          odamlar: odamlar.map((o) => ({ ...o, daraja: daraja(o.topshirganlar).nom })),
          katalog: KATALOG,
          darajalar: DARAJALAR,
          savollarSoni: SAVOLLAR.length,
        },
      };
    }

    case "profil": {
      const egasi = await odamOl(b.id);
      if (!egasi) return xato(404, "Bunday uydosh topilmadi");
      const [odamlar, qatorlar, urinish] = await Promise.all([
        uydoshlar(men.id),
        tablo(egasi.id),
        egasi.id === men.id ? Promise.resolve(null) : urinishniOl(egasi.id, men.id),
      ]);
      const odam = odamlar.find((o) => o.id === egasi.id);
      if (!odam) return xato(404, "Bunday uydosh topilmadi");
      const tartib = tabloTartibi(qatorlar).map((q, i) => ({ ...q, orin: i + 1 }));
      const d = daraja(odam.topshirganlar);
      return {
        status: 200,
        body: {
          odam: { ...odam, daraja: d.nom, keyingiDaraja: d.keyingi },
          tablo: tartib,
          menmi: egasi.id === men.id,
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
      const t = korinishniTekshir(b.korinish, await ochilganSoni(men.id));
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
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
