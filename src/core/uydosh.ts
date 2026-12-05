/**
 * "🧍 Uydoshlar" — kim kimni qanchalik biladi. SOF qism: savollar, hazil
 * gaplar, personaj katalogi va qoidalar. Bazaga ham, grammY'ga ham
 * murojaat qilmaydi, shuning uchun `uydosh.test.ts` `.env`siz ishlaydi.
 * SQL qismi — `core/uydoshBaza.ts`, Mini App — `public/uydosh/`.
 *
 * Bu o'yin, NAVBAT HISOBI EMAS. Olib tashlangan ball/reyting tizimi bilan
 * hech qanday bog'liqligi yo'q: `faollik`ka yozmaydi, navbat yoki to'lovga
 * ta'sir qilmaydi. "Kim tepada?" — faqat bitta odamning tablosi ichidagi
 * "uni kim yaxshiroq biladi" tartibi.
 */

/**
 * Savollar. `kod` YARATILGACH O'ZGARMAYDI — u egasining javoblari
 * (`uydosh_profil.javoblar`) va muzlatilgan kalitning (`uydosh_urinishlar.kalit`)
 * JSONB kaliti. Matn va variantlarni tahrirlash mumkin, lekin variantlar
 * TARTIBINI almashtirmang: javob variant INDEKSI bilan saqlanadi.
 *
 * `u` — boshqalar ko'radigan matn (`{ism}` o'rniga egasining ismi),
 * `men` — egasi o'zi javob berayotganda.
 */
export type Savol = {
  kod: string;
  u: string;
  men: string;
  variantlar: string[];
  /** Topa olmaganda shu savolga xos hazil — umumiylari bilan aralashib chiqadi */
  xato?: string[];
  togri?: string[];
};

