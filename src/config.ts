import "dotenv/config";

function talab(nom: string): string {
  const v = process.env[nom];
  if (!v) throw new Error(`.env faylida ${nom} yo'q`);
  return v;
}

export const config = {
  botToken: talab("BOT_TOKEN"),
  databaseUrl: talab("DATABASE_URL"),
  groupChatId: process.env.GROUP_CHAT_ID ? Number(process.env.GROUP_CHAT_ID) : null,

  /** Har xonaga beriladigan muddat (kun) */
  siklKuni: 5,

  /**
   * Muddat tugashiga necha kun qolganda "oxirgi kun" oynasi boshlanadi —
   * shu paytdan e'tiboran `eslatmaOraligiSoat` har necha soatda navbatdagi
   * xonaga shaxsiy eslatma boradi (jobs/reminders.ts), navbat
   * yakunlanguncha davom etadi.
   */
  eslatmaKuni: 1,

  /** "Oxirgi kun" oynasida shaxsiy eslatma necha soatda bir qaytarilsin. */
  eslatmaOraligiSoat: 5,

  /** Ishni qabul qilish uchun kerak bo'lgan tasdiqlar soni */
  kerakliTasdiq: 3,

  /**
   * Navbatdagi MAJBURIY xona tozalash vazifalari ("🧹 Mening navbatim" ichida)
   * muddat tugashiga necha kun qolganda ochiladi. Shu paytgacha xona a'zosi
   * botni ishlatishi mumkin (masalan ixtiyoriy tozalash tugmalari orqali),
   * lekin majburiy navbat vazifalarini boshlay olmaydi.
   */
  majburiyOchilishKuni: 1,

  /**
   * Kvartira puli oyning shu kunigacha to'liq yig'ilgan bo'lishi kerak —
   * uy egasiga aynan shu kuni to'lanadi.
   *
   * Muddat KUN OXIRIGACHA hisoblanadi: 14-kuni kelgan pul ham vaqtida
   * qabul qilinadi, holat esa 15-kuniga o'tganda yakuniy suratga olinadi.
   * Ataylab shunday — "14-gacha to'lang" deyilgan bo'lsa, 14-kuni ertalab
   * to'lagan odamni kechikkan deb belgilash noto'g'ri bo'lardi.
   */
  tolovMuddatKuni: 14,

  /**
   * Kvartira to'lovi eslatmasi FAQAT oyning shu kunlari oralig'ida
   * (ikkala chekka ham kiradi) — 13-dan 18-gacha.
   *
   * Ilgari oyna muddatdan `tolovEslatmaKuni` (3) kun oldin ochilar va
   * muddat o'tgach qarz yozilib turgan har kimga CHEKSIZ davom etardi.
   * Amalda naqd yoki qo'lma-qo'l bergan odam ham botda "qarzdor" bo'lib
   * qolar (admin belgilamaguncha) va bot uni haftalab "to'lamadi" deb
   * eslatardi. Uyning qarori: "13 dan 18 gacha eslatsin bo'ldi, bersa
   * bermasa keyin yopsin". 18-kundan keyin na shaxsiy, na guruh eslatmasi
   * ketadi — qarz esa dashboard va hisobotda baribir ko'rinib turadi.
   *
   * Sozlama emas, qat'iy qiymat: admin paneldagi "muddatga necha kun
   * qolganda" sozlamasi (`tolov_eslatma_kuni`) shu bilan olib tashlandi.
   */
  tolovEslatmaBoshiKuni: 13,
  tolovEslatmaOxiriKuni: 18,

  /**
   * Oyna ochilgach kvartira to'lovi eslatmasi necha soatda bir qaytariladi.
   *
   * Ilgari KUNIGA BIR MARTA edi va qarzdorlar shunchaki e'tibor bermasdi.
   * Endi pul yig'imidagi bilan bir xil chastota (`yigimEslatmaSoat`) —
   * farqi shundaki, bu OYNA ichida ishlaydi (oyning
   * `tolovEslatmaBoshiKuni`–`tolovEslatmaOxiriKuni` kunlari), yig'imniki
   * esa muddatdan mustaqil.
   *
   * To'lagan odam ro'yxatga umuman tushmaydi, ya'ni eslatma o'zidan
   * to'xtaydi — alohida "o'chirish" bayrog'i yo'q.
   */
  tolovEslatmaSoat: 5,

  /**
   * Pul yig'imida to'lamaganlarga eslatma necha soatda bir qaytariladi.
   *
   * Navbatning `eslatmaOraligiSoat`idan ATAYLAB alohida sozlama, garchi
   * ikkalasining standarti ham 5 bo'lsa-da: biri tozalash navbatiga, biri
   * pulga tegishli va admin ularni bir-biridan mustaqil sozlay olishi
   * kerak. Oylik kvartira to'lovi esa KUNLIK ritmda qoladi
   * (13–18-kun oynasi) — u yerda muddat oyning aniq kuni, bu yerda esa
   * "yig'ilguncha" degan ochiq oyna.
   */
  yigimEslatmaSoat: 5,

  /** Yangi yig'im boshlanganda standart muddat (bugundan necha kun). */
  yigimMuddatKuni: 3,

  /**
   * "ℹ️ Qanday ishlaydi?" rasmi — `public/qollanma.png`, Vercel uni statik
   * fayl qilib beradi, Telegram esa URL bo'yicha o'zi yuklab oladi.
   * Rasm o'zgarsa `?v=` ni oshiring: Telegram bir URL'ni keshlab qoladi.
   */
  qollanmaRasm: process.env.QOLLANMA_URL ?? "https://uy-navbat-bot.vercel.app/qollanma.png?v=1",

  /**
   * "🧍 Uydoshlar" Mini App manzili — `public/uydosh/`, Vercel statik beradi.
   * Profilga to'g'ridan-to'g'ri olib borish uchun oxiriga `#/profil/<id>`
   * qo'shiladi (`keyboards.ts` `uydoshKeyboard`).
   */
  uydoshUrl: process.env.UYDOSH_URL ?? "https://uy-navbat-bot.vercel.app/uydosh/",
} as const;

