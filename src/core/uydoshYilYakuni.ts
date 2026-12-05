/**
 * "Yil yakuni" — shaxsiy "2026 wrapped". SOF: tayyor sonlardan 5–8 ta slayd
 * yasaydi. Faqat BAZADA ALLAQACHON BOR 2026 ma'lumotlaridan (faollik, musor,
 * navbat topshiriqlari, Uydoshlar) — yangi hech narsa yozilmaydi.
 * PUL SUMMALARI HECH QACHON kirmaydi (faqat harakatlar soni, to'lov
 * harakati ham alohida ko'rsatilmaydi).
 */
import { xeshTanla } from "./uydosh.js";

export type YilKirish = {
  ism: string;
  /** `faollik.tur` → 2026-yildagi qatorlar soni */
  faollik: Record<string, number>;
  /** Kunlik musor navbatida "✅ Tashladim" bosilgan marta (2026) */
  musorBajarilgan: number;
  /** Yakuniy topshirilgan navbatlar (2026, bekor qilinmagan) */
  navbatTopshirgan: number;
  /** Men haqimda oxirigacha test topshirganlar */
  meniOynaganlar: number;
  /** Mening o'zim topshirgan testlarim */
  menOynaganlar: number;
  /** Meni eng yaxshi biladigan odam (men haqimdagi eng yuqori natija) */
  meniBiladi: { ism: string; togri: number; jami: number } | null;
  /** Men eng yaxshi biladigan odam */
  menBilaman: { ism: string; togri: number; jami: number } | null;
  tilaklar: number;
  maktublar: number;
};

export type Slayd = { emoji: string; sarlavha: string; raqam: number; izoh: string };

/** To'lov harakati hazil/ro'yxatga kirmaydi — summa bilan aralashib ketmasin. */
const KORSATILMAYDIGAN = new Set(["tolov"]);

const FAOLLIK_NOMI: Record<string, string> = {
  navbat: "navbat topshirish",
  tasdiq: "tasdiqlash",
  vazifa: "vazifa tugatish",
  narsa: "tugagan narsani belgilash",
  narsa_qosh: "ro'yxatga narsa qo'shish",
  shikoyat: "shikoyat yozish",
  signal: "\"Musor to'ldi\" deb xabar berish",
  musor: "musor tashlash",
};

/** Eng ko'p qilingan harakat (to'lovsiz). Teng bo'lsa nom bo'yicha — barqaror. */
export function asosiyHarakat(faollik: Record<string, number>): { tur: string; soni: number } | null {
  let eng: { tur: string; soni: number } | null = null;
  for (const [tur, soni] of Object.entries(faollik).sort(([a], [b]) => a.localeCompare(b))) {
    if (KORSATILMAYDIGAN.has(tur) || soni <= 0) continue;
    if (!eng || soni > eng.soni) eng = { tur, soni };
  }
  return eng;
}

export function faollikJami(faollik: Record<string, number>): number {
  return Object.entries(faollik)
    .filter(([t]) => !KORSATILMAYDIGAN.has(t))
    .reduce((s, [, n]) => s + Math.max(0, n), 0);
}

export function yilSlaydlari(k: YilKirish): Slayd[] {
  const slaydlar: Slayd[] = [];
  const jami = faollikJami(k.faollik);

  slaydlar.push({
    emoji: "🧹",
    sarlavha: "Navbat",
    raqam: k.navbatTopshirgan,
    izoh:
      k.navbatTopshirgan === 0
        ? "Bu yil navbatni o'zing topshirmading. Xona do'stlaring seni sevadi, shekilli 😏"
        : k.navbatTopshirgan >= 10
          ? "marta navbat topshirding. Supurgi seni ismingdan taniydi 🧹"
          : "marta navbat topshirding. Uy toza — sen aybdor emassan 😎",
  });

  slaydlar.push({
    emoji: "🗑",
    sarlavha: "Musor",
    raqam: k.musorBajarilgan,
    izoh:
      k.musorBajarilgan === 0
        ? "Bu yil musorga navbating yetmadi yoki... boshqa gap 🤫"
        : k.musorBajarilgan >= 5
          ? "marta musor tashlading. Musorxona senga salom aytib turadi ♻️"
          : "marta musorni tashlading. Qutqaruvchi unvoni senga yaqinlashyapti 🦸",
  });

  const asosiy = asosiyHarakat(k.faollik);
  slaydlar.push({
    emoji: "📊",
    sarlavha: "Botdagi harakatlaring",
    raqam: jami,
    izoh: asosiy
      ? `ta harakat. Eng ko'pi — ${FAOLLIK_NOMI[asosiy.tur] ?? asosiy.tur} (${asosiy.soni} marta) 💪`
      : "ta harakat. Bot seni deyarli ko'rmadi — kelasi yil tanishamiz 👋",
  });

  slaydlar.push({
    emoji: "🧍",
    sarlavha: "Seni tekshirganlar",
    raqam: k.meniOynaganlar,
    izoh:
      k.meniOynaganlar === 0
        ? "Hech kim sen haqingda test topshirmadi. Sirli odamsan 🕵️ yoki savollaringga javob bermagansan"
        : k.meniOynaganlar >= 5
          ? "uydosh seni sinab ko'rdi. Mashhur bo'lib ketding 🌟"
          : "uydosh seni sinab ko'rdi. Hali sirlaring ko'p 🤫",
  });

  if (k.meniBiladi) {
    slaydlar.push({
      emoji: "💛",
      sarlavha: "Seni eng yaxshi biladi",
      raqam: k.meniBiladi.togri,
      izoh: `${k.meniBiladi.ism} — ${k.meniBiladi.togri}/${k.meniBiladi.jami}. Sirlaringni unga ishonib bo'ladi (yoki endi o'zgartirish kerak 😂)`,
    });
  }

  if (k.menBilaman) {
    slaydlar.push({
      emoji: "🔍",
      sarlavha: "Sen eng yaxshi bilgan odam",
      raqam: k.menBilaman.togri,
      izoh: `${k.menBilaman.ism} — ${k.menBilaman.togri}/${k.menBilaman.jami}. Josuslik qobiliyating zo'r 🕵️`,
    });
  }

  const xat = k.tilaklar + k.maktublar;
  if (xat > 0) {
    slaydlar.push({
      emoji: "💌",
      sarlavha: "Tilak va maktublar",
      raqam: xat,
      izoh: `ta (${k.tilaklar} tilak, ${k.maktublar} maktub) yozding. Uyning eng mehribon odami — sen ❤️`,
    });
  }

  const yakun = [
    "2026 ham o'tdi. Ertaga yana musor tashlash kerak 😅",
    "Yil tugadi, navbat esa tugamaydi 🧹",
    "Yangi yilda ham shu uyda — kim kimni bilishini yana tekshiramiz 🎉",
  ];
  slaydlar.push({
    emoji: "🎄",
    sarlavha: `${k.ism}, 2026 yakuni`,
    raqam: k.menOynaganlar,
    izoh: `ta uydosh haqida test topshirding. ${xeshTanla(yakun, k.ism + k.menOynaganlar)}`,
  });

  return slaydlar;
}
