/*
 * "Uydoshlar" Mini App — umumiy yordamchilar. Hammasi `window.Uy` ostida:
 * build yo'q, modul yo'q, shuning uchun fayllar bir-biriga shu nom orqali ulanadi.
 *
 * Qoidalar (sababi bilan):
 *  - Serverdan kelgan har qanday matn (ism, savol, maktub) FAQAT textContent bilan
 *    qo'yiladi. innerHTML'dan faqat bizning o'z chizmalarimiz (Personaj.svg,
 *    xonaSVG) ishlaydi — ularga foydalanuvchi matni tushmaydi.
 *  - "Men kimman" mijozda hal qilinmaydi: API X-Init-Data imzosidan biladi.
 */
(function () {
  "use strict";

  const tg = window.Telegram && window.Telegram.WebApp;
  const U = (window.Uy = {});
  U.tg = tg;
  U.TELEGRAMDA = Boolean(tg && tg.initData);
  U.holat = null;

  /* ------------------------------------------------------------------ */
  /* DOM yordamchilari                                                  */
  /* ------------------------------------------------------------------ */

  const el = (U.el = function (teg, sinf, matn) {
    const e = document.createElement(teg);
    if (sinf) e.className = sinf;
    if (matn !== undefined && matn !== null) e.textContent = matn;
    return e;
  });

  U.qosh = function (ota) {
    for (let i = 1; i < arguments.length; i++) if (arguments[i]) ota.appendChild(arguments[i]);
    return ota;
  };

  U.tugma = function (matn, sinf, bosilganda) {
    const b = el("button", "tugma " + (sinf || ""), matn);
    b.type = "button";
    if (bosilganda) b.addEventListener("click", bosilganda);
    return b;
  };

  U.kutish = (ms) => new Promise((r) => setTimeout(r, ms));
  U.tasodifiy = (royxat) => royxat[Math.floor(Math.random() * royxat.length)];

  /** Telegram tebranishi — eski mijozlarda yo'q bo'lishi mumkin, shuning uchun hammasi himoyalangan. */
  U.tit = function (tur) {
    try {
      const h = tg && tg.HapticFeedback;
      if (!h) return;
      if (tur === "togri") h.notificationOccurred("success");
      else if (tur === "xato") h.notificationOccurred("error");
      else if (tur === "tanlov") h.selectionChanged();
      else h.impactOccurred("light");
    } catch (_) { /* tebranish bo'lmasa ham ilova ishlayveradi */ }
  };

  U.toast = function (matn, tur) {
    const joy = document.getElementById("tostlar");
    const t = el("div", "tost" + (tur === "xato" ? " tost-xato" : ""), matn);
    joy.appendChild(t);
    setTimeout(() => t.classList.add("ketdi"), 2800);
    setTimeout(() => t.remove(), 3200);
  };

  /** Kichik "kuting" pufagi — uzoq ishda (rasm tayyorlash) ekran qotib qolgandek tuyulmasin. */
  U.band = function (matn) {
    const b = el("div", "band");
    U.qosh(b, el("span", "band-aylana"), el("span", null, matn));
    document.body.appendChild(b);
    return () => b.remove();
  };

  /* ------------------------------------------------------------------ */
  /* API va holat                                                       */
  /* ------------------------------------------------------------------ */

  U.api = async function (amal, qism) {
    let r;
    try {
      r = await fetch("/api/uydosh", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Init-Data": (tg && tg.initData) || "" },
        body: JSON.stringify(Object.assign({ amal: amal }, qism || {})),
      });
    } catch (_) {
      throw new Error("Internet yo'q yoki server javob bermadi");
    }
    let b = null;
    try { b = await r.json(); } catch (_) { /* JSON bo'lmasa quyida status bo'yicha xabar beramiz */ }
    if (!r.ok) {
      const e = new Error((b && b.xato) || "Xatolik yuz berdi (" + r.status + ")");
      e.status = r.status;
      throw e;
    }
    return b;
  };

  /** Katalog (ranglar) har ekranda kerak, shuning uchun "holat" bir marta olinib saqlanadi. */
  U.holatOl = async function (yangila) {
    if (U.holat && !yangila) return U.holat;
    const h = await U.api("holat");
    U.holat = h;
    window.Personaj.ornat(h.katalog);
    return h;
  };

  U.holatniEskirt = function () { U.holat = null; };

  U.odamTop = function (id) {
    const h = U.holat;
    return h ? h.odamlar.find((o) => o.id === id) || null : null;
  };

  /** Yangi olingan yutuqni topish: oldin ko'rilgan kodlar localStorage'da. */
  U.yangiYutuqlar = function (yutuqlar) {
    const kalit = "uydosh_yutuq";
    let eski = null;
    try { eski = JSON.parse(localStorage.getItem(kalit) || "null"); } catch (_) { eski = null; }
    const hozir = (yutuqlar || []).filter((y) => y.olindi).map((y) => y.kod);
    try { localStorage.setItem(kalit, JSON.stringify(hozir)); } catch (_) { /* xotira yopiq */ }
    // Birinchi ochilishda hammasi "yangi" bo'lib toshib ketmasin.
    if (!eski) return [];
    return (yutuqlar || []).filter((y) => y.olindi && eski.indexOf(y.kod) < 0);
  };

  /* ------------------------------------------------------------------ */
  /* Vaqt                                                               */
  /* ------------------------------------------------------------------ */

  const OYLAR = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

  U.vaqtOl = function (x, zaxira) {
    if (typeof x === "number") return x < 1e12 ? x * 1000 : x;
    if (typeof x === "string") {
      const t = Date.parse(x);
      if (!isNaN(t)) return t;
    }
    return zaxira;
  };

  /** Toshkent (UTC+5) bo'yicha "28-dekabr". */
  U.sanaMatni = function (t) {
    const d = new Date(t + 5 * 3600e3);
    return d.getUTCDate() + "-" + OYLAR[d.getUTCMonth()];
  };

  U.qolgan = function (t) {
    const ms = Math.max(0, t - Date.now());
    return {
      ms: ms,
      kun: Math.floor(ms / 864e5),
      soat: Math.floor((ms % 864e5) / 36e5),
      daqiqa: Math.floor((ms % 36e5) / 6e4),
      soniya: Math.floor((ms % 6e4) / 1e3),
    };
  };

  U.bugunKalit = function () {
    return new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
  };

  U.nol = (n) => (n < 10 ? "0" + n : String(n));

  U.raqam = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  /* ------------------------------------------------------------------ */
  /* Tovush, konfetti, sanagich                                         */
  /* ------------------------------------------------------------------ */

  let audio = null;
  U.tozalagichlar = [];

  U.tozala = function () {
    const t = U.tozalagichlar;
    U.tozalagichlar = [];
    for (const f of t) { try { f(); } catch (_) { /* tozalash hech qachon ilovani yiqitmasin */ } }
  };

  U.ovozYoqilgan = function () {
    try { return localStorage.getItem("uydosh_ovoz") !== "0"; } catch (_) { return true; }
  };

  U.ovozniOrnat = function (yoq) {
    try { localStorage.setItem("uydosh_ovoz", yoq ? "1" : "0"); } catch (_) { /* xotira yopiq */ }
  };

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

  U.ovozChal = function (tur) {
    if (!U.ovozYoqilgan()) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      if (tur === "togri") {
        ton(523, 523, 0, 0.14, "triangle", 0.25);
        ton(784, 784, 0.11, 0.3, "triangle", 0.25);
      } else if (tur === "xato") {
        ton(311, 277, 0, 0.26, "sawtooth", 0.16);
        ton(262, 196, 0.28, 0.5, "sawtooth", 0.16);
      } else if (tur === "g'alaba") {
        ton(523, 523, 0, 0.12, "triangle", 0.22);
        ton(659, 659, 0.12, 0.12, "triangle", 0.22);
        ton(784, 784, 0.24, 0.12, "triangle", 0.22);
        ton(1047, 1047, 0.36, 0.45, "triangle", 0.22);
      } else if (tur === "chiroq") {
        ton(880, 1320, 0, 0.25, "triangle", 0.18);
      } else if (tur === "xat") {
        ton(659, 659, 0, 0.1, "triangle", 0.2);
        ton(988, 988, 0.09, 0.22, "triangle", 0.2);
      }
    } catch (_) { /* ovoz bo'lmasa ham o'yin davom etadi */ }
  };

  U.konfetti = function () {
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
        x: E / 2 + (Math.random() - 0.5) * 60, y: B * 0.35,
        vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 3,
        o: Math.random() * 6 + 5, r: ranglar[i % ranglar.length],
        a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.4,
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
    U.tozalagichlar.push(() => { cancelAnimationFrame(kadr); c.remove(); });
  };

  /** 0 dan `gacha`ga sekin-asta sanaydi. Qaytarilgan funksiya to'xtatadi. */
  U.sanab = function (elem, gacha, ms, format) {
    const boshi = performance.now();
    let kadr = 0;
    const yoz = format || String;
    function qadam(now) {
      const t = Math.max(0, Math.min(1, (now - boshi) / (ms || 1100)));
      const e = 1 - Math.pow(1 - t, 3);
      elem.textContent = yoz(Math.round(gacha * e));
      if (t < 1) kadr = requestAnimationFrame(qadam);
    }
    if (!gacha) { elem.textContent = yoz(0); return () => {}; }
    kadr = requestAnimationFrame(qadam);
    const t = () => cancelAnimationFrame(kadr);
    U.tozalagichlar.push(t);
    return t;
  };

  /* ------------------------------------------------------------------ */
  /* Qatlamlar: varaq (pastdan chiqadigan), oyna (markazdagi)           */
  /* ------------------------------------------------------------------ */

  /** Ochiq qatlamlar — Telegram "Orqaga" tugmasi eng ustkisini yopadi. */
  U.stek = [];

  function stekdanOl(q) {
    const i = U.stek.indexOf(q);
    if (i >= 0) U.stek.splice(i, 1);
    if (U.orqaYangila) U.orqaYangila();
  }

  function qatlamJoyi() { return document.getElementById("qatlamlar"); }

  function korsat(fon) {
    requestAnimationFrame(() => requestAnimationFrame(() => fon.classList.add("ochiq")));
  }

  function surish(zona, v, yop) {
    let y0 = null, dy = 0;
    zona.addEventListener("pointerdown", (e) => {
      y0 = e.clientY; dy = 0;
      try { zona.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      v.style.transition = "none";
    });
    zona.addEventListener("pointermove", (e) => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      v.style.transform = "translateY(" + dy + "px)";
    });
    const tugat = () => {
      if (y0 === null) return;
      v.style.transition = ""; v.style.transform = "";
      y0 = null;
      if (dy > 90) yop();
    };
    zona.addEventListener("pointerup", tugat);
    zona.addEventListener("pointercancel", tugat);
  }

  /**
   * Pastdan chiqadigan varaq. `fonsiz` — orqa qorayishsiz (bezash paytida
   * sahna ko'rinib turishi kerak), `yopilmaydi` — odam o'zi yopa olmaydi (onboarding).
   */
  U.varaq = function (o) {
    o = o || {};
    const fon = el("div", "qatlam-fon" + (o.fonsiz ? " fonsiz" : ""));
    const v = el("div", "varaq" + (o.sinf ? " " + o.sinf : ""));
    const tut = el("div", "varaq-tutqich");
    tut.appendChild(el("i"));
    const bosh = el("div", "varaq-bosh");
    const nom = el("h2", null, o.sarlavha || "");
    bosh.appendChild(nom);
    const tana = el("div", "varaq-tana");
    let yopilgan = false;
    const q = { el: v, fon: fon, tana: tana, bosh: bosh, yop: yop, sarlavhaOrnat: (t) => { nom.textContent = t; } };

    function yop() {
      if (yopilgan) return;
      yopilgan = true;
      stekdanOl(q);
      fon.classList.remove("ochiq");
      setTimeout(() => fon.remove(), 340);
      if (o.yopilganda) { try { o.yopilganda(); } catch (_) { /* */ } }
    }

    if (!o.yopilmaydi) {
      const x = el("button", "varaq-yop", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Yopish");
      x.addEventListener("click", yop);
      bosh.appendChild(x);
      surish(tut, v, yop);
      surish(bosh, v, yop);
      if (!o.fonsiz) fon.addEventListener("click", (e) => { if (e.target === fon) yop(); });
    }
    U.qosh(v, tut, bosh, tana);
    fon.appendChild(v);
    qatlamJoyi().appendChild(fon);
    if (!o.yopilmaydi || o.stekda) { U.stek.push(q); if (U.orqaYangila) U.orqaYangila(); }
    korsat(fon);
    return q;
  };

  /** Markazdagi oyna / to'liq ekran qatlami. */
  U.oyna = function (o) {
    o = o || {};
    const fon = el("div", "qatlam-fon oyna-fon" + (o.toliq ? " toliq" : ""));
    const k = el("div", "oyna" + (o.sinf ? " " + o.sinf : ""));
    let yopilgan = false;
    const q = { el: k, fon: fon, yop: yop };
    function yop() {
      if (yopilgan) return;
      yopilgan = true;
      stekdanOl(q);
      fon.classList.remove("ochiq");
      setTimeout(() => fon.remove(), 340);
      if (o.yopilganda) { try { o.yopilganda(); } catch (_) { /* */ } }
    }
    if (!o.yopma) {
      const x = el("button", "oyna-yop", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Yopish");
      x.addEventListener("click", yop);
      k.appendChild(x);
    }
    fon.appendChild(k);
    qatlamJoyi().appendChild(fon);
    U.stek.push(q);
    if (U.orqaYangila) U.orqaYangila();
    korsat(fon);
    return q;
  };

  /** Eng ustki qatlamni yopadi; yopgan bo'lsa true. */
  U.ustkiniYop = function () {
    const q = U.stek[U.stek.length - 1];
    if (!q) return false;
    q.yop();
    return true;
  };

  /* ------------------------------------------------------------------ */
  /* Ulashish                                                           */
  /* ------------------------------------------------------------------ */

  U.deepLink = () => (U.holat && U.holat.deepLink) || "";
  U.ULASH_MATNI = "🏠 Uydoshlar o'yini: meni qanchalik taniysan? 🎯";

  U.nusxala = async function (matn) {
    try {
      await navigator.clipboard.writeText(matn);
      return true;
    } catch (_) {
      try {
        const t = el("textarea");
        t.value = matn;
        t.style.cssText = "position:fixed;opacity:0;top:0;left:0";
        document.body.appendChild(t);
        t.select();
        const ok = document.execCommand("copy");
        t.remove();
        return ok;
      } catch (_2) { return false; }
    }
  };

  U.havolaNusxa = async function () {
    const l = U.deepLink();
    if (!l) return U.toast("Havola hozircha yo'q", "xato");
    const ok = await U.nusxala(l);
    if (ok) U.toast("Havola nusxalandi 🔗");
    else U.toast("Nusxalab bo'lmadi: " + l, "xato");
  };

  U.telegramdaUlash = function () {
    const url = "https://t.me/share/url?url=" + encodeURIComponent(U.deepLink()) + "&text=" + encodeURIComponent(U.ULASH_MATNI);
    try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(url); } catch (_) { /* pastga */ }
    window.open(url, "_blank");
  };

  U.rasmniOch = function (url) {
    try { if (tg && tg.openLink) return tg.openLink(url); } catch (_) { /* pastga */ }
    window.open(url, "_blank");
  };

  /**
   * `chizish` — canvas qaytaradigan (async) funksiya. Rasm serverga saqlanadi,
   * keyin Telegram story'ga (7.8+) yoki oddiy rasm sifatida ochiladi.
   */
  U.storyUlash = async function (chizish, turi, matn) {
    const tugat = U.band("📸 Rasm tayyorlanmoqda…");
    try {
      const canvas = await chizish();
      const r = await U.api("rasmSaqla", { rasm: canvas.toDataURL("image/jpeg", 0.88), turi: turi });
      tugat();
      const bor = tg && tg.shareToStory && tg.isVersionAtLeast && tg.isVersionAtLeast("7.8");
      if (bor) {
        try {
          tg.shareToStory(r.url, { text: matn || U.ULASH_MATNI, widget_link: { url: U.deepLink(), name: "🎯 O'ynash" } });
          return;
        } catch (_) { /* eski/premium bo'lmagan mijoz — rasmni ochamiz */ }
      }
      U.rasmniOch(r.url);
    } catch (e) {
      tugat();
      U.toast(e.message || "Rasm tayyorlanmadi", "xato");
    }
  };
})();
