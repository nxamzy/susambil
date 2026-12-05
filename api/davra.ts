import { waitUntil } from "@vercel/functions";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Api } from "grammy";
import { config } from "../src/config.js";
import { guruhId, kim } from "../src/bot/group.js";
import { mafiyaIlovaEloniniYubor } from "../src/bot/handlers/mafiya.js";
import { sanaQatori } from "../src/bot/text.js";
import { guruhSavoligaOvozBer, guruhSavoliniOl } from "../src/core/guruhSavoli.js";
import { initDataniTekshir } from "../src/core/initData.js";
import { mafiyaHolatiniOl, mafiyaIlovadaYozil } from "../src/core/mafiya.js";
import { yutuqlarniOl } from "../src/core/yutuqlar.js";

const botApi = new Api(config.botToken);

function sanaMatnimi(sana: unknown): sana is string {
  return typeof sana === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sana);
}

function sanaYozuviBilan<T extends { sana: string }>(holat: T) {
  return { ...holat, sanaYozuvi: sanaQatori(holat.sana) };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ xato: "Faqat POST so‘rovi qabul qilinadi." });

  try {
    const imzo = req.headers["x-init-data"];
    const tg = initDataniTekshir(typeof imzo === "string" ? imzo : "", config.botToken, Math.floor(Date.now() / 1000));
    const men = tg ? await kim(tg.id) : null;
    if (!men) {
      return res.status(401).json({ xato: "Botda /start orqali ro‘yxatdan o‘ting va Mini Appni qayta oching." });
    }

    const { amal, sana, tanlov, yozilish } = (req.body ?? {}) as Record<string, unknown>;
    if (amal === "yutuqlar") {
      return res.status(200).json({ ism: men.ism, yutuqlar: await yutuqlarniOl(men.id) });
    }
    if (amal !== "savol" && amal !== "ovoz" && amal !== "mafiya" && amal !== "mafiyaAriza") {
      return res.status(400).json({ xato: "Noma’lum amal." });
    }

    const chatId = await guruhId();
    if (!chatId) return res.status(409).json({ xato: "Admin hali uy guruhini botga ulamagan." });

    switch (amal) {
      case "savol":
        return res.status(200).json(sanaYozuviBilan(await guruhSavoliniOl(chatId, men.id)));
      case "ovoz": {
        if (!sanaMatnimi(sana) || (tanlov !== null && (typeof tanlov !== "number" || !Number.isSafeInteger(tanlov)))) {
          return res.status(400).json({ xato: "Savol uchun bitta variantni tanlang." });
        }
        const natija = await guruhSavoligaOvozBer(chatId, men.id, sana, tanlov);
        if (!natija) return res.status(409).json({ xato: "Savol yoki variant yangilangan. Qayta ochib ko‘ring." });
        return res.status(200).json(sanaYozuviBilan(natija));
      }
      case "mafiya":
        return res.status(200).json(sanaYozuviBilan(await mafiyaHolatiniOl(chatId, men.id)));
      case "mafiyaAriza": {
        if (!sanaMatnimi(sana) || typeof yozilish !== "boolean") {
          return res.status(400).json({ xato: "Mafiya arizasi ma’lumotlari xato." });
        }
        const holat = await mafiyaIlovadaYozil(chatId, men.id, sana, yozilish);
        if (!holat) return res.status(409).json({ xato: "Bu Mafiya ro‘yxati yopilgan. Bugungi ro‘yxatni qayta oching." });

        if (yozilish) {
          // Ariza allaqachon saqlangan. Guruh e'loni API javobini kutdirmaydi.
          waitUntil(mafiyaIlovaEloniniYubor(botApi, chatId).catch((e: unknown) => {
            console.error("[davra] mafiya e’loni:", e instanceof Error ? e.message : e);
          }));
        }
        return res.status(200).json(sanaYozuviBilan(holat));
      }
    }
  } catch (e) {
    console.error("[davra]", e instanceof Error ? e.message : e);
    return res.status(500).json({ xato: "Serverda xato yuz berdi. Birozdan keyin qayta urinib ko‘ring." });
  }
}
