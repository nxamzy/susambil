/**
 * "Kim ko'proq?" — uy bo'yicha ovoz berish. SOF qism: savollar, ovozlarni
 * sanash, unvon egalari. Bazaga murojaat yo'q (SQL — `uydoshUmumiyBaza.ts`).
 *
 * Bu REYTING EMAS: hazil unvonlar ("🚽 Hojatxona qiroli"), hech narsaga
 * ta'sir qilmaydi va ovoz beruvchi hech qachon ko'rinmaydi.
 */

/**
 * `kod` YARATILGACH O'ZGARMAYDI — u `uydosh_umumiy_ovozlar.savol_kod` va
 * (yutuqlarda) "hamma savolga ovoz berdi" hisobining kaliti. Matn va
 * unvonni tahrirlash mumkin.
 */
export type UmumiySavol = { kod: string; matn: string; unvon: string };

export const UMUMIY_SAVOLLAR: UmumiySavol[] = [
  { kod: "hojatxona", matn: "Kim hojatxonada hammadan ko'p qoladi?", unvon: "🚽 Hojatxona qiroli" },
  { kod: "uyqu", matn: "Kim hammadan ko'p uxlaydi?", unvon: "😴 Uyqu chempioni" },
  { kod: "chekish", matn: "Kim hammadan ko'p chekadi?", unvon: "🚬 Tutun ustasi" },
  { kod: "oshpaz", matn: "Kim uyda hammadan ko'p ovqat qiladi?", unvon: "👨‍🍳 Uy oshpazi" },
  { kod: "araz", matn: "Kim hammadan tez arazlaydi?", unvon: "😤 Arazchi" },
  { kod: "kasal", matn: "Kim hammadan ko'p kasal bo'lib oladi?", unvon: "🤒 Doimiy bemor" },
  { kod: "ishchan", matn: "Kim hammadan ko'p ish qiladi?", unvon: "💼 Ishchan" },
  { kod: "faol", matn: "Kim doim kvartira ishiga faol?", unvon: "🧹 Uy qahramoni" },
  { kod: "telefon", matn: "Kim telefondan hech ajralmaydi?", unvon: "📱 Telefon qulog'i" },
  { kod: "kech", matn: "Kim hammadan kech qaytadi?", unvon: "🦉 Tungi qush" },
  { kod: "yeydi", matn: "Kim hammadan ko'p yeydi?", unvon: "🍔 Ishtahasi ochiq" },
  { kod: "hazil", matn: "Kim uyning hazilkashi?", unvon: "🤡 Uy hazilkashi" },
];

export function umumiySavolOl(kod: string): UmumiySavol | undefined {
  return UMUMIY_SAVOLLAR.find((s) => s.kod === kod);
}

/** Unvon berish uchun eng kamida shuncha ovoz kerak — bitta ovoz "tanlov" emas, tasodif. */
export const UNVON_MIN_OVOZ = 2;

/** Ko'rsatiladigan eng yuqori o'rinlar soni. */
export const NATIJA_TOP = 3;

export type OvozSoni = { id: number; ovoz: number };

/**
 * Ovozlar (har biri — `kimga` id) → kamayish tartibida; teng bo'lsa id
 * kichigi tepada (barqaror: sahifa yangilanganda o'rinlar sakramasin).
 */
export function ovozlarniSana(kimgalar: readonly number[]): OvozSoni[] {
  const m = new Map<number, number>();
  for (const k of kimgalar) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()]
    .map(([id, ovoz]) => ({ id, ovoz }))
    .sort((a, b) => b.ovoz - a.ovoz || a.id - b.id);
}

export function engYuqorilar(sanalgan: readonly OvozSoni[], n = NATIJA_TOP): OvozSoni[] {
  return sanalgan.slice(0, n);
}

/**
 * Birinchi o'rin egalari. Birinchi o'rindagi ovoz `UNVON_MIN_OVOZ` dan kam
 * bo'lsa — hech kim (bo'sh). Teng bo'lganlarning HAMMASI egasi: bir kishini
 * ixtiyoriy tanlash adolatsiz bo'lardi.
 */
export function yetakchilar(sanalgan: readonly OvozSoni[]): number[] {
  const bosh = sanalgan[0];
  if (!bosh || bosh.ovoz < UNVON_MIN_OVOZ) return [];
  return sanalgan.filter((x) => x.ovoz === bosh.ovoz).map((x) => x.id);
}

/**
 * Hamma ovozlardan har odamning unvonlari. Tartib — `UMUMIY_SAVOLLAR`
 * tartibida (barqaror, profilda sakramasin).
 */
export function unvonlarniHisobla(
  ovozlar: readonly { savolKod: string; kimgaId: number }[],
): Map<number, string[]> {
  const natija = new Map<number, string[]>();
  for (const s of UMUMIY_SAVOLLAR) {
    const kimgalar = ovozlar.filter((o) => o.savolKod === s.kod).map((o) => o.kimgaId);
    for (const id of yetakchilar(ovozlarniSana(kimgalar))) {
      natija.set(id, [...(natija.get(id) ?? []), s.unvon]);
    }
  }
  return natija;
}