/**
 * Qo'shimcha ish turlari.
 *
 *   nom       — qisqa nom, ro'yxat/checklist ko'rinishlarida ishlatiladi
 *   tez       — pastdagi doimiy menyuda alohida tugma bo'ladi (eng ko'p
 *               ishlatiladiganlari). Qolganlari "Boshqa ish" ichida turadi,
 *               aks holda menyu uzayib ketardi.
 *   izohShart — nima qilganini yozib berish majburiy
 */
export const ISH_TURLARI = {
  musor: {
    nom: "Musor", emoji: "♻️", matn: "musorni tashlab keldi", tugma: "Musor tashladim",
    ball: 3, tez: true, izohShart: false,
  },
  hammom: {
    nom: "Hammom", emoji: "🧹", matn: "hammomni tozaladi", tugma: "Hammom tozaladim",
    ball: 15, tez: true, izohShart: false,
  },
  oshxona: {
    nom: "Oshxona", emoji: "🍽", matn: "oshxonani tozaladi", tugma: "Oshxona tozaladim",
    ball: 15, tez: true, izohShart: false,
  },
  xona: {
    nom: "Xona", emoji: "🛏", matn: "o'z xonasini tozaladi", tugma: "O'z xonamni tozaladim",
    ball: 5, tez: true, izohShart: false,
  },
  tamir: {
    nom: "Ta'mirlash", emoji: "🔧", matn: "uyda biror narsani ta'mirladi", tugma: "Nimadurni ta'mirladim",
    ball: 10, tez: true, izohShart: true,
  },
  boshqa: {
    nom: "Boshqa", emoji: "➕", matn: "boshqa foydali ish qildi", tugma: "Boshqa ish",
    ball: 10, tez: false, izohShart: true,
  },
} as const;

export type IshTuri = keyof typeof ISH_TURLARI;

