/*
 * "Uydoshlar" Mini App — asosiy fayl: marshrutlash va ekranlar.
 * Yordamchilar `asos.js`, sahna/xona `sahna.js`, rasm eksporti `rasm.js`,
 * bezash `bezash.js`, varaqlar `varaqlar.js`. Build yo'q, framework yo'q.
 *
 * Bosh ekran = MENING tablom: ochilishi bilan personajim katta, xonamda turibdi.
 * Hamma qolgan narsa (taklif, maktub, bellashuv...) pastki varaqda.
 *
 * Marshrut hash'da (#/profil/5): bot tugmasi to'g'ri profilga ochishi uchun
 * (`uydoshKeyboard(..., profilId)`).
 */
(function () {
  "use strict";

  const U = window.Uy;
  const V = U.varaqlar;
  const { el, qosh, tugma, tit, toast } = U;
  const tg = U.tg;
  const EKRAN = document.getElementById("ekran");

  /* ------------------------------------------------------------------ */
  /* Marshrutlash                                                       */
  /* ------------------------------------------------------------------ */

  /** Har yangi ekran oldingisining kechikkan javobini bekor qiladi. */
  let tartib = 0;

  function yolniOl() {
    let h = (location.hash || "").replace(/^#/, "");
    // Telegram o'z parametrlarini hash'ga qo'shadi (tgWebAppData=...) — ularni kesib tashlaymiz.
    const i = h.search(/[?&#]?tgWebApp/);
    if (i >= 0) h = h.slice(0, i);
    const q = h.split("/").filter(Boolean);
    const id = Number(q[1]);
    if (q[0] === "profil" && Number.isInteger(id)) return { nom: "profil", id: id };
    if (q[0] === "test" && Number.isInteger(id)) return { nom: "test", id: id };
    if (q[0] === "bezash") return { nom: "bezash" };
    if (q[0] === "savollarim") return { nom: "savollarim" };
    return { nom: "uy" };
  }

  function git(hash, almashtir) {
    if (almashtir) location.replace(hash);
    else location.hash = hash;
  }

  /** Uy ekranidagi pastki varaq ochiqmi (Orqa tugmasi uni yig'adi). */
  let varaqKengaygan = false;
  let varaqYigish = null;

  function orqagaOtish() {
    if (U.ustkiniYop()) return;
    if (varaqKengaygan && varaqYigish) return varaqYigish();
    const y = yolniOl();
    if (y.nom === "test") git("#/profil/" + y.id);
    else git("#/");
  }

  U.orqaYangila = function () {
    try {
      if (!tg || !tg.BackButton) return;
      const uyda = yolniOl().nom === "uy";
      if (!uyda || U.stek.length || varaqKengaygan) tg.BackButton.show();
      else tg.BackButton.hide();
    } catch (_) { /* eski versiya */ }
  };

  function sahifaOch(nom, ekran) {
    document.body.dataset.ekran = ekran || "sahifa";
    const s = el("section", "sahifa sahifa-" + nom);
    EKRAN.replaceChildren(s);
    window.scrollTo(0, 0);
    return s;
  }

  function sarlavha(nom, tavsif, orqa) {
    const b = el("header", "sarlavha");
    // Telegram'ning o'z "Orqaga" tugmasi bor; brauzerda ochilganda esa o'zimiznikini ko'rsatamiz.
    if (orqa && !U.TELEGRAMDA) {
      const o = el("button", "orqa-chip", "←");
      o.type = "button";
      o.addEventListener("click", orqagaOtish);
      b.appendChild(o);
    }
    const m = el("div", "sarlavha-matn");
    qosh(m, el("h1", null, nom));
    if (tavsif) qosh(m, el("p", null, tavsif));
    return qosh(b, m);
  }

  function skelet(s, soni) {
    s.replaceChildren();
    qosh(s, el("div", "skelet skelet-sarlavha"));
    for (let i = 0; i < (soni || 3); i++) qosh(s, el("div", "skelet skelet-karta"));
  }

  function skeletUy(s) {
    s.replaceChildren();
    const q = el("div", "skelet skelet-sahna");
    qosh(s, q, el("div", "skelet skelet-varaq"));
  }

  function xatoKarta(s, e, qayta) {
    s.replaceChildren();
    document.body.dataset.ekran = "sahifa";
    const k = el("div", "karta xato-karta");
    qosh(k, el("div", "xato-emoji", "😵"), el("p", null, e && e.message ? e.message : "Xatolik yuz berdi"));
    if (qayta) qosh(k, tugma("🔄 Qayta urinish", "", qayta));
    qosh(s, k);
  }

  /* ------------------------------------------------------------------ */
  /* Umumiy ko'rinish bo'laklari                                        */
  /* ------------------------------------------------------------------ */

  const boshDoira = V.boshDoira;

  function holatChipi(o, men, jami) {
    if (o.id === men.id) return ["Bu sen", "chip chip-sen"];
    if (o.mening && o.mening.tugadi) return ["✅ " + o.mening.togri + "/" + jami, "chip chip-tugagan"];
    if (o.mening) return ["⏳ Davom et", "chip chip-davom"];
    if (o.tayyor) return ["🎯 O'yna!", "chip chip-oyna"];
    if (!o.ulangan) return ["Botga ulanmagan", "chip chip-ulanmagan"];
    return ["💤 Savollari yo'q", "chip chip-yoq"];
  }

  function odamKartasi(o, men, jami) {
    const b = el("button", "odam");
    b.type = "button";
    const [matn, sinf] = holatChipi(o, men, jami);
    qosh(b, boshDoira(o.korinish), el("div", "odam-ism", o.ism), el("div", sinf, matn));
    b.addEventListener("click", () => { tit(); git(o.id === men.id ? "#/" : "#/profil/" + o.id); });
    return b;
  }

  function odamlarTarmogi(h) {
    const r = el("div");
    const xonalar = new Map();
    for (const o of h.odamlar) {
      const kalit = o.xona === null || o.xona === undefined ? 9999 : o.xona;
      if (!xonalar.has(kalit)) xonalar.set(kalit, []);
      xonalar.get(kalit).push(o);
    }
    for (const kalit of Array.from(xonalar.keys()).sort((a, b) => a - b)) {
      const guruh = el("section", "xona");
      qosh(guruh, el("h3", "xona-nom", kalit === 9999 ? "🚪 Xonasiz" : "🚪 " + kalit + "-xona"));
      const tarmoq = el("div", "odamlar");
      for (const o of xonalar.get(kalit)) qosh(tarmoq, odamKartasi(o, h.men, h.savollarSoni));
      qosh(r, qosh(guruh, tarmoq));
    }
    return r;
  }

  function tabloRoyxati(tablo, menId) {
    const k = el("div", "karta");
    qosh(k, el("h2", "karta-sarlavha", "🏆 Kim tepada?"));
    if (!tablo.length) {
      qosh(k, el("p", "bosh-matn", "Hali hech kim topshirmagan. Birinchi bo'l!"));
      return k;
    }
    for (const q of tablo) {
      const qator = el("button", "tablo-qator" + (q.id === menId ? " men" : ""));
      qator.type = "button";
      qosh(qator, el("span", "orin", q.orin === 1 ? "👑" : String(q.orin)), boshDoira(q.korinish, "kichik"), el("span", "tablo-ism", q.ism), el("span", "tablo-ball", q.togri + "/" + q.jami));
      qator.addEventListener("click", () => { tit(); git("#/profil/" + q.id); });
      qosh(k, qator);
    }
    return k;
  }

  function ikon(belgi, nom, bosilganda, nishon) {
    const b = el("button", "ikon");
    b.type = "button";
    qosh(b, el("span", "ikon-dumaloq", belgi), el("span", "ikon-nom", nom));
    if (nishon) qosh(b.firstChild, el("i", "ikon-nishon", String(nishon)));
    b.addEventListener("click", () => { tit(); bosilganda(); });
    return b;
  }

  function kartaChip(belgi, sarlavhaM, matn, bosilganda, qoshimcha, sinf) {
    const b = el("button", "kar-karta" + (sinf ? " " + sinf : ""));
    b.type = "button";
    qosh(b, el("span", "kar-belgi", belgi), el("b", "kar-sarlavha", sarlavhaM), el("span", "kar-matn", matn));
    if (qoshimcha) qosh(b, qoshimcha);
    b.addEventListener("click", () => { tit(); bosilganda(b); });
    return b;
  }

  function darajaIzi(h) {
    const men = h.men;
    const ds = h.darajalar || [];
    let joriy = ds[0] || { min: 0 };
    for (const d of ds) if ((men.topshirganlar || 0) >= d.min) joriy = d;
    const keyingi = ds.find((d) => d.min > (men.topshirganlar || 0));
    const iz = el("div", "iz"); const to = el("div", "iz-toldi");
    const f = keyingi ? ((men.topshirganlar || 0) - joriy.min) / (keyingi.min - joriy.min) : 1;
    to.style.width = Math.max(6, Math.round(f * 100)) + "%";
    return qosh(iz, to);
  }

  /* ------------------------------------------------------------------ */
  /* Pastki varaq (ikki nuqtada to'xtaydi)                              */
  /* ------------------------------------------------------------------ */

  let varaqEslab = false;

  /** `quti` — sahna qutisi: varaq uning pastki chetidan boshlanadi. */
  function pastkiVaraq(host, quti) {
    const v = el("div", "uy-varaq yopiq");
    const tut = el("div", "uy-varaq-tutqich");
    tut.appendChild(el("i"));
    const ichi = el("div", "uy-varaq-ichi");
    qosh(v, tut, ichi);
    host.appendChild(v);
    let yopiqY = 0, joriyY = 0, surildi = false;
    let kengaygan = varaqEslab;

    function qoy(y) { joriyY = y; v.style.transform = "translateY(" + y + "px)"; }

    function holatniOrnat(k) {
      kengaygan = k;
      varaqEslab = k; varaqKengaygan = k;
      v.classList.toggle("kengaygan", k);
      v.classList.toggle("yopiq", !k);
      qoy(k ? 0 : yopiqY);
      if (!k) ichi.scrollTop = 0;
      U.orqaYangila();
    }

    function olcha() {
      const H = window.innerHeight;
      const balandlik = H - 44;
      v.style.height = balandlik + "px";
      const peek = Math.max(238, H - quti.getBoundingClientRect().bottom + 28);
      yopiqY = balandlik - peek;
      v.classList.toggle("kengaygan", kengaygan);
      v.classList.toggle("yopiq", !kengaygan);
      qoy(kengaygan ? 0 : yopiqY);
    }

    // Surish: yopiq holatda varaqning istalgan joyidan, ochiq holatda faqat tutqichdan
    // (aks holda ichidagi ro'yxatni aylantirish varaqni yig'ib yuborardi).
    let boshY = null, boshX = null, y0 = 0, suryapti = false, oxY = 0, oxT = 0, tezlik = 0, pid = null;
    v.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      if (kengaygan && !tut.contains(e.target)) return;
      boshY = e.clientY; boshX = e.clientX; y0 = joriyY; suryapti = false; pid = e.pointerId;
      oxY = e.clientY; oxT = performance.now(); tezlik = 0;
    });
    v.addEventListener("pointermove", (e) => {
      if (boshY === null) return;
      const dy = e.clientY - boshY, dx = e.clientX - boshX;
      if (!suryapti) {
        if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx)) return;
        suryapti = true;
        v.classList.add("suriladi");
        try { v.setPointerCapture(pid); } catch (_) { /* */ }
      }
      const now = performance.now();
      tezlik = (e.clientY - oxY) / Math.max(1, now - oxT);
      oxY = e.clientY; oxT = now;
      qoy(Math.max(0, Math.min(yopiqY, y0 + dy)));
    });
    const tugat = () => {
      if (boshY === null) return;
      boshY = null;
      if (!suryapti) return;
      suryapti = false;
      v.classList.remove("suriladi");
      holatniOrnat(Math.abs(tezlik) > 0.45 ? tezlik < 0 : joriyY < yopiqY / 2);
      surildi = true;
      setTimeout(() => { surildi = false; }, 0);
    };
    v.addEventListener("pointerup", tugat);
    v.addEventListener("pointercancel", tugat);
    v.addEventListener("click", (e) => { if (surildi) { e.stopPropagation(); e.preventDefault(); } }, true);
    tut.addEventListener("click", () => holatniOrnat(!kengaygan));

    window.addEventListener("resize", olcha);
    U.tozalagichlar.push(() => { window.removeEventListener("resize", olcha); varaqKengaygan = false; varaqYigish = null; });
    varaqYigish = () => holatniOrnat(false);
    requestAnimationFrame(() => { olcha(); requestAnimationFrame(olcha); });
    setTimeout(olcha, 400);
    varaqKengaygan = kengaygan;
    return { el: v, ichi: ichi, ochish: () => holatniOrnat(true), yigish: () => holatniOrnat(false) };
  }

  /** Bezash/onboarding varag'i ochilganda personaj varaq ostida qolmasin: sahnani yuqoriga suramiz. */
  function sahnaniSilj(quti, varaqBalandligi) {
    const H = window.innerHeight;
    const r = quti.getBoundingClientRect();
    const oyoq = (quti.dataset.siljish ? r.top + Number(quti.dataset.siljish) : r.top) + (U.sahna.EGASI.past + 16) / U.sahna.B * r.height;
    const shu = Math.max(0, Math.round(oyoq - (H - varaqBalandligi) + 6));
    quti.dataset.siljish = String(shu);
    quti.style.transform = shu ? "translateY(-" + shu + "px)" : "";
    quti.classList.add("siljigan");
  }

  function sahnaniQaytar(quti) {
    quti.style.transform = "";
    quti.dataset.siljish = "";
    quti.classList.remove("siljigan");
  }

  /* ------------------------------------------------------------------ */
  /* 1. Uy = mening tablom                                              */
  /* ------------------------------------------------------------------ */

  let kirishKorsatildi = false;
  try { kirishKorsatildi = sessionStorage.getItem("uydosh_kirish") === "1"; } catch (_) { kirishKorsatildi = false; }

  function kunlikQuti(h) {
    let bor = null;
    try { bor = localStorage.getItem("uydosh_quti_kun"); } catch (_) { bor = null; }
    const bugun = U.bugunKalit();
    if (bor === bugun) return;
    try { localStorage.setItem("uydosh_quti_kun", bugun); } catch (_) { /* */ }
    setTimeout(() => V.qutiOyna(), 500);
  }

  function uyVaraqIchi(ichi, h, qayta) {
    const men = h.men;
    ichi.replaceChildren();

    if (!men.tayyor) {
      const b = el("button", "ogohlik-chip", "📝 Savollaringga javob ber — shunda uydoshlaring o'ynay oladi");
      b.type = "button";
      b.addEventListener("click", () => git("#/savollarim"));
      qosh(ichi, b);
    }

    // Shaxmat turniri ketayotgan/tugagan bo'lsa jadval kirishda ko'rinsin: joy darrov qo'yiladi
    // (qolgan ekran kutmaydi), karta so'rovdan keyin to'ladi; yo'q yoki xato bo'lsa joy jim olinadi.
    const shaxmatJoy = el("div", "shaxmat-bosh-joy");
    qosh(ichi, shaxmatJoy);
    V.shaxmatKarta()
      .then((k) => { if (k && shaxmatJoy.isConnected) shaxmatJoy.appendChild(k); else shaxmatJoy.remove(); })
      .catch(() => shaxmatJoy.remove());

    qosh(ichi, tugma("📤 Uydoshlarni chaqirish", "katta chaqirish", () => V.chaqirish()));

    const qator = el("div", "ikon-qator");
    qosh(qator,
      ikon("📸", "Story", () => V.tabloStory()),
      ikon("📢", "Guruhga", () => V.guruhgaJoyla()),
      ikon("🎁", "Tabriknoma", () => V.tabriknoma()),
      ikon("💌", "Maktublar", () => V.maktublar(0), (h.quti && h.quti.soni) || 0),
      ikon("🗳", "Ovoz", () => V.kimKoproq()),
      ikon("🎭", "Mafiya", () => V.mafiya()),
      ikon("♟", "Turnir", () => V.shaxmat()));
    qosh(ichi, qator);

    // Karusel
    const kar = el("div", "karusel");
    const yy = h.yilYakuni || {};
    const yilT = U.vaqtOl(yy.ochilish, new Date("2026-12-28T00:00:00+05:00").getTime());
    const kunQ = Math.max(0, Math.ceil((yilT - Date.now()) / 864e5));
    qosh(kar, kartaChip("🗓", "Uydoshlar 2026", yy.ochiq ? "Yiling qanday o'tdi? Ochish ▶️" : "Yiling qanday o'tdi? 🔒 " + U.sanaMatni(yilT) + "da · " + kunQ + " kun", () => V.yilYakuni(), null, yy.ochiq ? "yorqin" : "yil"));
    qosh(kar, kartaChip("🏅", "Daraja", men.daraja + (men.keyingiDaraja ? " — yana " + men.keyingiDaraja + " uydosh" : " — eng yuqori!"), () => V.yutuqlarVaraq(men.yutuqlar), darajaIzi(h)));
    const mening = (h.xonalar || []).slice().sort((a, b) => (b.jami || 0) - (a.jami || 0)).findIndex((x) => x.raqam === men.xona);
    qosh(kar, kartaChip("🚪", "Xonalar bellashuvi", mening >= 0 ? men.xona + "-xona: " + (mening + 1) + "-o'rin" : "Xonangga chiroq yoq 💡", () => V.bellashuv()));
    qosh(kar, kartaChip("🗳", "Kim ko'proq?", "Uyning eng-engini tanla. Ovoz sir 🤫", () => V.kimKoproq()));
    const mafKarta = kartaChip("🎭", "Mafiya kechasi", "Bugun kechga yig'ish", () => V.mafiya());
    qosh(kar, mafKarta);
    qosh(kar, kartaChip("♟", "Shaxmat turniri", "Tabloni ko'rish", () => V.shaxmat()));
    V.mafiyaHolati().then((m) => { if (m && mafKarta.isConnected) mafKarta.querySelector(".kar-matn").textContent = "Bugun " + m.vaqt + " · " + m.soni + " kishi"; });
    const yut = (men.yutuqlar || []);
    if (yut.length) qosh(kar, kartaChip("🏆", "Yutuqlar", yut.filter((y) => y.olindi).length + "/" + yut.length + " ta olingan", () => V.yutuqlarVaraq(yut)));
    if (h.guruhBor !== false) {
      qosh(kar, kartaChip("🎅", "Guruhda o'ynash", "Guruhga o'yin tashla", async () => {
        try { await U.api("guruhOyini"); tit("togri"); toast("Guruhga o'yin tashlandi!"); } catch (e) { toast(e.message, "xato"); }
      }));
    }
    qosh(kar, kartaChip("📝", "Savollarim", "Javoblaringni o'zgartir", () => git("#/savollarim")));
    qosh(ichi, kar);

    if (yut.length) {
      qosh(ichi, el("h3", "bolim-sarlavha", "🏅 Yutuqlarim"), V.yutuqJavoni(yut));
    }
    qosh(ichi, tabloRoyxati(h.tablom || [], men.id));
    qosh(ichi, el("h3", "bolim-sarlavha", "🎯 Uydoshlar"), odamlarTarmogi(h));

    const past = el("div", "varaq-past");
    qosh(past,
      (() => { const b = el("button", "havola", "📸 Story"); b.type = "button"; b.addEventListener("click", () => V.tabloStory()); return b; })(),
      el("span", null, "·"),
      (() => { const b = el("button", "havola", "🔗 Havolani nusxalash"); b.type = "button"; b.addEventListener("click", () => U.havolaNusxa()); return b; })());
    qosh(ichi, past);
  }

  function uyChiz(s, h) {
    s.replaceChildren();
    document.body.dataset.ekran = "uy";
    const quti = el("div", "uy-sahna-quti");
    const sahna = U.sahna.yasa({
      odam: h.men, tablo: h.tablom || [], menmi: true,
      boshBosildi: (id) => git("#/profil/" + id),
      bosJoyBosildi: () => V.chaqirish(),
      tugmalar: {
        ovoz: true,
        bezash: () => bezashOchish(),
        xonaTuri: () => U.bezash.xonaTuriOch({ h: h, sahna: sahna, saqlandi: (k) => { h.men.korinish = k; } }),
        quti: { son: (h.quti && h.quti.soni) || 0, bosildi: () => V.qutiOyna() },
      },
    });
    qosh(quti, sahna.el);
    qosh(s, quti);
    const vq = pastkiVaraq(s, quti);
    uyVaraqIchi(vq.ichi, h);

    let ochiq = false;
    function bezashOchish() {
      if (ochiq) return;
      ochiq = true;
      const H = window.innerHeight;
      U.bezash.och({
        h: h, sahna: sahna,
        onOchildi: (q) => {
          const bal = Math.round(H * 0.5);
          q.el.style.height = bal + "px";
          s.classList.add("bezash-ochiq");
          sahnaniSilj(quti, bal);
        },
        onYopildi: () => { ochiq = false; s.classList.remove("bezash-ochiq"); sahnaniQaytar(quti); },
        saqlandi: (k) => {
          h.men.korinish = k;
          const me = h.odamlar.find((o) => o.id === h.men.id);
          if (me) me.korinish = k;
        },
      });
    }
    U.amallar.bezash = bezashOchish;
    U.amallar.varaq = vq;
    U.amallar.sahna = sahna;
  }

  async function uyEkrani() {
    const t = ++tartib;
    U.tozala();
    U.orqaYangila();
    const s = sahifaOch("uy", "uy");
    const oldingi = U.holat ? JSON.stringify(U.holat) : null;
    if (U.holat) uyChiz(s, U.holat);
    else skeletUy(s);
    let h;
    try {
      h = await U.holatOl(true);
    } catch (e) {
      if (t !== tartib) return;
      if (!oldingi) return xatoKarta(s, e, uyEkrani);
      return toast(e.message, "xato");
    }
    if (t !== tartib) return;
    const yangi = JSON.stringify(h) !== oldingi;

    if (!h.men.tayyor && !kirishKorsatildi) {
      // Birinchi marta: kirish ekrani, keyin onboarding.
      uyChiz(s, h);
      await kirishniOtkaz(h);
      if (t !== tartib) return;
      return boshlashEkrani(s, h);
    }
    if (!h.men.tayyor && !onboardingdanOtgan()) return boshlashEkrani(s, h);

    // Kesh bilan bir xil bo'lsa qayta chizmaymiz — odam tugma bosayotgan bo'lishi mumkin.
    if (yangi || !oldingi) uyChiz(s, h);
    if (!kirishKorsatildi) {
      await kirishniOtkaz(h);
      if (t !== tartib) return;
    }
    V.yangiYutuqlarniKorsat(h.men.yutuqlar);
    if (!sessiyaQutisi) { sessiyaQutisi = true; kunlikQuti(h); }
    if (yolniOl().nom === "bezash" && U.amallar.bezash) U.amallar.bezash();
  }

  let sessiyaQutisi = false;

  async function kirishniOtkaz(h) {
    kirishKorsatildi = true;
    try { sessionStorage.setItem("uydosh_kirish", "1"); } catch (_) { /* */ }
    if (U.holat !== h) U.holat = h;
    await V.kirish();
  }

  function onboardingdanOtgan() {
    try { return sessionStorage.getItem("uydosh_otkaz") === "1"; } catch (_) { return false; }
  }

  /* ------------------------------------------------------------------ */
  /* 2. Onboarding: qiyofa → savollar → tayyor                          */
  /* ------------------------------------------------------------------ */

  async function boshlashEkrani(s, h) {
    const t = ++tartib;
    U.tozala();
    s.replaceChildren();
    document.body.dataset.ekran = "uy";
    const quti = el("div", "uy-sahna-quti");
    const sahna = U.sahna.yasa({ odam: h.men, tablo: [], menmi: false, bosJoylar: false, tugmalar: { ovoz: true, zoom: false } });
    qosh(quti, sahna.el);
    qosh(s, quti);
    const tanlov = U.bezash.tanlovOl(h.katalog, h.men.korinish);
    sahna.korinishniOrnat(tanlov);
    const H = window.innerHeight;
    const q = U.varaq({ sinf: "varaq-boshlash", fonsiz: true, yopilmaydi: true, sarlavha: "" });
    const bal = Math.round(H * 0.52);
    q.el.style.height = bal + "px";
    requestAnimationFrame(() => sahnaniSilj(quti, bal));

    const qadamQator = el("div", "qadam-qator");
    function qadamBelgi(n) {
      qadamQator.replaceChildren();
      for (let i = 1; i <= 3; i++) qosh(qadamQator, el("i", i < n ? "toldi" : i === n ? "joriy" : ""));
    }
    q.bosh.insertBefore(qadamQator, q.bosh.firstChild);

    // 1-qadam
    function qadam1() {
      qadamBelgi(1);
      q.sarlavhaOrnat("1/3 · Qiyofangni tanla");
      q.tana.replaceChildren();
      const ctx = {
        tanlov: tanlov, ochilgan: h.men.ochilgan, topshirganlar: h.men.topshirganlar || 0,
        ozgardi: (kod) => { sahna.korinishniOrnat(tanlov); for (const b of bolimlar) b.yangila(kod); },
      };
      const kalitlar = ["soch", "kiyim", "xona"];
      let tanlangan = kalitlar.map((k) => h.katalog.find((c) => c.kod === k)).filter(Boolean);
      if (tanlangan.length < 3) tanlangan = h.katalog.slice(0, 3);
      const bolimlar = tanlangan.map((kat) => U.bezash.bolimYasa(ctx, kat));
      const tasodif = tugma("🎲 Tasodifiy", "kichik ikkilamchi", () => {
        U.bezash.tasodifiyQil(h.katalog, tanlov, h.men.ochilgan, h.men.topshirganlar || 0);
        tit("tanlov"); sahna.korinishniOrnat(tanlov); for (const b of bolimlar) b.yangila("");
      });
      qosh(q.tana, tasodif);
      for (const b of bolimlar) qosh(q.tana, b.el);
      const keyingi = tugma("Davom etish →", "katta", async () => {
        keyingi.disabled = true;
        try {
          await U.api("korinish", { korinish: tanlov });
          h.men.korinish = Object.assign({}, tanlov);
          qadam2();
        } catch (e) { toast(e.message, "xato"); keyingi.disabled = false; }
      });
      qosh(q.tana, keyingi);
    }

    // 2-qadam
    async function qadam2() {
      qadamBelgi(2);
      q.sarlavhaOrnat("2/3 · O'zing haqingda");
      q.tana.replaceChildren(el("div", "skelet skelet-karta"));
      let d;
      try { d = await U.api("savollarim"); } catch (e) { return q.tana.replaceChildren(el("p", "bosh-matn", e.message)); }
      if (t !== tartib) return;
      const javoblar = Object.assign({}, d.javoblar);
      let i = Math.max(0, d.savollar.findIndex((x) => !Number.isInteger(javoblar[x.kod])));
      if (i < 0) i = 0;
      function savol() {
        const x = d.savollar[i];
        q.tana.replaceChildren();
        const iz = el("div", "iz"); const to = el("div", "iz-toldi");
        to.style.width = Math.round((i / d.savollar.length) * 100) + "%";
        qosh(q.tana, el("div", "savol-raqam", (i + 1) + "/" + d.savollar.length), qosh(iz, to), el("h2", "savol-matn bz-savol", x.matn));
        const chiplar = el("div", "chiplar");
        x.variantlar.forEach((v, j) => {
          const b = el("button", "chip-variant" + (javoblar[x.kod] === j ? " tanlangan" : ""), v);
          b.type = "button";
          b.addEventListener("click", async () => {
            javoblar[x.kod] = j; tit("tanlov");
            if (i + 1 < d.savollar.length) { i++; return savol(); }
            b.disabled = true;
            try {
              await U.api("javoblarim", { javoblar: javoblar });
              U.holatniEskirt();
              qadam3();
            } catch (e) { toast(e.message, "xato"); b.disabled = false; }
          });
          qosh(chiplar, b);
        });
        qosh(q.tana, chiplar);
        if (i > 0) qosh(q.tana, el("button", "havola orqaga", "← Oldingisi")).lastChild.addEventListener("click", () => { i--; savol(); });
      }
      savol();
    }

    // 3-qadam
    function qadam3() {
      qadamBelgi(4);
      q.sarlavhaOrnat("3/3 · Tayyor!");
      q.tana.replaceChildren();
      U.konfetti(); U.ovozChal("g'alaba");
      qosh(q.tana, el("h2", "tayyor-sarlavha", "🎉 Tabloing tayyor!"), el("p", "varaq-izoh", "Endi uydoshlaringni chaqir — ular sening haqingdagi savollarga javob berib tabloingga osiladi"));
      const tt = el("div", "tugmalar ustun");
      qosh(tt, tugma("📤 Uydoshlarni chaqirish", "katta", () => { U.holat = h; V.chaqirish(); }),
        tugma("📸 Storyga qo'yish", "ikkilamchi", () => { U.holat = h; V.tabloStory(); }),
        tugma("Tablomga o'tish →", "ikkilamchi", () => { q.yop(); U.holatniEskirt(); sessiyaQutisi = false; sahnaniQaytar(quti); uyEkrani(); }));
      qosh(q.tana, tt);
    }

    qadam1();
    U.amallar.boshlash = { qadam1: qadam1, qadam2: qadam2, qadam3: qadam3 };
    // Chiqib ketib bo'lmasin: keyinroq javob berishni xohlasa — havola.
    const o = el("button", "havola orqaga", "Keyinroq to'ldiraman");
    o.type = "button";
    o.addEventListener("click", () => {
      try { sessionStorage.setItem("uydosh_otkaz", "1"); } catch (_) { /* */ }
      q.yop(); sahnaniQaytar(quti); uyEkrani();
    });
    q.el.appendChild(o);
  }

  /* ------------------------------------------------------------------ */
  /* 3. Boshqa uydoshning profili                                       */
  /* ------------------------------------------------------------------ */

  function javoblarRoyxati(m) {
    const quti = el("div", "javoblar");
    for (const q of m.savollar || []) {
      const b = (m.berilgan || {})[q.kod];
      if (!b) continue;
      const qator = el("div", "javob-qator " + (b.togrimi ? "javob-togri" : "javob-xato"));
      qosh(qator, el("div", "javob-savol", q.matn));
      qosh(qator, el("div", "javob-sen", (b.togrimi ? "✅ " : "❌ ") + "Sen: " + (q.variantlar[b.tanlangan] || "—")));
      if (!b.togrimi) qosh(qator, el("div", "javob-haqiqat", "To'g'risi: " + (q.variantlar[b.togriVariant] || "—")));
      qosh(quti, qator);
    }
    return quti;
  }

  function harakatKartasi(p, h) {
    const { odam, mening } = p;
    const k = el("div", "harakat");
    if (mening && mening.tugadi) {
      const sen = el("div", "sen-natija");
      qosh(sen, el("span", "sen-yozuv", "Sen:"), el("span", "sen-son", mening.togri + "/" + mening.jami));
      qosh(k, sen);
      const quti = javoblarRoyxati(mening);
      quti.hidden = true;
      const t = tugma("📖 Javoblarni ko'rish", "ikkilamchi", () => {
        quti.hidden = !quti.hidden;
        t.textContent = quti.hidden ? "📖 Javoblarni ko'rish" : "🙈 Yopish";
        tit();
      });
      return qosh(k, t, quti);
    }
    if (odam.tayyor) {
      const davom = Boolean(mening);
      qosh(k, tugma(davom ? "▶️ Davom etish" : "🎯 " + odam.ism + " haqida test", "katta", () => git("#/test/" + odam.id)));
      qosh(k, el("p", "kichik-matn", davom ? "Boshlagan joyingdan davom etasan." : odam.ism + " haqidagi " + h.savollarSoni + " ta savolga javob ber — qanchalik taniysan?"));
      return k;
    }
    qosh(k, el("p", "harakat-matn", "💤 " + odam.ism + " hali savollarga javob bermagan"));
    const t = tugma("👉 Unga eslat", "", async () => {
      t.disabled = true;
      try {
        const r = await U.api("turtki", { id: odam.id });
        tit("togri");
        if (r.kerakEmas) toast("U allaqachon javob bergan 🎉");
        else if (r.yaqindaEslatilgan) toast("Yaqinda eslatilgan — birozdan keyin qayta urin ⏳");
        else if (r.yetdi) toast("Eslatma yuborildi 👋");
        else toast("Xabar yetmadi — u botni to'xtatgan bo'lishi mumkin", "xato");
      } catch (e) {
        toast(e.message, "xato");
      }
      t.disabled = false;
    });
    return qosh(k, t);
  }

  async function profilEkrani(id) {
    const t = ++tartib;
    U.tozala();
    U.orqaYangila();
    const s = sahifaOch("profil", "uy");
    skeletUy(s);
    let h, p;
    try {
      [h, p] = await Promise.all([U.holatOl(), U.api("profil", { id: id })]);
    } catch (e) {
      if (t !== tartib) return;
      return xatoKarta(s, e, () => profilEkrani(id));
    }
    if (t !== tartib) return;
    if (p.menmi) return git("#/", true);
    s.replaceChildren();
    document.body.dataset.ekran = "uy";
    const odam = p.odam;
    const quti = el("div", "uy-sahna-quti");
    const sahna = U.sahna.yasa({
      odam: odam, tablo: p.tablo, menmi: false,
      boshBosildi: (x) => git(x === h.men.id ? "#/" : "#/profil/" + x),
      tugmalar: { ovoz: true, uy: () => git("#/") },
    });
    qosh(quti, sahna.el);
    qosh(s, quti);
    const vq = pastkiVaraq(s, quti);
    const ichi = vq.ichi;

    qosh(ichi, harakatKartasi(p, h));
    const qator = el("div", "ikon-qator ikon-qator4");
    qosh(qator,
      ikon("💌", "Tilak osish", () => V.tilakOsish(odam, () => { /* tilak osildi */ })),
      ikon("✍️", "Maktub", () => V.maktubYoz(odam)),
      ikon("🎁", "Tabriknoma", () => V.tabriknoma(odam)),
      ikon("🏡", "Mening xonam", () => git("#/")));
    qosh(ichi, qator);
    if (odam.daraja) qosh(ichi, el("div", "daraja-qator", odam.daraja + (odam.keyingiDaraja ? " — keyingi darajaga yana " + odam.keyingiDaraja + " kishi" : " — eng yuqori daraja!")));
    if ((odam.yutuqlar || []).length) qosh(ichi, el("h3", "bolim-sarlavha", "🏅 Yutuqlar"), V.yutuqJavoni(odam.yutuqlar));
    qosh(ichi, tabloRoyxati(p.tablo, h.men.id));
    U.amallar.varaq = vq;
  }

  /* ------------------------------------------------------------------ */
  /* 4. Test                                                            */
  /* ------------------------------------------------------------------ */

  // Rasm bo'lsa rasm, yuklanmasa emoji: ChatGPT'da chizilgan stikerlar keyin qo'shiladi,
  // ular yo'q paytda ham o'yin to'liq ko'rinishda ishlaydi.
  const STIKERLAR = {
    togri: ["😎", "🤩", "🥳", "🔥", "👏", "🕵️"].map((e, i) => ({ rasm: "/uydosh/stiker/togri-" + (i + 1) + ".png", emoji: e })),
    xato: ["🤣", "😂", "🙈", "🤡", "😹", "🫣"].map((e, i) => ({ rasm: "/uydosh/stiker/xato-" + (i + 1) + ".png", emoji: e })),
  };

  function stikerElementi(s, tur) {
    const quti = el("div", "stiker " + (tur === "togri" ? "stiker-togri" : "stiker-xato"));
    const emoji = () => { quti.replaceChildren(el("span", null, s.emoji)); };
    const r = el("img");
    r.alt = "";
    r.addEventListener("error", emoji);
    r.src = s.rasm;
    qosh(quti, r);
    return quti;
  }

  function natijaChiz(s, d, egasi, h) {
    U.tozala();
    s.replaceChildren();
    const sinf = d.togri >= 7 ? "zor" : d.togri >= 4 ? "ortacha" : "yomon";
    const emoji = d.togri >= 7 ? "🏆" : d.togri >= 4 ? "🙂" : "🫠";
    const k = el("div", "karta natija natija-" + sinf);
    const son = el("span", "natija-son", "0");
    qosh(k, el("div", "natija-emoji", emoji));
    qosh(k, el("div", "natija-ball", null));
    qosh(k.lastChild, son, el("span", "natija-jami", "/" + d.jami));
    qosh(k, el("p", "natija-izoh", d.izoh || ""));
    qosh(s, k);

    const q = el("div", "tugmalar ustun");
    qosh(q, tugma("📸 Natijani storyga", "ikkilamchi", () => {
      if (!egasi) return toast("Rasm tayyorlanmadi", "xato");
      U.storyUlash(() => U.rasm.natijaRasmi(h.men, egasi, d.togri, d.jami, d.izoh), "natija", d.togri + "/" + d.jami + " — " + egasi.ism + "ni taniyman! 🎯");
    }));
    qosh(q, tugma("🧍 Tabloni ko'rish", "katta", () => git("#/profil/" + d.id)));
    qosh(q, tugma("🏠 Boshqa uydosh", "ikkilamchi", () => git("#/")));
    qosh(s, q);

    U.sanab(son, d.togri);
    if (d.togri >= 7) { U.konfetti(); U.ovozChal("g'alaba"); tit("togri"); } else tit();
  }

  async function testEkrani(id) {
    const t = ++tartib;
    U.tozala();
    U.orqaYangila();
    const s = sahifaOch("test");
    skelet(s, 3);
    let h, d;
    try {
      [h, d] = await Promise.all([U.holatOl(), U.api("testBoshla", { id: id })]);
    } catch (e) {
      if (t !== tartib) return;
      return xatoKarta(s, e, () => testEkrani(id));
    }
    if (t !== tartib) return;
    if (d.tugadi) return git("#/profil/" + id, true);

    const egasi = h.odamlar.find((o) => o.id === id);
    const n = d.savollar.length;
    const berilgan = Object.assign({}, d.berilgan);
    let idx = d.savollar.findIndex((q) => !(q.kod in berilgan));
    if (idx < 0) return git("#/profil/" + id, true);

    function savolChiz() {
      const q = d.savollar[idx];
      s.replaceChildren();

      const bosh = el("div", "test-bosh");
      const dum = boshDoira(egasi ? egasi.korinish : {}, "kichik");
      const prog = el("div", "progress");
      const iz = el("div", "iz");
      const to = el("div", "iz-toldi");
      to.style.width = Math.round((idx / n) * 100) + "%";
      qosh(prog, el("div", "progress-yozuv", (idx + 1) + "/" + n), qosh(iz, to));
      const ovoz = el("button", "ovoz", U.ovozYoqilgan() ? "🔊" : "🔇");
      ovoz.type = "button";
      ovoz.setAttribute("aria-label", "Ovoz");
      ovoz.addEventListener("click", () => {
        const yoq = !U.ovozYoqilgan();
        U.ovozniOrnat(yoq);
        ovoz.textContent = yoq ? "🔊" : "🔇";
        if (yoq) U.ovozChal("togri");
      });
      qosh(bosh, dum, prog, ovoz);
      qosh(s, bosh);

      const karta = el("div", "karta savol-karta");
      qosh(karta, el("div", "savol-raqam", idx + 1 + "-savol"), el("h2", "savol-matn", q.matn));
      qosh(s, karta);

      const royxat = el("div", "variantlar");
      const tugmalar = q.variantlar.map((v, i) => {
        const b = el("button", "variant");
        b.type = "button";
        qosh(b, el("span", "variant-harf", "ABCDEFGH"[i] || String(i + 1)), el("span", "variant-matn", v));
        return b;
      });
      tugmalar.forEach((b) => qosh(royxat, b));
      qosh(s, royxat);

      const reaksiyaJoyi = el("div", "reaksiya-joyi");
      qosh(s, reaksiyaJoyi);

      let band = false;
      tugmalar.forEach((b, i) => {
        b.addEventListener("click", async () => {
          if (band) return;
          band = true;
          tugmalar.forEach((x) => { x.disabled = true; });
          b.classList.add("kutish");
          tit("tanlov");
          let r;
          try {
            r = await U.api("javob", { id: id, kod: q.kod, variant: i });
          } catch (e) {
            if (t !== tartib) return;
            toast(e.message, "xato");
            band = false;
            b.classList.remove("kutish");
            tugmalar.forEach((x) => { x.disabled = false; });
            return;
          }
          if (t !== tartib) return;
          berilgan[q.kod] = { tanlangan: i, togriVariant: r.togriVariant, togrimi: r.togrimi };
          b.classList.remove("kutish");
          tugmalar.forEach((x, j) => {
            if (j === r.togriVariant) x.classList.add("togri");
            else if (j === i) x.classList.add("xato");
            else x.classList.add("sonuk");
          });
          to.style.width = Math.round(((idx + 1) / n) * 100) + "%";
          U.ovozChal(r.togrimi ? "togri" : "xato");
          tit(r.togrimi ? "togri" : "xato");

          const tur = r.togrimi ? "togri" : "xato";
          const panel = el("div", "reaksiya reaksiya-" + tur);
          qosh(panel, stikerElementi(U.tasodifiy(STIKERLAR[tur]), tur));
          qosh(panel, el("div", "reaksiya-sarlavha", r.togrimi ? "To'g'ri!" : "Xato!"));
          qosh(panel, el("p", "hazil", r.hazil || ""));
          const oxirgi = r.tugadi || idx + 1 >= n;
          qosh(panel, tugma(oxirgi ? "Natijani ko'rish 🎉" : "Keyingi savol →", "katta", () => {
            if (oxirgi) {
              natijaChiz(s, { id: id, togri: r.togri, jami: r.jami, izoh: r.izoh }, egasi, h);
            } else {
              idx++;
              savolChiz();
              window.scrollTo(0, 0);
            }
          }));
          qosh(reaksiyaJoyi, panel);
          setTimeout(() => panel.scrollIntoView({ behavior: "smooth", block: "end" }), 60);
        });
      });
    }

    savolChiz();
  }

  /* ------------------------------------------------------------------ */
  /* 5. Savollarim                                                      */
  /* ------------------------------------------------------------------ */

  async function savollarimEkrani() {
    const t = ++tartib;
    U.tozala();
    U.orqaYangila();
    const s = sahifaOch("savollarim");
    skelet(s, 3);
    let h, d;
    try {
      [h, d] = await Promise.all([U.holatOl(), U.api("savollarim")]);
    } catch (e) {
      if (t !== tartib) return;
      return xatoKarta(s, e, savollarimEkrani);
    }
    if (t !== tartib) return;

    const javoblar = Object.assign({}, d.javoblar);
    s.replaceChildren();
    qosh(s, sarlavha("📝 Savollarim", "Halol javob ber — uydoshlaring shu bo'yicha seni taniydi", true));
    const progress = el("div", "yozuv-progress");
    qosh(s, progress);

    const saqlashQatori = el("div", "saqlash-qatori");
    const saqlash = tugma("💾 Saqlash", "katta", async () => {
      saqlash.disabled = true;
      try {
        await U.api("javoblarim", { javoblar: javoblar });
        tit("togri");
        toast("Saqlandi ✨");
        U.holatniEskirt();
        git("#/", true);
      } catch (e) {
        toast(e.message, "xato");
        saqlash.disabled = false;
      }
    });

    function holatniYangila() {
      const soni = d.savollar.filter((q) => Number.isInteger(javoblar[q.kod])).length;
      progress.textContent = soni + "/" + d.savollar.length + " ta javob berildi";
      saqlash.disabled = soni < d.savollar.length;
    }

    d.savollar.forEach((q, qi) => {
      const k = el("div", "karta savolim");
      qosh(k, el("div", "savol-raqam", qi + 1 + "-savol"), el("h2", "savol-matn", q.matn));
      const chiplar = el("div", "chiplar");
      const bs = q.variantlar.map((v, i) => {
        const b = el("button", "chip-variant" + (javoblar[q.kod] === i ? " tanlangan" : ""), v);
        b.type = "button";
        b.addEventListener("click", () => {
          javoblar[q.kod] = i;
          bs.forEach((x, j) => x.classList.toggle("tanlangan", j === i));
          tit("tanlov");
          holatniYangila();
        });
        return b;
      });
      bs.forEach((b) => qosh(chiplar, b));
      qosh(s, qosh(k, chiplar));
    });

    qosh(s, qosh(saqlashQatori, saqlash));
    holatniYangila();
  }

  /* ------------------------------------------------------------------ */
  /* Ishga tushirish                                                    */
  /* ------------------------------------------------------------------ */

  U.amallar = {};

  function yonaltir() {
    const y = yolniOl();
    switch (y.nom) {
      case "profil": return profilEkrani(y.id);
      case "test": return testEkrani(y.id);
      case "savollarim": return savollarimEkrani();
      default: return uyEkrani();
    }
  }

  if (tg) {
    try { tg.ready(); } catch (_) { /* */ }
    try { tg.expand(); } catch (_) { /* */ }
    // Tepadan tortganda Mini App yopilib qolmasin (o'yin o'rtasida juda xunuk).
    try { if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (_) { /* */ }
    try { tg.setHeaderColor("#2a1238"); tg.setBackgroundColor("#2a1238"); } catch (_) { /* eski versiya */ }
    try { tg.BackButton.onClick(orqagaOtish); } catch (_) { /* */ }
  }

  window.addEventListener("hashchange", yonaltir);
  yonaltir();
})();
