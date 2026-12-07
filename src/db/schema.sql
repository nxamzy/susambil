-- Kvartira navbat boti — baza sxemasi

CREATE TABLE IF NOT EXISTS rooms (
  id       SERIAL PRIMARY KEY,
  raqam    INT UNIQUE NOT NULL,          -- xona raqami: 1..4
  tartib   INT UNIQUE NOT NULL           -- navbat tartibi
);

CREATE TABLE IF NOT EXISTS users (
  id           SERIAL PRIMARY KEY,
  ism          TEXT NOT NULL,
  telegram_id  BIGINT UNIQUE,            -- /start bosgandan keyin to'ladi
  username     TEXT,
  room_id      INT REFERENCES rooms(id),
  admin        BOOLEAN NOT NULL DEFAULT FALSE,
  faol         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Navbatlar. Bir vaqtda faqat bitta 'faol' navbat bo'ladi.
CREATE TABLE IF NOT EXISTS turns (
  id            SERIAL PRIMARY KEY,
  room_id       INT NOT NULL REFERENCES rooms(id),
  boshlandi     TIMESTAMPTZ NOT NULL DEFAULT now(),
  muddat        TIMESTAMPTZ NOT NULL,
  tasdiqlandi   TIMESTAMPTZ,
  holat         TEXT NOT NULL DEFAULT 'faol'
                CHECK (holat IN ('faol', 'tasdiqlandi', 'admin_yopdi')),
  kechikkan_kun INT NOT NULL DEFAULT 0,
  eslatildi     BOOLEAN NOT NULL DEFAULT FALSE,   -- 1 kun qolgandagi eslatma
  oxirgi_ping   DATE                              -- muddat o'tgach kunda 1 marta
);

CREATE INDEX IF NOT EXISTS turns_faol_idx ON turns (holat) WHERE holat = 'faol';

-- Topshirilgan ish: rasmlar to'plami
CREATE TABLE IF NOT EXISTS submissions (
  id             SERIAL PRIMARY KEY,
  turn_id        INT NOT NULL REFERENCES turns(id) ON DELETE CASCADE,
  user_id        INT NOT NULL REFERENCES users(id),
  photo_ids      TEXT[] NOT NULL,
  media_group_id TEXT,
  guruh_msg_id   BIGINT,                 -- guruhdagi tugmali xabar id si
  bekor          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS submissions_turn_idx ON submissions (turn_id);

-- Tasdiqlar
CREATE TABLE IF NOT EXISTS confirmations (
  id            SERIAL PRIMARY KEY,
  submission_id INT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  user_id       INT NOT NULL REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (submission_id, user_id)
);

-- Qo'shimcha ishlar: musor / hammom / oshxona. Rasm bilan tasdiqlanadi.
CREATE TABLE IF NOT EXISTS chores (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id),
  tur         TEXT NOT NULL,
  photo_id    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chores_vaqt_idx ON chores (created_at);

-- Uyga olib kelingan narsalar. Pul hisobi yuritilmaydi — faqat rasm va nomi.
CREATE TABLE IF NOT EXISTS expenses (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id),
  izoh        TEXT NOT NULL,
  photo_id    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS expenses_vaqt_idx ON expenses (created_at);

-- Turli sozlamalar (guruh id, oxirgi oylik hisobot sanasi ...)
CREATE TABLE IF NOT EXISTS settings (
  kalit  TEXT PRIMARY KEY,
  qiymat TEXT
);

-- Serverless muhitda xotira saqlanmaydi, shuning uchun quyidagi ikki jadval
-- ilgari xotirada turgan vaqtinchalik holatni saqlaydi.

-- Hali to'plamga yetmagan rasmlar (kamida 3 ta kerak)
CREATE TABLE IF NOT EXISTS pending_photos (
  id             SERIAL PRIMARY KEY,
  turn_id        INT NOT NULL REFERENCES turns(id) ON DELETE CASCADE,
  user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chat_id        BIGINT NOT NULL,
  media_group_id TEXT,
  file_id        TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (turn_id, user_id, file_id)
);

CREATE INDEX IF NOT EXISTS pending_photos_idx ON pending_photos (turn_id, user_id);

-- Ko'p qadamli suhbat holati (xarajat qo'shish, ro'yxatdan o'tish)
CREATE TABLE IF NOT EXISTS flow_state (
  telegram_id BIGINT PRIMARY KEY,
  holat       JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- MIGRATSIYA: hamma ish bitta tasdiqlash yo'lidan o'tadi
-- ---------------------------------------------------------------------------
-- Ilgari faqat navbat ishi tasdiqlanardi; qo'shimcha ish va xarajat esa rasm
-- kelishi bilanoq ball berardi. Endi uchalasi ham `submissions` ga tushadi va
-- bir xil `confirmations` orqali tasdiqlanadi — ikkinchi tasdiqlash tizimi
-- yaratilmadi, borisi kengaytirildi.
--
-- Bu fayl bir necha marta ishga tushishi mumkin, shuning uchun har bir qadam
-- qayta bajarilsa ham xato bermaydi.

-- Navbatga bog'liq bo'lmagan topshiriqlar ham bo'ladi
ALTER TABLE submissions ALTER COLUMN turn_id DROP NOT NULL;

ALTER TABLE submissions ADD COLUMN IF NOT EXISTS tur      TEXT NOT NULL DEFAULT 'navbat';
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS ish_turi TEXT;    -- musor|hammom|oshxona|xona|boshqa
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS izoh     TEXT;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS summa    BIGINT;  -- so'm, faqat xarajatda
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS ball     INT NOT NULL DEFAULT 0;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS holat    TEXT NOT NULL DEFAULT 'kutilmoqda';
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS yopildi  TIMESTAMPTZ;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS rad_sababi TEXT;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS rad_qildi  INT REFERENCES users(id);

-- ADD CONSTRAINT da IF NOT EXISTS yo'q, shuning uchun blok ichida
DO $$ BEGIN
  ALTER TABLE submissions ADD CONSTRAINT submissions_tur_chk
    CHECK (tur IN ('navbat', 'ish', 'xarajat'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE submissions ADD CONSTRAINT submissions_holat_chk
    CHECK (holat IN ('kutilmoqda', 'tasdiqlandi', 'rad'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Navbat topshirig'ida turn_id shart, boshqasida esa bo'lmasligi kerak
DO $$ BEGIN
  ALTER TABLE submissions ADD CONSTRAINT submissions_turn_chk
    CHECK ((tur = 'navbat') = (turn_id IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Summa faqat xarajatda va manfiy bo'lmasin (server tomonda ham tekshiriladi)
DO $$ BEGIN
  ALTER TABLE submissions ADD CONSTRAINT submissions_summa_chk
    CHECK (summa IS NULL OR (tur = 'xarajat' AND summa >= 0));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS submissions_kutilmoqda_idx
  ON submissions (holat) WHERE holat = 'kutilmoqda';

-- Bitta navbatda bir vaqtda bitta ochiq topshiriq bo'lsin: ikki kishi barobar
-- "Bajardim" bosса ham ikkinchisi qo'shilmaydi.
CREATE UNIQUE INDEX IF NOT EXISTS submissions_faol_navbat_uniq
  ON submissions (turn_id) WHERE tur = 'navbat' AND holat = 'kutilmoqda' AND NOT bekor;

-- Daftar jadvallari endi faqat TASDIQLANGANDAN keyin to'ladi. Ball qatorning
-- o'zida saqlanadi: sozlama keyin o'zgarsa ham eski hisob buzilmaydi va ball
-- mijoz tomonidan emas, server tomonidan yoziladi.
ALTER TABLE chores   ADD COLUMN IF NOT EXISTS ball          INT NOT NULL DEFAULT 0;
ALTER TABLE chores   ADD COLUMN IF NOT EXISTS izoh          TEXT;
ALTER TABLE chores   ADD COLUMN IF NOT EXISTS submission_id INT REFERENCES submissions(id) ON DELETE SET NULL;

ALTER TABLE expenses ADD COLUMN IF NOT EXISTS ball          INT NOT NULL DEFAULT 0;
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS summa         BIGINT;
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS submission_id INT REFERENCES submissions(id) ON DELETE SET NULL;

-- Idempotentlikning asosi: bitta topshiriqdan bitta daftar qatori. Tasdiq
-- ikki marta hisoblansa ham ON CONFLICT DO NOTHING ikkinchisini tashlab
-- yuboradi, ya'ni ball ikki marta berilmaydi. NULL lar takrorlanishi mumkin,
-- shuning uchun eski qatorlar to'sib qo'ymaydi.
CREATE UNIQUE INDEX IF NOT EXISTS chores_submission_uniq   ON chores (submission_id);
CREATE UNIQUE INDEX IF NOT EXISTS expenses_submission_uniq ON expenses (submission_id);

-- ---------------------------------------------------------------------------
-- ANONIM SHIKOYAT
-- ---------------------------------------------------------------------------
-- Har qanday a'zo boshqa birovning (yoki noma'lum sababchining)
-- qoidabuzarligi haqida yozishi mumkin. Kim sabab bo'lgani noaniq bo'lishi
-- ham mumkin (masalan biror narsa sinib qolgan bo'lsa hech kim bilmasligi
-- mumkin) — shuning uchun reported_id ixtiyoriy. Ataylab
-- submissions/confirmations dan ALOHIDA: o'sha tizim ko'p kishilik
-- tenglar-tasdiqlashi uchun va yuklagan odam har doim ochiq ko'rsatiladi.
-- Bu yerda esa bitta admin ko'rib chiqadi va kim yozgani (reporter) HAM,
-- kim ayblangani (sababchi) HAM guruhga yoki oddiy a'zoga hech qachon
-- chiqmasligi shart — faqat admin ikkalasini ham ko'radi.
--
-- Hayot sikli: kutilmoqda -> tuzatilmoqda -> tuzatildi | jarima
--                        \-> rad
CREATE TABLE IF NOT EXISTS reports (
  id           SERIAL PRIMARY KEY,
  reporter_id  INT NOT NULL REFERENCES users(id),
  -- Sababchi noma'lum bo'lsa NULL. Admin keyinroq belgilashi ham mumkin.
  reported_id  INT REFERENCES users(id),
  -- Reporter sababchi haqida qanchalik ishonchli ekani: aniq | gumon | nomalum
  ishonch      TEXT NOT NULL DEFAULT 'nomalum'
               CHECK (ishonch IN ('aniq', 'gumon', 'nomalum')),
  -- Uyning qaysi joyiga tegishli: oshxona | hammom | umumiy | xona | boshqa
  joy          TEXT NOT NULL DEFAULT 'boshqa',
  izoh         TEXT NOT NULL,
  photo_id     TEXT,
  media_turi   TEXT NOT NULL DEFAULT 'rasm' CHECK (media_turi IN ('rasm', 'video')),
  ball         INT NOT NULL DEFAULT 0,
  -- kutilmoqda -> tuzatilmoqda -> tuzatildi | jarima
  --           \-> rad
  -- "jarima" ustidagi holatning o'zi ball qachon berilganini bildiradi —
  -- rating.ts'da qo'shimcha shart yozish shart emas.
  holat        TEXT NOT NULL DEFAULT 'kutilmoqda'
               CHECK (holat IN ('kutilmoqda', 'tuzatilmoqda', 'tuzatildi', 'jarima', 'rad')),
  admin_id     INT REFERENCES users(id),
  -- Admin qo'shgan erkin izoh — reporterning izohidan alohida.
  admin_note   TEXT,
  -- Sababchining o'zi guruhdagi tugmalar orqali bergan javobi va izohi —
  -- reporterning va adminning izohidan alohida.
  javobgar_javobi      TEXT CHECK (javobgar_javobi IN ('tan_oldi', 'rad_etdi')),
  javobgar_izohi       TEXT,
  javobgar_javob_vaqti TIMESTAMPTZ,
  -- Admin tasdiqlab, tuzatish uchun imkoniyat bergan payt.
  confirmed_at TIMESTAMPTZ,
  hal_qilindi  TIMESTAMPTZ,
  -- Bir nechta admin bo'lsa, har biriga jo'natilgan xabar shu yerda —
  -- biri hal qilganda yoki sababchini o'zgartirganda qolganlar ham ko'rsin.
  admin_msgs   JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Guruhdagi anonim xabar — qayta yubormasdan shuni tahrirlab boramiz.
  guruh_msg_id BIGINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- reported_id NULL bo'lsa <> solishtirishi NULL qaytaradi, CHECK buni
  -- "o'tdi" deb hisoblaydi — demak noma'lum holat bemalol qoladi.
  CHECK (reporter_id <> reported_id)
);

CREATE INDEX IF NOT EXISTS reports_kutilmoqda_idx ON reports (holat) WHERE holat = 'kutilmoqda';
CREATE INDEX IF NOT EXISTS reports_reported_idx ON reports (reported_id, holat);

-- MIGRATSIYA: birinchi versiyada "shikoyat" deb atalgan edi (turkum ustuni,
-- reported_id majburiy). Jadval hali bo'sh bo'lgani uchun to'g'ridan-to'g'ri
-- o'zgartiramiz — ikkinchi jadval yaratilmaydi.
ALTER TABLE reports ALTER COLUMN reported_id DROP NOT NULL;
ALTER TABLE reports DROP COLUMN IF EXISTS turkum;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS ishonch TEXT NOT NULL DEFAULT 'nomalum';
ALTER TABLE reports ADD COLUMN IF NOT EXISTS admin_note TEXT;

DO $$ BEGIN
  ALTER TABLE reports ADD CONSTRAINT reports_ishonch_chk
    CHECK (ishonch IN ('aniq', 'gumon', 'nomalum'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- MIGRATSIYA 2: "muammo" (ayblovsiz) versiyasidan "anonim shikoyat" +
-- tuzatish/tekshiruv oqimiga qaytish. Jadval hamon bo'sh.
ALTER TABLE reports ADD COLUMN IF NOT EXISTS joy TEXT NOT NULL DEFAULT 'boshqa';
ALTER TABLE reports ADD COLUMN IF NOT EXISTS media_turi TEXT NOT NULL DEFAULT 'rasm';
ALTER TABLE reports ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS guruh_msg_id BIGINT;

DO $$ BEGIN
  ALTER TABLE reports ADD CONSTRAINT reports_media_turi_chk
    CHECK (media_turi IN ('rasm', 'video'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- holat CHECK'ini yangi 5 bosqichli ro'yxatga almashtiramiz. Nomi Postgres
-- konvensiyasi bo'yicha <jadval>_<ustun>_check — bazadan tasdiqlangan.
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_holat_check;
DO $$ BEGIN
  ALTER TABLE reports ADD CONSTRAINT reports_holat_check
    CHECK (holat IN ('kutilmoqda', 'tuzatilmoqda', 'tuzatildi', 'jarima', 'rad'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- MIGRATSIYA 3: guruh xabari endi interaktiv — sababchi "Men qildim/
-- qilmadim/izoh" tugmalari bilan javob beradi. Javob va izoh reporter/admin
-- izohidan ALOHIDA saqlanadi (uchtasi ham turli kishidan keladi).
ALTER TABLE reports ADD COLUMN IF NOT EXISTS javobgar_javobi TEXT;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS javobgar_izohi TEXT;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS javobgar_javob_vaqti TIMESTAMPTZ;

DO $$ BEGIN
  ALTER TABLE reports ADD CONSTRAINT reports_javobgar_javobi_chk
    CHECK (javobgar_javobi IS NULL OR javobgar_javobi IN ('tan_oldi', 'rad_etdi'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- MIGRATSIYA 4: ball tizimi olib tashlanganda `shikoyatYuborish` INSERT'idan
-- `ball` chiqarildi, ustun esa NOT NULL va standartsiz qoldi — har bir yangi
-- shikoyat INSERT'da yiqilardi (guruhga ham, adminga ham hech narsa bormadi,
-- 15-avgustdan keyin birorta shikoyat saqlanmagan). Ustun tarix uchun qoladi
-- (eski yozuvlardagi qiymatlar), yangilari 0 oladi — submissions/chores bilan bir xil.
ALTER TABLE reports ALTER COLUMN ball SET DEFAULT 0;

-- ---------------------------------------------------------------------------
-- KVARTIRA TO'LOVI
-- ---------------------------------------------------------------------------
-- Har bir to'lov MUSTAQIL yozuv — bitta "paid_amount" ustunini qayta yozib
-- turmaymiz (shikoyat/submissions bilan bir xil falsafa). Odamning joriy
-- holati har doim SHU jadvaldan SUM(...) WHERE holat='tasdiqlandi' bilan
-- hisoblanadi, hech qanday alohida "jami" ustuni saqlanmaydi — shu bois
-- ikki marta tasdiqlash yoki hisoblashning chalkashishi mumkin emas.
--
-- Foydalanuvchi o'zi yozgan summa ("kiritgan_summa") faqat DA'VO — haqiqiy
-- hisobga faqat admin tekshirib tasdiqlagan "tasdiqlangan_summa" qo'shiladi,
-- va bu ikkalasi har doim ALOHIDA saqlanadi (biri ustiga yozilmaydi).
--
-- Hayot sikli: kutilmoqda -> tasdiqlandi | rad  (ortga qaytmaydi)
CREATE TABLE IF NOT EXISTS tolovlar (
  id                 SERIAL PRIMARY KEY,
  user_id            INT NOT NULL REFERENCES users(id),
  -- Foydalanuvchi o'zi yozgan summa — bu faqat DA'VO, hisobga qo'shilmaydi.
  kiritgan_summa     BIGINT NOT NULL CHECK (kiritgan_summa > 0),
  -- Admin haqiqatda qancha kelganini tekshirib kiritgan summa — FAQAT
  -- 'tasdiqlandi' holatida to'ladi, boshqa hech qayerda o'zgarmaydi.
  tasdiqlangan_summa BIGINT CHECK (tasdiqlangan_summa IS NULL OR tasdiqlangan_summa > 0),
  dalil_id           TEXT NOT NULL,
  dalil_turi         TEXT NOT NULL CHECK (dalil_turi IN ('rasm', 'hujjat')),
  holat              TEXT NOT NULL DEFAULT 'kutilmoqda'
                      CHECK (holat IN ('kutilmoqda', 'tasdiqlandi', 'rad')),
  -- Kim tasdiqladi/rad etdi (admin) — reports.admin_id bilan bir xil naqsh.
  hal_qildi          INT REFERENCES users(id),
  rad_sababi         TEXT,
  -- Bir nechta admin bo'lsa, har biriga yuborilgan DM xabar id'lari shu
  -- yerda — biri hal qilganda qolganlarning nusxasi ham yangilanadi
  -- (reports.admin_msgs bilan bir xil naqsh).
  admin_msgs         JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Faqat tasdiqlangandan keyin guruhga yuborilgan e'lon xabari.
  guruh_msg_id       BIGINT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  hal_qilindi        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS tolovlar_kutilmoqda_idx ON tolovlar (holat) WHERE holat = 'kutilmoqda';
CREATE INDEX IF NOT EXISTS tolovlar_user_idx ON tolovlar (user_id);
-- Faqat tasdiqlangan to'lovlar hisobga qo'shiladi — bu indeks aynan shu
-- yig'indini (core/tolov.ts) tezlashtiradi.
CREATE INDEX IF NOT EXISTS tolovlar_tasdiqlandi_idx ON tolovlar (user_id) WHERE holat = 'tasdiqlandi';

-- ---------------------------------------------------------------------------
-- OYLIK TO'LOV SIKLI VA 15-KUN MUDDATI
-- ---------------------------------------------------------------------------
-- ILDIZ MUAMMO: yuqoridagi `tolovlar` jadvali oyni umuman bilmasdi —
-- foydalanuvchining holati BUTUN TARIX bo'yicha SUM(...) bilan
-- hisoblanardi. Bu birinchi oy ishlaydi, ikkinchi oyda esa buziladi:
-- avgustda to'langan 900 000 sentabrda ham "to'liq to'langan" bo'lib
-- ko'rinaverardi va hech kimdan hech qachon qayta pul so'ralmasdi.
--
-- Yechim: har oy uchun BITTA sikl yozuvi. To'lovlar shu siklga
-- biriktiriladi, hisob esa har doim sikl ichida yuritiladi. Eski oylar
-- o'chirilmaydi va qayta yozilmaydi — ular shunchaki o'z siklida qoladi.
--
-- Sikl = KALENDAR OYI. Muddat = o'sha oyning 15-kuni (config.tolovMuddatKuni)
-- — kvartira puli aynan o'sha kuni to'lanadi, demak shu kungacha hamma o'z
-- ulushini tashlab bo'lishi kerak.
--
-- `talab` ATAYLAB shu yerda nusxalanadi (settings'dan har safar o'qilmaydi):
-- admin kelasi oy summani oshirsa, o'tgan oylarning tarixi o'zgarmasligi
-- kerak — aks holda yopilgan oy birdan "kam to'langan" bo'lib qolardi.
--
-- Hayot sikli: ochiq -> muddat_yetdi -> yakunlandi  (ortga qaytmaydi)
CREATE TABLE IF NOT EXISTS tolov_sikllari (
  id                SERIAL PRIMARY KEY,
  -- Oyning birinchi kuni (Toshkent) — siklning yagona kaliti.
  davr              DATE NOT NULL UNIQUE,
  -- Shu oy uchun MUZLATILGAN talab (har kishidan), so'm.
  talab             BIGINT NOT NULL CHECK (talab > 0),
  -- Shu oyning to'lov muddati (odatda 15-kun). Muddat KUN OXIRIGACHA
  -- hisoblanadi: 15-kuni to'langan pul ham vaqtida deb qabul qilinadi.
  muddat            DATE NOT NULL,
  holat             TEXT NOT NULL DEFAULT 'ochiq'
                     CHECK (holat IN ('ochiq', 'muddat_yetdi', 'yakunlandi')),
  -- Guruhga kuniga bir marta eslatma (turns.oxirgi_ping bilan bir xil naqsh).
  guruh_eslatma     DATE,
  -- Muddat kelib, har bir a'zoning holati suratga olingan payt.
  muddat_hisoblandi TIMESTAMPTZ,
  yakunlandi        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tolov_sikllari_ochiq_idx ON tolov_sikllari (muddat) WHERE holat = 'ochiq';

-- To'lov qaysi oyga tegishli. YUBORILGAN sanasi bo'yicha biriktiriladi,
-- tasdiqlangan sanasi bo'yicha EMAS: 14-avgustda yuborilgan, 16-avgustda
-- tasdiqlangan to'lov baribir AVGUST hisobiga tushishi kerak (admin
-- kechikkani uchun odam jazolanmaydi).
ALTER TABLE tolovlar ADD COLUMN IF NOT EXISTS sikl_id INT REFERENCES tolov_sikllari(id);
CREATE INDEX IF NOT EXISTS tolovlar_sikl_idx ON tolovlar (sikl_id, user_id);

-- Har bir (sikl, odam) juftligi uchun ikki xil holat:
--
--   1) ESLATMA holati — `oxirgi_eslatma`. Bazada turadi, ya'ni bot yoki
--      server qayta ishga tushsa ham "bugun eslatilgan" fakti yo'qolmaydi
--      va odam bir kunda ikki marta bezovta qilinmaydi.
--
--   2) MUDDAT SURATI — muddat kelgan paytdagi holat. Nima uchun saqlanadi:
--      jarima/hisob "muddatda qancha yetmagan edi" degan savolga javob
--      berishi kerak, keyinroq to'langan pul esa bu javobni o'zgartirmasligi
--      kerak. Ustunlar muddat kelgunga qadar NULL turadi.
--
-- `muddat_kutilmoqda` — muddatgacha yuborilgan, lekin hali admin
-- tekshirmagan to'lovlarning da'vo summasi. Nolga teng bo'lmasa, odam
-- "to'lamagan" deb hisoblanmaydi va jarima YOZILMAYDI: u o'z ishini
-- bajargan, faqat tekshiruv kechikkan (talab: "Do not punish the user for
-- Sorabek's verification delay").
CREATE TABLE IF NOT EXISTS tolov_holat (
  sikl_id             INT NOT NULL REFERENCES tolov_sikllari(id) ON DELETE CASCADE,
  user_id             INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  oxirgi_eslatma      DATE,
  muddat_talab        BIGINT,
  muddat_tasdiqlangan BIGINT,
  muddat_kutilmoqda   BIGINT,
  muddat_qoldiq       BIGINT,
  muddat_daraja       TEXT CHECK (muddat_daraja IS NULL
                        OR muddat_daraja IN ('tolanmagan', 'qisman', 'tola')),
  -- Jarima summasi. Standart qoida YO'Q (foiz = 0) — uy qoidasi buni
  -- belgilamagan, shuning uchun bot o'zidan moliyaviy qoida O'YLAB
  -- CHIQARMAYDI. Admin `/tolovjarima` bilan foizni o'rnatsa hisoblanadi.
  muddat_jarima       BIGINT,
  muddat_vaqti        TIMESTAMPTZ,
  PRIMARY KEY (sikl_id, user_id)
);

-- MIGRATSIYA: mavjud to'lovlarni o'z oyining sikliga biriktiramiz. Hech
-- qanday yozuv o'chirilmaydi yoki ko'chirilmaydi — faqat qaysi oyga
-- tegishli ekani yoziladi. Sikl hali bo'lmasa yaratiladi, talab esa
-- settings'dagi joriy qiymatdan (bo'lmasa 900 000 — config.TOLOV_STD.talab
-- bilan bir xil standart) olinadi.
INSERT INTO tolov_sikllari (davr, talab, muddat)
SELECT DISTINCT
       date_trunc('month', t.created_at AT TIME ZONE 'Asia/Tashkent')::date,
       COALESCE((SELECT qiymat::bigint FROM settings WHERE kalit = 'tolov_talab'), 900000),
       (date_trunc('month', t.created_at AT TIME ZONE 'Asia/Tashkent')::date + 14)
  FROM tolovlar t
 WHERE t.sikl_id IS NULL
ON CONFLICT (davr) DO NOTHING;

UPDATE tolovlar t
   SET sikl_id = s.id
  FROM tolov_sikllari s
 WHERE t.sikl_id IS NULL
   AND s.davr = date_trunc('month', t.created_at AT TIME ZONE 'Asia/Tashkent')::date;

-- Bitta chek shu oyda bir marta. Foydalanuvchi xuddi shu rasmni ikki marta
-- yuborsa (tasodifan yoki ataylab) ikkinchi yozuv YARATILMAYDI — aks holda
-- bitta pul ikki marta hisobga tushib, qarzni ikki barobar kamaytirib
-- yuborishi mumkin edi.
--
-- `holat <> 'rad'` sharti ataylab: rad etilgan chek xato bo'lgan, uni
-- tuzatib qayta yuborishga yo'l ochiq qolishi kerak.
--
-- Foydalanuvchiga tushunarli xabar `core/tolov.ts` `avvalgiDalil()` orqali
-- beriladi; bu indeks esa poyga holatiga qarshi qattiq kafolat.
CREATE UNIQUE INDEX IF NOT EXISTS tolovlar_dalil_uniq
  ON tolovlar (sikl_id, user_id, dalil_id) WHERE holat <> 'rad';

-- ---------------------------------------------------------------------------
-- MIGRATSIYA: navbat — interaktiv shaxsiy panel + ishonchli eslatma
-- ---------------------------------------------------------------------------
-- Ilgari navbat "kamida N ta rasm tashla" degan yagona to'plam edi — qaysi
-- ish qilingani alohida kuzatilmasdi. Endi har bir vazifa (xona/hammom/
-- oshxona/musor) o'z rasmi va holati bilan ALOHIDA saqlanadi, shuning
-- uchun bot restart bo'lsa ham "kim nima qilib bo'lgani" yo'qolmaydi.
--
-- `eslatildi`/`oxirgi_ping` ustunlari BAZADA qoladi (hech narsa
-- o'chirilmaydi), lekin kod endi ulardan foydalanmaydi — o'rniga:
--   - `oxirgi_eslatma`: har 5 soatda bir marta yuboriladigan SHAXSIY
--     eslatmaning oxirgi vaqti (`jobs/reminders.ts`). Bu ustun NULL'dan
--     birinchi marta to'lganda bir martalik "oxirgi kun boshlandi" guruh
--     e'loni ham yuboriladi — alohida bayroq shart emas.
--   - `oxirgi_ping` eski ma'nosida QOLADI: muddat o'tib ketganda kuniga
--     bir marta yuboriladigan GURUH ogohlantirishi, 5 soatlik shaxsiy
--     eslatmadan ataylab alohida (guruh har 5 soatda bezovta qilinmasin).
ALTER TABLE turns ADD COLUMN IF NOT EXISTS ishlar JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE turns ADD COLUMN IF NOT EXISTS oxirgi_eslatma TIMESTAMPTZ;

-- ---------------------------------------------------------------------------
-- ADMIN: qo'lda ma'lumot boshqaruvi + o'zgarishlar jurnali
-- ---------------------------------------------------------------------------
-- Admin botdan tashqarida (kod o'zgartirmasdan) foydalanuvchi ma'lumotini
-- to'g'irlashi kerak bo'lganda (masalan noto'g'ri Telegram hisobiga
-- ulanib qolgan bo'lsa) shu ikki jadval orqali ishlaydi:
--
--   admin_log     — har bir sezgir o'zgarish: kim, nima, eski/yangi qiymat,
--                    qachon (core/adminlog.ts). Hech qanday amal buni
--                    chetlab o'tmaydi — core/users.ts'dagi har bir yozuvchi
--                    funksiya shu yerga ham yozadi.
--   ball_tuzatish — reyting hisob-kitobi har doim TARIXIY yozuvlardan
--                   (chores/expenses/turns/reports) yig'iladi, users'da
--                   alohida "ball" ustuni yo'q. Admin qo'lda tuzatish
--                   kiritsa, bu ham xuddi o'sha yig'indiga bitta qo'shimcha
--                   manba sifatida qo'shiladi (core/rating.ts) — mavjud
--                   hisoblash mexanizmi buzilmaydi, faqat kengaytiriladi.
CREATE TABLE IF NOT EXISTS admin_log (
  id           SERIAL PRIMARY KEY,
  admin_id     INT NOT NULL REFERENCES users(id),
  harakat      TEXT NOT NULL,
  obyekt_turi  TEXT NOT NULL,
  obyekt_id    INT,
  eski_qiymat  TEXT,
  yangi_qiymat TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_log_vaqt_idx ON admin_log (created_at DESC);

CREATE TABLE IF NOT EXISTS ball_tuzatish (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id),
  ball       INT NOT NULL,
  sabab      TEXT,
  admin_id   INT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ball_tuzatish_user_idx ON ball_tuzatish (user_id);

-- ---------------------------------------------------------------------------
-- TO'LOV QO'LDA TUZATISH
-- ---------------------------------------------------------------------------
-- ball_tuzatish bilan bir xil falsafa (yuqorida): to'lov holati doim
-- `tolovlar`dan SUM(...) bilan hisoblanadi (core/tolov.ts), bu jadval esa
-- shunga qo'shiladigan QO'SHIMCHA manba — mavjud hisoblash buzilmaydi.
--
-- Nega kerak: `tolovlar`ga yozuv FAQAT foydalanuvchi dalil (chek) yuborsa
-- tug'iladi. Lekin pul ba'zan naqd/qo'lma-qo'l beriladi (dalil yo'q) yoki
-- xato tasdiqlangan/hisoblangan summani orqaga qaytarish kerak bo'ladi —
-- soxta dalil o'ylab topish o'rniga admin buni to'g'ridan-to'g'ri shu yerga
-- yozadi (talab: admin har qanday odamni "to'ladi/to'lamadi" deb bemalol
-- o'zgartira olishi kerak, dalilga qaramasdan).
--
-- `summa` MUSBAT (to'lov qildi deb belgilash, hisobga qo'shiladi) yoki
-- MANFIY (aslida to'lamagan/xato hisoblangan edi deb ayirish) bo'ladi, hech
-- qachon 0 emas. `sikl_id` MAJBURIY: qaysi OYGA tegishli ekani aniq
-- bo'lmasa oylik sikl mantig'i (yuqoridagi "OYLIK TO'LOV SIKLI" bo'limi)
-- buziladi.
CREATE TABLE IF NOT EXISTS tolov_tuzatish (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id),
  sikl_id    INT NOT NULL REFERENCES tolov_sikllari(id),
  summa      BIGINT NOT NULL CHECK (summa <> 0),
  sabab      TEXT,
  admin_id   INT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tolov_tuzatish_sikl_idx ON tolov_tuzatish (sikl_id, user_id);

-- ---------------------------------------------------------------------------
-- NAVBAT VAZIFALARI: kod ichidagi ro'yxatdan bazaga
-- ---------------------------------------------------------------------------
-- ILDIZ MUAMMO: "Mening Navbatim" panelidagi majburiy vazifalar ro'yxati
-- (`config.ts` NAVBAT_ISHLARI) va har biriga kerakli rasm soni
-- (NAVBAT_RASM_SONI) KODDA qattiq yozilgan edi. Uyda ikkinchi hammom paydo
-- bo'lsa yoki rasm soni o'zgarsa — har safar kod tahriri va deploy kerak
-- bo'lardi. Bu `tolov_talab`/`karta` bilan bir xil holat edi, ular esa
-- allaqachon `settings` jadvaliga ko'chirilgan; shu naqsh davom ettirildi.
--
-- `kod` — `turns.ishlar` JSONB kaliti va tugma callback'i. YARATILGACH HECH
-- QACHON o'zgarmaydi: nomi o'zgartirilsa ham eski navbatlardagi rasmlar shu
-- kalit ostida turaveradi. Shuning uchun vazifa O'CHIRILMAYDI ham — faqat
-- `faol = false` qilinadi (chores/expenses'dagi "tarix yo'qolmaydi" qoidasi).
--
-- `rasm_soni` endi MINIMUM: shuncha rasm kelgach vazifa bajarilgan
-- hisoblanadi, lekin undan ortig'i ham RAD ETILMAYDI, qo'shilaveradi
-- (`config.RASM_MAX` gacha). Ilgari ortiqcha rasm ataylab tashlab
-- yuborilardi — albom bilan tashlangan rasmlarning yo'qolishiga aynan shu
-- sabab bo'lgan.
CREATE TABLE IF NOT EXISTS navbat_vazifalari (
  id         SERIAL PRIMARY KEY,
  kod        TEXT UNIQUE NOT NULL,
  nom        TEXT NOT NULL,
  emoji      TEXT NOT NULL DEFAULT '🧹',
  rasm_soni  INT NOT NULL DEFAULT 1 CHECK (rasm_soni BETWEEN 1 AND 10),
  tartib     INT NOT NULL DEFAULT 0,
  faol       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS navbat_vazifalari_faol_idx
  ON navbat_vazifalari (tartib) WHERE faol;

-- Kodda turgan ro'yxatning AYNAN o'zi — kalitlar (`xona`/`hammom`/
-- `oshxona`/`musor`) bir xil qoldirilgani uchun hozir ketayotgan navbatning
-- `turns.ishlar` ichidagi rasmlari joyida qoladi, hech narsa ko'chirilmaydi.
INSERT INTO navbat_vazifalari (kod, nom, emoji, rasm_soni, tartib) VALUES
  ('xona',    'Xona',    '🛏',  1, 0),
  ('hammom',  'Hammom',  '🚿', 3, 1),
  ('oshxona', 'Oshxona', '🍽',  3, 2),
  ('musor',   'Musor',   '♻️', 3, 3)
ON CONFLICT (kod) DO NOTHING;

-- ---------------------------------------------------------------------------
-- BIR NAVBATDA BIR NECHA MARTA BAJARILADIGAN VAZIFA
-- ---------------------------------------------------------------------------
-- Musor idishi 5 kunlik navbat davomida bir marta emas, odatda ikki marta
-- to'ladi — ya'ni "musor tashlash" bitta topshiriq emas, takrorlanadigan
-- ish. Ilgari har bir vazifa navbatda ATIGI BIR MARTA bajarilardi, shuning
-- uchun "musorni ikki marta tashla" degan qoidani umuman ifodalab bo'lmasdi.
--
--   rasm_soni   — BIR MARTALIK topshiriq uchun kerakli eng kam rasm
--   takror_soni — shu vazifa navbat davomida necha marta bajarilishi shart
--
-- Har "marta" o'z rasmlari bilan ALOHIDA yopiladi ("✅ Tugatdim"), yopilgan
-- martaning rasmlari `turns.ishlar[kod].tarix` ichiga ko'chiriladi va
-- yakuniy albomga baribir chiqadi — hech qanday dalil yo'qolmaydi.
ALTER TABLE navbat_vazifalari
  ADD COLUMN IF NOT EXISTS takror_soni INT NOT NULL DEFAULT 1;

DO $$ BEGIN
  ALTER TABLE navbat_vazifalari ADD CONSTRAINT navbat_vazifalari_takror_chk
    CHECK (takror_soni BETWEEN 1 AND 10);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Musorning boshlang'ich qiymati: navbat davomida 2 marta, har safar 3 ta
-- rasm. BIR MARTA qo'yiladi va boshqa hech qachon qaytarilmaydi — admin
-- keyin bu qiymatlarni o'zgartirsa, `db:setup` uni ortga surib yubormasligi
-- kerak. Shu sababli oddiy UPDATE emas, `settings`dagi bayroq bilan
-- qulflangan blok.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'musor_takror_seed') THEN
    UPDATE navbat_vazifalari SET takror_soni = 2, rasm_soni = 3 WHERE kod = 'musor';
    INSERT INTO settings (kalit, qiymat) VALUES ('musor_takror_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- ORALIQ ESLATMA: navbat o'rtasida bajariladigan vazifa (musor)
-- ---------------------------------------------------------------------------
-- Musorni navbat OXIRINI kutmasdan, o'rtasida tashlash kerak — idish to'lib
-- ketadi. `oraliq_kun` = navbat BOSHLANGANIDAN necha kun o'tgach shu vazifa
-- (a) tugmasi ochiladi ("oxirgi kun" global qulfidan mustaqil) va
-- (b) o'z eslatmasi ishga tushadi: xona a'zolariga har
--     `config.eslatmaOraligiSoat` (5) soatda DM, BIRINCHI marta bajarilgunicha
--     (`jobs/reminders.ts` oraliqVazifaEslatmalari).
--
-- 0 = o'chiq (vazifa odatdagidek navbat oxirida ochiladi, oraliq eslatma yo'q).
ALTER TABLE navbat_vazifalari
  ADD COLUMN IF NOT EXISTS oraliq_kun INT NOT NULL DEFAULT 0;

DO $$ BEGIN
  ALTER TABLE navbat_vazifalari ADD CONSTRAINT navbat_vazifalari_oraliq_chk
    CHECK (oraliq_kun BETWEEN 0 AND 30);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Har vazifa uchun oxirgi oraliq eslatma yuborilgan vaqt: { "<kod>": <ts> }.
-- `oxirgi_eslatma` (bitta ustun) "oxirgi kun" eslatmasiniki — bu esa har
-- vazifaga alohida, shuning uchun JSONB.
ALTER TABLE turns
  ADD COLUMN IF NOT EXISTS oraliq_eslatma JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Musor: navbatning 3-kunidan boshlab oraliq eslatma. BIR MARTA qo'yiladi.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'musor_oraliq_seed') THEN
    UPDATE navbat_vazifalari SET oraliq_kun = 3 WHERE kod = 'musor';
    INSERT INTO settings (kalit, qiymat) VALUES ('musor_oraliq_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- TASDIQ KUTMOQDA — guruhga eslatma
-- ---------------------------------------------------------------------------
-- Navbat topshirilgan, lekin hech kim "✅ Tasdiqlash" bosmasa navbat
-- yopilmay, kunlab cho'zilib ketardi (hech kim eslatmasdi). Endi topshiriq
-- N soatdan ortiq tasdiqsiz tursa, guruhga eslatma boradi — tasdiqlar
-- yetguncha yoki rad etilguncha har N soatda bir marta.
--
-- `tasdiq_eslatma` — oxirgi eslatma vaqti (NULL = hali yuborilmagan).
-- `turns.oxirgi_ping` bilan bir xil "necha marta chaqirilsa ham xavfsiz"
-- naqsh: shart har safar DB'dagi vaqtdan qayta hisoblanadi.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS tasdiq_eslatma TIMESTAMPTZ;

-- ---------------------------------------------------------------------------
-- PUL YIG'IMI — admin boshlaydigan bir martalik yig'im
-- ---------------------------------------------------------------------------
-- ILDIZ MUAMMO: "xarajat" oqimi ("uyga narsa olib keldim" → rasm → nomi →
-- summasi → guruh tasdig'i → ball) amalda ishlamadi. Hech kim o'zidan narsa
-- olib kelmasdi, kelgani ham botga yozmasdi. Uyda pul BOSHQACHA yig'iladi:
-- admin "hammadan 30 ming yig'yapmiz" deb e'lon qiladi va hamma bitta
-- kartaga tashlaydi.
--
-- Yechim: yig'im — `tolov_sikllari`ning IKKINCHI TURI. Yangi "to'lov"
-- jadvali ham, ikkinchi tekshiruv oqimi ham YARATILMADI: chek yuborish,
-- admin tekshiruvi (haqiqiy summa hal qiladi), qo'lda tuzatish, dashboard
-- va guruh e'loni kvartira to'lovi bilan AYNAN BITTA kod. To'lovlar
-- `tolovlar.sikl_id` orqali yig'imga biriktiriladi, hisob esa har doim
-- sikl ichida — ya'ni yig'im pulini kvartira puli bilan aralashtirib
-- bo'lmaydi.
--
-- Ikki turning farqi faqat davriylikda:
--   oylik — kalendar oyi, `davr` bilan, muddat surati olinadi (jarima);
--   yigim — admin istalgan paytda boshlaydi, `davr` NULL, `nom` bor,
--           surat OLINMAYDI (yig'imda "muddatda yetmagan" tushunchasi yo'q,
--           eslatma esa to'langunicha davom etadi).
ALTER TABLE tolov_sikllari ADD COLUMN IF NOT EXISTS tur TEXT NOT NULL DEFAULT 'oylik';
ALTER TABLE tolov_sikllari ADD COLUMN IF NOT EXISTS nom TEXT;

DO $$ BEGIN
  ALTER TABLE tolov_sikllari ADD CONSTRAINT tolov_sikllari_tur_chk
    CHECK (tur IN ('oylik', 'yigim'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Yig'imning kalendar oyi yo'q. `davr`dagi UNIQUE saqlanadi — Postgres
-- NULL'larni takror deb hisoblamaydi, ya'ni yig'imlar bemalol ko'p bo'ladi,
-- oylik sikl esa hamon oyiga bitta.
ALTER TABLE tolov_sikllari ALTER COLUMN davr DROP NOT NULL;

-- Bir vaqtda FAQAT BITTA ochiq yig'im bo'ladi. Aks holda a'zo chek
-- tashlaganda pul qaysi yig'imga tushishi noaniq bo'lardi va eslatma ham
-- qaysi biri haqida ekanini ayta olmasdi. Qattiq kafolat bazada —
-- `tolovlar_dalil_uniq` bilan bir xil falsafa (kod tekshiruvi foydalanuvchiga
-- tushunarli xabar berish uchun, indeks esa poygaga qarshi).
CREATE UNIQUE INDEX IF NOT EXISTS tolov_sikllari_ochiq_yigim_uniq
  ON tolov_sikllari ((tur)) WHERE tur = 'yigim' AND holat = 'ochiq';

-- Yig'im eslatmasi SOATLIK (har 5 soatda, to'langunicha), oylik to'lovniki
-- esa KUNLIK — shuning uchun mavjud `oxirgi_eslatma` (DATE) yetmaydi.
-- Ikkalasi bir qatorda yonma-yon yashaydi: bir xil (sikl, odam) juftligi
-- ikkala turga tegishli bo'la olmaydi, demak chalkashish yo'q.
ALTER TABLE tolov_holat ADD COLUMN IF NOT EXISTS oxirgi_eslatma_ts TIMESTAMPTZ;

-- ---------------------------------------------------------------------------
-- "UYGA NIMA KERAK" RO'YXATI
-- ---------------------------------------------------------------------------
-- ILDIZ MUAMMO: yig'im boshlanganda "nima olamiz" ro'yxati har safar KALTA
-- chiqardi — bumaga, hammom azeliti, oshxona azeliti va tamom. Sabab
-- ro'yxatning o'zida emas: nima tugaganini FAQAT admin eslardi. Uyda
-- yashovchi odam bumaga tugaganini ko'radi-yu, aytishni unutadi; admin esa
-- yig'im e'lon qilayotganda uni bilmaydi.
--
-- Yechim: doimiy ro'yxat. Narsalar bazada turadi (navbat vazifalari bilan
-- bir xil naqsh), har kim tugaganini bir bosishda belgilaydi, admin esa
-- yig'im boshlaganda tayyor ro'yxatni ko'radi. Ya'ni ro'yxat bir kishining
-- xotirasidan emas, uyda yashayotganlardan yig'iladi.
--
--   tugadi     — kim tugadi deb belgilagan payt; NULL = uyda bor
--   tugadi_kim — kim belgilagani (adminga "kim aytdi" ko'rinsin)
--   olindi     — oxirgi marta qachon olib kelingani (tarix)
--
-- Narsa O'CHIRILMAYDI, `faol = false` bo'ladi — `navbat_vazifalari` va
-- `chores`/`expenses` bilan bir xil soft-delete qoidasi.
CREATE TABLE IF NOT EXISTS kerakli_narsalar (
  id         SERIAL PRIMARY KEY,
  nom        TEXT NOT NULL,
  emoji      TEXT NOT NULL DEFAULT '🛒',
  tartib     INT NOT NULL DEFAULT 0,
  faol       BOOLEAN NOT NULL DEFAULT TRUE,
  tugadi     TIMESTAMPTZ,
  tugadi_kim INT REFERENCES users(id),
  olindi     TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kerakli_narsalar_faol_idx ON kerakli_narsalar (tartib) WHERE faol;

-- Boshlang'ich ro'yxat BIR MARTA quyiladi (`musor_takror_seed` bilan bir xil
-- qulflash): admin keyin narsa qo'shsa yoki ro'yxatdan chiqarsa, `db:setup`
-- uni ortga surib yubormasligi kerak.
--
-- Ro'yxat uyda DOIMIY tugab turadigan narsalardan — birinchi uchtasi
-- so'ralganining aynan o'zi, qolganlari shunga o'xshash sarflanuvchilar.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'narsalar_seed') THEN
    INSERT INTO kerakli_narsalar (nom, emoji, tartib) VALUES
      ('Bumaga',                 '🧻', 0),
      ('Hammom uchun azelit',    '🚿', 1),
      ('Oshxona uchun azelit',   '🍽', 2),
      ('Musor paketi',           '🗑', 3),
      ('Gubka',                  '🧽', 4),
      ('Idish yuvish suyuqligi', '🫧', 5),
      ('Qo''l sovuni',           '🧼', 6),
      ('Kir yuvish kukuni',      '🧺', 7);
    INSERT INTO settings (kalit, qiymat) VALUES ('narsalar_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- Yig'im boshlanganda kerakli narsalarning NOMLARI shu yerga nusxalanadi.
-- Ataylab massiv, `kerakli_narsalar`ga havola emas: e'londa "nima uchun pul
-- yig'ilgani" keyin narsa qayta tugasa ham o'zgarmasligi kerak — `talab`
-- muzlatilgani bilan bir xil qoida.
ALTER TABLE tolov_sikllari ADD COLUMN IF NOT EXISTS narsalar TEXT[];

-- Boshlang'ich ro'yxat 8 ta standart narsa bilan seed qilingan edi
-- (bumaga, ikkala azelit + besh xil umumiy sarflanuvchi). Amalda faqat
-- birinchi uchtasi so'ralgan edi — qolgan beshtasi bot muallifi tomonidan
-- o'ylab topilgan taxmin bo'lib, uyning haqiqiy ehtiyojiga to'g'ri
-- kelmasligi mumkin ("ro'yxat juda to'liq ko'rinmayabdi" — chunki hech
-- kim ularni so'ramagan, faqat ekranni to'ldirib turishardi).
--
-- BIR MARTA (`narsalar_qisqartirildi` bayrog'i bilan): hali HECH QACHON
-- ishlatilmagan ortiqcha narsalarni ro'yxatdan chiqaradi — o'chirmaydi
-- (`faol = false`), chunki keyinroq kimdir xuddi shu nom bilan qo'shsa
-- eski yozuv band bo'lib qolmasin. Allaqachon "tugadi" deb belgilangan
-- yoki bir marta "olindi" bo'lgan narsaga TEGILMAYDI — u haqiqiy
-- ishlatilgan, demak uyga kerak ekan.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'narsalar_qisqartirildi') THEN
    UPDATE kerakli_narsalar SET faol = FALSE
    WHERE faol AND tugadi IS NULL AND olindi IS NULL
      AND nom IN ('Musor paketi', 'Gubka', 'Idish yuvish suyuqligi',
                   'Qo''l sovuni', 'Kir yuvish kukuni');
    INSERT INTO settings (kalit, qiymat) VALUES ('narsalar_qisqartirildi', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- Osilib qolgan "tasdiq kutilmoqda" topshiriqlari — BIR MARTA yopiladi.
--
-- Uchtasi bor edi va uchalasi ham guruhga har 12 soatda "TASDIQ
-- KUTILMOQDA" deb eslatib turardi:
--   * ikkita `tur = 'ish'` yozuvi (08-08, 08-25) — "qo'shimcha ish" oqimi
--     olib tashlangan, ularni yopadigan tugma ham, buyruq ham qolmagan;
--   * bitta `tur = 'navbat'` yozuvi (09-07) — navbatni admin qo'lda
--     keyingi xonaga o'tkazgan (`turns.holat = 'admin_yopdi'`), topshiriq
--     esa `kutilmoqda` bo'lib qolgan.
--
-- Ildizi ikki joyda tuzatildi: `jobs/reminders.ts` endi faqat FAOL
-- navbatning topshirig'ini va faqat BIR MARTA eslatadi,
-- `core/rotation.ts` `navbatniOzgartirish` esa navbatni o'tkazishda
-- kutayotgan topshiriqni o'zi bekor qiladi. Bu migratsiya faqat
-- ALLAQACHON osilib qolganlarini tozalaydi.
--
-- O'CHIRILMAYDI, `bekor = TRUE` qilinadi — rasmlar va yig'ilgan tasdiqlar
-- tarixda qolaveradi ("tarix hech qachon o'chmaydi").
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'osilgan_tasdiq_yopildi') THEN
    UPDATE submissions s SET bekor = TRUE
    WHERE s.holat = 'kutilmoqda' AND NOT s.bekor
      AND (s.tur <> 'navbat'
           OR s.turn_id IS NULL
           OR NOT EXISTS (SELECT 1 FROM turns t WHERE t.id = s.turn_id AND t.holat = 'faol'));
    INSERT INTO settings (kalit, qiymat) VALUES ('osilgan_tasdiq_yopildi', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- Yuqoridagi `narsalar_qisqartirildi` ro'yxatni uchtaga tushirib qo'ygan
-- edi (bumaga + ikkala azelit). Amalda buning teskarisi chiqdi: yig'im
-- e'loni "nima olamiz" degan savolga javob bermay qoldi va admin savdo
-- ro'yxatini yig'imning NOMI qilib yozishga majbur bo'ldi — nom esa 80
-- belgidan keyin kesilib, guruh ro'yxatning faqat boshini ko'rdi.
--
-- Beshtasi ro'yxatga QAYTARILADI: ular uyda haqiqatan sarflanadi, ro'yxat
-- esa endi to'liq ko'rinadi va yig'im boshlanayotganda admin keraksizini
-- bir bosishda olib tashlaydi (`bot/handlers/yigim.ts` narsalar bosqichi).
-- Faqat `faol = FALSE` bo'lganlari tegiladi — admin o'zi ro'yxatdan
-- chiqargan boshqa narsa bo'lsa, u joyida qoladi.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'narsalar_qaytarildi') THEN
    UPDATE kerakli_narsalar SET faol = TRUE
    WHERE NOT faol
      AND nom IN ('Musor paketi', 'Gubka', 'Idish yuvish suyuqligi',
                  'Qo''l sovuni', 'Kir yuvish kukuni');
    INSERT INTO settings (kalit, qiymat) VALUES ('narsalar_qaytarildi', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- Kvartira to'lovi muddati: oyning 15-kuni emas, 14-kuni. Uyda pul aynan
-- shu kuni yig'iladi. `config.tolovMuddatKuni` standarti ham 14 ga
-- o'zgartirildi, lekin qiymat BAZAGA ham ochiq yoziladi: standart keyin
-- yana o'zgarib ketsa uyning haqiqiy kuni bilan birga surilib ketmasin.
--
-- `IF NOT EXISTS` sharti ataylab: admin keyinchalik "⚙️ Sozlamalar" dan
-- boshqa kun qo'ysa, `db:setup` qayta ishga tushganda uni 14 ga qaytarib
-- yozmasligi kerak.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'tolov_muddat_kuni') THEN
    INSERT INTO settings (kalit, qiymat) VALUES ('tolov_muddat_kuni', '14')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- Shaxsiy talab: bitta odamga bitta sikl uchun boshqacha summa.
--
-- NEGA KERAK: uyda hamma bir xil turmaydi. Oyning 20 kunini turib chiqib
-- ketadigan odam to'liq 900 000 emas, kelishilgan 600 000 to'laydi — bot
-- esa uni abadiy "qisman to'lagan" deb ko'rsatib, qarzdorlar ro'yxatida
-- ushlab turardi va har 5 soatda eslatardi. Adminda buni tuzatishning
-- to'g'ri yo'li yo'q edi: `tolov_tuzatish` bilan yetmagan 300 000 ni
-- "to'ladi" deb yozish mumkin edi, lekin u ODAM TO'LAGAN PUL sifatida
-- tarixga tushib, hisobotni yolg'onlashtirardi.
--
-- NULL = shu siklning umumiy talabi (`tolov_sikllari.talab`) amal qiladi.
-- Faqat SHU sikl uchun: keyingi oy yana umumiy talabdan boshlanadi, ya'ni
-- kelishuv jimgina abadiylashib qolmaydi.
ALTER TABLE tolov_holat ADD COLUMN IF NOT EXISTS shaxsiy_talab BIGINT;

-- ---------------------------------------------------------------------------
-- FAOLLIK — "kim botda ko'proq harakat qilyapti"
-- ---------------------------------------------------------------------------
--
-- Bu REYTING EMAS. Olib tashlangan ball tizimi "kim yaxshiroq" deb
-- baholardi: navbatga 60, kechikkanga −10, xona a'zolari soniga bo'linardi.
-- Bu esa faqat SANAYDI — xuddi xonaga kim ko'p kirib chiqayotganini bilish
-- kabi, hech qanday baho bermasdan.
--
-- `ball` USTUNI ATAYLAB YO'Q. Bitta qator = bitta harakat, vazn qo'yadigan
-- joy umuman yo'q. "Faqat 1, 2 yoki 3 emas" degan qoida shu bilan
-- tuzilmaning o'ziga kirib ketdi: kimdir keyinchalik "navbatga 5 ball
-- beraylik" desa, avval jadvalni o'zgartirishi kerak bo'ladi va bu
-- ko'zga tashlanadi. Manfiy qiymat ham yo'q — jarima yozib bo'lmaydi.
--
-- `tur` faqat "bu qanday harakat edi" degan yorliq: sanashda ham,
-- ko'rsatishda ham ISHLATILMAYDI, faqat tekshirish uchun. Shu sababli
-- CHECK qo'yilmagan — eski tarixdan ko'chirilgan qiymatlar ('ish',
-- 'xarajat') ham o'z nomi bilan qolaveradi.
CREATE TABLE IF NOT EXISTS faollik (
  id         BIGSERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tur        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS faollik_user_vaqt_idx ON faollik (user_id, created_at DESC);

-- Eski tarixdan BIR MARTA ko'chiramiz. `submissions`, `confirmations`,
-- `tolovlar` va `reports` da kim/qachon allaqachon yozilgan, shuning uchun
-- hisoblagich birinchi kunidanoq haqiqiy raqam ko'rsatadi — hamma nol
-- bo'lib turgan bo'sh ekran chiqmaydi.
--
-- Bekor qilingan yoki rad etilgan yozuvlar ham sanaladi: odam o'sha
-- harakatni HAQIQATAN qilgan, natijasi keyin nima bo'lgani boshqa savol.
-- Oldinga qarab ham shunday ishlaydi (yozuv yaratilganda sanaladi).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'faollik_seed') THEN
    INSERT INTO faollik (user_id, tur, created_at)
      SELECT user_id, tur, created_at FROM submissions;
    INSERT INTO faollik (user_id, tur, created_at)
      SELECT user_id, 'tasdiq', created_at FROM confirmations;
    INSERT INTO faollik (user_id, tur, created_at)
      SELECT user_id, 'tolov', created_at FROM tolovlar;
    INSERT INTO faollik (user_id, tur, created_at)
      SELECT reporter_id, 'shikoyat', created_at FROM reports;
    INSERT INTO settings (kalit, qiymat) VALUES ('faollik_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- NAVBAT TARTIBI — AYLANMA: 4 → 3 → 2 → 1 → 4
-- ---------------------------------------------------------------------------
--
-- ILDIZ MUAMMO: tartib "u yoq-bu yoq" edi (1 → 2 → 3 → 4 → 3 → 2 → 1 → 2).
-- Uy esa amalda AYLANIB yuradi: 4 → 3 → 2 → 1 → 4. Farq chekkada chiqdi —
-- 1-xonadan keyin bot yana 2-xonani tanladi (27-avgust va 20-sentabr).
-- Birinchi safar admin uni bir daqiqada qo'lda 4-xonaga o'tkazgan, ikkinchi
-- safar esa 2-xona navbatni ketma-ket olgan. "Borib qaytish" o'rtadagi
-- xonalarga (2 va 3) navbatni chekkadagilardan ikki barobar ko'p berardi.
--
-- Endi `core/rotation.ts` `keyingiXona` shunchaki `tartib` bo'yicha
-- keyingisini oladi va oxiridan boshiga qaytadi. Uyning yo'nalishi (4 dan
-- 1 ga) shu yerda BIR MARTA `tartib`ga yoziladi; keyin admin uni
-- "🧹 Navbat → ⚙️ Navbat sozlamalari → 🔢 Navbat tartibi" dan o'zgartiradi.
--
-- `tartib` UNIQUE — shuning uchun avval manfiyga surib, keyin qayta
-- raqamlaymiz (to'g'ridan-to'g'ri almashtirish oraliqda to'qnashardi).
-- Faqat seed tartibi (raqam bo'yicha o'suvchi) hali o'zgarmagan bo'lsa:
-- admin boshqa tartib qo'ygan bazaga tegilmaydi.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'navbat_aylanma_seed') THEN
    IF NOT EXISTS (
      SELECT 1 FROM rooms a JOIN rooms b ON a.raqam < b.raqam AND a.tartib > b.tartib
    ) THEN
      UPDATE rooms SET tartib = -1 - tartib;
      UPDATE rooms r SET tartib = s.yangi
      FROM (SELECT id, (row_number() OVER (ORDER BY raqam DESC) - 1)::int AS yangi FROM rooms) s
      WHERE r.id = s.id;
    END IF;
    INSERT INTO settings (kalit, qiymat) VALUES ('navbat_aylanma_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- Musor eslatmasi navbatning 3-kunidan emas, 2-kunidan. Uy talabi: "bot
-- 2-kuni eslatsin va tashlamaguncha eslataversin". Faqat seed qiymati (3)
-- turgan bo'lsa — admin "⚙️ Vazifalar" dan boshqa kun qo'ygan bo'lsa,
-- `db:setup` uni qayta yozmaydi.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'musor_oraliq2_seed') THEN
    UPDATE navbat_vazifalari SET oraliq_kun = 2 WHERE kod = 'musor' AND oraliq_kun = 3;
    INSERT INTO settings (kalit, qiymat) VALUES ('musor_oraliq2_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- "🗑 MUSOR TO'LDI" — istalgan a'zo navbatchiga bir bosishda xabar beradi
-- ---------------------------------------------------------------------------
--
-- NEGA KERAK: musor navbat o'rtasida kutilmaganda to'ladi, avtomatik
-- eslatma esa buni bilmaydi. Admin navbatchiga "📣 Xabar yuborish" orqali
-- aytishi mumkin edi, lekin bu to'rt qadam va matn yozish — amalda hech
-- kim qilmasdi. Endi uyda turgan har kim "🗑 Musor to'ldi" bosadi, navbatdagi
-- xonaga DM ketadi va musor tashlanmaguncha takrorlanadi.
--
-- Bitta qator = bitta "to'ldi" xabari. Ochiq (`hal_qilindi IS NULL`) signal
-- navbat+vazifa bo'yicha BITTA — ikkinchi odam bosganda yangisi yaralmaydi,
-- mavjudining holati ko'rsatiladi (qisman UNIQUE indeks kafolatlaydi).
--
-- Yopilishi mavjud yo'ldan: navbatchi musor vazifasini "✅ Tugatdim" bilan
-- yopganda signal ham yopiladi — ikkinchi tasdiqlash oqimi yaratilmagan.
-- Vazifa allaqachon to'liq bajarilgan bo'lsa (ikkala marta ham) DM'dagi
-- "🗑 Tashladim" tugmasi to'g'ridan-to'g'ri yopadi.
--
-- Tarix o'chmaydi: navbat yopilganda hal qilinmagan signal ham qoladi —
-- hisobotda "hal qilinmagan" bo'lib ko'rinadi.
CREATE TABLE IF NOT EXISTS navbat_signallari (
  id             SERIAL PRIMARY KEY,
  turn_id        INT NOT NULL REFERENCES turns(id),
  vazifa_kod     TEXT NOT NULL,
  user_id        INT NOT NULL REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  oxirgi_eslatma TIMESTAMPTZ,
  hal_qilindi    TIMESTAMPTZ,
  hal_qildi      INT REFERENCES users(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS navbat_signallari_ochiq_uniq
  ON navbat_signallari (turn_id, vazifa_kod) WHERE hal_qilindi IS NULL;

-- ---------------------------------------------------------------------------
-- "🙁 TO'LAY OLMAYAPMAN" — qarzdor sababini o'zi yozadi
-- ---------------------------------------------------------------------------
--
-- NEGA KERAK: to'lamagan odam bot uchun faqat "qarzdor" edi — nega
-- to'lamayotganini aytishning yo'li yo'q edi. Admin esa buni guruhdan yoki
-- og'zaki bilib olardi (yoki umuman bilmasdi) va eslatma har 5 soatda
-- "maoshim 25-da tushadi" degan odamni ham bezovta qilaverardi.
--
-- `tolov_holat` ustuni EMAS, alohida jadval: har yozilgan sabab alohida
-- qator, yangisi eskisini bosib yozmaydi ("tarix hech qachon o'chmaydi").
-- Admin ko'rinishlari eng oxirgisini ko'rsatadi, kartochka — hammasini.
-- Sabab FAQAT adminlarga ko'rinadi, guruhga hech qachon chiqmaydi.
CREATE TABLE IF NOT EXISTS tolov_uzrlari (
  id         SERIAL PRIMARY KEY,
  sikl_id    INT NOT NULL REFERENCES tolov_sikllari(id),
  user_id    INT NOT NULL REFERENCES users(id),
  sabab      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tolov_uzrlari_sikl_idx ON tolov_uzrlari (sikl_id, user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- ADMIN HISOBOTLARI — har navbatdan keyin va har oy boshida
-- ---------------------------------------------------------------------------
--
-- `hisobot_yuborildi` — shu navbatning hisoboti adminlarga ketgan payt.
-- Bayroq emas, lahza: `jobs/reminders.ts` "yopilgan, lekin hisoboti hali
-- ketmagan" navbatni shundan topadi (qolgan eslatmalar bilan bir xil
-- "holatdan qayta hisoblash" intizomi).
--
-- Mavjud yopilgan navbatlar BIR MARTA "yuborilgan" deb belgilanadi — aks
-- holda deploydan keyingi birinchi chaqiruvda adminlarga o'nta eski
-- hisobot yog'ilardi. Oylik hisobot ham xuddi shu sababdan o'tgan oydan
-- boshlanadi: birinchi avtomatik hisobot keyingi oy boshida keladi, ungacha
-- admin "📊 Hisobotlar" dan qo'lda ochadi.
ALTER TABLE turns ADD COLUMN IF NOT EXISTS hisobot_yuborildi TIMESTAMPTZ;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'navbat_hisobot_seed') THEN
    UPDATE turns SET hisobot_yuborildi = COALESCE(tasdiqlandi, now())
    WHERE holat <> 'faol' AND hisobot_yuborildi IS NULL;
    INSERT INTO settings (kalit, qiymat)
    VALUES ('oylik_hisobot_davr',
            to_char(date_trunc('month', now() AT TIME ZONE 'Asia/Tashkent') - interval '1 month', 'YYYY-MM'))
      ON CONFLICT (kalit) DO NOTHING;
    INSERT INTO settings (kalit, qiymat) VALUES ('navbat_hisobot_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Yig'im NOMIGA yozilgan savdo ro'yxatini ajratish
-- ---------------------------------------------------------------------------
--
-- `NOM_MAX` tekshiruvi (`bot/handlers/yigim.ts`) YANGI yig'imlarni himoya
-- qiladi, lekin undan oldin ochilgan yig'im bazada buzuq holda qolgan edi:
-- nomi "Savdo ro'yxati 🛒:\n1. Bumaga\n2. ...\n4. I" (80 belgida kesilgan),
-- `narsalar` esa bo'sh. Har e'lon va har 5 soatlik eslatma shu uzilgan
-- matnni takrorlardi.
--
-- Birinchi qator NOM bo'ladi (oxiridagi ":" olinadi), qolganlari —
-- raqami/chiziqchasi tozalanib — `narsalar`. Ikki belgidan qisqa qator
-- (kesilgan "I") tashlanadi: u nima ekani noma'lum, admin yig'im
-- panelidagi "🛒 Ro'yxat" tugmasidan to'g'rilaydi. O'z-o'zidan idempotent:
-- tuzatilgan nomda yangi qator qolmaydi.
UPDATE tolov_sikllari s SET
  nom = COALESCE(NULLIF(regexp_replace(btrim(split_part(s.nom, E'\n', 1)), '\s*:\s*$', ''), ''), 'Yig''im'),
  narsalar = (
    SELECT array_agg(x.q ORDER BY x.n) FROM (
      SELECT btrim(regexp_replace(btrim(t.qator), '^(\d+[.)]|[-•*])\s*', '')) AS q, t.n
      FROM unnest(string_to_array(s.nom, E'\n')) WITH ORDINALITY AS t(qator, n)
      WHERE t.n > 1
    ) x
    WHERE char_length(x.q) >= 2
  )
WHERE s.tur = 'yigim' AND s.narsalar IS NULL AND position(E'\n' in s.nom) > 0;

-- ---------------------------------------------------------------------------
-- KUNLIK MUSOR NAVBATI — har kuni BITTA odam, tasodifiy, tasdiqsiz
-- ---------------------------------------------------------------------------
--
-- NEGA ALOHIDA JADVAL (submissions emas): xona navbatidagi musor vazifasi
-- "xona × 5 kunlik navbat × 3 rasm × boshqa xonalardan 3 tasdiq" edi va
-- uyga yaramadi — musor idishi har kuni to'ladi, uni xona emas bitta
-- ODAM tashlaydi va boshqalarning tasdig'i kerak emas. `submissions` esa
-- `turn_id` va tasdiq tizimiga bog'langan; shu oqimni egib ishlatish
-- o'rniga bu yerda ataylab kichik, o'z-o'zini tushuntiradigan jadval.
--
--   sana         — Toshkent kalendari bo'yicha kun. UNIQUE: bir kunda bitta
--                  navbatchi, va parallel chaqiruvlar ikkinchisini yarata
--                  olmaydi (`ON CONFLICT (sana) DO NOTHING`).
--   sikl         — tasodifiy aylanma raundi. Hamma faol a'zo bir martadan
--                  navbat olmaguncha shu raund davom etadi, keyin keyingisi.
--                  "Tasodifiy" bo'lsa-da ketma-ket yoki haddan tashqari
--                  takror tushmasligi shundan.
--   holat        — kutilmoqda → bajarildi (odam "✅ Tashladim" bosdi) yoki
--                  otkazildi (keyingi kun e'lonidan oldin bosilmagan).
--                  Hisob (necha marta tushdi/tashladi/o'tkazdi) shu
--                  qatorlardan qayta hisoblanadi, agregat ustun yo'q.
--   rasm_id      — IXTIYORIY: odam xohlasa rasm yuboradi.
--   elon_ts      — e'lon (guruhga + shaxsiyga) yetkazilgan payt;
--                  elon_olindi — bir vaqtda ikkinchi chaqiruv yubormasin deb
--                  qisqa muddatli egallash (`hisobot_yuborildi` kabi).
--   eslatma_soni — shu kuni odamga necha eslatma ketgan (0..2).
--   oxirgi_signal — "🗑 Musor to'ldi" turtkisi oxirgi marta qachon ketgan.
CREATE TABLE IF NOT EXISTS musor_kunlari (
  id             SERIAL PRIMARY KEY,
  sana           DATE NOT NULL UNIQUE,
  user_id        INT NOT NULL REFERENCES users(id),
  sikl           INT NOT NULL CHECK (sikl >= 1),
  holat          TEXT NOT NULL DEFAULT 'kutilmoqda'
                  CHECK (holat IN ('kutilmoqda', 'bajarildi', 'otkazildi')),
  bajarildi_ts   TIMESTAMPTZ,
  rasm_id        TEXT,
  guruh_msg_id   INT,
  elon_ts        TIMESTAMPTZ,
  elon_olindi    TIMESTAMPTZ,
  eslatma_soni   INT NOT NULL DEFAULT 0 CHECK (eslatma_soni >= 0),
  oxirgi_eslatma TIMESTAMPTZ,
  oxirgi_signal  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS musor_kunlari_user_idx ON musor_kunlari (user_id, sana DESC);
CREATE INDEX IF NOT EXISTS musor_kunlari_sikl_idx ON musor_kunlari (sikl);

-- Eski xona-navbatidagi "Musor" vazifasi BIR MARTA o'chiriladi (faol =
-- false, ro'yxatdan CHIQARILADI, tarixi qoladi): aks holda har xona
-- musorni ikki marta, uch rasm bilan tasdiqlatib tashlashi kerak bo'lib,
-- bot esa bir vaqtda ikki joyda musor so'rab turardi. Admin istasa
-- "⚙️ Vazifalar" dan qayta yoqadi — `db:setup` keyin ustidan yozmaydi.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'musor_kunlik_seed') THEN
    UPDATE navbat_vazifalari SET faol = FALSE WHERE kod = 'musor';
    INSERT INTO settings (kalit, qiymat) VALUES ('musor_kunlik_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Musor navbati endi IKKI KUNLIK: bitta odamga `MUSOR_NAVBAT_KUNI` (2) kun.
-- Idish bir kunda to'lmaydi — har kuni yangi odam tayinlash, birinchi
-- kunning o'zidayoq ikki marta eslatish va "tashlamadi" deb hisobga yozish
-- odamni bo'sh idish uchun bezovta qilardi.
--
-- `tugash` — navbatning oxirgi kuni (shu kun ham ichida). Qator yaratilganda
-- MUZLATILADI (`tolov_sikllari.talab` bilan bir xil qoida): kod konstantasi
-- keyin o'zgarsa ham davom etayotgan navbat qayta yozilmaydi, eski bir
-- kunlik qatorlar esa `tugash = sana` bo'lib to'g'ri qoladi.
ALTER TABLE musor_kunlari ADD COLUMN IF NOT EXISTS tugash DATE;

DO $$ BEGIN
  ALTER TABLE musor_kunlari ADD CONSTRAINT musor_kunlari_tugash_chk CHECK (tugash >= sana);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- (Bu yerdagi `tugash SET NOT NULL`, `tugash = sana` to'ldirish va
-- `musor_kunlari_davr_kesishmaydi` EXCLUDE cheklovi QAYTA YOZILMASDAN olib
-- tashlandi: navbat muddatsiz bo'lgach ular har `db:setup`da qaytib
-- qo'shilib, bir kunda ikki qator bo'lgan bazani yiqitardi. Ular fayl
-- oxiridagi "MUDDATSIZ MUSOR NAVBATI" bo'limida BIR MARTA tushiriladi.)

-- Deploy kuni ochiq turgan BUGUNGI navbat BIR MARTA ertagacha uzaytiriladi:
-- yangi qoida darrov ishlasin, bugungi odam bo'sh idish uchun kechqurun
-- eslatma olmasin (eslatma endi navbatning oxirgi kunida).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE kalit = 'musor_ikki_kun_seed') THEN
    UPDATE musor_kunlari SET tugash = sana + 1
    WHERE holat = 'kutilmoqda' AND tugash = sana
      AND sana = (now() AT TIME ZONE 'Asia/Tashkent')::date;
    INSERT INTO settings (kalit, qiymat) VALUES ('musor_ikki_kun_seed', '1')
      ON CONFLICT (kalit) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Bot shaxsiy chatda yuborgan, keyin O'CHIRILADIGAN xabarlar
-- (`bot/tozalash.ts`). Chat bo'limdan bo'limga o'tilgan sari to'lib
-- ketardi: `korishXabar` faqat menyudagi ko'rinishlarni almashtirardi,
-- "Mening navbatim", admin panel, buyruqlar javobi va inline tugmalardan
-- kelgan xabarlar esa qolib ketardi; har 5 soatlik eslatma ham eskisi
-- ustiga yangi xabar bo'lib yig'ilardi.
--
-- `kalit`: 'ekran' — joriy bo'limda yuborilganlar (keyingi bo'limga
-- o'tilganda o'chadi); 'menyu' — pastki menyu tugmalarini olib yurgan
-- xabar (faqat YANGISI yuborilgach eskisi o'chadi); 'eslatma:<tur>' — bir
-- turdagi eslatmaning oxirgisi (yangisi kelganda eskisi o'chadi).
CREATE TABLE IF NOT EXISTS bot_xabarlari (
  chat_id    BIGINT NOT NULL,
  kalit      TEXT NOT NULL,
  xabarlar   INT[] NOT NULL DEFAULT '{}',
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, kalit)
);

-- ---------------------------------------------------------------------------
-- MUDDATSIZ MUSOR NAVBATI — "✅ Tashladim" bosilmaguncha keyingi odamga o'tmaydi
-- ---------------------------------------------------------------------------
--
-- Qat'iy ikki kunlik davr (`sana`..`tugash`) o'rniga navbat ODAM tashlab
-- "Tashladim" bosguncha shu odamda turadi. Bosilishi bilan keyingi odam
-- DARROV tayinlanadi — ya'ni ayni shu kuni yangi qator ochiladi, va eski
-- qator bilan bir kunni "qamraydi". Shu sababli endi QATOR = BIR ODAM NAVBATI,
-- davr emas, va quyidagilar tushiriladi:
--
--   musor_kunlari_sana_key          — bir kunda bitta qator (UNIQUE sana)
--   musor_kunlari_davr_kesishmaydi  — davrlar kesishmasin (EXCLUDE)
--   musor_kunlari_tugash_chk        — tugash >= sana
--   tugash NOT NULL                 — yangi qatorlarda `tugash` yo'q
--
-- `tugash` ustuni eski qatorlar tarixi uchun QOLADI ("tarix o'chmaydi"),
-- lekin kod uni endi o'qimaydi ham, yozmaydi ham. `sana` — navbat
-- TAYINLANGAN kun.
--
-- O'rniga bitta ishonchli cheklov: bir vaqtda ko'pi bilan BITTA ochiq
-- (`kutilmoqda`) navbat. Parallel tayinlash (`ON CONFLICT DO NOTHING`)
-- shu indeksga urilib jim qaytadi — ikki odamga bir vaqtda navbat tushmaydi.
-- Hamma tushirishlar `IF EXISTS`: qayta ishga tushirish xavfsiz.
ALTER TABLE musor_kunlari DROP CONSTRAINT IF EXISTS musor_kunlari_davr_kesishmaydi;
ALTER TABLE musor_kunlari DROP CONSTRAINT IF EXISTS musor_kunlari_sana_key;
ALTER TABLE musor_kunlari DROP CONSTRAINT IF EXISTS musor_kunlari_tugash_chk;
ALTER TABLE musor_kunlari ALTER COLUMN tugash DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS musor_kunlari_bitta_ochiq
  ON musor_kunlari ((TRUE)) WHERE holat = 'kutilmoqda';

-- ---------------------------------------------------------------------------
-- 🧍 UYDOSHLAR — kim kimni qanchalik biladi (core/uydosh.ts, core/uydoshBaza.ts)
-- ---------------------------------------------------------------------------
--
-- O'yin, navbat hisobi EMAS: `faollik`ka, navbatga, to'lovga aralashmaydi.
--
-- `uydosh_profil` — har odamning personaji (`korinish`, katalog id'lari) va
-- O'ZI HAQIDAGI 10 savolga o'z javoblari (`javoblar`, savol kodi → variant
-- indeksi). Javoblari to'liq bo'lmaguncha uning haqidagi test yopiq.
-- `eslatildi` — "savollaringga javob ber" turtkisi oxirgi marta qachon
-- ketgani: bir necha kishi ketma-ket bossa ham DM bilan bosib ketilmasin.
CREATE TABLE IF NOT EXISTS uydosh_profil (
  user_id    INT PRIMARY KEY REFERENCES users(id),
  korinish   JSONB NOT NULL DEFAULT '{}',
  javoblar   JSONB,
  eslatildi  TIMESTAMPTZ,
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Bitta odam (`oynovchi_id`) bitta egasi haqida BIR MARTA o'ynaydi (UNIQUE).
-- `kalit` — test boshlangan paytdagi egasining javoblari NUSXASI: egasi keyin
-- javobini o'zgartirsa ham allaqachon o'ynalgan natija qayta yozilmaydi
-- (`tolov_sikllari.talab` muzlatilgani bilan bir xil qoida). `javoblar` —
-- o'ynovchining tanlovlari, savolma-savol yoziladi (darhol javob ko'rsatish
-- uchun); `togri`/`tugadi` faqat oxirgi savolda bir marta to'ladi.
CREATE TABLE IF NOT EXISTS uydosh_urinishlar (
  id          SERIAL PRIMARY KEY,
  egasi_id    INT NOT NULL REFERENCES users(id),
  oynovchi_id INT NOT NULL REFERENCES users(id),
  kalit       JSONB NOT NULL,
  javoblar    JSONB NOT NULL DEFAULT '{}',
  togri       INT,
  tugadi      TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (egasi_id, oynovchi_id),
  CHECK (egasi_id <> oynovchi_id)
);

CREATE INDEX IF NOT EXISTS uydosh_urinishlar_oynovchi_idx ON uydosh_urinishlar (oynovchi_id);

-- Mafiyaga yozilish: guruhda har kuni bitta e'lon, odamning ismi bir marta.
CREATE TABLE IF NOT EXISTS mafiya_kechalari (
  id           SERIAL PRIMARY KEY,
  chat_id      BIGINT NOT NULL,
  sana         DATE NOT NULL,
  guruh_msg_id INT,
  eslatildi    TIMESTAMPTZ,
  UNIQUE (chat_id, sana)
);

CREATE TABLE IF NOT EXISTS mafiya_qatnashuv (
  kecha_id INT NOT NULL REFERENCES mafiya_kechalari(id),
  user_id  INT NOT NULL REFERENCES users(id),
  yozildi  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kecha_id, user_id)
);

CREATE INDEX IF NOT EXISTS mafiya_qatnashuv_user_idx ON mafiya_qatnashuv (user_id);

-- Kunlik savolning variantlari birinchi ochilganda saqlanadi. Hamma
-- uydoshlar kun davomida aynan shu variantlarni ko'radi.
CREATE TABLE IF NOT EXISTS guruh_savollari (
  chat_id    BIGINT NOT NULL,
  sana       DATE NOT NULL,
  savol      TEXT NOT NULL,
  variantlar JSONB NOT NULL CHECK (jsonb_typeof(variantlar) = 'array'),
  PRIMARY KEY (chat_id, sana)
);

CREATE TABLE IF NOT EXISTS guruh_savoli_ovozlari (
  chat_id      BIGINT NOT NULL,
  sana         DATE NOT NULL,
  user_id      INT NOT NULL REFERENCES users(id),
  tanlangan_id INT,
  PRIMARY KEY (chat_id, sana, user_id),
  FOREIGN KEY (chat_id, sana) REFERENCES guruh_savollari(chat_id, sana)
);

CREATE INDEX IF NOT EXISTS guruh_savoli_ovozlari_user_idx ON guruh_savoli_ovozlari (user_id);

-- ---------------------------------------------------------------------------
-- 🧍 UYDOSHLAR, 2-BOSQICH — tilak, Yangi yil qutisi, rasm, chiroq, guruh o'yini,
-- "Kim ko'proq?", Mafiya kechasi. Hammasi O'YIN: `faollik`ka, navbatga,
-- to'lovga hech narsa yozmaydi. Hammasi append-only (yuqoridagi bayonotlar
-- tegilmagan).
-- ---------------------------------------------------------------------------

-- `uydosh_profil` yangi ustunlari — hammasi "oxirgi marta qachon" lahzasi
-- (bayroq emas): eslatma holatdan qayta hisoblanadi, ya'ni `eslatmalarniTekshir`
-- necha marta chaqirilsa ham bir xabar ikki marta ketmaydi.
--   hisobot_ts        — "📊 Tablo hisoboti" DM oxirgi marta qachon ketgan
--   quti_ochildi_ts   — "📮 Yangi yil quting ochildi" DM ketgan lahza (BIR MARTA)
--   guruhga_joylandi  — tablo rasmi guruhga oxirgi marta qachon chiqqan (6 soatlik limit)
ALTER TABLE uydosh_profil ADD COLUMN IF NOT EXISTS hisobot_ts TIMESTAMPTZ;
ALTER TABLE uydosh_profil ADD COLUMN IF NOT EXISTS quti_ochildi_ts TIMESTAMPTZ;
ALTER TABLE uydosh_profil ADD COLUMN IF NOT EXISTS guruhga_joylandi TIMESTAMPTZ;

-- Tilak: boshqaning tablosiga osilgan qisqa matn. (kimdan, kimga) bo'yicha
-- BITTA qator — qayta yuborilsa matn yangilanadi. Mazmuni faqat egasiga va
-- yozganga ko'rinadi, boshqalar faqat 💌 belgisini ko'radi (API'da tekshiriladi).
-- `javob` — egasi bot orqali bergan javob.
CREATE TABLE IF NOT EXISTS uydosh_tilaklar (
  id         SERIAL PRIMARY KEY,
  kimdan_id  INT NOT NULL REFERENCES users(id),
  kimga_id   INT NOT NULL REFERENCES users(id),
  matn       TEXT NOT NULL CHECK (char_length(matn) BETWEEN 1 AND 200),
  javob      TEXT CHECK (javob IS NULL OR char_length(javob) <= 300),
  javob_ts   TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kimdan_id, kimga_id),
  CHECK (kimdan_id <> kimga_id)
);
CREATE INDEX IF NOT EXISTS uydosh_tilaklar_kimga_idx ON uydosh_tilaklar (kimga_id);

-- Yangi yil qutisi maktublari. (kimdan, kimga) bo'yicha bitta qator; o'ziga
-- yozish MUMKIN (kimdan = kimga, shuning uchun CHECK yo'q). Faqat 1-yanvargacha
-- yoziladi/o'chiriladi (kod tekshiradi — vaqt bazada emas, `uydoshQuti.ts` da).
-- `imzosiz` — egasi ochilgandan keyin ham yuboruvchini ko'rmaydi.
CREATE TABLE IF NOT EXISTS uydosh_maktublar (
  id         SERIAL PRIMARY KEY,
  kimdan_id  INT NOT NULL REFERENCES users(id),
  kimga_id   INT NOT NULL REFERENCES users(id),
  matn       TEXT NOT NULL CHECK (char_length(matn) BETWEEN 1 AND 1000),
  imzosiz    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kimdan_id, kimga_id)
);
CREATE INDEX IF NOT EXISTS uydosh_maktublar_kimga_idx ON uydosh_maktublar (kimga_id);

-- Mini App'da chizilgan rasmlar (story, tablo, natija, tabriknoma) — baytlar
-- Postgres'da (alohida fayl ombori yo'q). `id` UUID: GET /api/uydosh?rasm=<id>
-- autentifikatsiyasiz beriladi (Telegram story serverlari yuklab olishi uchun),
-- shuning uchun topib bo'lmaydigan bo'lishi SHART — ketma-ket raqam EMAS.
CREATE TABLE IF NOT EXISTS uydosh_rasmlar (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    INT NOT NULL REFERENCES users(id),
  turi       TEXT NOT NULL CHECK (turi IN ('story', 'tablo', 'natija', 'tabriknoma')),
  mime       TEXT NOT NULL CHECK (mime IN ('image/jpeg', 'image/png')),
  bayt       BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS uydosh_rasmlar_user_idx ON uydosh_rasmlar (user_id, created_at DESC);

-- Tabriknoma: rasm + matn, qabul qiluvchining DM'iga. `yetdi` — DM haqiqatan
-- yetgani (bot bloklangan bo'lishi mumkin). Kunlik limit shu jadvaldan sanaladi.
CREATE TABLE IF NOT EXISTS uydosh_tabriknomalar (
  id         SERIAL PRIMARY KEY,
  kimdan_id  INT NOT NULL REFERENCES users(id),
  kimga_id   INT NOT NULL REFERENCES users(id),
  rasm_id    UUID REFERENCES uydosh_rasmlar(id),
  matn       TEXT NOT NULL DEFAULT '',
  yetdi      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS uydosh_tabriknomalar_kimdan_idx ON uydosh_tabriknomalar (kimdan_id, created_at DESC);

-- Kunlik chiroq (xonalar musobaqasi): bir odam bir Toshkent kunida BIR marta
-- (PRIMARY KEY). `room_id` bosilgan paytdagi xona — MUZLATILGAN: odam keyin
-- boshqa xonaga ko'chsa ham eski chiroqlar o'z xonasida qoladi.
CREATE TABLE IF NOT EXISTS uydosh_chiroqlar (
  user_id INT NOT NULL REFERENCES users(id),
  sana    DATE NOT NULL,
  room_id INT REFERENCES rooms(id),
  vaqt    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sana)
);
CREATE INDEX IF NOT EXISTS uydosh_chiroqlar_xona_idx ON uydosh_chiroqlar (room_id);

-- Guruh o'yini "🎅 Kim bu?". Bitta guruhda bir vaqtda BITTA ketayotgan o'yin —
-- qisman UNIQUE indeks (kod emas, baza kafolatlaydi: ikki kishi bir vaqtda
-- /oyin bossa ikkinchisi jim rad etiladi). `oxirgi_ts` — oxirgi harakat:
-- 2 soat jim tursa `eslatmalarniTekshir` o'yinni yopadi. Bu O'YIN HISOBI,
-- `faollik` reytingi emas.
CREATE TABLE IF NOT EXISTS uydosh_oyinlar (
  id            SERIAL PRIMARY KEY,
  chat_id       BIGINT NOT NULL,
  boshlovchi_id INT NOT NULL REFERENCES users(id),
  holat         TEXT NOT NULL DEFAULT 'ketyapti' CHECK (holat IN ('ketyapti', 'tugadi')),
  raundlar_soni INT NOT NULL CHECK (raundlar_soni BETWEEN 1 AND 20),
  raund         INT NOT NULL DEFAULT 0,
  oxirgi_ts     TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  tugadi_ts     TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uydosh_oyinlar_bitta_ketyapti
  ON uydosh_oyinlar (chat_id) WHERE holat = 'ketyapti';

-- Raund: egasi + 3 ta misol (savol kodlari) + 4 nom (variantlar = user id'lar,
-- ALLAQACHON aralashtirilgan tartibda — tugma tartibi har tahrirlashda bir xil).
CREATE TABLE IF NOT EXISTS uydosh_raundlar (
  id         SERIAL PRIMARY KEY,
  oyin_id    INT NOT NULL REFERENCES uydosh_oyinlar(id) ON DELETE CASCADE,
  raqam      INT NOT NULL,
  egasi_id   INT NOT NULL REFERENCES users(id),
  savollar   JSONB NOT NULL,
  variantlar JSONB NOT NULL,
  msg_id     INT,
  holat      TEXT NOT NULL DEFAULT 'ochiq' CHECK (holat IN ('ochiq', 'yopilgan')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (oyin_id, raqam)
);

CREATE TABLE IF NOT EXISTS uydosh_raund_javoblari (
  raund_id     INT NOT NULL REFERENCES uydosh_raundlar(id) ON DELETE CASCADE,
  user_id      INT NOT NULL REFERENCES users(id),
  tanlangan_id INT NOT NULL,
  togri        BOOLEAN NOT NULL,
  vaqt         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (raund_id, user_id)
);

-- "Kim ko'proq?" — uy bo'yicha ovoz berish. Har a'zo har savolda BIR odamga
-- (PRIMARY KEY) ovoz beradi va o'zgartira oladi. Ovozlar ANONIM: API hech
-- qachon "kim kimga" ni qaytarmaydi, faqat ovoz beruvchining O'Z tanlovini.
CREATE TABLE IF NOT EXISTS uydosh_umumiy_ovozlar (
  savol_kod TEXT NOT NULL,
  kim_id    INT NOT NULL REFERENCES users(id),
  kimga_id  INT NOT NULL REFERENCES users(id),
  vaqt      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (savol_kod, kim_id),
  CHECK (kim_id <> kimga_id)
);
CREATE INDEX IF NOT EXISTS uydosh_umumiy_ovozlar_kimga_idx ON uydosh_umumiy_ovozlar (savol_kod, kimga_id);

-- "🎭 Mafiya kechasi" — bugun kechqurun o'ynash uchun yig'ilish. Kuniga BITTA
-- e'lon (`sana` UNIQUE). `vaqt` — boshlanish lahzasi. `guruh_msg_id` — guruhdagi
-- jonli ro'yxat xabari (tahrirlanadi). `rollar_tarqatildi`, `eslatma_ketdi`,
-- `yiguldi_ts` — "BIR MARTA" ishlar: har biri lahza, eslatma holatdan hisoblanadi.
-- (Eski `mafiya_kechalari` — Davra bo'limining alohida, soddaroq ro'yxati.)
CREATE TABLE IF NOT EXISTS uydosh_mafiya (
  id                SERIAL PRIMARY KEY,
  egasi_id          INT NOT NULL REFERENCES users(id),
  sana              DATE NOT NULL UNIQUE,
  vaqt              TIMESTAMPTZ NOT NULL,
  izoh              TEXT NOT NULL DEFAULT '',
  chat_id           BIGINT,
  guruh_msg_id      INT,
  rollar_tarqatildi TIMESTAMPTZ,
  eslatma_ketdi     TIMESTAMPTZ,
  yiguldi_ts        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- `rol` MAXFIY: faqat shu odamning o'z DM'iga boradi, API va guruhga chiqmaydi.
CREATE TABLE IF NOT EXISTS uydosh_mafiya_qatnashchilar (
  mafiya_id INT NOT NULL REFERENCES uydosh_mafiya(id) ON DELETE CASCADE,
  user_id   INT NOT NULL REFERENCES users(id),
  rol       TEXT CHECK (rol IS NULL OR rol IN ('mafiya', 'komissar', 'doktor', 'tinch')),
  qoshildi  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (mafiya_id, user_id)
);
CREATE INDEX IF NOT EXISTS uydosh_mafiya_qatnashchilar_user_idx ON uydosh_mafiya_qatnashchilar (user_id);

-- "♟ Shaxmat turniri" — olimpiya tizimi (yutqazgan chiqadi). Guruhda bir vaqtda
-- BITTA faol turnir (yozilish yoki ketmoqda) — qisman UNIQUE indeks, ikki
-- kishi bir paytda /turnir bossa ham ikkinchi turnir ochilmaydi. `raund` —
-- joriy raund raqami (0 = qur'a hali tashlanmagan). O'YIN: `faollik`ka,
-- navbatga, to'lovga yozilmaydi; reyting/ochko yo'q.
CREATE TABLE IF NOT EXISTS shaxmat_turnir (
  id           SERIAL PRIMARY KEY,
  egasi_id     INT NOT NULL REFERENCES users(id),
  chat_id      BIGINT,
  guruh_msg_id INT,
  holat        TEXT NOT NULL DEFAULT 'yozilish'
               CHECK (holat IN ('yozilish', 'ketmoqda', 'tugadi', 'bekor')),
  raund        INT NOT NULL DEFAULT 0,
  golib_id     INT REFERENCES users(id),
  yaratildi    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS shaxmat_turnir_bitta_faol
  ON shaxmat_turnir ((true)) WHERE holat IN ('yozilish', 'ketmoqda');
-- Tashkilotchi belgilagan sovg'a matni (/turnir <sovg'a>, /sovga); NULL = virtual sovg'a.
ALTER TABLE shaxmat_turnir ADD COLUMN IF NOT EXISTS sovga TEXT;

CREATE TABLE IF NOT EXISTS shaxmat_qatnashchilar (
  turnir_id INT NOT NULL REFERENCES shaxmat_turnir(id) ON DELETE CASCADE,
  user_id   INT NOT NULL REFERENCES users(id),
  qoshildi  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (turnir_id, user_id)
);

-- Bitta partiya = bitta juftlik. `qora_id IS NULL` — `oq_id` shu raundda dam
-- oladi (toq son) va yozilishdayoq g'olib (`golib_id = oq_id`). `kiritdi_id` —
-- natijani kim kiritgan (o'yinchi yoki tashkilotchi). `msg_id` — guruhdagi
-- partiya xabari (natija tugmalari bilan).
CREATE TABLE IF NOT EXISTS shaxmat_partiyalar (
  id          SERIAL PRIMARY KEY,
  turnir_id   INT NOT NULL REFERENCES shaxmat_turnir(id) ON DELETE CASCADE,
  raund       INT NOT NULL,
  oq_id       INT NOT NULL REFERENCES users(id),
  qora_id     INT REFERENCES users(id),
  golib_id    INT REFERENCES users(id),
  kiritdi_id  INT REFERENCES users(id),
  hal_qilindi TIMESTAMPTZ,
  msg_id      INT
);
CREATE INDEX IF NOT EXISTS shaxmat_partiyalar_raund_idx ON shaxmat_partiyalar (turnir_id, raund);