/**
 * Navbat davomida bajarilishi SHART bo'lgan vazifalar ENDI SHU YERDA EMAS.
 *
 * Ilgari bu yerda `NAVBAT_ISHLARI` (literal union) va `NAVBAT_RASM_SONI`
 * turardi — ya'ni uyda ikkinchi hammom paydo bo'lsa yoki bitta vazifaga
 * kerakli rasm soni o'zgarsa, kodni tahrirlab qayta deploy qilish kerak
 * edi. Endi ular `navbat_vazifalari` jadvalida va admin panelidan
 * boshqariladi (`core/vazifalar.ts`) — xuddi `tolov_talab`/`karta`
 * `settings` jadvaliga ko'chirilgani kabi. Standart to'rttalik ro'yxat
 * `db/schema.sql` ichida bir marta seed qilinadi.
 *
 * `ISH_TURLARI` esa O'ZGARMADI: u — ixtiyoriy qo'shimcha ishlar (ball
 * uchun, istalgan payt), navbat vazifalari bilan bir xil narsa emas.
 * Ikkalasi ilgari nom/emojini baham ko'rardi, aynan shu bog'liqlik ikkita
 * hammom qo'shishga to'sqinlik qilardi — endi navbat vazifasining o'z
 * nomi va emojisi bazada.
 */

/**
 * Bitta MARTA (bitta vazifa topshirig'i yoki qo'shimcha ish) uchun
 * saqlanadigan rasmlarning qattiq chegarasi.
 *
 * Vazifadagi `rasm_soni` — MINIMUM ("shuncha kelmaguncha yopib bo'lmaydi"),
 * bu esa faqat texnik yuqori chegara. Oradagi ortiqcha rasmlar RAD
 * ETILMAYDI: talab "qancha bo'lsa yuborsa bo'ladi, faqat kerakli sondan kam
 * emas". Ilgari 10 edi va `rasm_soni`ning o'zi ham shunga bog'lanardi.
 */
export const RASM_MAX = 20;

/**
 * Admin `rasm_soni`ni tanlaydigan eng katta qiymat — bazadagi CHECK bilan
 * bir xil. `RASM_MAX`dan ATAYLAB alohida: biri "eng kam talab", ikkinchisi
 * "eng ko'p saqlanadi".
 */
export const RASM_SONI_MAX = 10;

/** Vazifa bir navbatda ko'pi bilan shuncha marta takrorlanishi mumkin. */
export const TAKROR_MAX = 10;

/**
 * KUNLIK MUSOR NAVBATI (`core/musor.ts`) — vaqtlar Toshkent bo'yicha.
 *
 * Ataylab `settings` jadvalida EMAS: bular uyning kelishuvi emas, kunning
 * ritmi (ertalab e'lon, kunduzi va kechqurun eslatma) va ularni o'zgartirish
 * kam kerak bo'ladi. Kerak bo'lsa shu yerda tahrirlanadi.
 */
export const MUSOR_ERTALAB_SOAT = 8;

/**
 * Musor navbati MUDDATSIZ: odam "✅ Tashladim" bosmaguncha keyingisiga
 * o'tmaydi. Ilgari bitta odamga qat'iy 2 kun berilardi va bosilmasa
 * "o'tkazdi" deb navbat o'zi o'tib ketardi — musor esa tashlanmay qolardi.
 *
 * Eslatma navbatning shu kunidan boshlanadi (1 = tayinlangan kun). Birinchi
 * kun faqat e'lon bilan o'tadi: idish hali to'lmagan. Uyning talabi:
 * "2-kuni ertalabdan eslatsin".
 */
export const MUSOR_ESLATMA_KUNI = 2;

/**
 * Navbatdagi odamga BOSHQA HECH KIM emas, aynan o'ziga eslatma boradi —
 * `MUSOR_ESLATMA_KUNI`-kundan boshlab HAR KUNI shu soatlarda, tashlamaguncha
 * (navbat o'tmagani uchun boshqalar ham shunga qaram). Ertalabki eslatma
 * (8:00) — uyning talabi.
 */
export const MUSOR_ESLATMA_SOATLARI = [8, 14, 20] as const;

/**
 * Ikki eslatma (yoki e'lon bilan birinchi eslatma) orasidagi eng kam
 * masofa, soat. Bot soatlab o'chiq qolib keyin yoqilsa ikkala eslatma
 * ketma-ket, bir daqiqada kelib qolmasin.
 */
export const MUSOR_ESLATMA_ORALIQ_SOAT = 3;