export const SAVOLLAR: Savol[] = [
  {
    kod: "turish",
    u: "{ism} ertalab odatda nechada turadi?",
    men: "Ertalab odatda nechada turasan?",
    variantlar: ["7:00 dan oldin 🐓", "7:00–9:00 ☀️", "9:00–11:00 🥱", "Tushlikka yaqin 😴"],
    xato: [
      "Adashding! 😂 {ism} aslida {togri} — sen uni boshqa odam bilan adashtirding",
      "{ism}ning budilnigi senga ishonmaydi 😂 To'g'risi: {togri}",
    ],
    togri: ["Topding! Demak ertalab uni ko'rib turasan 👀"],
  },
  {
    kod: "uxlash",
    u: "{ism} kechasi nechada uxlaydi?",
    men: "Kechasi nechada uxlaysan?",
    variantlar: ["23:00 gacha 🌙", "23:00–01:00 🌛", "01:00–03:00 🦉", "03:00 dan keyin 🧛"],
    xato: [
      "Ha-ha! 😂 {ism} {togri} — sen u paytda allaqachon uxlab yotgan bo'lsang kerak",
      "Yo'q-yo'q 🙈 To'g'risi: {togri}. Kechasi kim chiroqni o'chirmayotganini endi bilding",
    ],
  },
  {
    kod: "pul",
    u: "{ism} pulga qanday qaraydi?",
    men: "Pulga qanday qaraysan?",
    variantlar: ["Tejaydi 💰", "Darrov sarflaydi 💸", "Hammaga qarz beradi 🤝", "Doim qarz so'raydi 🙏"],
    xato: [
      "Adashding 😂 {ism} aslida: {togri}",
      "Hamyonini bilmas ekansan 🤭 To'g'risi: {togri}",
    ],
    togri: ["Topding! Hamyonini yaxshi bilasan-a 😏"],
  },
  {
    kod: "uyga",
    u: "{ism} uyga kelib birinchi nima qiladi?",
    men: "Uyga kelib birinchi nima qilasan?",
    variantlar: ["Ovqat qidiradi 🍽", "Telefonga sho'ng'iydi 📱", "Darrov yotadi 🛏", "Dush qabul qiladi 🚿"],
    xato: ["Yo'q 😂 {ism} uyga kirib: {togri}. Eshikdan kuzatib tur keyingi safar"],
  },
  {
    kod: "musor",
    u: "Musor navbati {ism}ga kelsa…",
    men: "Musor navbati senga kelsa…",
    variantlar: ["Darrov tashlaydi ⚡", "Eslatma kelguncha kutadi ⏰", "Oxirgi kuni tashlaydi 😅", "Birovga yalinadi 🙏"],
    xato: [
      "Voy 😂 To'g'risi: {togri}. Bot buni allaqachon bilardi 🤖",
      "Adashding! {ism} musor masalasida: {togri} 🗑",
    ],
    togri: ["Topding! Susambil ham shuni tasdiqlaydi 🤖✅"],
  },
  {
    kod: "sport",
    u: "{ism} sport bilan shug'ullanadimi?",
    men: "Sport bilan shug'ullanasanmi?",
    variantlar: ["Har kuni zalda 🏋️", "Uyda shug'ullanadi 🤸", "Ba'zida 🚶", "Faqat va'da beradi 😏", "Umuman yo'q 🛋"],
    xato: [
      "Ha-ha 😂 {ism}: {togri}. Muskullariga yaxshiroq qara",
      "Adashding 💪 To'g'risi: {togri}",
    ],
  },
  {
    kod: "damolish",
    u: "{ism} dam olish kunini qanday o'tkazadi?",
    men: "Dam olish kunini qanday o'tkazasan?",
    variantlar: ["Uyda uxlaydi 😴", "Do'stlar bilan ko'chada 🚶", "Qishlog'iga ketadi 🚌", "Ishlaydi yoki o'qiydi 📚"],
    xato: ["Yo'q 😂 {ism}ning dam olishi: {togri}. Shanba kuni uni qidirib ko'r"],
  },
  {
    kod: "ovqat",
    u: "{ism} ovqat pishira oladimi?",
    men: "Ovqat pishira olasanmi?",
    variantlar: ["Haqiqiy oshpaz 👨‍🍳", "Tuxum qovuradi xolos 🍳", "Faqat choy damlaydi 🫖", "Oshxonaga kirmaydi 🙅"],
    xato: [
      "Adashding 😂 {ism} oshxonada: {togri}",
      "Voy 🍳 To'g'risi: {togri}. Endi kimdan ovqat so'rashni bilding",
    ],
    togri: ["Topding! Demak uning ovqatini yegansan 😋"],
  },
  {
    kod: "ichimlik",
    u: "{ism} ko'proq nima ichadi?",
    men: "Ko'proq nima ichasan?",
    variantlar: ["Ko'k choy 🍵", "Qora choy 🫖", "Kofe ☕", "Energetik yoki gazli suv ⚡"],
    xato: ["Adashding 😂 {ism}ning piyolasida: {togri}"],
  },
  {
    kod: "orzu",
    u: "{ism}ning eng katta orzusi nima?",
    men: "Eng katta orzuing nima?",
    variantlar: ["Ko'p pul 💰", "Chet elga ketish ✈️", "Uylanish 💍", "O'z biznesi 🚀"],
    xato: [
      "Yo'q 😂 {ism}ning orzusi: {togri}. Bu sirni endi bilding 🤫",
      "Adashding! To'g'risi: {togri} ✨",
    ],
    togri: ["Topding! Sirini bilar ekansan 🤫"],
  },
];

const UMUMIY_XATO = [
  "Adashtiding! 😂 To'g'risi: {togri}",
  "Qayerdan olding buni? 🤣 To'g'risi: {togri}",
  "Voy-voy… {ism}ni umuman tanimas ekansan 😅 To'g'risi: {togri}",
  "Yaqin ham kelmading 😆 To'g'risi: {togri}",
  "{ism} buni eshitsa xafa bo'ladi 😂 To'g'risi: {togri}",
];

const UMUMIY_TOGRI = [
  "Topding! 😎",
  "Ana, bu do'st! 🤝",
  "Zo'r, {ism}ni yaxshi bilasan 👏",
  "Josusmisan? 🕵️ Topding!",
  "Aynan shunday! 🔥",
];

export const SAVOLLAR_SONI = SAVOLLAR.length;

export function savolOl(kod: string): Savol | undefined {
  return SAVOLLAR.find((s) => s.kod === kod);
}

/** `{ism}`/`{togri}` o'rinlarini to'ldiradi. Ism HTML emas, oddiy matn — Mini App `textContent` bilan chiqaradi. */
export function toldir(shablon: string, ism: string, togri = ""): string {
  return shablon.replaceAll("{ism}", ism).replaceAll("{togri}", togri);
}

/**
 * Deterministik tanlov (FNV-1a). `Math.random()` EMAS: bir xil javob
 * qayta so'ralsa (internet uzilib, tugma ikki marta bosilsa) bir xil hazil
 * chiqishi kerak — aks holda odam "nega boshqacha yozdi?" deb qoladi.
 */
