# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

**Everything in this codebase is in Uzbek (Latin script)** — identifiers, function names,
comments, DB table/column names, commit messages, and user-facing strings. Match it. Do not
introduce English identifiers or comments; `tolov` (payment), `navbat` (duty rotation),
`xarajat` (expense), `topshiriq` (submission), `tasdiq` (confirmation),
`muddat` (deadline), `holat` (state), `sikl` (cycle), `narsalar` (things to buy) are the core
vocabulary. `ball` (points) and `jarima` (money penalty) were **removed** — see below; the word
`jarima` survives only as a `reports.holat` value meaning "not corrected".

Comments explain *why*, often naming the root cause of a past bug. Keep that density and style.

## Commands

```bash
npm run dev              # long polling, watch mode
npm test                 # node:test via tsx — pure functions only, no DB needed
npm run typecheck        # tsc --noEmit (strict, noUncheckedIndexedAccess)
npm run build            # tsc -p tsconfig.build.json + copy schema.sql to dist/

npm run db:setup         # apply src/db/schema.sql (idempotent, re-runnable)
npm run db:seed          # names/rooms from src/db/seed.ts

npm run webhook:set -- https://<project>.vercel.app
npm run webhook:info
npm run webhook:delete   # required before `npm run dev` — polling and webhook conflict
npm run commands:set     # push Telegram command menu
```

Run one test file: `node --import tsx --test src/core/tolov.test.ts`
Run one test by name: `node --import tsx --test --test-name-pattern "qisman" src/core/*.test.ts`

`.env` needs `BOT_TOKEN` and `DATABASE_URL` (Neon Postgres); `config.ts` throws at import
without them, so every test and script requires a valid `.env`.

## Two runtimes, one bot

`botYarat()` (`src/bot/index.ts`) builds the grammY bot for both:

- **Vercel (production)** — `api/webhook.ts` receives updates, `api/cron.ts` runs daily
  (Hobby plan allows only one cron/day).
- **Long polling** — `src/index.ts` with `node-cron`, used locally and for Docker/Fly.

Handler registration order in `botYarat()` matters: commands and callbacks first, the
catch-all `messages.register(bot)` last.

**grammY's `bot.catch` does not fire in webhook mode.** The real error boundary is the
`bot.use` middleware wrapper inside `botYarat()`. An uncaught error would return 500 and make
Telegram redeliver the update forever. Never let a handler throw past that wrapper.

## Navbat vazifalari bazadan keladi, koddan emas

`config.ts` ichida ilgari `NAVBAT_ISHLARI` (literal union) va
`NAVBAT_RASM_SONI` turardi. Ular olib tashlandi: ro'yxat endi
`navbat_vazifalari` jadvalida, `core/vazifalar.ts` orqali o'qiladi va admin
panelidan (`bot/handlers/vazifalar.ts`, "⚙️ Vazifalar") boshqariladi — xuddi
`tolov_talab`/`karta` `settings`ga ko'chirilgani kabi. Standart to'rttalik
`db/schema.sql` oxirida bir marta seed qilinadi.

Sabab konkret edi: uyda ikkita hammom bor, `NavbatIshi` esa literal union
bo'lgani uchun beshinchi vazifani kodni tahrirlamasdan qo'shib bo'lmasdi.

Ikkita qoida, ikkalasi ham "tarix yo'qolmaydi" falsafasidan:

- **`kod` yaratilgach o'zgarmaydi.** U — `turns.ishlar` JSONB kaliti va
  tugma callback'i (`navbat_ish:<turnId>:<kod>`). Nomi o'zgarsa ham o'sha
  navbatda tashlangan rasmlar joyida qoladi; deploydan oldin chatda osilib
  qolgan eski tugma ham ishlayveradi.
- **Vazifa o'chirilmaydi, `faol = false` bo'ladi.** O'chirilsa eski
  navbatlardagi kalitlar nimaga tegishli ekani bilinmay qolardi. Ro'yxatdan
  chiqarilgan vazifaning rasmlari `navbatRasmlari()` orqali baribir guruhga
  chiqadi — admin navbat o'rtasida "Hammom"ni ikkiga bo'lsa ham dalil
  yo'qolmaydi.

`bot/text.ts` va `bot/keyboards.ts` hamon sof: vazifalar ro'yxati ularga
PARAMETR sifatida beriladi, ular o'zi bazaga murojaat qilmaydi. Shu sababli
`core/rotation.ts`dagi `barchaIshlarBajarildimi`/`qolganIshlar`/
`bajarilganIshlarSoni` ham ikkinchi argument (`vazifalar`) oladi va bazasiz
testlanaveradi.

## Vazifa "bajarildi" = "✅ Tugatdim" bosilgan, rasm soni EMAS

Ilgari navbat vazifasi kerakli rasm yig'ilishi bilan AVTOMATIK bajarilgan
bo'lardi. Endi `turns.ishlar[kod].bajarilgan` (yopilgan martalar soni)
faqat odam ochiq **"✅ Tugatdim"** bosganda oshadi (`martaniYop`). Vazifa
`bajarilgan >= takror_soni` bo'lganda tugaydi.

Sabab: "bitta rasm bilan ketib qolmasin" — rasm avtomatik yopsa, odam
"yana rasm qo'shsam bo'ladimi?" deb ikkilanadi. Endi jonli xabar ochiq
so'raydi ("Yana rasm yuborasizmi, yoki tugatasizmi?") va faqat tugma
bosilganda yopiladi. `barchaIshlarBajarildimi` / `vazifaKeyboard`ning
"Yakuniy topshirish" sharti ham shu — rasm tashlab qo'yib tugmani
bosmasa, navbat topshirilmaydi (panelda `🟡 3/3 — tasdiqlang` deb turadi).

## Umumiy sozlamalar `settings` jadvalida (`core/sozlamalar.ts`)