/**
 * "🗑 Musor to'ldi" bosilganda navbatdagi odamga turtki shuncha soatda
 * bir martadan ko'p yuborilmaydi — bir necha kishi ketma-ket bossa ham
 * bitta odam DM bilan bosib ketilmasin.
 */
export const MUSOR_TURTKI_ORALIQ_SOAT = 1;

/**
 * Vazifaning "oraliq eslatma" boshlanish kuni (navbat boshlanganidan).
 * 0 = o'chiq. Bazadagi CHECK (`oraliq_kun BETWEEN 0 AND 30`) bilan bir xil.
 */
export const ORALIQ_KUN_MAX = 30;

/** Telegram bitta media-guruhga sig'diradigan rasm soni — texnik chegara. */
export const ALBOM_MAX = 10;

/**
 * Guruhga yuboriladigan rasmlarning eng ko'p soni. Vazifalar soni va har
 * biriga kerakli rasm endi admin qo'lida bo'lgani uchun jami rasm ancha
 * ko'p bo'lishi mumkin — guruh cheksiz albom bilan to'lib ketmasin.
 */
export const GURUH_ALBOM_MAX = 30;

/** Pastdagi doimiy menyuda tugmasi bor turlar. */
export const TEZ_ISHLAR = (Object.keys(ISH_TURLARI) as IshTuri[]).filter(
  (t) => ISH_TURLARI[t].tez,
);

/** "Boshqa ish" ro'yxatida chiqadiganlar. */
export const SEKIN_ISHLAR = (Object.keys(ISH_TURLARI) as IshTuri[]).filter(
  (t) => !ISH_TURLARI[t].tez,
);

/**
 * Anonim shikoyat yozilganda kim sabab bo'lgani qanchalik aniqligi.
 * Reporter o'zi qanchalik ishonchli ekanini belgilaydi, admin esa buni
 * ko'rib chiqib kerak bo'lsa o'zgartiradi.
 */
export const ISHONCH_DARAJASI = {
  aniq: { emoji: "✅", nom: "Aniq bilaman" },
  gumon: { emoji: "🤔", nom: "Gumonim bor" },
  nomalum: { emoji: "❓", nom: "Bilmayman" },
} as const;

export type Ishonch = keyof typeof ISHONCH_DARAJASI;

/** Uyning qaysi joyiga tegishli — shikoyat yozilganda va guruh xabarida ko'rsatiladi. */
export const SHIKOYAT_JOYLARI = {
  oshxona: { emoji: "🍽", nom: "Oshxona" },
  hammom: { emoji: "🚿", nom: "Hammom" },
  umumiy: { emoji: "🛋", nom: "Umumiy joy" },
  xona: { emoji: "🛏", nom: "Xonalardan biri" },
  boshqa: { emoji: "📍", nom: "Boshqa" },
} as const;

export type ShikoyatJoyi = keyof typeof SHIKOYAT_JOYLARI;

/**
 * Shu odam (`users.id`, Jamshidbek) HAQIDAGI shikoyat guruhga darrov
 * chiqmaydi: faqat uning o'z DM'iga boradi (boshqa adminlarga ham emas) va
 * u "✅ Tasdiqlash" bosgandagina guruhga chiqadi. Rad etsa — hech qachon.
 * Boshqa hamma haqidagi shikoyat avvalgidek darrov guruhga chiqadi.
 * Qoidaning o'zi: `core/reports.ts` `guruhdanUshlanadimi`.
 */
export const SHAXSIY_KORIB_CHIQUVCHI_ID = 8;

/**
 * Kvartira to'lovi — standart qiymatlar. Haqiqiy qiymat har doim
 * `settings` jadvalidan o'qiladi (`core/tolov.ts`), bu yerdagi faqat hali
 * hech kim o'zgartirmagan holatdagi standart — xuddi `guruhId()` .env
 * bilan settings orasidagi naqsh kabi.
 */
export const TOLOV_STD = {
  /** Har kishidan talab qilinadigan summa (so'm) */
  talab: 900_000,
  qabulQiluvchi: "Sorabek",
  /** Bo'sh = karta yo'q (ataylab olib tashlangan, `/kartaochir`) */
  karta: "",
} as const;