export function xeshTanla<T>(royxat: readonly T[], urug: string): T {
  let h = 0x811c9dc5;
  for (let i = 0; i < urug.length; i++) {
    h ^= urug.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const t = royxat[h % royxat.length];
  if (t === undefined) throw new Error("bo'sh ro'yxat");
  return t;
}

/** Bitta savolga javobdan keyin chiqadigan hazil. */
export function hazilGap(savol: Savol, togrimi: boolean, ism: string, togriVariant: string, urug: string): string {
  const royxat = togrimi
    ? [...(savol.togri ?? []), ...UMUMIY_TOGRI]
    : [...(savol.xato ?? []), ...UMUMIY_XATO];
  return toldir(xeshTanla(royxat, urug), ism, togriVariant);
}

/** Test oxiridagi umumiy xulosa — `togri` ta to'g'ri javob, `jami` savoldan. */
export function natijaIzohi(togri: number, jami: number, ism: string): string {
  const ulush = jami > 0 ? togri / jami : 0;
  let s: string;
  if (ulush === 1) s = "Afsona! Sen {ism}ni o'zidan ham yaxshi bilasan 👑";
  else if (ulush >= 0.9) s = "Deyarli jigar! Bitta savol qoldi, xolos 💛";
  else if (ulush >= 0.7) s = "Zo'r! Sen {ism}ni yaxshi bilasan 🤝";
  else if (ulush >= 0.5) s = "Yomon emas, lekin {ism}ning hali sirlari ko'p 👀";
  else if (ulush >= 0.3) s = "Salom-alikdan nariga o'tmagansizlar 😅 Bir choy ichib gaplashib olinglar";
  else s = "Sen {ism} bilan bir uyda yashaysanmi o'zi? 😂";
  return toldir(s, ism);
}

/**
 * Daraja — egasi haqida NECHTA uydosh testni oxirigacha topshirgani.
 * Ball emas: kim necha to'g'ri topgani bu yerga ta'sir qilmaydi.
 */
export const DARAJALAR = [
  { min: 0, nom: "🌱 Notanish" },
  { min: 2, nom: "🙂 Tanish" },
  { min: 4, nom: "🤝 Do'st" },
  { min: 7, nom: "💛 Jigar" },
  { min: 10, nom: "👑 Afsona" },
] as const;

export function daraja(topshirganlar: number): { nom: string; keyingi: number | null } {
  let joriy: (typeof DARAJALAR)[number] = DARAJALAR[0];
  for (const d of DARAJALAR) if (topshirganlar >= d.min) joriy = d;
  const keyingi = DARAJALAR.find((d) => d.min > topshirganlar);
  return { nom: joriy.nom, keyingi: keyingi ? keyingi.min - topshirganlar : null };
}

/**
 * Tablo tartibi: ko'p topgan tepada; teng bo'lsa — kim OLDIN topshirgan.
 * "Birinchi kelgan" adolatli va barqaror: keyin kelgan odam tengini
 * pastga surib qo'ymaydi.
 */
export function tabloTartibi<T extends { togri: number; tugadi: string }>(qatorlar: T[]): T[] {
  return [...qatorlar].sort((a, b) => b.togri - a.togri || a.tugadi.localeCompare(b.tugadi));
}

/* ------------------------------------------------------------------------ */
/* Personaj katalogi                                                        */
/* ------------------------------------------------------------------------ */

/**
 * Variantni ochishning IKKI yo'li (qaysi biri bajarilsa ochiladi):
 *  - `qulf` — BOSHQALAR haqida nechta testni oxirigacha topshirgan (o'zi o'ynab ochadi);
 *  - `yokiDost` — O'ZI haqidagi testni nechta uydosh tugatgan ("do'stlarni chaqir"
 *    mexanikasi: odam o'ynamasa ham, uydoshlari uni o'ynasa narsa ochiladi).
 * Pul bilan ochilmaydi: maqsad hamma bir-birini o'ynashi. Rasm chizish (SVG)
 * Mini App'da (`public/uydosh/personaj.js`), bu yerda faqat qaysi id'lar MAVJUD
 * va qaysilari yopiq — server mijozga ishonmaydi, saqlashda shu katalog
 * bo'yicha tekshiradi.
 *
 * `id`lar ham `kod` kabi o'zgarmaydi — ular `uydosh_profil.korinish`da turadi.
 * Mavjud variantni qayta nomlamang va olib tashlamang; faqat qo'shing.
 */
export type Variant = { id: string; nom: string; qulf?: number; yokiDost?: number; rang?: string };

/** UI'dagi katta bo'lim: oddiy ekranda 4 ta tab, ichida kategoriyalar. */
export type Guruh = "yuz" | "soch" | "kiyim" | "narsa";

/**
 * Plitka qanday ko'rsatiladi: `rang` — rang kvadrati, `bosh` — faqat bosh,
 * `tana` — butun personaj, `xona` — xona mavzusi ko'rinishi.
 */
export type Oldindan = "rang" | "bosh" | "tana" | "xona";

export type Kategoriya = {
  kod: string;
  nom: string;
  /** Tab ustidagi emoji */
  belgi: string;
  guruh: Guruh;
  oldindan: Oldindan;
  variantlar: Variant[];
};

export const KATALOG: Kategoriya[] = [
  /* ---------------- yuz ---------------- */
  {
    kod: "teri", nom: "Teri", belgi: "🧑", guruh: "yuz", oldindan: "rang", variantlar: [
      { id: "och", nom: "Och", rang: "#f8d9c0" },
      { id: "sutdek", nom: "Sutdek", rang: "#fdebdd" },
      { id: "bugdoy", nom: "Bug'doyrang", rang: "#e8b48f" },
      { id: "qora_mag", nom: "Qoramag'iz", rang: "#c98d64" },
      { id: "toq", nom: "To'q", rang: "#8d5a3b" },
      { id: "shokolad", nom: "Shokolad", rang: "#6b4029" },
    ],
  },
  {
    kod: "koz", nom: "Ko'z", belgi: "👀", guruh: "yuz", oldindan: "bosh", variantlar: [
      { id: "oddiy", nom: "Oddiy" },
      { id: "kulgan", nom: "Kulgan" },
      { id: "uyquchi", nom: "Uyqusiragan" },
      { id: "jiddiy", nom: "Jiddiy" },
      { id: "kozmunchoq", nom: "Ko'z qisgan", qulf: 1, yokiDost: 2 },
      { id: "katta", nom: "Katta, yaltiroq" },
      { id: "yarim", nom: "Yarim yumuq" },
      { id: "yulduz", nom: "Yulduzli", qulf: 3, yokiDost: 4 },
      { id: "yurak", nom: "Yurakli", qulf: 4, yokiDost: 5 },
    ],
  },
  {
    kod: "ogiz", nom: "Og'iz", belgi: "👄", guruh: "yuz", oldindan: "bosh", variantlar: [
      { id: "tabassum", nom: "Tabassum" },
      { id: "kulgi", nom: "Kulgi" },
      { id: "jiddiy", nom: "Jiddiy" },
      { id: "til", nom: "Til chiqargan" },
      { id: "hayron", nom: "Hayron" },
      { id: "qiyshiq", nom: "Qiyshiq tabassum" },
      { id: "tishli", nom: "Tishli kulgi", qulf: 1, yokiDost: 2 },
      { id: "mushuk", nom: "Mushukcha", qulf: 2, yokiDost: 3 },
    ],
  },
  {
    kod: "qosh", nom: "Qosh", belgi: "🤨", guruh: "yuz", oldindan: "bosh", variantlar: [
      { id: "oddiy", nom: "Oddiy" },
      { id: "qalin", nom: "Qalin" },
      { id: "ingichka", nom: "Ingichka" },
      { id: "birlashgan", nom: "Birlashgan" },
      { id: "jahldor", nom: "Jahldor" },
      { id: "baland", nom: "Bir qoshi baland", qulf: 1, yokiDost: 2 },
      { id: "chandiqli", nom: "Chandiqli", qulf: 2, yokiDost: 3 },
    ],
  },
  {
    kod: "yuz_belgi", nom: "Yuz belgisi", belgi: "✨", guruh: "yuz", oldindan: "bosh", variantlar: [
      { id: "yoq", nom: "Yo'q" },
      { id: "sepkil", nom: "Sepkil" },
      { id: "qizargan", nom: "Qizargan yuz" },
      { id: "kulgich", nom: "Kulgich" },
      { id: "xol", nom: "Xol" },
      { id: "plaster", nom: "Plaster", qulf: 1, yokiDost: 2 },
      { id: "chandiq", nom: "Chandiq", qulf: 2, yokiDost: 3 },
      { id: "yulduzcha", nom: "Yulduzcha", qulf: 3, yokiDost: 4 },
      { id: "yangi_yil", nom: "Yangi yil qor parchasi", qulf: 4, yokiDost: 5 },
    ],
  },

  /* ---------------- soch ---------------- */
  {
    kod: "soch", nom: "Soch", belgi: "💇", guruh: "soch", oldindan: "bosh", variantlar: [
      { id: "qisqa", nom: "Qisqa" },
      { id: "yonga", nom: "Yonga taralgan" },
      { id: "tikka", nom: "Tikka" },
      { id: "jingalak", nom: "Jingalak" },
      { id: "kal", nom: "Kal" },
      { id: "chorlama", nom: "Ortga taralgan", qulf: 1, yokiDost: 2 },
      { id: "uzun", nom: "Uzun", qulf: 2, yokiDost: 3 },
      { id: "irokez", nom: "Irokez", qulf: 4, yokiDost: 5 },
      { id: "ikkiga", nom: "O'rtasidan ajratilgan" },
      { id: "mayda_jingalak", nom: "Mayda jingalak" },
      { id: "yonga_chap", nom: "O'ngga taralgan" },
      { id: "yonga_uzun", nom: "Ko'zga tushgan uzun popuk", qulf: 1, yokiDost: 2 },
      { id: "chelka", nom: "To'g'ri popuk" },
      { id: "kok", nom: "Ko'tarilgan (kok)", qulf: 2, yokiDost: 3 },
      { id: "tepa_kalta", nom: "Qisqa olingan" },
      { id: "afro", nom: "Afro", qulf: 3, yokiDost: 4 },
      { id: "dum", nom: "Tepada tugun", qulf: 2, yokiDost: 3 },
      { id: "tolqin", nom: "To'lqinsimon", qulf: 1, yokiDost: 2 },
      { id: "fade", nom: "Fade" },
    ],
  },
  {
    kod: "soch_rang", nom: "Soch rangi", belgi: "🌈", guruh: "soch", oldindan: "rang", variantlar: [
      { id: "qora", nom: "Qora", rang: "#1f1a17" },
      { id: "jigar", nom: "Jigarrang", rang: "#5b3a24" },
      { id: "malla", nom: "Malla", rang: "#a0522d" },
      { id: "sariq", nom: "Sariq", rang: "#d9a441", qulf: 2, yokiDost: 3 },
      { id: "oq", nom: "Oqargan", rang: "#c9c9c9", qulf: 3, yokiDost: 4 },
      { id: "kok", nom: "Ko'k", rang: "#3d7bff", qulf: 5, yokiDost: 6 },
      { id: "platina", nom: "Platina", rang: "#efe3b8", qulf: 2, yokiDost: 3 },
      { id: "qizil", nom: "Qizil", rang: "#c8352b", qulf: 3, yokiDost: 4 },
      { id: "pushti", nom: "Pushti", rang: "#ff7eb6", qulf: 4, yokiDost: 5 },
      { id: "kumush", nom: "Kumush", rang: "#aab4c8", qulf: 4, yokiDost: 5 },
    ],
  },
  {
    kod: "moylov", nom: "Mo'ylov / soqol", belgi: "🧔", guruh: "soch", oldindan: "bosh", variantlar: [
      { id: "yoq", nom: "Yo'q" },
      { id: "moylov", nom: "Mo'ylov" },
      { id: "qalin_moylov", nom: "Qalin mo'ylov" },
      { id: "qirqma", nom: "Kalta soqol" },
      { id: "echki", nom: "Echki soqol", qulf: 1, yokiDost: 2 },
      { id: "toliq", nom: "To'liq soqol", qulf: 3, yokiDost: 4 },
      { id: "ingichka", nom: "Ingichka mo'ylov" },
      { id: "qirra", nom: "Jag' chizig'i", qulf: 1, yokiDost: 2 },
      { id: "ortacha", nom: "O'rtacha soqol", qulf: 2, yokiDost: 3 },
    ],
  },

  /* ---------------- kiyim ---------------- */
  {
    kod: "bosh", nom: "Bosh kiyim", belgi: "🧢", guruh: "kiyim", oldindan: "bosh", variantlar: [
      { id: "yoq", nom: "Yo'q" },
      { id: "kepka", nom: "Kepka" },
      { id: "doppi", nom: "Do'ppi" },
      { id: "shapka", nom: "Qishki shapka", qulf: 1, yokiDost: 2 },
      { id: "quloqchin", nom: "Quloqchin", qulf: 3, yokiDost: 4 },
      { id: "toj", nom: "Toj", qulf: 8, yokiDost: 9 },
      { id: "kapyushon", nom: "Kapyushon" },
      { id: "teskari_kepka", nom: "Teskari kepka" },
      { id: "bandana", nom: "Bandana" },
      { id: "qorbobo", nom: "Qor bobo qalpog'i" },
      { id: "beret", nom: "Beret", qulf: 2, yokiDost: 3 },
    ],
  },
  {
    kod: "kozoynak", nom: "Ko'zoynak", belgi: "🕶", guruh: "kiyim", oldindan: "bosh", variantlar: [
      { id: "yoq", nom: "Yo'q" },
      { id: "oddiy", nom: "Oddiy" },
      { id: "quyosh", nom: "Quyosh ko'zoynagi", qulf: 2, yokiDost: 3 },
      { id: "dumaloq", nom: "Yo'g'on dumaloq" },
      { id: "kvadrat", nom: "Kvadrat", qulf: 1, yokiDost: 2 },
      { id: "sport", nom: "Sport ko'zoynak", qulf: 3, yokiDost: 4 },
    ],
  },
  {
    kod: "kiyim", nom: "Kiyim", belgi: "👕", guruh: "kiyim", oldindan: "tana", variantlar: [
      { id: "futbolka", nom: "Futbolka" },
      { id: "xudi", nom: "Xudi" },
      { id: "koylak", nom: "Ko'ylak" },
      { id: "sport", nom: "Sport kiyim", qulf: 1, yokiDost: 2 },
      { id: "pijama", nom: "Pijama", qulf: 2, yokiDost: 3 },
      { id: "chopon", nom: "Chopon", qulf: 4, yokiDost: 5 },
      { id: "kapyushonka", nom: "Kapyushonka (zip)" },
      { id: "futbolka_rasm", nom: "Rasmli futbolka" },
      { id: "svitr", nom: "Yangi yil sviteri" },
      { id: "jinsi", nom: "Jinsi kurtka", qulf: 1, yokiDost: 2 },
      { id: "kurtka", nom: "Puxovik", qulf: 2, yokiDost: 3 },
      { id: "kostyum", nom: "Kostyum", qulf: 3, yokiDost: 4 },
      { id: "palto", nom: "Palto", qulf: 5, yokiDost: 6 },
    ],
  },
  {
    kod: "kiyim_rang", nom: "Kiyim rangi", belgi: "🎨", guruh: "kiyim", oldindan: "rang", variantlar: [
      { id: "kok", nom: "Ko'k", rang: "#3b82f6" },
      { id: "qizil", nom: "Qizil", rang: "#ef4444" },
      { id: "yashil", nom: "Yashil", rang: "#22c55e" },
      { id: "qora", nom: "Qora", rang: "#27272a" },
      { id: "oq", nom: "Oq", rang: "#f4f4f5" },
      { id: "sariq", nom: "Sariq", rang: "#facc15", qulf: 1, yokiDost: 2 },
      { id: "binafsha", nom: "Binafsha", rang: "#8b5cf6", qulf: 2, yokiDost: 3 },
      { id: "oltin", nom: "Oltin", rang: "#d4a017", qulf: 6, yokiDost: 7 },
      { id: "toq_kok", nom: "To'q ko'k", rang: "#1e3a8a" },
      { id: "jigarrang", nom: "Jigarrang", rang: "#7c4a2d" },
      { id: "kulrang", nom: "Kulrang", rang: "#9ca3af" },
      { id: "bordo", nom: "Bordo", rang: "#7f1d1d" },
      { id: "pushti", nom: "Pushti", rang: "#f472b6", qulf: 1, yokiDost: 2 },
      { id: "xaki", nom: "Xaki", rang: "#7a8450", qulf: 2, yokiDost: 3 },
    ],
  },
  {
    kod: "shim", nom: "Shim", belgi: "👖", guruh: "kiyim", oldindan: "tana", variantlar: [
      { id: "kok_jinsi", nom: "Ko'k jinsi" },
      { id: "qora", nom: "Qora shim" },
      { id: "kulrang", nom: "Kulrang shim" },
      { id: "xaki", nom: "Xaki shim", qulf: 1, yokiDost: 2 },
      { id: "sport", nom: "Sport shim" },
      { id: "shorti", nom: "Shorti" },
      { id: "yirtiq", nom: "Yirtiq jinsi", qulf: 2, yokiDost: 3 },
    ],
  },
  {
    kod: "oyoq", nom: "Oyoq kiyim", belgi: "👟", guruh: "kiyim", oldindan: "tana", variantlar: [
      { id: "krossovka", nom: "Krossovka" },
      { id: "oq_krossovka", nom: "Oq krossovka" },
      { id: "qora_tufli", nom: "Qora tufli", qulf: 1, yokiDost: 2 },
      { id: "shippak", nom: "Uy shippagi" },
      { id: "etik", nom: "Etik", qulf: 2, yokiDost: 3 },
    ],
  },
  {
    kod: "aksessuar", nom: "Bezak", belgi: "📿", guruh: "kiyim", oldindan: "tana", variantlar: [
      { id: "yoq", nom: "Yo'q" },
      { id: "sharf", nom: "Sharf" },
      { id: "ryukzak", nom: "Ryukzak" },
      { id: "quloqchin_boyin", nom: "Bo'yindagi quloqchin" },
      { id: "babochka", nom: "Babochka", qulf: 1, yokiDost: 2 },
      { id: "soat", nom: "Soat", qulf: 2, yokiDost: 3 },
      { id: "zanjir", nom: "Oltin zanjir", qulf: 3, yokiDost: 4 },
      { id: "medal", nom: "Medal", qulf: 7, yokiDost: 8 },
    ],
  },

  /* ---------------- narsa ---------------- */
  {
    kod: "qol", nom: "Qo'lida", belgi: "🎸", guruh: "narsa", oldindan: "tana", variantlar: [
      { id: "yoq", nom: "Hech narsa" },
      { id: "telefon", nom: "Telefon" },
      { id: "piyola", nom: "Piyola" },
      { id: "kitob", nom: "Kitob", qulf: 1, yokiDost: 2 },
      { id: "gantel", nom: "Gantel", qulf: 2, yokiDost: 3 },
      { id: "supurgi", nom: "Supurgi", qulf: 3, yokiDost: 4 },
      { id: "noutbuk", nom: "Noutbuk", qulf: 1, yokiDost: 2 },
      { id: "gitara", nom: "Gitara", qulf: 2, yokiDost: 3 },
      { id: "top", nom: "Futbol to'pi" },
      { id: "non", nom: "Non" },
      { id: "choynak", nom: "Choynak" },
      { id: "sovga", nom: "Sovg'a" },
      { id: "qahva", nom: "Qahva" },
      { id: "shashlik", nom: "Shashlik", qulf: 1, yokiDost: 2 },
    ],
  },
  {
    // Eski `fon` kategoriyasi O'RNIGA. Sahnani boshqa joy chizadi; bu yerda faqat
    // id/nom/qulf va zaxira rangi (devor rangi — rasm yuklanmaguncha plitkada ko'rinadi).
    kod: "xona", nom: "Xona", belgi: "🏠", guruh: "narsa", oldindan: "xona", variantlar: [
      { id: "kechki", nom: "Kechki xona", rang: "#3b2a6b" },
      { id: "qishki", nom: "Qishki xona", rang: "#8ec5e8", qulf: 1, yokiDost: 2 },
      { id: "choyxona", nom: "Choyxona", rang: "#b5651d", qulf: 2, yokiDost: 3 },
      { id: "neon", nom: "Neon", rang: "#2a0a4a", qulf: 3, yokiDost: 5 },
      { id: "bog", nom: "Bog'", rang: "#4fae6f", qulf: 4, yokiDost: 4 },
      { id: "kosmos", nom: "Kosmos", rang: "#0b1230", qulf: 6, yokiDost: 6 },
    ],
  },
];

export type Korinish = Record<string, string>;

/** Hali bezamagan odamning personaji — har kategoriyaning birinchi (ochiq) varianti. */
export function standartKorinish(): Korinish {
  const k: Korinish = {};
  for (const kat of KATALOG) {
    const v = kat.variantlar[0];
    if (v) k[kat.kod] = v.id;
  }
  return k;
}

/**
 * Variant ochiqmi: yo'l 1 — o'zi yetarli test topshirgan (`qulf`), yo'l 2 —
 * uni yetarli uydosh o'ynagan (`yokiDost`). Qulfsiz variant doim ochiq.
 */
export function variantOchiqmi(v: Variant, ochilgan: number, topshirganlar: number): boolean {
  if ((v.qulf ?? 0) <= ochilgan) return true;
  return v.yokiDost !== undefined && topshirganlar >= v.yokiDost;
}

/**
 * Mijoz yuborgan ko'rinishni tekshiradi. Noma'lum kategoriya tashlab
 * yuboriladi (eski mijoz yuborgan `fon` ham shunday), noma'lum yoki YOPIQ
 * variant — xato (jim almashtirilmaydi: odam "saqladim" deb o'ylab, boshqa
 * narsa ko'rmasin).
 */
export function korinishniTekshir(
  kirish: unknown,
  ochilgan: number,
  /** Egasi haqida testni tugatganlar soni — `yokiDost` qulflari shu bilan ochiladi */
  topshirganlar = 0,
): { ok: true; korinish: Korinish } | { ok: false; xato: string } {
  if (!kirish || typeof kirish !== "object") return { ok: false, xato: "ko'rinish yo'q" };
  const k = standartKorinish();
  for (const kat of KATALOG) {
    const qiymat = (kirish as Record<string, unknown>)[kat.kod];
    if (qiymat === undefined) continue;
    const v = kat.variantlar.find((x) => x.id === qiymat);
    if (!v) return { ok: false, xato: `${kat.nom}: bunday variant yo'q` };
    if (!variantOchiqmi(v, ochilgan, topshirganlar)) {
      const yana = (v.qulf ?? 0) - ochilgan;
      const yoli = v.yokiDost !== undefined ? ` yoki ${v.yokiDost} ta uydosh sen haqingdagi testni tugatsin` : "";
      return { ok: false, xato: `${kat.nom} — "${v.nom}" hali yopiq: yana ${yana} ta test topshir${yoli}` };
    }
    k[kat.kod] = v.id;
  }
  return { ok: true, korinish: k };
}

/**
 * Bazadagi ko'rinishni KO'RSATISH uchun to'ldiradi: yangi kategoriya
 * qo'shilgan bo'lsa yoki variant katalogdan chiqarilgan bo'lsa ham
 * personaj buzilmay chiqsin. Qulf bu yerda tekshirilmaydi — bir marta
 * ochilgan narsa qaytib yopilmaydi.
 *
 * BIR MARTALIK ISTISNO: eski `fon` kategoriyasi KATALOGdan olib tashlandi
 * (o'rniga `xona`). Bazada qolgan `fon` qiymatlari bu yerda shunchaki
 * e'tiborga olinmaydi (kategoriyalar KATALOG bo'yicha aylanadi) — migratsiya
 * kerak emas. Umuman esa variant id'larini olib tashlash yo'q (yuqoridagi qoida).
 */
export function korinishniToldir(saqlangan: unknown): Korinish {
  const k = standartKorinish();
  if (saqlangan && typeof saqlangan === "object") {
    for (const kat of KATALOG) {
      const q = (saqlangan as Record<string, unknown>)[kat.kod];
      if (typeof q === "string" && kat.variantlar.some((v) => v.id === q)) k[kat.kod] = q;
    }
  }
  return k;
}

/**
 * Egasining javoblarini tekshiradi: HAMMA savolga, har biri mavjud variant
 * indeksi. Qisman saqlash yo'q — test faqat to'liq javoblar bilan ochiladi,
 * shuning uchun yarim to'ldirilgan holat umuman yuzaga kelmasin.
 */
export function javoblarniTekshir(
  kirish: unknown,
): { ok: true; javoblar: Record<string, number> } | { ok: false; xato: string } {
  if (!kirish || typeof kirish !== "object") return { ok: false, xato: "javoblar yo'q" };
  const j: Record<string, number> = {};
  for (const s of SAVOLLAR) {
    const q = (kirish as Record<string, unknown>)[s.kod];
    if (typeof q !== "number" || !Number.isInteger(q) || q < 0 || q >= s.variantlar.length) {
      return { ok: false, xato: `"${toldir(s.men, "")}" savoliga javob tanlanmagan` };
    }
    j[s.kod] = q;
  }
  return { ok: true, javoblar: j };
}

/** Egasining javoblari hozirgi savollar ro'yxatini to'liq qoplaydimi — test shunda ochiq. */
export function javoblarTayyormi(javoblar: unknown): boolean {
  return javoblarniTekshir(javoblar).ok;
}