`config.ts`dagi `kerakliTasdiq`, `eslatmaKuni`, `eslatmaOraligiSoat`,
`tolovMuddatKuni`, `tolovEslatmaKuni`, `tolovEslatmaSoat`, `yigimEslatmaSoat`
endi faqat STANDART.
Haqiqiysi `settings` jadvalidan, `sozlamalarOl()` (KESHLI — deyarli har
xabarda o'qiladi) orqali. Admin Panel → "⚙️ Sozlamalar".

`SOZLAMA_TAVSIF` — kalit → maydon/nom/izoh/standart/min/max, bir joyda;
admin pickeri (`SOZLAMA_VARIANT`) va validatsiya shundan. `sozlamaOrnat`
keshni bo'shatadi va `admin_log`ga yozadi.

Kesh ATAYLAB: `navbatSozlamalari` (sikl/majburiy kun) uchun kesh yo'q edi,
chunki u navbat YARATISHDA ishlatiladi; bular esa faqat ko'rsatish/eslatma
gating uchun — eskirgan kesh eng yomoni bitta xabarni bir tasdiq kam/ko'p
ko'rsatadi, sikl muddatini buzmaydi. `tolov_muddat_kuni` faqat KELGUSI
sikllarga ta'sir qiladi (`tolov_talab` bilan bir xil "davom etayotgan
davr qayta yozilmaydi" qoidasi).

`bot/text.ts` sof qoladi: `tanishtirish`/`navbatAdminPaneli` `Sozlamalar`ni
PARAMETR sifatida oladi, chaqiruvchi `await sozlamalarOl()` qilib uzatadi.

## Tasdiq kutmoqda — guruhga eslatma

Navbat topshirilib, hech kim "✅ Tasdiqlash" bosmasa navbat yopilmay
kunlab osilib qolardi. `jobs/reminders.ts` `tasdiqEslatmalari`: topshiriq
`TASDIQ_ESLATMA_SOAT` (12) soatdan ortiq `kutilmoqda` holatida tursa,
guruhga qisqa eslatma (yetarli tasdiq yig'ilguncha yoki rad etilguncha,
har 12 soatda). `submissions.tasdiq_eslatma` — oxirgi vaqt; `oxirgi_ping`
bilan bir xil "holatdan qayta hisoblash" intizomi, yopilgan topshiriq
shartga tushmaydi.

## Avtomatik tasdiq — 24 soatdan keyin navbat o'zi o'tadi

Eslatmadan keyin ham hech kim tasdiqlamasa, navbat topshirgan xonada
osilib qolardi va uni faqat admin qo'lda o'tkazardi. `jobs/reminders.ts`
`avtoTasdiqlar`: navbat topshirig'i `AVTO_TASDIQ_SOAT` (24) soat
`kutilmoqda` turib, rad etilmagan bo'lsa, bot o'zi tasdiqlaydi
(`navbatniYopish`, kechikish `sub.created_at` dan), guruhga "Avtomatik
tasdiqlandi" va keyingi xona e'loni chiqadi, keyingi xonaga DM ketadi.

FAQAT topshirilgan navbat o'tadi. Muddati o'tgan, lekin hech narsa
topshirilmagan navbat avtomatik o'tmaydi: aks holda tozalamagan xona ham
navbatdan qutulib ketardi.

## Navbatdan tashqari "ball beruvchi tozalash" — olib tashlandi

`ISH_TURLARI` bottom-menu tugmalari ("Musor tashladim" va h.k.),
`handlers/chores.ts`, `state.ts`dagi `{tur:"ish"}` Flow, `photos.ts`dagi
ish-rasm oqimi va tanishtirishdagi bo'lim OLIB TASHLANDI — hech kim o'z
ixtiyori bilan qilmasdi, hammasi navbatda bo'lardi.

`chores` jadvali, `submissions.tur='ish'` CHECK va `confirm.ts`dagi
`tur==='ish'` shoxi QOLADI — "tarix hech qachon o'chmaydi" qoidasi.
(Reyting ekrani ham keyinchalik olib tashlandi — pastdagi bo'limga qarang.)
Xarajat ("uyga narsa olib keldim") keyinroq xuddi shu yo'l bilan olib
tashlandi — pastdagi bo'limga qarang.

## "Uyga narsa olib keldim" (xarajat) oqimi — olib tashlandi

`ISH_TURLARI` tugmalari bilan bir xil sabab, bir xil yo'l bilan: hech kim
o'zidan uyga narsa olib kelmasdi, kelgani ham botga yozmasdi. Uyda pul
BOSHQACHA yig'iladi — admin "hammadan 30 ming" deb e'lon qiladi.

OLIB TASHLANDI: `bot/handlers/expense.ts`, `core/expenses.ts`,
`state.ts`dagi `{tur:"xarajat"}` Flow, `photos.ts`dagi xarajat rasm oqimi,
`/xarajat` buyrug'i va `?start=xarajat` havolasi, menyudagi "💰 Xarajatlar"
(o'rniga "💰 Pul yig'imi"), `core/topshiriq.ts`dagi
`topshiriqYarat`/`topshiriqBalli`/`Yaratish` (chaqiruvchisi qolmadi).

QOLDI — "tarix hech qachon o'chmaydi": `expenses` jadvali,
`submissions.tur='xarajat'` CHECK va `yakunla()`dagi tarmoq (tasdiq
kutayotgan eski yozuv baribir yopilishi kerak).

## Pul yig'imi — `tolov_sikllari`ning IKKINCHI TURI, yangi tizim emas

Admin istalgan paytda yig'im boshlaydi ("Internet puli, har kishidan
30 000"), guruhga karta bilan e'lon ketadi, odam chek tashlaydi, admin
tasdiqlaydi, guruhda "falonchi shuncha to'ladi" chiqadi, to'lamaganlarga
har 5 soatda DM boradi.

Buning uchun ikkinchi to'lov tizimi YOZILMADI. Yig'im —
`tolov_sikllari.tur = 'yigim'` qatori, to'lovlar esa o'sha `tolovlar`
jadvaliga `sikl_id` bilan tushadi. Natijada chek yuborish, admin
tekshiruvi (haqiqiy summa hal qiladi), `tolov_tuzatish` bilan qo'lda
"to'ladi/to'lamadi", dashboard, ro'yxatlar, odam kartochkasi va guruh
e'loni — hammasi kvartira to'lovi bilan BITTA kod (`core/tolov.ts`,
`bot/handlers/tolov.ts`). `bot/handlers/yigim.ts` da faqat yig'imga xos
qism: boshlash, e'lon qilish, summa/muddat, yakunlash.

Ikki turning farqi ataylab uchtagina:

- **`davr` yo'q, `nom` bor.** Yig'im kalendar oyiga bog'lanmaydi.
  `siklOyi()` `davr` bo'lmasa nomni qaytaradi, `siklSarlavhasi()` esa
  "Avgust oyi" / «Internet puli» ni beradi — umumiy ko'rinishlar "oyi"
  so'zini o'zi yozmaydi.
- **MUDDAT SURATI OLINMAYDI.** `muddatiOtganSikllar` `tur='oylik'` bilan
  cheklangan va `muddatSuratiniYangila` yig'imda darrov `null` qaytaradi.
  Yig'imda "muddatda qancha yetmagan edi" degan savol yo'q — pul
  yig'ilmaguncha eslatma davom etadi, xolos.
- **Bir vaqtda BITTA ochiq yig'im** — bazadagi qisman UNIQUE indeks
  (`tolov_sikllari_ochiq_yigim_uniq`). Aks holda a'zo chek tashlaganda pul
  qaysi yig'imga tushishi noaniq bo'lardi.

`tur = 'oylik'` filtri `core/tolov.ts`dagi HAMMA "sikl qidirish"
so'roviga qo'yilgan (`siklniDavrBoyichaOl`, `sikllarRoyxati`,
`muddatiOtganSikllar`, `joriySikl`ning eski sikllarni yopishi). Bittasi
tushib qolsa yig'im kvartira puli hisobiga aralashib ketardi — yangi
so'rov yozganda shuni unutmang. Bitta id bo'yicha o'qish (`siklniOl`)
ataylab filtrsiz: u yerda qaysi sikl kerakligi allaqachon ma'lum.

Eslatma ham alohida: `jobs/reminders.ts` `yigimEslatmalari` — SOATLIK
(`yigimEslatmaSoat`, standart 5), muddatdan MUSTAQIL, `tolov_holat`dagi
yangi `oxirgi_eslatma_ts` ustuni bilan. Oylik to'lovniki KUNLIK va muddat
oynasiga bog'langan (`tolovEslatmaKuni`) — shu sababli ikkita funksiya.
To'xtashi uchun bayroq yo'q: qarzi qolmagan odam `yigimEslatmasiKerakmi`
dan o'tmaydi, ya'ni tasdiq tushishi bilan eslatma o'zidan to'xtaydi.

## "Uyga nima kerak" ro'yxati — ro'yxat bir kishining xotirasida turmasin

ILDIZ MUAMMO: yig'im e'lon qilinganda "nima olamiz" ro'yxati har safar
KALTA chiqardi — bumaga, hammom azeliti, oshxona azeliti va tamom. Sabab
ro'yxatning o'zida emas edi: nima tugaganini faqat admin eslardi. Uyda
yashovchi odam bumaga tugaganini ko'radi-yu, aytishni unutadi.

`kerakli_narsalar` jadvali + `core/narsalar.ts` + `bot/handlers/narsalar.ts`.
Tuzilishi `navbat_vazifalari` bilan ataylab bir xil (tartib, faol,
emoji nomdan ajratiladi, soft-delete), ikkita farqi bor:

- **`kod` yo'q.** Navbat vazifasining kodi `turns.ishlar` JSONB kaliti
  bo'lgani uchun o'zgarmas edi; narsaning tarixiy kaliti yo'q — yig'imga
  uning NOMI nusxalanadi (`tolov_sikllari.narsalar TEXT[]`), ya'ni keyin
  nomi o'zgarsa ham eski e'lon o'z matnida qoladi (`talab` muzlatilgani
  bilan bir xil qoida).
- **Holatni HAR KIM o'zgartiradi**, admin emas. Ro'yxatning kaltaligi
  aynan shundan kelib chiqqan edi, shuning uchun "tugadi" belgilash va
  ro'yxatga yangi narsa qo'shish hammaga ochiq. Ro'yxatning O'ZINI
  tahrirlash (nom, ro'yxatdan chiqarish, "Olindi" bilan tozalash) —
  admin qo'lida.

Uchta bog'lanish:

1. Kimdir "tugadi" bossa **adminlarga DM** ketadi (guruhga emas — bumaga
   butun guruhni bezovta qiladigan xabar emas, lekin yig'imni admin
   boshlaydi). `narsaTugadi` `tugadi IS NULL` sharti bilan yozadi, ya'ni
   ikki kishi ketma-ket bossa ikkinchi DM ketmaydi va "kim birinchi
   aytdi" saqlanadi.
2. Yig'im boshlanganda kerakli narsalar **nomlari nusxalanadi** va
   e'lon/DM/panelda ro'yxat bo'lib chiqadi (`narsalarBloki`).
3. Yig'im yakunlanganda **faqat o'sha yig'imga biriktirilgan** narsalar
   tozalanadi (`narsalarOlindi(nomlar)`) va guruhga "olib kelindi" yoziladi.
   Yig'im davomida yangi tugagan narsa ro'yxatda qoladi — u hali olinmagan.

Boshlang'ich ro'yxat `db/schema.sql` da BIR MARTA (`narsalar_seed`
bayrog'i) quyiladi: bumaga, ikkala azelit, musor paketi, gubka, idish
yuvish suyuqligi, qo'l sovuni, kir yuvish kukuni.

## `oraliq_kun` — navbat o'rtasida bajariladigan vazifa + o'z eslatmasi

`navbat_vazifalari.oraliq_kun` (standart 0 = o'chiq). `> 0` bo'lsa:

- Vazifa navbat BOSHLANGANIDAN `oraliq_kun` kun o'tgach ochiladi —
  global "oxirgi kun" qulfidan MUSTAQIL (`core/rotation.ts`
  `vazifaOchiqmi`). Musorni navbat oxirini kutmasdan tashlash kerak.
  Panel/callback shu bo'yicha har vazifani alohida tekshiradi; ochilmagan
  vazifa panelda 🔒, tugmasi yo'q.
- `jobs/reminders.ts` `oraliqVazifaEslatmalari` — o'sha kundan boshlab,
  vazifa BIRINCHI marta bajarilgunicha (`bajarilganMarta >= 1`), xona
  a'zolariga har `config.eslatmaOraligiSoat` (5) soatda DM. "Oxirgi kun"
  eslatmasidan (`navbatEslatmalari`) ATAYLAB alohida funksiya — u
  muddatga yaqin, bu navbat o'rtasida ishlaydi.

Xonaning istalgan a'zosi "✅ Tugatdim" bossa `bajarilgan` 1 ga yetadi va
keyingi tekshiruvda `continue` bo'ladi — eslatma o'zidan to'xtaydi,
alohida bayroq yo'q (`turns.oxirgi_ping` bilan bir xil "holatdan qayta
hisoblash" intizomi). Har vazifaning oxirgi eslatma vaqti
`turns.oraliq_eslatma` JSONB da `{ "<kod>": "<ISO ts>" }`.

Musor: `db/schema.sql` `musor_oraliq_seed` bayrog'i bilan BIR MARTA
`oraliq_kun = 3` qo'ygan, keyin `musor_oraliq2_seed` uni 2 ga tushirgan
(faqat hali 3 turgan bo'lsa) — uy talabi "2-kuni eslatsin".

## `takror_soni` — bir navbatda bir necha marta bajariladigan vazifa

`navbat_vazifalari.takror_soni` (standart 1) = vazifa navbat davomida necha
marta bajarilishi shart. Musor = 2 (idish 5 kunlik navbatda odatda bir
marta to'lib qoladi). `db/schema.sql` musorni `settings`dagi
`musor_takror_seed` bayrog'i bilan BIR MARTA 3 rasm × 2 marta qilib
qo'yadi — keyin admin `⚙️ Vazifalar` dan o'zgartiradi, `db:setup` ustidan
yozmaydi.

Har "marta" o'z rasmlari bilan alohida yopiladi. Yopilgan martaning
rasmlari `turns.ishlar[kod].tarix[]` ichiga ko'chiriladi, `photo_ids`
bo'shatiladi — keyingi marta toza boshlanadi. `ishRasmlari(belgi)` faqat
JORIY martani qaytaradi (jonli progress uchun), `barchaRasmlar(belgi)` esa
`tarix` + joriy (yakuniy albom uchun). `navbatRasmlari` `barchaRasmlar`ni
ishlatadi — musorning ikkala tashlash dalili ham guruhga chiqadi.

`ishBelgila`ning `jsonb_set` endi TO'LIQ ALMASHTIRMAYDI, MERGE qiladi
(`COALESCE(ishlar->kod,'{}') || jsonb_build_object(...)`): aks holda
oldingi marta yopilganda yozilgan `bajarilgan`/`tarix` keyingi martaning
birinchi rasmida o'chib ketardi.

## Rasm chegarasi: `rasm_soni` minimum, `RASM_MAX` texnik shift

`rasm_soni` (1..`RASM_SONI_MAX`=10) — bir martani yopish uchun eng kam
rasm. `RASM_MAX` (20) — bitta martada saqlanadigan eng ko'p rasm, sof
texnik chegara. "Qancha bo'lsa yuborsa bo'ladi, faqat kerakli sondan kam
emas" — shu ikkisi. Jonli xabar `min(100, soni/rasm_soni*100)` foizini
ko'rsatib boradi.

## Rasm yo'qolishi: uchta sabab, uchta qoida

"9 ta rasm tashlasam 5 tasi tushyapti" — Telegram albomni bir nechta
ALOHIDA yangilanish qilib, ko'pincha bir vaqtda yetkazgani uchun. Uchta
mustaqil sabab bor edi, uchalasi ham tuzatilgan; yangi kod yozganda
uchalasini ham buzmang:

1. **Kerakli sondan ortiq rasm rad etilmaydi.** `rasm_soni` — MINIMUM
   ("shuncha kelsa bajarilgan"), maksimum esa `config.RASM_MAX` (10).
   Ilgari `ishBelgila` dagi `jsonb_array_length(...) < kerak` sharti
   ortiqchasini ataylab tashlab yuborardi: musorga bitta rasm yetarli
   bo'lgani uchun albomdagi 3 tadan 2 tasi yo'qolardi.

2. **Vazifa to'lgach `flow_state` TOZALANMAYDI.** Ilgari `holatTozala()`
   chaqirilardi va albomning qolgan rasmlari hech qanday holatga tushmay,
   mutlaqo jimgina yo'qolardi. Endi holat turaveradi — keyingi rasm ham shu
   vazifaga tushadi, boshqa vazifa tugmasi bosilsa holat o'zidan almashadi,
   hech nima bosilmasa 15 daqiqada eskiradi. Holat faqat yakuniy
   topshirishda, "✖️ Bekor qilish"da yoki navbat yopilganda tozalanadi.

3. **Har rasmga yangi xabar YOZILMAYDI.** Bitta "jonli" xabar tahrirlanib
   boradi (`state.ts` `sorovniTahrirla`) — 9 ta rasm ilgari 18 ta xabar
   tug'dirardi va Telegram flood chegarasi ularni tashlay boshlardi. Panel
   esa faqat OXIRGI vazifa to'lganda bir marta qayta chiziladi:
   `ishBelgila` atomik bo'lgani uchun `yangiToldi` butun albom davomida
   rosa bir marta `true` bo'ladi.

Qo'shimcha ish oqimida (`handlers/photos.ts`) xuddi shu poyga bor edi —
rasmlar `flow_state` ichida o'qib-yozish bilan yig'ilardi. U ham atomik
qilindi (`state.ts` `ishRasminiQosh`), va `sorov`ni yozish uchun butun
holatni bosib yozmaydigan `sorovniYoz` ishlatiladi.

Guruhga yuborishda `.slice(0, 10)` o'rniga `group.ts` `albomYubor()` —
rasm 10 tadan ko'p bo'lsa bir nechta albomga bo'linadi (`GURUH_ALBOM_MAX`
gacha). Ilgari 10 tadan ortig'i bazada qolsa ham tasdiqlovchiga
ko'rinmasdi.

## Navbat vaqti ham sozlamada: sikl uzunligi va joriy muddat

`config.siklKuni` (5) va `config.majburiyOchilishKuni` (1) endi faqat
STANDART qiymat — haqiqiysi `settings` jadvalidan (`navbat_sikl_kuni`,
`navbat_majburiy_kuni`) `core/rotation.ts` `navbatSozlamalari()` orqali
o'qiladi va Admin Panel → 🧹 Navbat → ⚙️ Navbat sozlamalari'dan
o'zgartiriladi.

Sabab: navbat guruh tasdig'ini kutib 3 kun cho'zilib ketgach, admin uni
keyingi xonaga o'tkazsa yangi muddat baribir `now + 5 kun` bo'lardi — uy
jami ikki sikl (8+ kun) tozalanmay qolardi va buni kodni tahrirlamasdan
qisqartirib bo'lmasdi.

Ikkita ALOHIDA boshqaruv, ataylab aralashtirilmagan:

- **Sikl uzunligi** (`siklKuniniOrnat`) — faqat KELGUSI navbatlarga.
  `tolovTalabiniOrnat` bilan bir xil qoida: davom etayotgan davrning sharti
  qayta yozilmaydi.
- **Joriy navbat muddati** (`muddatniOzgartir`) — faqat SHU navbatga,
  "bugundan boshlab N kun". `0` = bugun kechgacha (Toshkent bo'yicha
  23:59); `now() + 0` bo'lsa muddat o'sha soniyada o'tib ketardi.

`navbatSozlamalari()` ATAYLAB keshlanmaydi. `core/tolov.ts`dagi
talab/kartadan farqli o'laroq bu qiymat navbat YARATILAYOTGAN paytda
o'qiladi — issiq Vercel instansiyasidagi eskirgan kesh butun bir siklning
muddatini buzardi, bitta indeksli so'rov esa arzon.

`majburiyOchildimi(muddat, ochilishKuni, hozir?)` sof qoldi — qiymat
parametr sifatida beriladi, xuddi `bot/text.ts`ga vazifalar ro'yxati
berilgani kabi. `MAJBURIY_DOIM_OCHIQ` (999) — "hech qachon qulflanmasin".

Muddat o'zgarishi JIMGINA bo'lmaydi: guruhga e'lon chiqadi va navbatdagi
xona a'zolariga DM ketadi — muddatni bildirmasdan surish adolatsiz bo'lardi.

## Guruh admini haqidagi shikoyat — u tasdiqlaguncha guruhga chiqmaydi

`SHAXSIY_KORIB_CHIQUVCHI_ID` (config.ts, Jamshidbek) haqidagi shikoyat
darrov guruhga chiqmaydi: faqat UNING DM'iga boradi (boshqa adminlarga ham,
`/shikoyatlar`ga ham emas), qarorni ham faqat u qiladi. "✅ Tasdiqlash"
bosilganda birinchi marta guruhga chiqadi; rad etilsa — hech qachon.
Boshqalar haqidagisi o'zgarmagan. Yagona qoida — sof `guruhdanUshlanadimi`
(`core/reports.ts`, testlangan); `guruhXabarniYangila` shu bilan to'siladi,
shuning uchun uni chaqiradigan har bir joy avtomatik bo'ysunadi.

Qoida yashirin EMAS: yozuvchiga "kimni tanlash" qadamida va "Qabul qildim"da
`ADMIN_SHIKOYATI_IZOH` ochiq aytiladi.

## Admin xabari — e'lon, ikkinchi tasdiqlash tizimi emas

`bot/handlers/xabar.ts`: admin o'zi yozgan matnni navbatdagi xonaga /
hammaga / bitta xonaga / bitta odamga / guruhga yuboradi. Avtomatik
eslatmalar qat'iy matnli, uydagi kutilmagan holatni ("musor navbatdan
oldin to'lib ketdi") ayta olmaydi — shuning uchun bor.

ATAYLAB hech qanday "bajarildi" holati yoki tasdiq yo'q. Ish
qilinganini ko'rsatish yo'li o'zgarmagan: a'zo mavjud ish tugmasini bosadi
("♻️ Musor tashladim"), u `submissions`ga tushadi va guruh tasdiqlaydi.
Yangi topshiriq turi qo'shishdan oldin shu yo'lni kengaytirish mumkinmi
degan savolga javob bering — parallel oqim yaratmang.

Yetmagan odamlar hisobotda ISM bilan ko'rsatiladi: `shaxsiy()` bloklangan
hisobni ham `false` qaytaradi, "yuborildi" deb qo'yish adminni
chalg'itardi.

## Navbat tartibi — aylanma, `rooms.tartib` da ochiq

`keyingiXona` = `tartib` bo'yicha keyingisi, oxiridan boshiga (`keyingiJoy`
sof funksiya). Uyda 4 → 3 → 2 → 1 → 4.

Ilgari "u yoq-bu yoq" edi (1 → 2 → 3 → 4 → 3 → 2 → 1 → 2) va yo'nalish
oldingi navbatdan TAXMIN qilinardi. Uy amalda aylanib yurardi; farq
chekkada chiqdi: 1-xonadan keyin bot yana 2-xonani tanladi (27-avgustda
admin bir daqiqada qo'lda 4-xonaga o'tkazgan, 20-sentabrda 2-xona ketma-ket
olgan). O'rtadagi xonalar navbatni ikki barobar ko'p olardi.

Uyning yo'nalishi `db/schema.sql` `navbat_aylanma_seed` da BIR MARTA
`tartib`ga yozilgan (faqat seed tartibi o'zgarmagan bo'lsa). `tartib` UNIQUE
— qayta raqamlash har doim avval manfiyga surib, keyin bajariladi
(`tartibniOrnat` ham xuddi shunday). Admin **⚙️ Navbat sozlamalari → 🔢
Navbat tartibi** dan "4 3 2 1" deb yozadi (`tartibniOqi`: har xona aynan bir
marta), o'zgarish guruhga e'lon qilinadi.

`tartib` endi navbat YO'NALISHI, ro'yxat tartibi emas: a'zolar ro'yxati
(`azolarMatni`) va xona tanlash `raqam` bo'yicha. Tarixga qaralmaydi — admin
qo'lda o'tkazsa keyingisi o'sha xonadan hisoblanadi.

## "🗑 Musor to'ldi" — signal, ikkinchi tasdiqlash oqimi EMAS

`core/signal.ts` + `navbat_signallari`. Istalgan a'zo (pastki menyu, guruh
paneli, admin navbat paneli) bosadi → navbatdagi xonaga DM, guruhga bitta
qator, xabar berganga javob. Admin "📣 Xabar yuborish" bu ishni to'rt qadam
va matn bilan qilardi — amalda hech kim qilmasdi.

Signal faqat "hozir kerak" degan turtki: musor vazifasini (`oraliq_kun`
qulfidan qat'i nazar) OCHADI (`panelniYubor`, `navbat_ish`), javob esa
mavjud yo'l — rasm + "✅ Tugatdim". `navbat_tugat` handleri `martaniYop`
dan keyin `signalniYop` qiladi; DM'dagi "🗑 Tashladim" mavjud rasm oqimini
(`vazifaRasminiBoshla`) ochadi. Faqat vazifa to'liq bajarilgan (2/2) yoki
navbat topshirilgan bo'lsa "Tashladim" rasmsiz yopadi — rasm yozadigan joy
yo'q.

Ochiq signal navbat+vazifa bo'yicha BITTA (qisman UNIQUE +
`ON CONFLICT … WHERE hal_qilindi IS NULL DO NOTHING`). Eslatma
`jobs/reminders.ts` `signalEslatmalari`: `oxirgi_eslatma` lahzasidan
`eslatmaOraligiSoat`, faqat joriy navbatning signali; ochiq signal bor
vazifaga `oraliqVazifaEslatmalari` yubormaydi (bir soatda ikkita DM
kelmasin). Kod `MUSOR_KOD = "musor"` — `kod` o'zgarmas.

## Musor navbati — BITTA odam, MUDDATSIZ, tasodifiy, tasdiqsiz

`core/musor.ts` + `musor_kunlari` + `bot/handlers/musor.ts`. Xona navbatidagi
"Musor" vazifasi (5 kun × 3 rasm × 2 marta × boshqa xonalardan 3 tasdiq) uyga
yaramadi: uni xona emas bitta odam tashlaydi va tasdiq kutish navbatni kunlab
osib qo'yardi. `db/schema.sql` `musor_kunlik_seed` eski vazifani BIR MARTA
`faol = false` qildi (admin "⚙️ Vazifalar"dan qayta yoqishi mumkin, `db:setup`
ustidan yozmaydi).

Tarixi: avval har kuni yangi odam, keyin har ikki kunda (`MUSOR_NAVBAT_KUNI`).
Ikkalasida ham muddat tugagach bosilmagan navbat "o'tkazildi" bo'lib o'zi
keyingisiga o'tardi — musor esa tashlanmay qolardi. Uyning talabi: **navbat
odam "✅ Tashladim" bosmaguncha keyingisiga O'TMAYDI**, bosishi bilan esa
keyingi odamga DARROV xabar boradi. `MUSOR_NAVBAT_KUNI` va `tugash` shundan
olib tashlandi.

**Nega `submissions` kengaytirilmadi** ("parallel oqim yaratmang" qoidasi):
u `turn_id` va uch kishilik tasdiq tizimiga bog'langan, aynan shu talab
rad etilgan edi ("qolganlar tasdiqlashi shart emas"). Bu yerda tasdiq yo'q,
navbatchi xona emas odam — shu sababli ataylab kichik alohida jadval.

Qoidalar:

- **Qator = bitta odamning navbati.** `sana` — TAYINLANGAN kun; tugash sanasi
  yo'q (`tugash` ustuni faqat eski qatorlar tarixi uchun bazada qoldi, kod
  o'qimaydi ham, yozmaydi ham). Bir kunda bir necha qator bo'lishi mumkin
  (Sorabek 10:00 da tashladi → Ali o'sha kuni tayinlandi), shuning uchun
  `sana UNIQUE` va davr kesishmasligi (EXCLUDE) cheklovlari tushirilgan —
  ularning o'rniga bitta ishonchli cheklov: **bir vaqtda ko'pi bilan BITTA
  ochiq (`kutilmoqda`) navbat** (`musor_kunlari_bitta_ochiq`, qisman UNIQUE
  indeks). INSERT nishonsiz `ON CONFLICT DO NOTHING` bilan parallel
  chaqiruvda jim qaytadi. "Hozirgi navbat" = `ochiqNavbatniOl()`.
- **Keyingisini tayinlash bosish paytida** (`musorniBajar` → `keyingisiniTayinla`),
  vaqt bilan emas. Natijada `keyingi` qaytadi va handler `navbatniElonQil`
  bilan darrov guruhga e'lon + o'ziga DM yuboradi (kechasi ham — bu odamning
  o'z harakati). Tayinlash yiqilsa bosish yo'qolmaydi (u allaqachon yozilgan,
  xato log qilinadi), zaxira yo'l keyin tayinlaydi.
- **Zaxira yo'l** (`joriyMusorniTayinla`, eslatma tekshiruvidan har
  yangilanishda): ochiq navbat yo'q bo'lsa (birinchi ishga tushish, tayinlash
  yiqilgan) yoki navbatchi botdan ketgan (`users.faol = false` → navbat
  "o'tkazildi" ga o'tadi, aks holda u hech kim bosa olmaydigan tugmada abadiy
  osilib qolardi). Faqat ertalabdan (`MUSOR_ERTALAB_SOAT`, 8:00) keyin: o'zi
  bosmagan tayinlash tunda odamni uyg'otmasin. Navbat bor bo'lsa ertalabgacha
  ham qaytadi — "Musor to'ldi" tunda ham navbatchini topadi.
- **Tasodifiy, lekin adolatli** — `musorchiTanla` (sof, testlangan): hamma
  faol a'zo bir martadan navbat olmaguncha raund (`sikl`) tugamaydi; yangi
  raundning birinchi navbatida oldingi navbatchi tushmaydi ("oldingi" =
  `ORDER BY id DESC`, `sana` emas — bir kunda bir necha qator bo'ladi).
- **E'lon** (`navbatniElonQil`): guruhga "navbat kimda" (mention) + navbatchiga
  DM, ikkalasida "✅ Tashladim". `elonniEgalla` — tugma bosish va
  `eslatmalarniTekshir` bir vaqtda e'lon qilmasin. Yetmagan e'lon eslatma
  tekshiruvi orqali TUNDA qayta urinilmaydi.
- **Eslatma** (`musorEslatmasiKerakmi`, sof): navbatning
  `MUSOR_ESLATMA_KUNI` (2)-kunidan boshlab HAR KUNI, `MUSOR_ESLATMA_SOATLARI`
  (8, 14, 20) da, faqat navbatchining o'ziga, tashlamaguncha — navbat
  o'tmagani uchun boshqalar shunga qaram. Matn kun raqamini aytadi (3-kundan
  qattiqroq). HOLATDAN hisoblanadi: bugun yetib kelgan eng so'nggi soat
  uchun eslatma `oxirgi_eslatma` dan keyin ketmagan bo'lsa — ya'ni bot
  soatlab o'chiq turib yoqilsa o'tgan uch soat uchun BITTA xabar. Orasi
  kamida `MUSOR_ESLATMA_ORALIQ_SOAT`. Yetmagan eslatma hisobga kirmaydi
  (`eslatmaniQaytar`). DM'lar bitta tur (`ESLATMA.musor`) — yangisi
  eskisining o'rniga keladi.
- **Bajarish**: faqat O'Z navbati, faqat ochiq bo'lsa (`musorniBajar`).
  Boshqalarning tasdig'i yo'q. Rasm IXTIYORIY va ikki yo'l bilan: tugma
  bosgach 30 daqiqa ichida kelgan rasm shu navbatga qo'shiladi (navbat
  qayta o'tmaydi); ochiq navbati bor odam rasm tashlasa o'sha rasm BILAN
  bajariladi va navbat o'tadi (`photos.ts` oxirgi tarmog'i, faqat hech qanday
  `flow_state` yo'q bo'lganda). Rasm guruhga e'longa javob sifatida chiqadi,
  e'lonning o'zi esa TAHRIRLANADI.
- **"O'tkazildi"** endi faqat navbatchi botdan ketganda (yuqorida) paydo
  bo'ladi va ORQAGA qaytmaydi; eski qatorlarda ham saqlanadi. Ayblov yo'q.
- **Hisob** (`/musor`, `musorHisobi`) — navbat tushgan / tashlagan / o'tkazgan.
  REYTING EMAS: tartib ism bo'yicha, o'rin/ball/medal/jarima yo'q
  (`musorText.test.ts` tekshiradi). Hammasi qatorlardan qayta
  hisoblanadi, agregat ustun yo'q. Bajarilish `faollik`ka ham "musor" bo'lib
  yoziladi (navbatiga bir marta, `musorniBajar` ichida).
- **"🗑 Musor to'ldi"** endi xona signali emas: joriy navbatchiga turtki
  (`MUSOR_TURTKI_ORALIQ_SOAT` ichida bir marta). Eski `core/signal.ts` va
  `navbat_signallari` faqat allaqachon ochilgan signallarni yopish uchun
  qoldi — yangisi yaratilmaydi ("tarix hech qachon o'chmaydi").

Migratsiya: `db/schema.sql` oxiridagi "MUDDATSIZ MUSOR NAVBATI" bo'limi
(`sana_key`, `davr_kesishmaydi`, `tugash_chk` tushiriladi, `tugash` nullable,
`bitta_ochiq` indeksi). Bu "faqat oxiriga qo'shing" qoidasidan BIR MARTALIK
istisno: oldingi blokdagi `tugash SET NOT NULL`, `tugash = sana` to'ldirish va
EXCLUDE qo'shuvchi bayonotlar olib tashlandi — aks holda har `db:setup` ularni
qaytarib, bir kunda ikki qator bo'lgan bazani yiqitardi. Eski sxemadan o'tish
va idempotentlik lokal PGlite'da sinalgan (haqiqiy bazada emas).

Qo'lda o'zgartirish kerak bo'lsa (masalan navbatchi safarda): `users.faol =
false` qilinadi — navbat keyingi zaxira tekshiruvda (ertalab 8:00 dan keyin)
o'tkazilib, keyingisi tayinlanadi. Joriy qatorni admin paneldan almashtirish
yo'q.

## Shaxsiy chat tozaligi — `bot/tozalash.ts`, `bot_xabarlari`

Chat bo'limdan bo'limga o'tilgan sari to'lib ketardi: `korishXabar` faqat
menyudagi sakkizta ko'rinishni almashtirardi, "Mening navbatim", admin
panel, buyruqlar javobi va inline tugmalardan kelgan xabarlar esa qolib
ketardi; har 5 soatlik eslatma ham ustma-ust yig'ilardi. Har handlerga
"eskisini o'chir" yozish o'rniga — bitta middleware (`chatTozalash`, xato
chegarasidan keyin, hamma handlerdan oldin):

- Shaxsiy chatdagi HAR yangilanishda bot SHU chatga yuborgan xabarlar per-update
  API transformer orqali `ekran` ro'yxatiga yoziladi — yangi handler ham
  o'zidan qamraladi. Buyruq yozuvi (`/musor`) ham yoziladi.
- `bolimTugmasimi` (pastki menyu tugmasi yoki buyruq) kelsa, oldingi `ekran`
  ATOMIK olinadi (`DELETE … RETURNING`) va o'chiriladi (`deleteMessages`,
  100 talik bo'lak). Inline tugmalar bo'lim almashtirmaydi — ular o'z
  xabarini tahrirlaydi yoki shu bo'lim ichida qoladi.

O'CHMAYDIGANLAR (har biri amaliy sababdan):

- **Bildirishnomalar.** `shaxsiy()` va adminlarga chek/shikoyat yuborish
  `tozalanmasin()` (AsyncLocalStorage) ichida — aks holda to'lov qilgan
  ADMINning o'z chatiga kelgan tasdiq so'rovi u menyuni bosishi bilan
  yo'qolardi. Yangi "boshqalarga xabar" yo'li yozsangiz, shu ichida yuboring.
- **Fon xabarlari** (`bot.api` — transformer yo'q). Takrorlanadigan eslatmalar
  `shaxsiy(..., ESLATMA.<tur>)` bilan: shu odamga shu turdagi OLDINGI xabar
  o'chadi (`eslatmaniAlmashtir`). Turlar alohida — to'lov eslatmasi musornikini
  o'chirmasin.
- **Pastki menyuni olib yurgan xabar** (`reply_markup.keyboard`) — `menyu`
  kaliti, faqat YANGISI yuborilgach eskisi o'chadi.
- **Tirik jarayonning so'rovi** (`flow_state.sorov`) — u tugaganda
  `sorovniOchir` o'chiradi.
- Odamning o'z matni va rasmlari (chek, dalil).

Ro'yxat 100 ta bilan cheklangan; Telegram 48 soatdan eski xabarni
o'chirmaydi — `deleteMessages` ularni jim o'tkazib yuboradi. Tozalash HECH
QACHON xato tashlamaydi: xabar allaqachon yetkazilgan, tozalash qo'shimcha.

## "🙁 To'lay olmayapman" — `tolov_uzrlari`, faqat adminlarga

Kvartira puli ham, yig'im ham bitta tugma (`uzr:<siklId>` — sikl id
callback'da, eslatma bilan bosish orasida oy almashsa ham to'g'ri siklga
yoziladi). Sabab alohida QATOR (eskisi bosib yozilmaydi), adminlarga DM
(kartochka tugmasi bilan), guruhga HECH QACHON — chek rasmi bilan bir xil
maxfiylik.

Yozilgach shu odamga eslatma `UZR_TINIM_SOAT` (24) to'xtaydi:
`eslatmaNomzodlari` `oxirgiUzrTs` ni qaytaradi, `tolovEslatmasiKerakmi` /
`yigimEslatmasiKerakmi` `uzrTinimidami` dan o'tadi. To'liq to'xtatilmaydi —
qarz o'z-o'zidan yo'qolmaydi. `SiklOdam.uzr` — oxirgi sabab, dashboard
qatorida `💬`, kartochkada hammasi (`uzrlarTarixi`).

## Admin hisobotlari — `core/hisobot.ts`, baho emas

Har navbat yopilgach va har oy boshida adminlarga DM. Hech narsa YOZILMAYDI
va yangidan HISOBLANMAYDI — mavjud yozuvlar bir joyga to'planadi. Reyting
bilan chalkashtirmang: ball, o'rin, medal yo'q (`hisobotText.test.ts`
tekshiradi).

- **Navbat hisoboti**: navbat to'rt yo'l bilan yopiladi (tasdiq, admin
  yakunlashi, o'tkazish, /navbatber) — har biriga qo'shish o'rniga
  `navbatHisobotlari` "yopilgan, hisoboti ketmagan" navbatni qidiradi
  (`turns.hisobot_yuborildi IS NULL`). Webhook eslatma tekshiruvini javobdan
  KEYIN ishlatadi, ya'ni hisobot yopgan bosishning o'zidayoq ketadi.
- **Oylik**: `settings.oylik_hisobot_davr` — oxirgi yuborilgan `YYYY-MM`;
  bir necha oy o'tib ketsa ham faqat eng oxirgisi (`oylikHisobotKerakmi`).
  `QISQA_NAVBAT_SOAT` (1) dan qisqa navbat — darrov o'tkazilgan, sanalmaydi;
  topshiriqsiz yopilgani alohida sanaladi ("vaqtida" deb ko'rsatilmaydi).

Ikkalasi ham EGALLAB yuboriladi (`hisobotniEgalla`, `oylikHisobotniEgalla`):
`eslatmalarniTekshir` bir vaqtda bir necha joydan chaqiriladi, egallamasdan
adminlar bitta hisobotni ikki marta olardi. Hech bir adminga yetmasa —
bo'shatiladi, keyingi chaqiruvda qayta urinadi. Migratsiya mavjud yopilgan
navbatlarni "yuborilgan" deb belgilagan va oylik davrni o'tgan oyga
qo'ygan — deploydan keyin eski hisobotlar yog'ilmasin. Qo'lda: **📊
Hisobotlar** (`handlers/hisobot.ts`).

## Qo'llanma rasmi — `public/qollanma.png`

Uzun matnli `tanishtirish` ni deyarli hech kim o'qimasdi — uydagilar botda
nima borligini bilmay adminga so'rab kelardi. "ℹ️ Qanday ishlaydi?" endi
avval RASM yuboradi (`korishRasm`, `config.qollanmaRasm` URL — Vercel
`public/` ni statik beradi), matn "📖 Batafsil" da. Rasm yuborilmasa (lokal,
deploydan oldin) matnga qaytadi. Yangi a'zoga ham rasm. Admin guruhda
`/qollanma` — joylab pin qiladi.

Manba `public/qollanma.html`: tugma nomlari `keyboards.ts` bilan AYNAN bir
xil bo'lishi shart. O'zgartirgach PNG qayta chiqariladi (README) va URL'dagi
`?v=` oshiriladi — Telegram URL'ni keshlaydi. `tanishtirish` dagi navbat
tartibi qatori ham endi bazadan (`navbatTartibi`), qattiq yozilgan
"1 → 2 → 3 → 4" emas.

## 🧍 Uydoshlar — Mini App o'yini, REYTING EMAS

"Kim kimni qanchalik biladi" (archa botlaridagi kabi mexanika, o'z dizayni
bilan). Har kim personajini bezaydi va o'zi haqidagi 10 savolga javob
beradi; uydoshlar shu savollarga javob berib "7/10" oladi va egasining
tablosiga osiladi. Navbat/to'lov/`faollik`ka HECH QANDAY ta'siri yo'q.

- Qismlar: `core/uydosh.ts` (sof: savollar, hazil, katalog, daraja —
  `uydosh.test.ts`), `core/uydoshBaza.ts` (SQL), `api/uydosh.ts` (yagona
  endpoint, `amal` bo'yicha), `public/uydosh/` (Mini App: `personaj.js` —
  SVG chizuvchi, `ilova.js`, `uydosh.css`).
- **Kim so'rayapti — faqat `initData` imzosidan** (`core/initData.ts`).
  Natijani server hisoblaydi, mijoz faqat variant raqamini yuboradi.
- **Menyu tugmasi matn, Mini App inline tugmadan ochiladi**
  (`uydoshKeyboard`): pastki klaviaturadan ochilgan Mini App `initData`
  olmaydi.
- **Bir odam bir egasi haqida bir marta** (UNIQUE). `kalit` — egasining
  javoblari test boshlanganda NUSXALANADI; keyin o'zgartirsa eski natija
  qolaveradi. Har javob `FOR UPDATE` ichida — ikki marta bosish birinchi
  tanlovni qaytaradi.
- Savol `kod`i va katalog `id`lari O'ZGARMAYDI (JSONB kalitlari),
  variantlar TARTIBI ham (javob indeks bilan saqlanadi).
  `personaj.js` dagi id'lar `KATALOG` bilan aynan bir xil bo'lishi shart.
- Yopiq kiyimlar `qulf` = boshqalar haqida TUGATILGAN testlar soni bilan
  ochiladi (pul emas). Saqlashda server tekshiradi.
- Test tugaganda egasiga DM (`uydoshTopshirdiMatni`); javobsiz egasiga
  "👉 Unga eslat" — `turtkiniEgalla`, 12 soatda bir marta.

### 2-bosqich: tilak, quti, rasm, chiroq, guruh o'yini, "Kim ko'proq?", Mafiya, yutuqlar

Hammasi O'YIN: `faollik`ka, navbatga, to'lovga yozmaydi. Sof qoidalar (testli):
`uydoshQuti.ts` (quti/hisobot/xonalar), `uydoshYilYakuni.ts`, `uydoshOyin.ts`,
`uydoshUmumiy.ts`, `uydoshMafiya.ts`, `uydoshYutuq.ts`, `uydoshRasm.ts`. SQL:
`uydoshBaza.ts`, `uydoshOyinBaza.ts`, `uydoshUmumiyBaza.ts`,
`uydoshMafiyaBaza.ts`, `uydoshStatistika.ts`. Telegram: `handlers/uydoshTilak.ts`,
`uydoshOyin.ts`, `uydoshMafiya.ts`. Jadvallar `schema.sql` oxirida (`uydosh_*`).

- **Tilak** (`uydosh_tilaklar`): (kimdan, kimga) bo'yicha BITTA qator, qayta
  yuborilsa matn yangilanadi. Mazmuni faqat EGASIGA (`tilaklarim`) va yozganga;
  boshqalar tablo qatorida faqat `tilak: true` (💌) ko'radi — mazmunni
  boshqa amalga qo'shmang. "💬 Javob berish" (`tilak_javob:<id>`) →
  `flow_state` `{tur:"tilak_javob"}` → yozganga DM.
- **Yangi yil qutisi** (`uydosh_maktublar`): yozish/o'chirish FAQAT
  `QUTI_OCHILISH` (2027-01-01 00:00 Toshkent) gacha. Ochilishdan oldin API
  faqat `{soni, ishoralar}` qaytaradi (🚪 N-xonadan / 🕵️ sirli / 💌 o'zingdan,
  alifbo tartibida — yuborish tartibi sirni ochmasin); imzosiz maktubda ochilgandan
  keyin ham `kimdan = null`. "Quting ochildi" DM — `uydosh_profil.quti_ochildi_ts`
  (bir marta, egallab yuboriladi, yetmasa qaytariladi).
- **Rasm** (`uydosh_rasmlar`, bytea): `rasmniOqi` dataURL, tur, hajm (2.5 MB) va
  JPEG/PNG baytlarini tekshiradi. `GET /api/uydosh?rasm=<uuid>` autentifikatsiyasiz
  (Telegram story serverlari uchun) — himoya uuid'ning topilmasligi, shuning uchun
  id HECH QACHON ketma-ket raqam bo'lmasin. Limit: 30 rasm/kun. `guruhgaJoyla`
  va `tabriknoma` faqat O'ZINING rasmini oladi; guruhga 6 soatda bir marta
  (`guruhga_joylandi`), tabriknoma 10/kun.
- **Chiroq / xonalar**: bir odam bir Toshkent kunida bitta chiroq
  (`uydosh_chiroqlar`, PRIMARY KEY); `room_id` bosilgan paytdagi — MUZLATILGAN.
  `testlar` esa hozirgi xona a'zolarining tugallangan urinishlari.
- **"🎅 Kim bu?"** (`uydosh_oyinlar/raundlar/raund_javoblari`): guruhda bir vaqtda
  BITTA o'yin — qisman UNIQUE indeks. Raund ham, javob ham atomik (`FOR UPDATE`,
  `raundniYop`) — ikki marta bosish/ikkita "⏭ Keyingi" raundni ikki marta
  oshkor qilmaydi. Misollar egasining O'SHA PAYTDAGI javoblari (`savollar`
  JSONB'da nusxa). O'yin hisobi faqat shu o'yin ichida — `faollik`ka yozilmaydi.
  2 soat jim tursa `eslatmalarniTekshir` (`jimOyinlarniYop`) yopadi.
- **"Kim ko'proq?"** (`uydosh_umumiy_ovozlar`): savol `kod`lari o'zgarmaydi. Ovozlar
  ANONIM — API hech qachon "kim kimga"ni qaytarmaydi, faqat ovoz beruvchining
  O'Z tanlovi (`menOvozim`). Unvon: birinchi o'rin va kamida 2 ovoz (tenglar hammasi).
- **Mafiya kechasi** (`uydosh_mafiya*`): kuniga bitta e'lon (`sana` UNIQUE), egasi
  vaqtni o'zi tanlaydi. Guruh tugmalari, Mini App va API bitta funksiyadan
  o'tadi (`mafiyaQoshilish`). Rol MAXFIY: faqat o'z DM'iga, guruh xabari va API'da
  YO'Q. "Jamoa yig'ildi" (6 kishi) va 30 daqiqa eslatma — `yiguldi_ts`/`eslatma_ketdi`
  lahzalari, bir marta. Eski "Davra" (12e5c10: `api/davra.ts`, `core/mafiya.ts`,
  `guruhSavoli.ts`, `yutuqlar.ts`) shu bilan takrorlangani uchun KODI olib tashlandi;
  jadvallari (`mafiya_kechalari`, `mafiya_qatnashuv`, `guruh_savollari`…) tarix sifatida qoldi.
- **Yutuqlar** — jadval yo'q, har o'qishda sonlardan hisoblanadi (`yutuqHisobi`).
- **Yil yakuni** — 2026-12-28 dan, faqat mavjud ma'lumotdan; PUL SUMMALARI va
  to'lov harakati hech qachon kirmaydi.
- **Tablo hisoboti** DM (`hisobotKerakmi`): 20:00 dan keyin, kuniga bitta,
  yangi tugallangan urinish bo'lsa va kamida 2 kishi o'ynagan. Hammasi
  `eslatmalarniTekshir` ichida, arzon tekshiruv (soat/sana) birinchi; egallash
  `hisobot_ts` bo'yicha atomik.
- Hali yo'q: ChatGPT'da chizilgan stikerlar (`/uydosh/stiker/*.png`, yo'q bo'lsa emoji)
  va karta fonlari (`/uydosh/karta/karta-N.jpg`, yo'q bo'lsa gradient).

## ♟ Shaxmat turniri — olimpiya tizimi, REYTING EMAS

`/turnir [sovg'a]` (faqat uy guruhida) yoki Mini App "♟ Turnirni boshlash". Qismlar: `core/shaxmat.ts`
(sof: `juftla`, `raundTugadimi`, `raundNomi`, `raundlarniGuruhla` — `shaxmat.test.ts`),
`core/shaxmatBaza.ts` (SQL), `handlers/shaxmat.ts`. Jadvallar `schema.sql` oxirida (`shaxmat_*`).

- **Hech kim "qatnashaman" bosmaydi.** `turnirBoshla` BITTA tranzaksiyada: faol odamlar soni
  (`< TURNIR_MIN` (3) → "kam", hech narsa yozilmaydi) → turnir → HAMMA `users.faol` qatnashchi →
  1-raund qur'asi (`juftla`) → `holat='ketmoqda'`. Yozilish bosqichi yangi turnirlarda YO'Q.
- **Bir vaqtda BITTA faol turnir** — qisman UNIQUE indeks (`holat IN ('yozilish','ketmoqda')`);
  `INSERT ... ON CONFLICT DO NOTHING` null qaytarsa — "bor".
- **Guruhda BITTA jonli "jadval" xabari** (`guruh_msg_id`), har natijadan keyin tahrirlanadi va jim
  pin qilinadi (`pinChatMessage(..., { disable_notification: true })`, xato ushlanadi — bot admin
  bo'lmasa turnir to'xtamaydi). Eng tepada sovg'a; tugagach — chempion va sovg'a (pin qoladi,
  tugmalar yo'q). Yangi turnir boshlanganda oldingi tugagan jadvalning pin'i yechiladi.
  Jadval matni — `text.ts: turnirJadvalMatni` (sof, `chekla` bilan); `jadvalniYangila` hammasini
  shu yerda yig'adi. `/turnir` ketayotgan turnirda yangi nusxani pastga chiqarib jonli xabarga
  aylantiradi (eskisidan tugma va pin olinadi).
- Partiya uchun alohida guruh xabari YO'Q; 1-raund juftliklari jadvalning o'zida. 2-raunddan
  boshlab guruhga qisqa `turnirRaundMatni` ("📌 To'liq jadval pin qilingan") + o'yinchilarga DM
  (`turnirRaqibDM`) + DM yetmaganlar haqida tashkilotchiga bitta xabar.
- **Natijani FAQAT tashkilotchi kiritadi** (`natijaKirit`: boshqa kishi → "ruxsat_yoq") — guruhda
  jadval tugmalari ("✍️ Natija kiritish" → joriy raund partiyalari → kim yutdi → "✅ Ha, X yutdi"),
  yoki Mini App tablosida (`shaxmatNatija`, `showConfirm` bilan). Ikkalasi bitta `turnirNatija`dan
  o'tadi. Tasdiq bosqichi shart: `shaxmat_natija` → `natijaKirit(..., faqatTekshir=true)`,
  `shaxmat_tasdiq` haqiqatan yozadi — mis-tap finalni yopib yubormasin. Tashkilotchi hal bo'lgan
  natijani ham o'zgartira oladi, lekin FAQAT joriy raundda (`eski`): keyingi raund tashlangach
  o'tmish o'zgarmaydi. Durang yo'q — qayta o'ynaladi.
- `natijaKirit`/`keyingiRaund`/`qurniTashla` turnir qatorini `FOR UPDATE` qulflaydi (doim turnir →
  partiya tartibida): ikki bir vaqtdagi natija raundni ikki marta yaratmaydi. `davomEttir`
  (`keyingiRaund`) har natijada chaqiriladi — `ozgardi=false` bo'lsa ham: yiqilgan raund yaratish
  keyingi bosishda tiklanadi. Jadval natija oxirida BIR marta yangilanadi.
- Toq sonda bitta dam oluvchi (`qora_id IS NULL`, yaratilishdayoq `golib_id = oq_id`); avval dam
  olgan odam iloji bo'lsa qayta dam olmaydi. Dam olish partiyasiga natija kiritilmaydi.
- **ESKI `yozilish` turnir** (avvalgi tizimdan bazada qolgan): `qurniTashla` avval HAMMA faol
  uy a'zosini qatnashchi qiladi (`ON CONFLICT DO NOTHING`), keyin qur'a tashlaydi. Tashkilotchi
  `/turnir` (guruh) yoki Mini App `shaxmatQura` bilan; boshqalarga "hali boshlanmagan" deyiladi.
  Qo'shilish/chiqish/odam qo'shish kodi OLIB TASHLANDI (ustunlar bazada qoladi — tarix o'chirilmaydi).
- **Eski tugmalar**: eski xabarlarda `shaxmat_qosh`, `shaxmat_qura`, `shaxmat_odamlar`, `shaxmat_ortga`
  kabi endi yo'q tugmalar qolgan. `register` OXIRIDA `/^shaxmat_/` ushlagichi turadi ("Bu tugma
  eskirgan — guruhda /turnir yozing"); uni aniq handlerlardan OLDIN qo'shmang.
- Guruh tugmalari va `api/uydosh.ts` bitta funksiyalardan o'tadi: `turnirBoshlash`, `turnirQura`,
  `turnirNatija`, `turnirSovgaQoy`. Mini App: `shaxmat` (tablo; har partiyada `id`, har raundda `joriy`),
  `shaxmatOch`, `shaxmatQura`, `shaxmatNatija`, `shaxmatSovga`. Bosh sahifada `V.shaxmatKarta()` —
  turnir ketayotgan/tugagan bo'lsa ixcham karta (kirganda jadval ko'rinsin).
- 🎁 Sovg'a: `shaxmat_turnir.sovga` (NULL = virtual, `tasodifiySovga`). `/turnir <sovg'a>`, `/sovga` va Mini App
  `shaxmatSovga` → `turnirSovgaQoy` (`sovganiTozala`, faqat tashkilotchi, faqat faol turnir). Chempion e'loni
  sovg'ani + faxriy finalchini aytadi, ikkalasiga DM (yetmasa jim). Ochko EMAS.
- Ochko, reyting, medal YO'Q; `faollik`, navbat, to'lovga bog'lanmagan. Sxema o'zgarmadi (`msg_id` ustuni
  endi ishlatilmaydi).

## Vercel: never `sql.end()` inside a request handler

`db/index.ts`'s `sql` is one connection pool at module scope, shared by *every* invocation on a
warm instance. `api/webhook.ts` already treated it that way; `api/cron.ts` did not — it called
`sql.end({ timeout: 5 })` in a `finally`, written back when the project still assumed one
connection per request. In production that closed the shared pool out from under other requests
still in flight on the same instance, producing a `CONNECTION_ENDED` cascade. Fixed by deleting
the call and leaning on `postgres.js`'s own `idle_timeout`.

If you add a new `api/*.ts` entry point, do not add cleanup that tears down a resource other
concurrent invocations might still be using.

## Layering

| Layer | Rule |
|---|---|
| `src/core/*` | SQL + business logic. **No grammY imports.** |
| `src/bot/text.ts` | Every user-facing string. Pure functions, no DB, no `ctx`. |
| `src/bot/keyboards.ts` | Every button and callback-data string. |
| `src/bot/handlers/*` | Telegram wiring only — call core, render via text.ts, reply. |
| `src/jobs/*` | Scheduled work; takes `Api`, calls core + `bot/group.ts`. |

Messages are HTML (`parse_mode: "HTML"`). Escape user-supplied text with `esc()`, format
money with `pul()`, and pass long output through `chekla()` (Telegram's 4096-char cap).

## No in-memory state

Serverless functions do not persist memory between invocations. Anything that must survive a
restart lives in Postgres:

- `flow_state` — multi-step conversations (`src/bot/state.ts`, `Flow` union type). Add a new
  step by extending `Flow` and dispatching in `handlers/messages.ts`.
- `pending_photos` — album buffering; Telegram delivers album photos as separate concurrent
  updates, so the row is locked `FOR UPDATE` to stop one album creating two submissions.
- reminder timestamps — see below.

## Reminders: one entry point, three triggers

`eslatmalarniTekshir(api)` in `src/jobs/reminders.ts` is the **only** reminder entry point.
It is called from three places: `api/cron.ts` (daily Vercel cron), `.github/workflows/eslatma.yml`
(hourly ping — the real guarantee), and `api/webhook.ts` inside `waitUntil()` (accelerator).

Because of that it may run many times a day, so it must be **idempotent**: it decides "is this
due now?" by comparing the current Tashkent date/time against a timestamp stored in the DB
(`turns.oxirgi_eslatma`, `turns.oxirgi_ping`, `tolov_holat.oxirgi_eslatma`,
`tolov_sikllari.guruh_eslatma`) — never from a one-shot boolean flag. Mark "sent" only after
delivery actually succeeded, otherwise a blocked account burns the whole day's slot.

**Do not add a second scheduler.** New periodic work goes inside `eslatmalarniTekshir`. Guard
expensive queries behind a cheap date check first — this function runs on every Telegram update.

## Ball/reyting va pul jarimasi — olib tashlandi

Uy ikkalasiga ham qaramasdi, kod esa ularni hamma joyga tarqatib yuborgan edi.
OLIB TASHLANDI: `core/rating.ts`, `jobs/monthly.ts` (oylik reyting e'loni),
`config.BALLAR`, `config.jarimaKunlik`, `TOLOV_STD.jarimaFoiz`, `settings`dagi
`jarima_kunlik` va `tolov_jarima_foiz`, `/reyting` va `/tolovjarima` buyruqlari,
menyudagi 🏆 Reyting, admin "⭐ Ball tuzatish" oqimi, `core/users.ts`dagi
`foydalanuvchiBalliOl`/`ballTuzat` va `core/tolov.ts`dagi butun jarima hisobi.

QOLDI — "tarix hech qachon o'chmaydi": `ball_tuzatish` jadvali, `chores.ball`,
`expenses.ball`, `reports.ball`, `submissions.ball`, `tolov_holat.muddat_jarima`
ustunlari. Ular endi na yoziladi, na o'qiladi.

`core/rating.ts`dagi `tarix()` esa reyting emas edi — u "oxirgi navbatlar kim
tomonidan topshirilgan" degan oddiy yozuv. Shu sababli `core/tarix.ts` ga
ko'chirildi va `/tarix` ishlayveradi.

`reports.holat = 'jarima'` NOMI qoldi, lekin ma'nosi o'zgardi: endi u ball
ayirishni emas, shunchaki "tuzatilmadi deb yopildi" ni bildiradi. Bazadagi
CHECK qiymati bo'lgani uchun qayta nomlanmadi.

## Tasdiq eslatmasi: faqat navbat, faqat faol, faqat BIR MARTA

`jobs/reminders.ts` `tasdiqEslatmalari` uchta qattiq shart bilan ishlaydi va
uchalasi ham amaliyotdagi xatodan kelib chiqqan:

1. **`tasdiq_eslatma IS NULL`** — bir marta. Ilgari har 12 soatda qaytarilardi.
2. **`tur = 'navbat'`** — `ish`/`xarajat` oqimlari olib tashlangan, lekin
   ularning eski `kutilmoqda` yozuvlarini yopadigan yo'l qolmagan edi; ular
   guruhga oylab "Qo'shimcha ish tasdiqlanmadi" deb eslatib turardi.
3. **`turns.holat = 'faol'`** — admin navbatni qo'lda o'tkazgan bo'lsa
   tasdiqlashning ma'nosi yo'q.

Ildizi `core/rotation.ts` `navbatniOzgartirish` da ham yopildi: navbatni
o'tkazishda eski navbatning kutayotgan topshirig'i `bekor = TRUE` bo'ladi.
Tartib muhim — `submissions` AVVAL yangilanadi, chunki uni topish sharti
navbatning hali `faol` ekaniga tayanadi.

## Savdo ro'yxati yig'im boshlanishining bir qadami

Ilgari e'longa faqat kimdir "tugadi" deb belgilagan narsalar tushardi
(`keraklilar()`). Hech kim belgilamagan bo'lsa ro'yxat BO'SH ketardi va uy nima
olishni bilmasdi — admin butun savdo ro'yxatini yig'imning NOMI qilib yozishga
majbur bo'lgan, nom esa `core/tolov.ts` da 80 belgida JIMGINA kesilardi.

Endi `nom → summa → kun → NARSALAR → tasdiq`. Narsalar qadamida HAMMA faol
narsa tugma bo'lib chiqadi (standart tanlov: belgilanganlari, hech biri
belgilanmagan bo'lsa hammasi), admin keraksizini bir bosishda oladi va
"✏️ Qo'lda qo'shish" bilan ro'yxatda yo'g'ini yozadi — yozilgani "Uyga kerak"
ro'yxatiga ham tushadi. Toggle xabarni TAHRIRLAYDI, yangisini yozmaydi.

Nom endi kesilmaydi: uzun yoki ko'p qatorli matn rad etiladi va admin ro'yxat
qadamiga yo'naltiriladi (`bot/handlers/yigim.ts` `NOM_MAX`).

Bu faqat YANGI yig'imlarni himoya qilardi: tuzatishdan oldin ochilgan yig'im
(#3) bazada nomi "Savdo ro'yxati 🛒:\n1. Bumaga … 4. I" bo'lib qolgan va har
5 soatlik eslatma shu uzilgan matnni takrorlagan. Ikki tuzatish:

- `db/schema.sql` oxiridagi idempotent UPDATE — ko'p qatorli nomning birinchi
  qatori nom, qolganlari (raqami tozalanib) `narsalar` bo'ladi; ikki belgidan
  qisqa qator (kesilgan "I") tashlanadi.
- Ochiq yig'im panelida **🛒 Ro'yxat** va **📝 Nomi** (`yigimNarsalariniOzgartir`,
  `yigimNominiOzgartir`). Ro'yxat toggle emas, MATN: e'londagi nomlar "Uyga
  kerak" ro'yxatidagidan farq qiladi ("Hammom uchun azelit"), tugma bilan
  ko'rsatib bo'lmasdi. Joriy ro'yxat `<code>` da ko'rsatiladi (nusxalash
  uchun), yozilgani eskisining O'RNIGA tushadi, uzun qator KESILMAYDI —
  rad etiladi. Guruhga to'liq ro'yxat chiqadi. Yig'im eslatmasi ham endi
  ro'yxatni to'liq ko'rsatadi (`narsalarBloki`).

## Shaxsiy talab: `tolov_holat.shaxsiy_talab`

Uyda hamma bir xil turmaydi. Oyning 20 kunini turib chiqib ketadigan odam
kelishuv bo'yicha 900 000 emas, 600 000 to'laydi — bot esa uni abadiy
"qisman to'lagan" deb ko'rsatar, qarzdorlar ro'yxatidan tushmas va har 5
soatda eslatardi.

`NULL` = siklning umumiy talabi. HAR JOYDA `amaldagiTalab(sikl.talab,
shaxsiy)` dan o'tiladi — `qoldiq`, `daraja`, `kechikkan`, muddat surati va
eslatma ro'yxati bir xil raqamga tayanishi SHART, aks holda odam bir
ekranda "to'lagan", boshqasida "qarzdor" bo'lib ko'rinardi. Yangi so'rov
yozganda `tolov_holat` ni `LEFT JOIN` qilib `shaxsiy_talab` ni oling.

`TolovDashboard.jamiTalab` ham endi `talab × odam soni` EMAS, har kimning
o'z talabidan yig'iladi.

**`tolov_tuzatish` bilan chalkashtirmang.** U odam TO'LAGAN pulni yozadi,
`shaxsiy_talab` esa undan TALAB qilinadigan summani. Yetmagan 300 000 ni
"to'ladi" deb yozish osonroq ko'rinadi, lekin u odam to'lamagan pulni
tarixga kiritib, hisobotni yolg'onlashtiradi. Shuning uchun admin
kartochkasida ikkita alohida tugma: "✏️ To'lovni tuzatish" va
"🧾 Shaxsiy summa".

Faqat SHU sikl uchun — keyingi oy yana umumiy talabdan boshlanadi, ya'ni
bir marta kelishilgan chegirma jimgina abadiylashib qolmaydi (`talab`
`tolov_sikllari` da muzlatilgani bilan bir xil falsafa). `shaxsiyTalabOrnat`
o'zgartirgach `muddatSuratiniYangila` ni chaqiradi — aks holda dashboardda
eski "muddatda yetmagan" raqami qolib ketardi.

## Kvartira to'lovi eslatmasi ham SOATLIK

`tolovEslatmasiKerakmi` ilgari KUNIGA BIR MARTA edi (sana solishtirardi) va
qarzdorlar shunchaki e'tibor bermasdi. Endi `yigimEslatmasiKerakmi` bilan
bir xil: `tolov_holat.oxirgi_eslatma_ts` (LAHZA) va `tolovEslatmaSoat`
(standart 5).

Ikkalasining farqi BITTA bo'lib qoldi va u ataylab: oylik eslatma OYNAGA
bog'liq, yig'imniki esa muddatdan mustaqil. Oylikni ham oynasiz qilsak
oyning 1-kunidan har 5 soatda DM ketib, oyiga yetmishta xabar bo'lardi.

Oyna — oyning QAT'IY 13–18-kunlari (`config.tolovEslatmaBoshiKuni`/
`tolovEslatmaOxiriKuni`, `core/tolov.ts` `tolovEslatmaOynasidami`), shaxsiy
DM ham, guruh eslatmasi ham. Ilgari muddatdan 3 kun oldin ochilib, muddat
o'tgach qarz turgan odamga CHEKSIZ davom etardi — naqd bergan, lekin admin
hali belgilamagan odam ham haftalab "to'lamadi" eslatmasini olardi. Uy
qarori: 18-kundan keyin to'lagan-to'lamaganidan qat'i nazar to'xtaydi.
`tolov_eslatma_kuni` sozlamasi shu bilan olib tashlandi (bazadagi qatori
o'qilmaydi).

`eslatmaBelgila` (kunlik, DATE) olib tashlandi; `tolov_holat.oxirgi_eslatma`
ustuni bazada qoldi. Ikkala tur `oxirgi_eslatma_ts` ni baham ko'radi —
bitta (sikl, odam) juftligi faqat bitta turga tegishli bo'lgani uchun
chalkashmaydi.

## Naqd to'lovchi — eslatmaning o'zi kimga yozishni aytadi

Naqd bergan odamda CHEK YO'Q: u botga hech narsa yubora olmaydi va admin
qo'lda belgilamaguncha qarzdor bo'lib turadi. Eslatma esa endi har 5
soatda keladi, ya'ni jim turish "bot meni unutdi" emas, "bot meni qarzdor
deb turibdi" degani.

`bot/text.ts` `naqdQatori` — ikkala eslatmaga ham (oylik va yig'im)
qo'shiladi va `core/users.ts` `adminAloqasi()` bergan `@username` ni
ko'rsatadi. Telegram uni bosiladigan havola qiladi, ya'ni odam adminni
qidirib o'tirmaydi. Admin `@username` siz bo'lsa ismi, umuman admin
topilmasa qator TUSHIB QOLADI — "yozing" deb kimga ekanini aytmaslik
foydasiz.

Admin tomonda hech narsa yozilmagan: mavjud "✏️ To'lovni tuzatish"
oqimining o'zi aynan shu uchun bor (`sabab` misoli koddagidek — "naqd
qo'lma-qo'l oldim").

## Anonim shikoyat eslatmasi — DM haftada bir, guruhga bitta qator

`jobs/reminders.ts` `shikoyatEslatmalari`: har faol a'zoga haftada bir marta
shaxsiy eslatma. GURUHGA emas — guruhdagi "shikoyat yozsangiz bo'ladi" xabari
kimdir yozmoqchi ekanini oshkor qiladi. Idempotent, `settings.shikoyat_eslatma_ts`
dan qayta hisoblanadi, arzon tekshiruv birinchi turadi.

Undan mustaqil ravishda har navbat e'loniga bitta qator qo'shiladi
(`bot/text.ts` `SHIKOYAT_QATORI`) — hech kimni ko'rsatmaydi, lekin allaqachon
o'qiladigan xabar ichida turadi.

## Faollik hisoblagichi — REYTING EMAS

`core/faollik.ts` + `faollik` jadvali: "kim botda ko'proq harakat qilyapti".
Olib tashlangan ball tizimi bilan chalkashtirmang — u BAHO qo'yardi
(navbatga 60, kechikkanga −10, xona a'zolariga bo'linardi, medallar bilan
chiqardi). Bu esa faqat SANAYDI, xuddi xonaga kim ko'p kirib chiqayotganini
bilish kabi.

**Jadvalda `ball` ustuni ATAYLAB yo'q.** Bitta qator = bitta harakat, vazn
qo'yadigan joy umuman mavjud emas. "Har harakat uchun aynan 1" degan qoida
shu bilan kelishuvdan TUZILMAGA ko'chdi: kimdir "navbatga 5 beraylik" desa,
avval jadvalni o'zgartirishi kerak va bu ko'zga tashlanadi. Manfiy qiymat
ham yo'q, ya'ni jarima yozib bo'lmaydi.

Sanaladigan harakatlar `FaollikTuri` da: `navbat`, `tasdiq`, `vazifa`,
`tolov`, `narsa`, `narsa_qosh`, `shikoyat`, `signal` (faqat YANGI "🗑 Musor
to'ldi" — mavjud ochiq signalga qayta bosish sanalmaydi). Menyu ko'rish, ro'yxat ochish,
panelga qaytish ATAYLAB yo'q — bo'lmasa bekorga tugma bosib o'tirgan odam
birinchi o'ringa chiqardi.

`faollikYoz` CORE'da, harakat haqiqatan yozilgan joyda chaqiriladi (`logla`
bilan bir xil naqsh) — UI yo'llaridan biri unutilib qolmasin. Uch joyda
shart bor va uchalasi ham muhim:

- `tasdiqla` — `ON CONFLICT DO NOTHING` dan keyin, ya'ni faqat YANGI tasdiq;
- `martaniYop` — `yopildi` bayrog'i bilan, tranzaksiyadan KEYIN: "allaqachon
  to'liq" shoxi ham natija qaytaradi, lekin ikkinchi marta bosilgan tugma
  harakat emas;
- `narsaQosh` — faqat haqiqatan yangi narsa uchun; ro'yxatda bor nom
  yozilgan bo'lsa `narsaTugadi` allaqachon sanagan, ikki marta yozilmasin.

`faollikYoz` HECH QACHON XATO TASHLAMAYDI (ichkarida `try/catch`):
hisoblagich yordamchi ma'lumot, uning tufayli navbat topshirish yoki to'lov
tasdiqlash yiqilmasligi kerak.

Jadval seed qilinganda `submissions`/`confirmations`/`tolovlar`/`reports`
dan BIR MARTA ko'chiriladi (`faollik_seed`) — hisoblagich birinchi
kunidanoq haqiqiy raqam ko'rsatadi. Bekor/rad etilgan yozuvlar ham
sanaladi: odam o'sha harakatni haqiqatan qilgan.

Ko'rsatishda ham reytingga o'xshamasligi kerak: `faollikMatni` da medal
(🥇🥈🥉), "ball" so'zi va yetakchiga nisbatan chiziq YO'Q — `faollik.test.ts`
buni alohida tekshiradi.

## Ledger philosophy: no aggregate columns

There is no `tolovlar.jami_tolangan`. Totals are always recomputed from historical rows
(`core/tolov.ts` sums `tolovlar` within one cycle; `bot/handlers/commands.ts` `profilMatni`
counts `turns`/`confirmations`). Double-counting is therefore structurally impossible.

The complement: **a requirement is frozen onto the row when it is created** —
`tolov_sikllari.talab` copies the monthly requirement, `tolov_sikllari.narsalar` copies the
shopping list by NAME. Editing the current setting never rewrites past cycles.

Concurrency is handled the same way everywhere: `FOR UPDATE` inside `sql.begin`, plus a
`UNIQUE` index and `ON CONFLICT DO NOTHING` so a replayed write is a no-op.

## One submission pipeline

`navbat` (duty), `ish` (chore) and `xarajat` (purchase) are all rows in `submissions`,
confirmed through the same `confirmations` table and the same `core/topshiriq.ts` functions.
Only `navbat` rows are still *created*: the `ish` and `xarajat` flows were removed (see above),
their rows and code paths kept so old history keeps working.
Confirmation requires `config.kerakliTasdiq` people and never the submitter; the extra
"not from the same room" rule applies to duty work only and lives in the navbat branch of
`handlers/confirm.ts`. Points come from config server-side — the client only ever sends the
*type* of work, never a score.

Closing a duty submission also advances the rotation, which is why `tasdiqla()` deliberately
stops short of it and `confirm.ts` finishes the job.

Do not add a parallel approval flow. Extend this one.

## Apartment payment (`core/tolov.ts`)

The most intricate module; read its header comment before changing it. It now serves **two**
kinds of cycle — monthly rent and ad-hoc collections (`tur='yigim'`, see above); everything
below describes the monthly one.

- **Monthly cycles** (`tolov_sikllari`, one row per calendar month). A payment is bound to a
  cycle by its **submission** date, never its verification date.
- **Claim vs verified**: `kiritgan_summa` is what the user typed and never counts;
  `tasdiqlangan_summa` is what the admin verified and is the only thing summed.
- **Deadline** is the **14th**, evaluated at *end of day*; the snapshot runs on the 15th and is
  stored per (cycle, user) in `tolov_holat`, so later payments do not rewrite what was
  actually missing at the deadline. The house collects the money on the 14th; the value lives
  in `settings.tolov_muddat_kuni` (seeded by `schema.sql`) with `config.tolovMuddatKuni` as
  the fallback default.
- **Verification delay is never the user's fault**: someone who submitted before the deadline
  but is still awaiting review gets `tekshiruvKutilmoqda`, and every view says the result is
  not final; confirming or rejecting recomputes their snapshot.
- **There is no money penalty.** The percentage was never set to anything but 0 in two years,
  so `jarimaHisobla`/`tolovJarimaFoizi`/`/tolovjarima` were removed. The bot shows the
  shortfall and stops there — it does not invent a financial rule. `tolov_holat.muddat_jarima`
  still exists as a column (history is never deleted) but is no longer written or read.

## Time is always Asia/Tashkent

Use `src/core/vaqt.ts`. Calendar questions ("is today the 15th?", "how many days left?") are
answered with `YYYY-MM-DD` **strings**, not `Date` objects — string comparison sorts correctly
and cannot drift by a day across timezones. Read `DATE` columns with `to_char(col,'YYYY-MM-DD')`;
postgres.js otherwise returns them as UTC-midnight `Date`s, which is a day-shift trap.

`BIGINT` comes back from postgres.js as a **string** — always `Number(...)` it at the boundary.

Reusable SQL fragments must be **functions** returning `sql\`...\``, not shared constants;
postgres.js mutates a Query object when it inlines it as a fragment.

## Schema migrations

`src/db/schema.sql` is a single append-only, re-runnable file executed in one shot by
`db:setup` (`sql.unsafe(schema).simple()` — a multi-statement simple query runs in one implicit
transaction, so a syntax error rolls everything back). Add changes by appending idempotent
statements (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`,
`DO $$ ... EXCEPTION WHEN duplicate_object THEN NULL; END $$`) with a comment explaining the
migration. Never edit earlier statements — production has already run them.

## Testing

`npm test` covers **pure functions only** (no DB, no network). When adding logic, extract the
decision into a pure function in `core/` and test that: `hisoblaDaraja`, `muddatNatijasi`,
`tolovEslatmasiKerakmi`, `navbatBalli`, `keyingiJoy`, and the `text.ts` renderers are all
shaped this way deliberately.

There is no DB test harness. Verifying SQL requires pointing `DATABASE_URL` at a scratch
database — never run write-path checks against the production Neon database.

## Privacy rules that are easy to break

- Receipt images go **only** to the payer and to admin DMs, always. The group sees name,
  amount and status — nothing else.
- The card number follows the same rule for the **monthly rent** payment, but is deliberately
  **public in the group for a collection** (`tur='yigim'`): the whole point of the announcement
  is "here is the card, send your share". This is the house's explicit decision, not an
  oversight — do not "fix" it by hiding the card in `yigimGuruhElon`. Receipts stay private
  in collections too.
- Anonymous complaints (`reports`): the *reporter* is never revealed to the group or to
  ordinary members, only to admins. The accused person *is* named in the group by design.
- Never log `ctx` — it contains the bot token (`xatoniYoz` in `bot/index.ts` exists for this).
