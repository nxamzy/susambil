/*
 * "Bizning uy" Mini App — bitta fayl, build yo'q, framework yo'q.
 *
 * Qoidalar (sababi bilan):
 *  - Serverdan kelgan har qanday matn (ism, savol, hazil) FAQAT textContent bilan
 *    qo'yiladi. innerHTML'dan faqat Personaj.svg ishlaydi — u bizning o'z
 *    chizmamiz, ichiga foydalanuvchi matni tushmaydi (faqat katalog id/ranglari).
 *  - "Men kimman" mijozda hal qilinmaydi: API X-Init-Data imzosidan biladi.
 *    Natijani ham server hisoblaydi, bu yerda faqat tanlangan variant raqami ketadi.
 *  - Marshrut hash'da (#/profil/5): bot tugmasi to'g'ri profilga ochishi uchun
 *    (`uydoshKeyboard(..., profilId)`).
 */
(function () {
  "use strict";

  const tg = window.Telegram && window.Telegram.WebApp;
  const EKRAN = document.getElementById("ekran");
  const TOSTLAR = document.getElementById("tostlar");
  const API_MANZIL = "/api/uydosh";
  const TELEGRAMDA = Boolean(tg && tg.initData);

  /* ------------------------------------------------------------------ */
  /* Kichik yordamchilar                                                */
  /* ------------------------------------------------------------------ */

  function el(teg, sinf, matn) {
    const e = document.createElement(teg);
    if (sinf) e.className = sinf;
    if (matn !== undefined && matn !== null) e.textContent = matn;
    return e;
  }

  function qosh(ota) {
    for (let i = 1; i < arguments.length; i++) if (arguments[i]) ota.appendChild(arguments[i]);
    return ota;
  }

  function tugma(matn, sinf, bosilganda) {
    const b = el("button", "tugma " + (sinf || ""), matn);
    b.type = "button";
    b.addEventListener("click", bosilganda);
    return b;
  }

  function kutish(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  /** Telegram tebranishi — eski mijozlarda yo'q bo'lishi mumkin, shuning uchun hammasi himoyalangan. */
  function tit(tur) {
    try {
      const h = tg && tg.HapticFeedback;
      if (!h) return;
      if (tur === "togri") h.notificationOccurred("success");
      else if (tur === "xato") h.notificationOccurred("error");
      else if (tur === "tanlov") h.selectionChanged();
      else h.impactOccurred("light");
    } catch (_) { /* tebranish bo'lmasa ham ilova ishlayveradi */ }
  }

  function toast(matn, tur) {
    const t = el("div", "tost" + (tur === "xato" ? " tost-xato" : ""), matn);
    TOSTLAR.appendChild(t);
    setTimeout(() => t.classList.add("ketdi"), 2600);
    setTimeout(() => t.remove(), 3000);
  }

  /* ------------------------------------------------------------------ */
  /* API va umumiy holat                                                */
  /* ------------------------------------------------------------------ */

  async function api(amal, qism, manzil = API_MANZIL) {
    let r;
    try {
      r = await fetch(manzil, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Init-Data": (tg && tg.initData) || "" },
        body: JSON.stringify(Object.assign({ amal: amal }, qism || {})),
      });
    } catch (_) {
      throw new Error("Internet yo'q yoki server javob bermadi");
    }
    let b = null;
    try { b = await r.json(); } catch (_) { /* JSON bo'lmasa quyida status bo'yicha xabar beramiz */ }
    if (!r.ok) throw new Error((b && b.xato) || "Xatolik yuz berdi (" + r.status + ")");
    return b;
  }

  /** Oxirgi "holat" javobi: katalog (ranglar) har ekranda kerak, shuning uchun bir marta olib saqlanadi. */
  let holatKesh = null;

  async function holatOl(yangila) {
    if (holatKesh && !yangila) return holatKesh;
    const h = await api("holat");
    holatKesh = h;
    window.Personaj.ornat(h.katalog);
    return h;
  }

  function variantRangi(katKod, id) {
    if (!holatKesh) return null;
    const kat = holatKesh.katalog.find((k) => k.kod === katKod);
    const v = kat && kat.variantlar.find((x) => x.id === id);
    return (v && v.rang) || null;
  }

  /** Xona foni: tepa qorong'i, pastga yorishadi — kechki xona. */
  function fonUsti(rang) {
    const S = window.Personaj.soya;
    return "linear-gradient(180deg," + S(rang, 0.5) + " 0%," + S(rang, 0.15) + " 55%," + rang + " 100%)";
  }

  function fonRangi(korinish) {
    return variantRangi("fon", korinish.fon) || "#3b2a6b";
  }

  function personaj(korinish, sinf, faqatBosh) {
    const d = el("div", sinf);
    d.innerHTML = window.Personaj.svg(korinish, faqatBosh ? { bosh: true } : undefined);
    return d;
  }

  /* ------------------------------------------------------------------ */
  /* Marshrutlash                                                       */
  /* ------------------------------------------------------------------ */

  /** Har yangi ekran oldingisining kechikkan javobini bekor qiladi. */
  let tartib = 0;
  let tozalagichlar = [];

  function tozala() {
    const t = tozalagichlar;
    tozalagichlar = [];
    for (const f of t) { try { f(); } catch (_) { /* tozalash hech qachon ilovani yiqitmasin */ } }
  }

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
    if (q[0] === "davra") return { nom: "davra", bolim: q[1] };
    return { nom: "uy" };
  }

  function git(hash, almashtir) {
    if (almashtir) location.replace(hash);
    else location.hash = hash;
  }

  /** Orqaga — "tarix"ga emas, ota ekranga: test → uning profili, qolganlari → uy. */
  function orqagaOtish() {
    const y = yolniOl();
    if (y.nom === "test") git("#/profil/" + y.id);
    else git("#/");
  }

  function orqaTugmasi(korsat) {
    try {
      if (!tg || !tg.BackButton) return;
      if (korsat) tg.BackButton.show();
      else tg.BackButton.hide();
    } catch (_) { /* eski versiya */ }
  }

  function sahifaOch(nom) {
    const s = el("section", "sahifa sahifa-" + nom);
    EKRAN.replaceChildren(s);
    window.scrollTo(0, 0);
    return s;
  }

  function sarlavha(nom, tavsif, orqa) {
    const b = el("header", "sarlavha");
    // Telegram'ning o'z "Orqaga" tugmasi bor; brauzerda ochilganda esa o'zimiznikini ko'rsatamiz.
    if (orqa && !TELEGRAMDA) {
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

  function xatoKarta(s, e, qayta) {
    s.replaceChildren();
    const k = el("div", "karta xato-karta");
    qosh(k, el("div", "xato-emoji", "😵"), el("p", null, e && e.message ? e.message : "Xatolik yuz berdi"));
    if (qayta) qosh(k, tugma("🔄 Qayta urinish", "", qayta));
    qosh(s, k);
  }

  /* ------------------------------------------------------------------ */
  /* 1. Uy                                                              */
  /* ------------------------------------------------------------------ */

  function keyingiOchilish(katalog, ochilgan) {
    let eng = null;
    let oldingi = 0;
    for (const k of katalog) {
      for (const v of k.variantlar) {
        if (!v.qulf) continue;
        if (v.qulf > ochilgan && (eng === null || v.qulf < eng)) eng = v.qulf;
        if (v.qulf <= ochilgan && v.qulf > oldingi) oldingi = v.qulf;
      }
    }
    return { eng: eng, oldingi: oldingi };
  }

  function holatChipi(o, men, jami) {
    if (o.id === men.id) return ["Bu sen", "chip chip-sen"];
    if (o.mening && o.mening.tugadi) return ["✅ " + o.mening.togri + "/" + jami, "chip chip-tugagan"];
    if (o.mening) return ["⏳ Davom et", "chip chip-davom"];
    if (o.tayyor) return ["🎯 O'yna!", "chip chip-oyna"];
    if (!o.ulangan) return ["Botga ulanmagan", "chip chip-ulanmagan"];
    return ["💤 Savollari yo'q", "chip chip-yoq"];
  }

  function menKartasi(h, men) {
    const k = el("div", "karta men-karta");
    const chap = personaj(men.korinish, "men-rasm", false);
    chap.style.background = fonUsti(fonRangi(men.korinish));
    const ong = el("div", "men-ong");
    qosh(ong, el("div", "men-ism", men.ism), el("div", "men-daraja", men.daraja));

    const qator = el("div", "tugmalar");
    qosh(qator, tugma("🎨 Bezash", "kichik", () => git("#/bezash")));
    const sv = tugma("📝 Savollarim", "kichik ikkilamchi", () => git("#/savollarim"));
    if (!men.tayyor) qosh(sv, el("span", "nishon", "javob ber!"));
    qosh(qator, sv);
    qosh(qator, tugma("🧍 Mening tablom", "kichik ikkilamchi keng", () => git("#/profil/" + men.id)));
    qosh(ong, qator);
    return qosh(k, chap, ong);
  }

  function ochilishQatori(h) {
    const ochilgan = h.men.ochilgan;
    const { eng, oldingi } = keyingiOchilish(h.katalog, ochilgan);
    const k = el("div", "ochilish");
    if (eng === null) {
      qosh(k, el("p", null, "🔓 " + ochilgan + " ta test topshirding — hamma narsa ochiq! 🎉"));
      return k;
    }
    qosh(k, el("p", null, "🔓 " + ochilgan + " ta test topshirding — keyingi yangi narsa " + (eng - ochilgan) + " ta testdan keyin"));
    const iz = el("div", "iz");
    const to = el("div", "iz-toldi");
    to.style.width = Math.max(6, Math.round(((ochilgan - oldingi) / (eng - oldingi)) * 100)) + "%";
    return qosh(k, qosh(iz, to));
  }

  function odamKartasi(o, men, jami) {
    const b = el("button", "odam");
    b.type = "button";
    const dum = personaj(o.korinish, "dumaloq", true);
    dum.style.background = fonUsti(fonRangi(o.korinish));
    const [matn, sinf] = holatChipi(o, men, jami);
    qosh(b, dum, el("div", "odam-ism", o.ism), el("div", sinf, matn));
    b.addEventListener("click", () => { tit(); git("#/profil/" + o.id); });
    return b;
  }

  function uyChiz(s, h) {
    s.replaceChildren();
    const men = h.odamlar.find((o) => o.id === h.men.id);
    qosh(s, sarlavha("🏠 Bizning uy", "Uydoshlaring seni qanchalik taniydi?"));
    if (men) qosh(s, menKartasi(h, men));
    qosh(s, tugma("🎲 Davra · Savol, Mafiya, yutuqlar", "ikkilamchi davra-kirish", () => git("#/davra")));
    qosh(s, ochilishQatori(h));

    const xonalar = new Map();
    for (const o of h.odamlar) {
      const kalit = o.xona === null ? 9999 : o.xona;
      if (!xonalar.has(kalit)) xonalar.set(kalit, []);
      xonalar.get(kalit).push(o);
    }
    const kalitlar = Array.from(xonalar.keys()).sort((a, b) => a - b);
    for (const kalit of kalitlar) {
      const guruh = el("section", "xona");
      qosh(guruh, el("h2", "xona-nom", kalit === 9999 ? "🚪 Xonasiz" : "🚪 " + kalit + "-xona"));
      const tarmoq = el("div", "odamlar");
      for (const o of xonalar.get(kalit)) qosh(tarmoq, odamKartasi(o, h.men, h.savollarSoni));
      qosh(s, qosh(guruh, tarmoq));
    }
  }

  async function uyEkrani() {
    const t = ++tartib;
    tozala();
    orqaTugmasi(false);
    const s = sahifaOch("uy");
    const oldingi = holatKesh ? JSON.stringify(holatKesh) : null;
    if (holatKesh) uyChiz(s, holatKesh);
    else skelet(s, 4);
    try {
      const h = await holatOl(true);
      if (t !== tartib) return;
      // Kesh bilan bir xil bo'lsa qayta chizmaymiz — odam tugma bosayotgan bo'lishi mumkin.
      if (JSON.stringify(h) !== oldingi) uyChiz(s, h);
    } catch (e) {
      if (t !== tartib) return;
      if (!oldingi) xatoKarta(s, e, uyEkrani);
      else toast(e.message, "xato");
    }
  }

  /* ------------------------------------------------------------------ */
  /* 2. Profil — "sahna"                                                */
  /* ------------------------------------------------------------------ */

  // Hamma o'lcham 400x450 "birlik"da; CSS foizga o'giradi, shuning uchun
  // sahna istalgan kenglikda (360–430) bir xil ko'rinadi, JS o'lchamsiz.
  const SAHNA_E = 400;
  const SAHNA_B = 450;

  // Tablo o'rinlari (1-o'rin eng kattasi, markazda tepada), keyin ikki yonga arc.
  const SLOTLAR = [
    { x: 200, y: 100, o: 76 },
    { x: 62, y: 108, o: 58 }, { x: 338, y: 108, o: 58 },
    { x: 124, y: 162, o: 50 }, { x: 276, y: 162, o: 50 },
    { x: 28, y: 196, o: 50 }, { x: 372, y: 196, o: 50 },
    { x: 92, y: 250, o: 50 }, { x: 308, y: 250, o: 50 },
    { x: 40, y: 306, o: 50 },
  ];

  // To'rt tayanch nuqta (x, y): 0, 133, 267, 400; o'rtalari osilib turadi.
  const TAYANCH = [[0, 8], [133, 14], [267, 14], [400, 8]];
  const OSILISH = 44; // bukilish nuqtasining tayanchdan pastga siljishi
  const LAMPA_RANGI = ["#ffd166", "#ff8a3d", "#ff5a6e", "#7be0ad", "#6ec1ff"];

  /** Girlanda yo'lining x dagi y'si (kvadrat egri chiziq, nazorat nuqtasi o'rtada — x chiziqli). */
  function girlandaY(x) {
    for (let i = 0; i < 3; i++) {
      const a = TAYANCH[i], b = TAYANCH[i + 1];
      if (x <= b[0] || i === 2) {
        const t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
        const cy = (a[1] + b[1]) / 2 + OSILISH * 2;
        return (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * cy + t * t * b[1];
      }
    }
    return 10;
  }

  function girlandaSVG() {
    let yol = "M" + TAYANCH[0][0] + " " + TAYANCH[0][1];
    for (let i = 0; i < 3; i++) {
      const a = TAYANCH[i], b = TAYANCH[i + 1];
      yol += " Q" + (a[0] + b[0]) / 2 + " " + ((a[1] + b[1]) / 2 + OSILISH * 2) + " " + b[0] + " " + b[1];
    }
    let g = "<defs>";
    LAMPA_RANGI.forEach((r, i) => {
      g += '<radialGradient id="lg' + i + '"><stop offset="0" stop-color="' + r + '" stop-opacity=".95"/><stop offset=".45" stop-color="' + r + '" stop-opacity=".35"/><stop offset="1" stop-color="' + r + '" stop-opacity="0"/></radialGradient>';
    });
    g += "</defs>";
    g += '<path d="' + yol + '" fill="none" stroke="#7a5a96" stroke-width="2.4" stroke-linecap="round"/>';
    let n = 0;
    for (let i = 0; i < 3; i++) {
      for (const t of [0.14, 0.38, 0.62, 0.86]) {
        const x = TAYANCH[i][0] + t * (TAYANCH[i + 1][0] - TAYANCH[i][0]);
        const y = girlandaY(x);
        const r = n % LAMPA_RANGI.length;
        const kech = ((n * 0.37) % 2).toFixed(2);
        g += '<g class="lampa" style="animation-delay:-' + kech + 's">' +
          '<circle class="lampa-nur" cx="' + x.toFixed(1) + '" cy="' + (y + 5).toFixed(1) + '" r="15" fill="url(#lg' + r + ')"/>' +
          '<rect x="' + (x - 2).toFixed(1) + '" y="' + (y - 1).toFixed(1) + '" width="4" height="5" rx="1" fill="#150b22"/>' +
          '<ellipse cx="' + x.toFixed(1) + '" cy="' + (y + 8).toFixed(1) + '" rx="4.2" ry="5.4" fill="' + LAMPA_RANGI[r] + '"/>' +
          '<ellipse cx="' + (x - 1.4).toFixed(1) + '" cy="' + (y + 6).toFixed(1) + '" rx="1.2" ry="1.8" fill="#fff" opacity=".7"/></g>';
        n++;
      }
    }
    return '<svg class="girlanda" viewBox="0 0 ' + SAHNA_E + " " + SAHNA_B + '" preserveAspectRatio="none" aria-hidden="true">' + g + "</svg>";
  }

  function foiz(v, jami) {
    return (v / jami * 100).toFixed(3) + "%";
  }

  function osmaBosh(qator, slot, i) {
    const b = el("button", "osma" + (i === 0 ? " birinchi" : ""));
    b.type = "button";
    b.style.left = foiz(slot.x - slot.o / 2, SAHNA_E);
    b.style.top = foiz(slot.y - slot.o / 2, SAHNA_B);
    b.style.width = foiz(slot.o, SAHNA_E);
    b.style.animationDelay = "-" + ((i * 0.83) % 3).toFixed(2) + "s";
    const doira = personaj(qator.korinish, "osma-doira", true);
    qosh(b, doira, el("span", "osma-ball", qator.togri + "/" + qator.jami));
    if (i === 0) qosh(b, el("span", "toj", "👑"));
    b.addEventListener("click", () => { tit(); git("#/profil/" + qator.id); });
    return b;
  }

  function sahnaYasa(odam, tablo, menmi) {
    const sahna = el("div", "sahna");
    const rang = fonRangi(odam.korinish);
    sahna.style.background = fonUsti(rang);

    // Yulduzchalar: odam id'siga bog'liq, shuning uchun har xonaning o'z osmoni.
    let urug = odam.id * 9301 + 49297;
    const tasodif = () => { urug = (urug * 9301 + 49297) % 233280; return urug / 233280; };
    for (let i = 0; i < 16; i++) {
      const y = el("i", "yulduz");
      y.style.left = (tasodif() * 96 + 2).toFixed(1) + "%";
      y.style.top = (tasodif() * 70 + 12).toFixed(1) + "%";
      y.style.animationDelay = "-" + (tasodif() * 4).toFixed(2) + "s";
      qosh(sahna, y);
    }
    qosh(sahna, el("div", "pol"));

    const qoplangan = tablo.slice(0, SLOTLAR.length);
    // Iplar: osmalardan ORQADA (alohida qatlam), shuning uchun boshqa bosh ostidan o'tsa ham xunuk bo'lmaydi.
    let iplar = "";
    SLOTLAR.forEach((slot, i) => {
      if (i >= Math.max(qoplangan.length, 3)) return;
      iplar += '<line x1="' + slot.x + '" y1="' + girlandaY(slot.x).toFixed(1) + '" x2="' + slot.x + '" y2="' + (slot.y - slot.o / 2 + 4) + '" stroke="#f3dcb4" stroke-opacity=".75" stroke-width="1.8"/>';
    });
    const ip = el("div", "iplar");
    ip.innerHTML = '<svg viewBox="0 0 ' + SAHNA_E + " " + SAHNA_B + '" preserveAspectRatio="none" aria-hidden="true">' + iplar + "</svg>";
    qosh(sahna, ip);

    const gir = el("div", "girlanda-qatlam");
    gir.innerHTML = girlandaSVG();
    qosh(sahna, gir);

    // Bo'sh o'rinlar: hozircha hech kim topshirmagan joyda "?" — sahna bo'm-bo'sh ko'rinmasin.
    for (let i = qoplangan.length; i < 3; i++) {
      const slot = SLOTLAR[i];
      const sh = el("div", "osma osma-bosh", "?");
      sh.style.left = foiz(slot.x - slot.o / 2, SAHNA_E);
      sh.style.top = foiz(slot.y - slot.o / 2, SAHNA_B);
      sh.style.width = foiz(slot.o, SAHNA_E);
      sh.style.animationDelay = "-" + (i * 1.1).toFixed(2) + "s";
      qosh(sahna, sh);
    }
    qoplangan.forEach((q, i) => qosh(sahna, osmaBosh(q, SLOTLAR[i], i)));

    const egasi = personaj(odam.korinish, "egasi", false);
    qosh(sahna, el("div", "egasi-soya"), egasi);

    const taxta = el("div", "taxta");
    const nom = el("div", "taxta-nom", odam.ism + "ning xonasi" + (odam.xona ? " · " + odam.xona + "-xona" : ""));
    qosh(taxta, nom, el("div", "taxta-daraja", odam.daraja));
    qosh(sahna, taxta);
    if (menmi) sahna.classList.add("sahna-men");
    return sahna;
  }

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

  function harakatlar(p, h) {
    const { odam, menmi, mening } = p;
    const k = el("div", "karta harakat-karta");

    if (menmi) {
      qosh(k, el("p", "harakat-matn", "Bu — sening xonang. Uydoshlaring shu yerda seni qanchalik taniganini ko'radi."));
      const q = el("div", "tugmalar");
      qosh(q, tugma("🎨 Bezash", "", () => git("#/bezash")));
      qosh(q, tugma("📝 Savollarim", "ikkilamchi", () => git("#/savollarim")));
      qosh(k, q);
      if (!odam.tayyor) qosh(k, el("div", "ogohlik", "Savollaringga javob bermaguningcha hech kim o'ynay olmaydi"));
      return k;
    }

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
        const r = await api("turtki", { id: odam.id });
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

  function tabloRoyxati(p, h) {
    const k = el("div", "karta");
    qosh(k, el("h2", "karta-sarlavha", "🏆 Kim tepada?"));
    if (!p.tablo.length) {
      qosh(k, el("p", "bosh-matn", "Hali hech kim topshirmagan. Birinchi bo'l!"));
      return k;
    }
    for (const q of p.tablo) {
      const qator = el("button", "tablo-qator" + (q.id === h.men.id ? " men" : ""));
      qator.type = "button";
      const dum = personaj(q.korinish, "dumaloq kichik", true);
      dum.style.background = fonUsti(fonRangi(q.korinish));
      qosh(qator, el("span", "orin", q.orin === 1 ? "👑" : String(q.orin)), dum, el("span", "tablo-ism", q.ism), el("span", "tablo-ball", q.togri + "/" + q.jami));
      qator.addEventListener("click", () => { tit(); git("#/profil/" + q.id); });
      qosh(k, qator);
    }
    return k;
  }

  function darajaQatori(odam) {
    const t = odam.keyingiDaraja
      ? odam.daraja + " — keyingi darajaga yana " + odam.keyingiDaraja + " kishi"
      : odam.daraja + " — eng yuqori daraja!";
    return el("div", "daraja-qator", t);
  }

  async function profilEkrani(id) {
    const t = ++tartib;
    tozala();
    orqaTugmasi(true);
    const s = sahifaOch("profil");
    skelet(s, 2);
    let h, p;
    try {
      [h, p] = await Promise.all([holatOl(), api("profil", { id: id })]);
    } catch (e) {
      if (t !== tartib) return;
      return xatoKarta(s, e, () => profilEkrani(id));
    }
    if (t !== tartib) return;
    s.replaceChildren();
    qosh(s, sarlavha("🧍 Tablo", null, true));
    qosh(s, sahnaYasa(p.odam, p.tablo, p.menmi));
    qosh(s, darajaQatori(p.odam));
    qosh(s, harakatlar(p, h));
    qosh(s, tabloRoyxati(p, h));
  }

  /* ------------------------------------------------------------------ */
  /* Tovush va konfetti                                                 */
  /* ------------------------------------------------------------------ */

  let audio = null;

  function ovozYoqilgan() {
    try { return localStorage.getItem("uydosh_ovoz") !== "0"; } catch (_) { return true; }
  }

  function ovozniOrnat(yoq) {
    try { localStorage.setItem("uydosh_ovoz", yoq ? "1" : "0"); } catch (_) { /* xotira yopiq — shunchaki saqlanmaydi */ }
  }

  function ton(f0, f1, boshlanish, uzunlik, tur, hajm) {
    const t0 = audio.currentTime + boshlanish;
    const o = audio.createOscillator();
    const g = audio.createGain();
    const f = audio.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = tur === "sawtooth" ? 1100 : 4000;
    o.type = tur;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + uzunlik);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(hajm, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + uzunlik);
    o.connect(f); f.connect(g); g.connect(audio.destination);
    o.start(t0);
    o.stop(t0 + uzunlik + 0.05);
  }

  function ovozChal(tur) {
    if (!ovozYoqilgan()) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      if (tur === "togri") {
        ton(523, 523, 0, 0.14, "triangle", 0.25);
        ton(784, 784, 0.11, 0.3, "triangle", 0.25);
      } else if (tur === "xato") {
        // "Vah-vah-vaaah": pasayuvchi ikki nota.
        ton(311, 277, 0, 0.26, "sawtooth", 0.16);
        ton(262, 196, 0.28, 0.5, "sawtooth", 0.16);
      } else if (tur === "g'alaba") {
        ton(523, 523, 0, 0.12, "triangle", 0.22);
        ton(659, 659, 0.12, 0.12, "triangle", 0.22);
        ton(784, 784, 0.24, 0.12, "triangle", 0.22);
        ton(1047, 1047, 0.36, 0.45, "triangle", 0.22);
      }
    } catch (_) { /* ovoz bo'lmasa ham o'yin davom etadi */ }
  }

  function konfetti() {
    const c = el("canvas", "konfetti");
    const dpr = window.devicePixelRatio || 1;
    const E = window.innerWidth, B = window.innerHeight;
    c.width = E * dpr; c.height = B * dpr;
    document.body.appendChild(c);
    const x = c.getContext("2d");
    x.scale(dpr, dpr);
    const ranglar = ["#ffd166", "#ff8a3d", "#ff5a6e", "#2ecc71", "#6ec1ff", "#c78bff", "#fff7ec"];
    const zarralar = [];
    for (let i = 0; i < 150; i++) {
      zarralar.push({
        x: E / 2 + (Math.random() - 0.5) * 60,
        y: B * 0.35,
        vx: (Math.random() - 0.5) * 13,
        vy: -Math.random() * 13 - 3,
        o: Math.random() * 6 + 5,
        r: ranglar[i % ranglar.length],
        a: Math.random() * 6.28,
        va: (Math.random() - 0.5) * 0.4,
      });
    }
    const boshi = performance.now();
    let kadr = 0;
    function chiz(now) {
      const dt = now - boshi;
      x.clearRect(0, 0, E, B);
      for (const z of zarralar) {
        z.vy += 0.28; z.vx *= 0.992; z.x += z.vx; z.y += z.vy; z.a += z.va;
        x.save();
        x.translate(z.x, z.y); x.rotate(z.a);
        x.globalAlpha = Math.max(0, Math.min(1, (4200 - dt) / 1200));
        x.fillStyle = z.r;
        x.fillRect(-z.o / 2, -z.o / 4, z.o, z.o / 2);
        x.restore();
      }
      if (dt < 4200) kadr = requestAnimationFrame(chiz);
      else c.remove();
    }
    kadr = requestAnimationFrame(chiz);
    tozalagichlar.push(() => { cancelAnimationFrame(kadr); c.remove(); });
  }

  function sanab(elem, gacha, jami) {
    const boshi = performance.now();
    let kadr = 0;
    function qadam(now) {
      // rAF vaqti performance.now()dan biroz oldin bo'lishi mumkin — manfiy bo'lib qolmasin
      const t = Math.max(0, Math.min(1, (now - boshi) / 1100));
      const e = 1 - Math.pow(1 - t, 3);
      elem.textContent = String(Math.round(gacha * e));
      if (t < 1) kadr = requestAnimationFrame(qadam);
    }
    if (gacha === 0) { elem.textContent = "0"; return; }
    kadr = requestAnimationFrame(qadam);
    tozalagichlar.push(() => cancelAnimationFrame(kadr));
  }

  /* ------------------------------------------------------------------ */
  /* 3. Test                                                            */
  /* ------------------------------------------------------------------ */

  // Hozircha emoji. Keyin shu ro'yxatga PNG/WEBP manzillari qo'yilsa bo'ldi —
  // `.png` / `.webp` bilan tugagani rasm sifatida chiqadi, kodni o'zgartirish shart emas.
  const STIKERLAR = {
    togri: ["😎", "🤩", "🥳", "🔥", "👏", "🕵️"],
    xato: ["🤣", "😂", "🙈", "🤡", "😹", "🫣"],
  };

  function stikerElementi(s, tur) {
    const quti = el("div", "stiker " + (tur === "togri" ? "stiker-togri" : "stiker-xato"));
    if (/\.(png|webp)(\?.*)?$/i.test(s)) {
      const r = el("img");
      r.src = s;
      r.alt = "";
      qosh(quti, r);
    } else {
      qosh(quti, el("span", null, s));
    }
    return quti;
  }

  function tasodifiy(royxat) {
    return royxat[Math.floor(Math.random() * royxat.length)];
  }

  function natijaChiz(s, d) {
    tozala();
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
    qosh(q, tugma("🧍 Tabloni ko'rish", "katta", () => git("#/profil/" + d.id)));
    qosh(q, tugma("🏠 Boshqa uydosh", "ikkilamchi", () => git("#/")));
    qosh(s, q);

    sanab(son, d.togri, d.jami);
    if (d.togri >= 7) {
      konfetti();
      ovozChal("g'alaba");
      tit("togri");
    } else {
      tit();
    }
  }

  async function testEkrani(id) {
    const t = ++tartib;
    tozala();
    orqaTugmasi(true);
    const s = sahifaOch("test");
    skelet(s, 3);
    let h, d;
    try {
      [h, d] = await Promise.all([holatOl(), api("testBoshla", { id: id })]);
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

      // Tepa qator: egasining boshi, progress, ovoz tugmasi.
      const bosh = el("div", "test-bosh");
      const dum = personaj(egasi ? egasi.korinish : {}, "dumaloq kichik", true);
      if (egasi) dum.style.background = fonUsti(fonRangi(egasi.korinish));
      const prog = el("div", "progress");
      const iz = el("div", "iz");
      const to = el("div", "iz-toldi");
      to.style.width = Math.round((idx / n) * 100) + "%";
      qosh(prog, el("div", "progress-yozuv", (idx + 1) + "/" + n), qosh(iz, to));
      const ovoz = el("button", "ovoz", ovozYoqilgan() ? "🔊" : "🔇");
      ovoz.type = "button";
      ovoz.setAttribute("aria-label", "Ovoz");
      ovoz.addEventListener("click", () => {
        const yoq = !ovozYoqilgan();
        ovozniOrnat(yoq);
        ovoz.textContent = yoq ? "🔊" : "🔇";
        if (yoq) ovozChal("togri");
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
            r = await api("javob", { id: id, kod: q.kod, variant: i });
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
          ovozChal(r.togrimi ? "togri" : "xato");
          tit(r.togrimi ? "togri" : "xato");

          const tur = r.togrimi ? "togri" : "xato";
          const panel = el("div", "reaksiya reaksiya-" + tur);
          qosh(panel, stikerElementi(tasodifiy(STIKERLAR[tur]), tur));
          qosh(panel, el("div", "reaksiya-sarlavha", r.togrimi ? "To'g'ri!" : "Xato!"));
          qosh(panel, el("p", "hazil", r.hazil || ""));
          const oxirgi = r.tugadi || idx + 1 >= n;
          qosh(panel, tugma(oxirgi ? "Natijani ko'rish 🎉" : "Keyingi savol →", "katta", () => {
            if (oxirgi) {
              natijaChiz(s, { id: id, togri: r.togri, jami: r.jami, izoh: r.izoh });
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
  /* 4. Bezash                                                          */
  /* ------------------------------------------------------------------ */

  const KAT_BELGI = {
    teri: "🧑", soch: "💇", soch_rang: "🎨", koz: "👀", moylov: "🧔",
    kozoynak: "👓", bosh: "🎩", kiyim: "👕", kiyim_rang: "🌈", qol: "📱", fon: "🖼️",
  };
  // Shu kategoriyalarda mini ko'rinish BUTUN tanani ko'rsatadi, qolganlarida faqat boshni.
  const TANALI = { kiyim: true, qol: true };

  async function bezashEkrani() {
    const t = ++tartib;
    tozala();
    orqaTugmasi(true);
    const s = sahifaOch("bezash");
    skelet(s, 2);
    let h;
    try {
      // Yangi "ochilgan" soni kerak: test topshirgach yangi narsalar ochilgan bo'ladi.
      h = await holatOl(true);
    } catch (e) {
      if (t !== tartib) return;
      return xatoKarta(s, e, bezashEkrani);
    }
    if (t !== tartib) return;
    const men = h.odamlar.find((o) => o.id === h.men.id);
    if (!men) return xatoKarta(s, new Error("Profil topilmadi"), null);

    const ochilgan = h.men.ochilgan;
    const tanlov = Object.assign({}, men.korinish);
    let faol = h.katalog[0].kod;

    s.replaceChildren();
    qosh(s, sarlavha("🎨 Bezash", "Ochiq narsalar: " + ochilgan + " ta test topshirding", true));

    const sahna = el("div", "bezash-sahna");
    const rasm = el("div", "bezash-rasm");
    qosh(sahna, rasm);
    const tasodifTugma = tugma("🎲 Tasodifiy", "kichik ikkilamchi tasodif-tugma", () => {
      for (const kat of h.katalog) {
        const ochiq = kat.variantlar.filter((v) => (v.qulf || 0) <= ochilgan);
        tanlov[kat.kod] = tasodifiy(ochiq).id;
      }
      tit("tanlov");
      qaytaChiz();
    });
    qosh(sahna, tasodifTugma);
    qosh(s, sahna);

    const tablar = el("div", "tablar");
    qosh(s, tablar);
    const tarmoq = el("div", "tanlov-tarmoq");
    qosh(s, tarmoq);

    const saqlashQatori = el("div", "saqlash-qatori");
    const saqlash = tugma("💾 Saqlash", "katta", async () => {
      saqlash.disabled = true;
      try {
        await api("korinish", { korinish: tanlov });
        tit("togri");
        toast("Saqlandi ✨");
        holatKesh = null; // kartochkadagi rasm yangilansin
        git("#/");
      } catch (e) {
        toast(e.message, "xato");
        saqlash.disabled = false;
      }
    });
    qosh(s, qosh(saqlashQatori, saqlash));

    function sahnaChiz() {
      rasm.replaceChildren();
      qosh(rasm, personaj(tanlov, "bezash-personaj", false));
      sahna.style.background = fonUsti(variantRangi("fon", tanlov.fon) || "#3b2a6b");
    }

    function tablarChiz() {
      tablar.replaceChildren();
      for (const kat of h.katalog) {
        const b = el("button", "tab" + (kat.kod === faol ? " faol" : ""), (KAT_BELGI[kat.kod] || "•") + " " + kat.nom);
        b.type = "button";
        b.addEventListener("click", () => {
          faol = kat.kod;
          tit("tanlov");
          tablarChiz();
          tarmoqChiz();
          b.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
        });
        qosh(tablar, b);
      }
    }

    function tarmoqChiz() {
      tarmoq.replaceChildren();
      const kat = h.katalog.find((k) => k.kod === faol);
      const rangli = kat.variantlar.every((v) => v.rang);
      for (const v of kat.variantlar) {
        const yopiq = (v.qulf || 0) > ochilgan;
        const b = el("button", "tile" + (tanlov[kat.kod] === v.id ? " tanlangan" : "") + (yopiq ? " yopiq" : ""));
        b.type = "button";
        const ko = el("div", "tile-korinish");
        if (rangli) {
          const sw = el("span", "swatch");
          sw.style.background = kat.kod === "fon" ? fonUsti(v.rang) : v.rang;
          qosh(ko, sw);
        } else {
          const k2 = Object.assign({}, tanlov);
          k2[kat.kod] = v.id;
          // Soch variantlari bosh kiyim ostida ko'rinmay qolmasin.
          if (kat.kod === "soch") k2.bosh = "yoq";
          qosh(ko, personaj(k2, TANALI[kat.kod] ? "tile-tana" : "tile-bosh", !TANALI[kat.kod]));
        }
        qosh(b, ko, el("div", "tile-nom", v.nom));
        if (yopiq) qosh(b, el("div", "qulf", "🔒 " + (v.qulf - ochilgan) + " ta test"));
        b.addEventListener("click", () => {
          if (yopiq) {
            tit("xato");
            toast("Yana " + (v.qulf - ochilgan) + " ta test topshirsang ochiladi 🔒");
            return;
          }
          tanlov[kat.kod] = v.id;
          tit("tanlov");
          qaytaChiz();
        });
        qosh(tarmoq, b);
      }
    }

    function qaytaChiz() {
      sahnaChiz();
      tarmoqChiz();
    }

    sahnaChiz();
    tablarChiz();
    tarmoqChiz();
  }

  /* ------------------------------------------------------------------ */
  /* 5. Savollarim                                                      */
  /* ------------------------------------------------------------------ */

  async function savollarimEkrani() {
    const t = ++tartib;
    tozala();
    orqaTugmasi(true);
    const s = sahifaOch("savollarim");
    skelet(s, 3);
    let h, d;
    try {
      [h, d] = await Promise.all([holatOl(), api("savollarim")]);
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
        await api("javoblarim", { javoblar: javoblar });
        tit("togri");
        toast("Saqlandi ✨");
        holatKesh = null;
        git("#/profil/" + h.men.id, true);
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

  function davraEkrani(bolim) {
    ++tartib;
    tozala();
    orqaTugmasi(true);
    const s = sahifaOch("davra");
    qosh(s, sarlavha("🎲 Davra", null, true));
    window.UydoshDavrasi.chiz(s, (amal, qism) => api(amal, qism, "/api/davra"), bolim);
  }

  function yonaltir() {
    const y = yolniOl();
    switch (y.nom) {
      case "profil": return profilEkrani(y.id);
      case "test": return testEkrani(y.id);
      case "bezash": return bezashEkrani();
      case "savollarim": return savollarimEkrani();
      case "davra": return davraEkrani(y.bolim);
      default: return uyEkrani();
    }
  }

  if (tg) {
    try { tg.ready(); } catch (_) { /* */ }
    try { tg.expand(); } catch (_) { /* */ }
    // Tepadan tortganda Mini App yopilib qolmasin (o'yin o'rtasida juda xunuk).
    try { if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (_) { /* */ }
    try { tg.setHeaderColor("#1b1033"); tg.setBackgroundColor("#1b1033"); } catch (_) { /* eski versiya */ }
    try { tg.BackButton.onClick(orqagaOtish); } catch (_) { /* */ }
  }

  window.addEventListener("hashchange", yonaltir);
  yonaltir();
})();
