/**
 * "🏅 Yutuqlar" — Uydoshlar o'yinidagi nishonlar. SOF funksiya: sonlardan
 * hisoblanadi, jadval yo'q (har o'qishda qayta hisoblanadi — "agregat ustun
 * saqlanmaydi" qoidasi). SQL — `uydoshYutuqBaza.ts`.
 *
 * Eski `core/yutuqlar.ts` (Davra bo'limi, uy ishlari bo'yicha) dan ALOHIDA:
 * bu yerdagilar faqat Uydoshlar o'yiniga tegishli.
 */

export type YutuqHisobi = {
  /** Men boshqalar haqida oxirigacha topshirgan testlar soni */
  testlar: number;
  /** Shulardan nechta BOSHQA-BOSHQA uydosh haqida (har biri bir marta, shuning uchun = testlar) */
  tanishlar: number;
  /** Faol uydoshlar soni (o'zimdan tashqari) */
  uydoshlar: number;
  /** Boshqa birovdan 10/10 olganim (to'liq to'g'ri) */
  mukammal: number;
  /** Men haqimda test topshirganlar soni */
  meniOynaganlar: number;
  tilaklar: number;
  maktublar: number;
  /** Chiroq yoqilgan turli kunlar */
  chiroqKunlari: number;
  mafiyaKechalari: number;
  /** Men ovoz bergan "Kim ko'proq?" savollari */
  ovozlar: number;
  /** "Kim ko'proq?" savollarining umumiy soni */
  umumiySavollar: number;
  korinishSaqlangan: boolean;
  tabriknomalar: number;
};

export type Yutuq = {
  kod: string;
  emoji: string;
  nom: string;
  izoh: string;
  olindi: boolean;
  /** "3/5" — ko'rsatish uchun; maqsaddan oshib ketmaydi */
  progress: string;
};

type Tavsif = {
  kod: string;
  emoji: string;
  nom: string;
  izoh: string;
  /** hozirgi / kerakli */
  qiymat: (h: YutuqHisobi) => [number, number];
};

const bor = (b: boolean): [number, number] => [b ? 1 : 0, 1];

/** `kod` o'zgarmaydi. Tartib — ko'rsatish tartibi (oson birinchi). */
const TAVSIF: Tavsif[] = [
  { kod: "birinchi_qadam", emoji: "👣", nom: "Birinchi qadam", izoh: "Birorta uydosh haqida test topshir", qiymat: (h) => [h.testlar, 1] },
  { kod: "bezakchi", emoji: "🎨", nom: "Bezakchi", izoh: "Personajingni bezab saqla", qiymat: (h) => bor(h.korinishSaqlangan) },
  { kod: "pochtachi", emoji: "📮", nom: "Pochtachi", izoh: "Yangi yil qutisiga maktub yoz", qiymat: (h) => [h.maktublar, 1] },
  { kod: "josus", emoji: "🕵️", nom: "Josus", izoh: "5 ta uydosh haqida test topshir", qiymat: (h) => [h.testlar, 5] },
  { kod: "tilakchi", emoji: "💌", nom: "Tilakchi", izoh: "3 ta tablo'ga tilak os", qiymat: (h) => [h.tilaklar, 3] },
  { kod: "mashhur", emoji: "🌟", nom: "Mashhur", izoh: "Sen haqingda 5 kishi test topshirsin", qiymat: (h) => [h.meniOynaganlar, 5] },
  { kod: "chiroqchi", emoji: "💡", nom: "Chiroqchi", izoh: "7 xil kuni chiroq yoq", qiymat: (h) => [h.chiroqKunlari, 7] },
  { kod: "saylovchi", emoji: "🗳", nom: "Saylovchi", izoh: "\"Kim ko'proq?\" ning hamma savoliga ovoz ber", qiymat: (h) => [h.ovozlar, h.umumiySavollar] },
  { kod: "mafiyachi", emoji: "🎭", nom: "Mafiyachi", izoh: "3 ta Mafiya kechasiga qo'shil", qiymat: (h) => [h.mafiyaKechalari, 3] },
  { kod: "qorbobo", emoji: "🎅", nom: "Qorbobo", izoh: "3 ta tabriknoma yubor", qiymat: (h) => [h.tabriknomalar, 3] },
  { kod: "hammani_bilaman", emoji: "🧠", nom: "Hammani bilaman", izoh: "Uydagi har bir odam haqida test topshir", qiymat: (h) => [h.tanishlar, Math.max(1, h.uydoshlar)] },
  { kod: "afsona", emoji: "👑", nom: "Afsona", izoh: "Birovdan 10/10 ol", qiymat: (h) => [h.mukammal, 1] },
];

export const YUTUQ_KODLARI = TAVSIF.map((t) => t.kod);

export function yutuqlarniHisobla(h: YutuqHisobi): Yutuq[] {
  return TAVSIF.map((t) => {
    const [bor, kerak] = t.qiymat(h);
    const joriy = Math.min(Math.max(0, bor), kerak);
    return {
      kod: t.kod,
      emoji: t.emoji,
      nom: t.nom,
      izoh: t.izoh,
      // Uydoshlar soni 0 bo'lsa "hammani bilaman" ni bekorga ochmaymiz.
      olindi: joriy >= kerak && !(t.kod === "hammani_bilaman" && h.uydoshlar === 0),
      progress: `${joriy}/${kerak}`,
    };
  });
}
