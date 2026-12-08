/*
 * Varaqlar va oynalar: uydoshlarni chaqirish, maktublar, tilak, tabriknoma,
 * xonalar bellashuvi, yil yakuni, "Kim ko'proq?", "Mafiya kechasi", yutuqlar,
 * Yangi yil qutisi va kirish ekrani (splash).
 *
 * Hammasi `Uy.varaqlar` ostida; ilova.js ularni tugmalarga ulaydi.
 */
(function () {
  "use strict";
  const U = window.Uy;
  const { el, qosh } = U;

  /* ------------------------------------------------------------------ */
  /* Kichik bo'laklar                                                   */
  /* ------------------------------------------------------------------ */

  function boshDoira(korinish, sinf) {
    const d = U.sahna.dumaloqBosh(korinish || {}, "dumaloq " + (sinf || ""));
    d.style.background = U.sahna.tema(U.sahna.xonaNomi(korinish)).doira;
    return d;
  }

  function bosh(h) { return h.men; }

  /** Tanlash katagi: bosh + ism (maktub/tabriknoma/ovoz berish uchun). */
  function odamKatagi(o, bosilganda, qoshimcha) {
    const b = el("button", "katak" + (qoshimcha ? " " + qoshimcha : ""));
    b.type = "button";
    qosh(b, boshDoira(o.korinish), el("span", "katak-ism", o.ism));
    b.addEventListener("click", () => { U.tit("tanlov"); bosilganda(o, b); });
    return b;
  }

  function uydoshlar(h, ozimham) {
    return h.odamlar.filter((o) => ozimham || o.id !== h.men.id);
  }

  /** Ro'yxatdan bitta uydosh tanlatadi; `ozim` bo'lsa "O'zimga" katagi ham bor. */
  function uydoshTanla(sarlavha, o, tanlandi) {
    const h = U.holat;
    const q = U.varaq({ sarlavha: sarlavha });
    if (o && o.izoh) qosh(q.tana, el("p", "varaq-izoh", o.izoh));
    const tarmoq = el("div", "katak-tarmoq");
    const royxat = uydoshlar(h, o && o.ozim);
    for (const od of royxat) {
      const k = odamKatagi(od, () => { q.yop(); tanlandi(od); });
      if (od.id === h.men.id) { k.querySelector(".katak-ism").textContent = "O'zimga"; k.classList.add("katak-men"); }
      qosh(tarmoq, k);
    }
    if (!royxat.length) qosh(q.tana, el("p", "bosh-matn", "Hali boshqa uydosh yo'q"));
    qosh(q.tana, tarmoq);
    return q;
  }

  function sanoqQuti(t, ichiga) {
    const k = el("div", "sanoq");
    const mat = {};
    for (const [kalit, nom] of [["kun", "kun"], ["soat", "soat"], ["daqiqa", "daqiqa"]]) {
      const b = el("div", "sanoq-quti");
      mat[kalit] = el("b", null, "0");
      qosh(b, mat[kalit], el("span", null, nom));
      qosh(k, b);
    }
    function yangila() {
      const q = U.qolgan(t);
      mat.kun.textContent = q.kun; mat.soat.textContent = U.nol(q.soat); mat.daqiqa.textContent = U.nol(q.daqiqa);
      return q.ms;
    }
    yangila();
    const iv = setInterval(() => { if (!k.isConnected || yangila() <= 0) clearInterval(iv); }, 1000);
    return k;
  }

  function vaqtMatni(vaqt) {
    const t = U.vaqtOl(vaqt, null);
    return t ? U.sanaMatni(t) : "";
  }

  function bosMatn(matn) { return el("p", "bosh-matn", matn); }

  function tabBar(nomlar, faol, tanlandi) {
    const r = el("div", "tab-qator");
    nomlar.forEach((n, i) => {
      const b = el("button", "tab-tugma" + (i === faol ? " faol" : ""), n);
      b.type = "button";
      b.addEventListener("click", () => {
        U.tit("tanlov");
        r.querySelectorAll(".tab-tugma").forEach((x, j) => x.classList.toggle("faol", j === i));
        tanlandi(i);
      });
      qosh(r, b);
    });
    return r;
  }

  function matnMaydoni(joy, maxUzunlik, namuna, boshlangich) {
    const w = el("div", "matn-maydon");
    const t = el("textarea");
    t.maxLength = maxUzunlik; t.placeholder = namuna; t.rows = 4;
    if (boshlangich) t.value = boshlangich;
    const s = el("span", "matn-son", "0/" + maxUzunlik);
    t.addEventListener("input", () => { s.textContent = t.value.length + "/" + maxUzunlik; });
    s.textContent = t.value.length + "/" + maxUzunlik;
    qosh(w, t, s);
    qosh(joy, w);
    return t;
  }

  /* ------------------------------------------------------------------ */
  /* 1. Uydoshlarni chaqirish                                           */
  /* ------------------------------------------------------------------ */

  async function guruhgaJoyla() {
    const h = U.holat;
    if (h.guruhBor === false) return U.toast("Guruh hali ulanmagan", "xato");
    const tugat = U.band("📢 Guruhga joylanmoqda…");
    try {
      const c = await U.rasm.tabloRasmi(h.men, h.tablom, "karta");
      await U.api("guruhgaJoyla", { rasm: c.toDataURL("image/jpeg", 0.88) });
      tugat();
      U.tit("togri");
      U.toast("Tabloing guruhga joylandi 📢");
    } catch (e) {
      tugat();
      if (e.status === 429) U.toast("Yaqinda joylagansan — biroz kutib qayta urin ⏳", "xato");
      else U.toast(e.message, "xato");
    }
  }

  function tabloStory() {
    const h = U.holat;
    return U.storyUlash(() => U.rasm.tabloRasmi(h.men, h.tablom, "story"), "story", U.ULASH_MATNI);
  }

  function chaqirish() {
    const q = U.varaq({ sarlavha: "📤 Uydoshlarni chaqirish" });
    qosh(q.tana, el("p", "varaq-izoh", "Uydoshlaring tabloingga osilishi uchun ularni o'yinga chaqir"));
    const t = el("div", "tugmalar ustun");
    qosh(t,
      U.tugma("📢 Guruhga joylash", "katta", () => { q.yop(); guruhgaJoyla(); }),
      U.tugma("✈️ Telegram'da ulashish", "ikkilamchi", () => { U.telegramdaUlash(); }),
      U.tugma("🔗 Havolani nusxalash", "ikkilamchi", () => { U.havolaNusxa(); }),
      U.tugma("📸 Storyga qo'yish", "ikkilamchi", () => { q.yop(); tabloStory(); }));
    qosh(q.tana, t);
    return q;
  }

  /* ------------------------------------------------------------------ */
  /* 2. Maktub yozish / Maktublar / Tilak                               */
  /* ------------------------------------------------------------------ */

  function maktubYoz(kimga, mavjud, tugadi) {
    const h = U.holat;
    if (!kimga) {
      return uydoshTanla("✍️ Kimga yozasan?", { ozim: true, izoh: "Maktub 1-yanvar 00:00 da ochiladi" }, (od) => maktubYoz(od, null, tugadi));
    }
    const q = U.varaq({ sarlavha: "✍️ Maktub" });
    const ozi = kimga.id === h.men.id;
    const bosh = el("div", "maktub-kimga");
    qosh(bosh, boshDoira(kimga.korinish, "kichik"), el("span", null, ozi ? "O'zimga" : kimga.ism + "ga"));
    qosh(q.tana, bosh);
    const t = matnMaydoni(q.tana, 1000, ozi ? "O'zingga: 1 yildan keyin nima deysan?" : kimga.ism + "ga yaxshi gap yoz…", mavjud && mavjud.matn);
    const imzo = el("label", "almash");
    const ch = el("input"); ch.type = "checkbox"; ch.checked = Boolean(mavjud && mavjud.imzosiz);
    qosh(imzo, ch, el("span", null, "🕵️ Imzosiz (kim yozganini bilmasin)"));
    if (!ozi) qosh(q.tana, imzo);
    qosh(q.tana, el("p", "kichik-matn", "Maktub 1-yanvar 00:00 da ochiladi. Ungacha egasi faqat ishora ko'radi 👀"));
    const yubor = U.tugma("📮 Qutiga tashlash", "katta", async () => {
      const m = t.value.trim();
      if (!m) return U.toast("Avval maktub yoz", "xato");
      yubor.disabled = true;
      try {
        await U.api("maktubYoz", { kimga: kimga.id, matn: m, imzosiz: ozi ? false : ch.checked });
        U.tit("togri"); U.ovozChal("xat");
        U.toast("Maktub qutiga tushdi 📮");
        q.yop();
        if (tugadi) tugadi();
      } catch (e) { U.toast(e.message, "xato"); yubor.disabled = false; }
    });
    qosh(q.tana, yubor);
    if (mavjud) {
      qosh(q.tana, U.tugma("🗑 Maktubni olib tashlash", "ikkilamchi", async () => {
        try {
          await U.api("maktubOchir", { kimga: kimga.id });
          U.toast("Maktub olib tashlandi");
          q.yop();
          if (tugadi) tugadi();
        } catch (e) { U.toast(e.message, "xato"); }
      }));
    }
    return q;
  }

  function maktubKarta(m, ozi) {
    const k = el("div", "maktub");
    const bosh = el("div", "maktub-bosh");
    if (m.kimdan) qosh(bosh, boshDoira(m.kimdan.korinish, "kichik"), el("b", null, m.kimdan.ism));
    else qosh(bosh, el("span", "maktub-sir", "🕵️"), el("b", null, "Imzosiz"));
    qosh(bosh, el("span", "maktub-vaqt", vaqtMatni(m.vaqt)));
    qosh(k, bosh, el("p", "maktub-matn", m.matn));
    return k;
  }

  async function maktublar(boshTab) {
    const q = U.varaq({ sarlavha: "💌 Maktublar" });
    const joy = el("div", "maktublar-ichi");
    let faol = boshTab || 0;
    const tab = tabBar(["📮 Maktublar", "💌 Tilaklar"], faol, (i) => { faol = i; chiz(); });
    qosh(q.tana, tab, joy);
    let m = null, tilaklar = null;

    async function chiz() {
      joy.replaceChildren(el("div", "skelet skelet-karta"));
      try {
        if (faol === 0) {
          if (!m) m = await U.api("maktublarim");
          maktubChiz();
        } else {
          if (!tilaklar) tilaklar = await U.api("tilaklarim");
          tilakChiz();
        }
      } catch (e) { joy.replaceChildren(bosMatn(e.message)); }
    }

    function maktubChiz() {
      joy.replaceChildren();
      const h = U.holat;
      if (m.ochiq) {
        if (!m.kelgan.length) qosh(joy, bosMatn("Senga hali maktub yozilmagan 💌"));
        for (const x of m.kelgan) qosh(joy, maktubKarta(x));
      } else {
        const t = U.vaqtOl(m.ochilish, new Date("2027-01-01T00:00:00+05:00").getTime());
        const k = el("div", "quti-kutish");
        const rasm = el("div", "quti-rasm");
        rasm.innerHTML = U.sahna.qutiSVG("2027");
        qosh(k, rasm, el("p", "quti-matn", (m.kelgan.soni || 0) > 0 ? "Senga " + m.kelgan.soni + " ta maktub kelgan! 1-yanvar 00:00 da ochiladi" : "Hali maktub yo'q… 1-yanvar 00:00 da ochiladi"), sanoqQuti(t));
        const ish = m.kelgan.ishoralar || [];
        if (ish.length) {
          const r = el("div", "ishoralar");
          for (const i of ish) qosh(r, el("span", "ishora", ishoraMatni(i)));
          qosh(k, r);
        }
        qosh(joy, k);
      }
      qosh(joy, U.tugma("✍️ Maktub yozish", "", () => maktubYoz(null, null, () => { m = null; chiz(); })));
      const yub = m.yuborgan || [];
      if (yub.length) {
        qosh(joy, el("h3", "bz-sarlavha", "Men yozganlar"));
        for (const y of yub) {
          const od = U.odamTop(y.kimga.id) || y.kimga;
          const qator = el("button", "yozgan");
          qator.type = "button";
          qosh(qator, boshDoira(od.korinish, "kichik"), el("span", "yozgan-ism", (od.id === h.men.id ? "O'zimga" : y.kimga.ism) + (y.imzosiz ? " · 🕵️" : "")), el("span", "yozgan-tahrir", "✏️"));
          qator.addEventListener("click", () => maktubYoz(od, y, () => { m = null; chiz(); }));
          qosh(joy, qator);
        }
      }
    }

    function tilakChiz() {
      joy.replaceChildren();
      if (!tilaklar.length) return qosh(joy, bosMatn("Hali tilak yo'q. Uydoshlaring tablong ostiga tilak osadi 💌"));
      for (const t of tilaklar) {
        const k = el("div", "maktub");
        const b = el("div", "maktub-bosh");
        qosh(b, boshDoira(t.kimdan.korinish, "kichik"), el("b", null, t.kimdan.ism), el("span", "maktub-vaqt", vaqtMatni(t.vaqt)));
        qosh(k, b, el("p", "maktub-matn", t.matn));
        if (t.javob) qosh(k, el("p", "maktub-javob", "↪ " + t.javob));
        qosh(joy, k);
      }
    }

    chiz();
    return q;
  }

  function ishoraMatni(i) {
    if (typeof i === "string") return i;
    if (i && typeof i === "object") return i.matn || i.ishora || (i.xona ? "👀 " + i.xona + "-xonadan" : "👀 Kimdir yozdi");
    return "👀";
  }

  function tilakOsish(odam, tugadi) {
    const q = U.varaq({ sarlavha: "💌 Tilak osish" });
    const b = el("div", "maktub-kimga");
    qosh(b, boshDoira(odam.korinish, "kichik"), el("span", null, odam.ism + "ning tablosiga"));
    qosh(q.tana, b);
    const t = matnMaydoni(q.tana, 200, "Qisqa, iliq tilak yoz… ✨");
    qosh(q.tana, el("p", "kichik-matn", "Tilak tablo ustida 💌 bo'lib osiladi, egasi o'qiydi"));
    const yubor = U.tugma("💌 Osish", "katta", async () => {
      const m = t.value.trim();
      if (!m) return U.toast("Avval tilak yoz", "xato");
      yubor.disabled = true;
      try {
        await U.api("tilakOsish", { id: odam.id, matn: m });
        U.tit("togri");
        U.toast("Tilak osildi 💌");
        q.yop();
        if (tugadi) tugadi();
      } catch (e) { U.toast(e.message, "xato"); yubor.disabled = false; }
    });
    qosh(q.tana, yubor);
    return q;
  }

  /* ------------------------------------------------------------------ */
  /* 3. Tabriknoma                                                      */
  /* ------------------------------------------------------------------ */

  function tabriknoma(kimga) {
    const h = U.holat;
    if (!kimga) return uydoshTanla("🎁 Kimga tabriknoma?", { izoh: "Rasmli tabriknoma uning Telegramiga boradi" }, (od) => tabriknoma(od));
    const q = U.varaq({ sarlavha: "🎁 Tabriknoma" });
    const bosh = el("div", "maktub-kimga");
    qosh(bosh, boshDoira(kimga.korinish, "kichik"), el("span", null, kimga.ism + "ga"));
    qosh(q.tana, bosh);
    const tarmoq = el("div", "karta-tarmoq");
    const kataklar = [];
    let dizayn = 1;
    const t = matnMaydoni(q.tana, 300, "Tabrik matni (xohlasang)…");
    for (let n = 1; n <= 4; n++) {
      const b = el("button", "karta-tanla" + (n === 1 ? " tanlangan" : ""));
      b.type = "button";
      qosh(b, el("span", "karta-nom", U.rasm.KARTA_NOMLARI[n - 1]));
      b.addEventListener("click", () => {
        dizayn = n; U.tit("tanlov");
        kataklar.forEach((x, i) => x.classList.toggle("tanlangan", i === n - 1));
      });
      kataklar.push(b);
      qosh(tarmoq, b);
    }
    q.tana.insertBefore(tarmoq, q.tana.querySelector(".matn-maydon"));
    let kut = 0;
    async function chiz() {
      const matn = t.value;
      for (let n = 1; n <= 4; n++) {
        try {
          const c = await U.rasm.tabrikRasmi(n, { men: h.men, kimga: kimga.ism, matn: matn, olchov: 0.3 });
          c.className = "karta-rasm";
          const eski = kataklar[n - 1].querySelector("canvas");
          if (eski) kataklar[n - 1].replaceChild(c, eski);
          else kataklar[n - 1].insertBefore(c, kataklar[n - 1].firstChild);
        } catch (_) { /* bitta dizayn chizilmasa ham qolganlari ishlayveradi */ }
      }
    }
    t.addEventListener("input", () => { clearTimeout(kut); kut = setTimeout(chiz, 500); });
    chiz();
    const yubor = U.tugma("🎁 Yuborish", "katta", async () => {
      yubor.disabled = true;
      const tugat = U.band("🎁 Tabriknoma tayyorlanmoqda…");
      try {
        const c = await U.rasm.tabrikRasmi(dizayn, { men: h.men, kimga: kimga.ism, matn: t.value, olchov: 1 });
        const r = await U.api("tabriknoma", { kimga: kimga.id, rasm: c.toDataURL("image/jpeg", 0.88), matn: t.value.trim() });
        tugat();
        U.tit("togri");
        U.toast(r.yetdi ? "Tabriknoma yuborildi 🎁" : "Saqlandi, lekin botga yetmadi — u botni to'xtatgan bo'lishi mumkin");
        q.yop();
      } catch (e) { tugat(); U.toast(e.message, "xato"); yubor.disabled = false; }
    });
    qosh(q.tana, yubor);
    return q;
  }

  /* ------------------------------------------------------------------ */
  /* 4. Xonalar bellashuvi                                              */
  /* ------------------------------------------------------------------ */

  function jamiOl(x) { return x.jami !== undefined && x.jami !== null ? x.jami : (x.chiroq || 0) + (x.testlar || 0); }

  function bellashuv() {
    const h = U.holat;
    const q = U.varaq({ sarlavha: "🚪 Xonalar bellashuvi" });
    qosh(q.tana, el("p", "varaq-izoh", "Har kuni xonangga chiroq yoq va uydoshlaringni o'yinga chaqir — kimning xonasi ko'proq yorishadi?"));
    const joy = el("div", "bellashuv");
    qosh(q.tana, joy);
    let xonalar = h.xonalar || [];
    let bugunYondi = Boolean(h.chiroqBugun);
    const tugma = U.tugma("", "katta");

    function tugmaHolati() {
      tugma.textContent = bugunYondi ? "✅ Bugun yoqding — ertaga yana yoq" : "💡 Xonamga chiroq yoqish";
      tugma.disabled = bugunYondi || !h.men.xona;
    }
    function chiz() {
      joy.replaceChildren();
      const sir = xonalar.slice().sort((a, b) => jamiOl(b) - jamiOl(a));
      const eng = Math.max(1, ...sir.map(jamiOl));
      sir.forEach((x, i) => {
        const men = x.raqam === h.men.xona;
        const qator = el("div", "xona-qator" + (men ? " men" : ""));
        qosh(qator, el("span", "orin", i === 0 ? "👑" : String(i + 1)), el("b", "xona-raqam", x.raqam + "-xona"));
        const iz = el("div", "chiroq-iz");
        const yonish = Math.round((jamiOl(x) / eng) * 12);
        for (let j = 0; j < 12; j++) {
          const l = el("i", "chiroq" + (j < yonish ? " yonadi" : ""));
          l.style.animationDelay = "-" + ((j * 0.37) % 2).toFixed(2) + "s";
          qosh(iz, l);
        }
        qosh(qator, iz, el("span", "xona-son", jamiOl(x) + " 💡"));
        qosh(joy, qator);
        if (x.testlar !== undefined) qosh(joy, el("div", "xona-izoh", "🎯 " + x.testlar + " ta test" + (x.chiroq !== undefined ? " · 💡 " + x.chiroq + " chiroq" : "")));
      });
      if (!sir.length) qosh(joy, bosMatn("Hali hech kim chiroq yoqmagan. Birinchi bo'l! 💡"));
    }
    tugma.addEventListener("click", async () => {
      tugma.disabled = true;
      try {
        const r = await U.api("chiroqYoq");
        xonalar = r.xonalar || xonalar;
        h.xonalar = xonalar; h.chiroqBugun = true; bugunYondi = true;
        U.tit("togri"); U.ovozChal("chiroq");
        U.toast("Xonangga chiroq yondi 💡");
        chiz(); tugmaHolati();
      } catch (e) { U.toast(e.message, "xato"); tugmaHolati(); }
    });
    chiz(); tugmaHolati();
    qosh(q.tana, tugma);
    return q;
  }

  /* ------------------------------------------------------------------ */
  /* 5. Yil yakuni                                                      */
  /* ------------------------------------------------------------------ */

  async function yilYakuni() {
    const h = U.holat;
    const tugat = U.band("🗓 Yil yakuni yuklanmoqda…");
    let r;
    try { r = await U.api("yilYakuni"); } catch (e) { tugat(); return U.toast(e.message, "xato"); }
    tugat();
    if (!r.ochiq) {
      const t = U.vaqtOl(r.ochilish, 0);
      return U.toast("Yil yakuni " + (t ? U.sanaMatni(t) + "da" : "keyinroq") + " ochiladi 🔒");
    }
    const slaydlar = r.slaydlar || [];
    if (!slaydlar.length) return U.toast("Bu yil uchun slayd topilmadi");
    const o = U.oyna({ toliq: true, sinf: "yil-oyna", yopma: true, yopilganda: () => { clearTimeout(vaqt); } });
    const iz = el("div", "yil-izlar");
    const sahna = el("div", "yil-slayd");
    const x = el("button", "oyna-yop", "✕"); x.type = "button"; x.addEventListener("click", () => o.yop());
    qosh(o.el, iz, sahna, x);
    let i = 0, vaqt = 0;
    const SLAYD_MS = 6500;
    function ko(n) {
      i = Math.max(0, Math.min(slaydlar.length - 1, n));
      clearTimeout(vaqt);
      const s = slaydlar[i];
      o.el.dataset.fon = String(i % 5);
      iz.replaceChildren();
      slaydlar.forEach((_, j) => {
        const b = el("i", j < i ? "toldi" : j === i ? "joriy" : "");
        if (j === i) b.style.animationDuration = SLAYD_MS + "ms";
        qosh(iz, b);
      });
      sahna.replaceChildren();
      const emoji = el("div", "yil-emoji", s.emoji || "✨");
      const sarl = el("h2", "yil-sarlavha", s.sarlavha || "");
      const raq = el("div", "yil-raqam", "");
      qosh(sahna, emoji, sarl);
      if (s.raqam !== undefined && s.raqam !== null) {
        qosh(sahna, raq);
        const n = Number(s.raqam);
        if (isFinite(n)) U.sanab(raq, n, 1200, U.raqam); else raq.textContent = String(s.raqam);
      }
      qosh(sahna, el("p", "yil-izoh", s.izoh || ""));
      if (i === slaydlar.length - 1) {
        const t = el("div", "tugmalar ustun yil-tugmalar");
        qosh(t, U.tugma("📸 Storyga qo'yish", "katta", (e) => { e.stopPropagation(); U.storyUlash(() => U.rasm.yilRasmi(s, h.men, i), "yil", "🗓 Uydoshlar 2026"); }),
          U.tugma("Yopish", "ikkilamchi", (e) => { e.stopPropagation(); o.yop(); }));
        qosh(sahna, t);
      } else {
        vaqt = setTimeout(() => ko(i + 1), SLAYD_MS);
      }
    }
    o.el.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      const q = o.el.getBoundingClientRect();
      if (e.clientX - q.left < q.width * 0.33) ko(i - 1);
      else if (i < slaydlar.length - 1) ko(i + 1);
    });
    ko(0);
    return o;
  }

  /* ------------------------------------------------------------------ */
  /* 6. Kim ko'proq?                                                    */
  /* ------------------------------------------------------------------ */

  async function kimKoproq() {
    const h = U.holat;
    const tugat = U.band("🗳 Savollar yuklanmoqda…");
    let d;
    try { d = await U.api("umumiy"); } catch (e) { tugat(); return U.toast(e.message, "xato"); }
    tugat();
    const savollar = d.savollar || [];
    if (!savollar.length) return U.toast("Hali savol yo'q");
    const o = U.oyna({ toliq: true, sinf: "kk-oyna" });
    const bosh = el("div", "kk-bosh");
    qosh(bosh, el("h2", null, "🗳 Kim ko'proq?"));
    qosh(o.el, bosh);
    const nuqtalar = el("div", "kk-nuqta");
    const lenta = el("div", "kk-lenta");
    qosh(o.el, nuqtalar, lenta);
    qosh(o.el, el("p", "kk-sir", "🤫 Ovozing sir saqlanadi — hech kim kimga berganingni bilmaydi"));
    const odamlar = uydoshlar(h, false);

    function podium(s, karta) {
      const joy = karta.querySelector(".kk-podium");
      joy.replaceChildren();
      qosh(joy, el("div", "kk-podium-sarl", "🏆 Hozircha " + (s.jamiOvoz || 0) + " ta ovoz"));
      const top = (s.natija || []).slice(0, 3);
      if (!top.length) return qosh(joy, bosMatn("Hali ovoz yo'q — birinchi bo'l!"));
      const sahna = el("div", "kk-ustun-qator");
      // 2-1-3 tartibi: eng baland o'rtada.
      const tartib = [top[1], top[0], top[2]];
      const orinlar = [2, 1, 3];
      tartib.forEach((x, i) => {
        if (!x) return qosh(sahna, el("div", "kk-ustun bosh"));
        const u = el("div", "kk-ustun o" + orinlar[i]);
        if (orinlar[i] === 1) qosh(u, el("span", "kk-toj", "👑"));
        qosh(u, boshDoira(x.korinish, orinlar[i] === 1 ? "katta" : ""), el("b", "kk-ustun-ism", x.ism));
        const g = el("div", "kk-g", String(x.ovoz));
        qosh(u, g);
        qosh(sahna, u);
      });
      qosh(joy, sahna);
      if (top[0]) qosh(joy, el("div", "kk-unvon", "🏅 " + (s.unvon || "Eng ko'p ovoz") + " — " + top[0].ism));
    }

    function kartaYasa(s) {
      const karta = el("div", "kk-karta");
      const ichi = el("div", "kk-ichi");
      qosh(ichi, el("div", "kk-savol", s.matn));
      const tarmoq = el("div", "kk-tarmoq");
      const kataklar = [];
      function belgila() {
        kataklar.forEach((k) => k.b.classList.toggle("tanlangan", k.id === s.menOvozim));
      }
      for (const od of odamlar) {
        const b = odamKatagi(od, async () => {
          if (s.menOvozim === od.id) return;
          try {
            const r = await U.api("umumiyOvoz", { kod: s.kod, kimga: od.id });
            s.menOvozim = od.id;
            if (r.natija) { s.natija = r.natija; s.jamiOvoz = r.natija.reduce((a, x) => a + (x.ovoz || 0), 0) || s.jamiOvoz; }
            U.tit("togri"); U.ovozChal("togri");
            belgila(); podium(s, karta);
          } catch (e) { U.toast(e.message, "xato"); }
        });
        kataklar.push({ id: od.id, b: b });
        qosh(tarmoq, b);
      }
      belgila();
      qosh(ichi, tarmoq, el("div", "kk-podium"));
      qosh(karta, ichi);
      podium(s, karta);
      return karta;
    }

    savollar.forEach((s, i) => {
      qosh(lenta, kartaYasa(s));
      qosh(nuqtalar, el("i", i === 0 ? "joriy" : ""));
    });
    let sKut = 0;
    lenta.addEventListener("scroll", () => {
      clearTimeout(sKut);
      sKut = setTimeout(() => {
        const i = Math.round(lenta.scrollLeft / lenta.clientWidth);
        nuqtalar.querySelectorAll("i").forEach((x, j) => x.classList.toggle("joriy", j === i));
      }, 60);
    });
    return o;
  }

  /* ------------------------------------------------------------------ */
  /* 7. Mafiya kechasi                                                  */
  /* ------------------------------------------------------------------ */

  function bugunVaqtiMs(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || "");
    if (!m) return null;
    return Date.parse(U.bugunKalit() + "T" + U.nol(Number(m[1])) + ":" + m[2] + ":00+05:00");
  }

  function stolChiz(t) {
    const joy = el("div", "stol");
    qosh(joy, el("div", "stol-ust", "🎭"));
    const n = t.qatnashchilar.length;
    t.qatnashchilar.forEach((q, i) => {
      const a = (i / Math.max(n, 1)) * Math.PI * 2 - Math.PI / 2;
      const d = boshDoira(q.korinish, "stol-bosh");
      d.style.left = (50 + Math.cos(a) * 38).toFixed(1) + "%";
      d.style.top = (50 + Math.sin(a) * 38).toFixed(1) + "%";
      d.style.animationDelay = "-" + (i * 0.4).toFixed(1) + "s";
      d.title = q.ism;
      const w = el("div", "stol-odam");
      w.style.left = d.style.left; w.style.top = d.style.top;
      d.style.left = ""; d.style.top = "";
      qosh(w, d, el("span", "stol-ism", q.ism));
      qosh(joy, w);
    });
    return joy;
  }

  const MAFIYA_JAMOA = 6;

  async function mafiya() {
    const h = U.holat;
    const q = U.varaq({ sarlavha: "🎭 Mafiya kechasi" });
    const joy = el("div", "mafiya");
    qosh(q.tana, joy);

    async function chiz() {
      joy.replaceChildren(el("div", "skelet skelet-karta"));
      let d;
      try { d = await U.api("mafiya"); } catch (e) { return joy.replaceChildren(bosMatn(e.message)); }
      joy.replaceChildren();
      const royxat = d.tadbirlar || [];
      if (!royxat.length) return shakl();
      for (const t of royxat) qosh(joy, tadbir(t));
    }

    function shakl() {
      qosh(joy, el("p", "varaq-izoh", "Bugun kechga Mafiya o'ynaymizmi? Vaqtni tanla — guruhga e'lon tushadi, uydoshlar qo'shiladi."));
      const k = el("div", "mafiya-shakl");
      const d = new Date(Date.now() + 5 * 3600e3);
      const soat = Math.min(23, d.getUTCHours() + 2);
      const vaqt = el("input"); vaqt.type = "time"; vaqt.value = U.nol(soat) + ":00";
      const izoh = el("input"); izoh.type = "text"; izoh.maxLength = 80; izoh.placeholder = "Qisqa izoh: masalan, choy ustida 🍵";
      qosh(k, el("label", null, "🕘 Soat nechada (bugun)"), vaqt, el("label", null, "📝 Izoh"), izoh);
      qosh(joy, k);
      const yubor = U.tugma("🎭 Bugun kechga Mafiya yig'ish", "katta", async () => {
        if (!vaqt.value) return U.toast("Vaqtni tanla", "xato");
        yubor.disabled = true;
        try {
          await U.api("mafiyaYarat", { vaqt: vaqt.value, izoh: izoh.value.trim() });
          U.tit("togri");
          U.toast("Guruhga e'lon tushdi 🎭");
          chiz();
        } catch (e) { U.toast(e.message, "xato"); yubor.disabled = false; }
      });
      qosh(joy, yubor);
    }

    function tadbir(t) {
      const k = el("div", "mafiya-karta");
      const maqsad = bugunVaqtiMs(t.soat || t.vaqt);
      qosh(k, el("div", "mafiya-vaqt", t.soat || t.vaqt));
      const sanoq = el("div", "mafiya-sanoq", "");
      function yangila() {
        if (!maqsad) return false;
        const m = Math.round((maqsad - Date.now()) / 60000);
        sanoq.textContent = m > 0 ? "⏳ " + Math.floor(m / 60) + " soat " + (m % 60) + " daqiqadan keyin" : "🔥 Boshlanish vaqti keldi";
        return k.isConnected;
      }
      yangila();
      const iv = setInterval(() => { if (!yangila()) clearInterval(iv); }, 30000);
      qosh(k, sanoq);
      if (t.izoh) qosh(k, el("p", "mafiya-izoh", t.izoh));
      qosh(k, el("p", "mafiya-egasi", "📣 " + (t.egasi ? t.egasi.ism : "") + " yig'moqda"));
      qosh(k, stolChiz(t));
      const n = t.qatnashchilar.length;
      const iz = el("div", "iz"); const to = el("div", "iz-toldi");
      to.style.width = Math.min(100, Math.round(n / MAFIYA_JAMOA * 100)) + "%";
      qosh(k, qosh(iz, to), el("p", "mafiya-hisob", n >= MAFIYA_JAMOA ? "✅ Jamoa yig'ildi! (" + n + " kishi)" : MAFIYA_JAMOA + " kishi bo'lsa jamoa yig'iladi (" + n + "/" + MAFIYA_JAMOA + ")"));
      if (t.rollarTarqatildi) qosh(k, el("p", "mafiya-izoh", "🎭 Rollar tarqatildi — botdan o'z rolingni tekshir"));
      else {
        const bor = t.menQoshildimmi;
        qosh(k, U.tugma(bor ? "🚪 Chiqaman" : "✋ Qo'shilaman", bor ? "ikkilamchi" : "katta", async (e) => {
          const b = e.currentTarget; b.disabled = true;
          try {
            await U.api("mafiyaQoshil", { id: t.id, ha: !bor });
            U.tit("togri");
            U.toast(bor ? "Chiqding" : "Qo'shilding! 🎭");
            chiz();
          } catch (er) { U.toast(er.message, "xato"); b.disabled = false; }
        }));
      }
      return k;
    }

    chiz();
    return q;
  }

  /* ------------------------------------------------------------------ */
  /* ♟ Shaxmat turniri: tablo, boshlash (hamma uydosh avtomatik        */
  /* qatnashadi, qur'a tasodifiy), tashkilotchi natijani kiritadi.     */
  /* ------------------------------------------------------------------ */

  /** Matn `textContent` orqali qo'yiladi (`el`) — sovg'a HTML sifatida o'qilmaydi. */
  function sovgaMatni(t) {
    return t.sovga ? "🎁 Sovg'a: " + t.sovga : "🎁 Virtual sovg'a";
  }

  /** Telegram'ning o'z tasdiq oynasi (bo'lmasa brauzerniki): tasodifiy bosish natijani yozib yubormasin. */
  function tasdiqSora(matn) {
    return new Promise((hal) => {
      try {
        if (U.tg && typeof U.tg.showConfirm === "function") return U.tg.showConfirm(matn, (ha) => hal(Boolean(ha)));
      } catch (_) { /* pastga: oddiy confirm */ }
      hal(window.confirm(matn));
    });
  }

  async function shaxmat() {
    const q = U.varaq({ sarlavha: "♟ Shaxmat turniri" });
    const joy = el("div", "shaxmat");
    qosh(q.tana, joy);

    async function chiz() {
      joy.replaceChildren(el("div", "skelet skelet-karta"));
      let d;
      try { d = await U.api("shaxmat"); } catch (e) { return joy.replaceChildren(bosMatn(e.message)); }
      joy.replaceChildren();
      const t = d.turnir;
      if (!t) return boshlash();
      // Sovg'a/chempion eng tepada — kim kirsa darrov ko'rsin; jadval undan keyin.
      qosh(joy, tepaKarta(t));
      if (t.holat === "yozilish") {
        // Eski (yozilish bosqichli) turnir: qur'a hali tashlanmagan.
        if (t.menEgasimi) quraTugmasi(t);
        else qosh(joy, el("p", "varaq-izoh", "Tashkilotchi (" + t.egasi.ism + ") qur'a tashlashini kutyapmiz ⏳"));
      } else if (t.holat === "ketmoqda") {
        qosh(joy, el("p", "varaq-izoh", "🎲 Turnir ketmoqda. Natijani tashkilotchi (" + t.egasi.ism + ") kiritadi."));
      }
      if (t.raundlar && t.raundlar.length) qosh(joy, tablo(t));
      if (t.menEgasimi && (t.holat === "yozilish" || t.holat === "ketmoqda")) sovgaFormasi(t);
      if (t.holat === "tugadi") boshlash();
    }

    /** Eng tepadagi oltin karta: turnir ketayotganda sovg'a, tugagach chempion + sovg'a. */
    function tepaKarta(t) {
      if (t.holat === "tugadi" && t.golib) {
        return qosh(el("div", "shaxmat-chempion"),
          el("div", "shaxmat-kubok", "🏆"),
          el("div", "shaxmat-chempion-ism", t.golib.ism),
          el("p", "shaxmat-kichik", "Chempion! Tashkilotchi: " + t.egasi.ism),
          el("p", "shaxmat-kichik", sovgaMatni(t)));
      }
      return qosh(el("div", "shaxmat-chempion shaxmat-sovga"), el("div", "shaxmat-sovga-matn", sovgaMatni(t)));
    }

    /** Tashkilotchi chempion sovg'asini belgilaydi; bo'sh saqlansa — virtual sovg'a. */
    function sovgaFormasi(t) {
      const k = el("div", "mafiya-karta");
      const kirit = el("input"); kirit.type = "text"; kirit.maxLength = 100;
      kirit.placeholder = "Masalan: Pitsa 🍕 (bo'sh — virtual sovg'a)";
      kirit.value = t.sovga || "";
      const saqla = U.tugma("🎁 Saqlash", "ikkilamchi", async () => {
        saqla.disabled = true;
        try {
          const r = await U.api("shaxmatSovga", { id: t.id, matn: kirit.value.trim() || null });
          U.toast(r.sovga ? "Sovg'a saqlandi 🎁" : "Virtual sovg'a bo'ladi 🎁");
          chiz();
        } catch (e) { U.toast(e.message, "xato"); saqla.disabled = false; }
      });
      qosh(k, el("label", null, "🎁 Chempionga sovg'a"), kirit, saqla);
      qosh(joy, k);
    }

    /** Turnir yo'q yoki oxirgisi tugagan: sovg'a yozib, boshlash. */
    function boshlash() {
      qosh(joy, el("p", "varaq-izoh", "Hamma uy a'zolari avtomatik qo'shiladi, qur'a tasodifiy tashlanadi. Natijani tashkilotchi kiritadi."));
      const kirit = el("input"); kirit.type = "text"; kirit.maxLength = 100;
      kirit.placeholder = "Sovg'a, masalan: Pitsa 🍕 (bo'sh — virtual)";
      const b = U.tugma("♟ Turnirni boshlash", "katta", async () => {
        b.disabled = true;
        try {
          await U.api("shaxmatOch", { sovga: kirit.value.trim() || null });
          U.tit("togri");
          U.toast("Turnir boshlandi, jadval guruhda 📌");
          chiz();
        } catch (e) { U.toast(e.message, "xato"); b.disabled = false; }
      });
      qosh(joy, qosh(el("div", "mafiya-karta"), el("label", null, "🎁 Chempionga sovg'a"), kirit, b));
    }

    /** Eski turnir uchun: tashkilotchi qur'a tashlaydi, hamma faol uydosh qo'shiladi. */
    function quraTugmasi(t) {
      const b = U.tugma("🎲 Qur'a tashlash (hamma qo'shiladi)", "katta", async () => {
        b.disabled = true;
        try {
          await U.api("shaxmatQura", { id: t.id });
          U.tit("togri");
          U.toast("Qur'a tashlandi, jadval guruhda 📌");
          chiz();
        } catch (e) { U.toast(e.message, "xato"); b.disabled = false; }
      });
      qosh(joy, b);
    }

    /** Tashkilotchi: "X yutdimi?" tasdig'idan keyin natijani yozadi. */
    function golibTugmasi(p, o) {
      const b = U.tugma("🏆 " + o.ism, p.golibId === o.id ? "kichik" : "kichik ikkilamchi", async () => {
        if (!(await tasdiqSora(o.ism + " yutdimi?"))) return;
        const hammasi = b.parentNode ? b.parentNode.querySelectorAll("button") : [b];
        hammasi.forEach((x) => { x.disabled = true; });
        try {
          await U.api("shaxmatNatija", { pid: p.id, golibId: o.id });
          U.tit("togri");
          U.toast("Natija yozildi ✅");
          chiz();
        } catch (e) {
          U.toast(e.message, "xato");
          hammasi.forEach((x) => { x.disabled = false; });
        }
      });
      return b;
    }

    /** Tablo: har raund — ustun, har partiya — karta (tashkilotchiga joriy raundda g'olib tugmalari ham). */
    function tablo(t) {
      const qator = el("div", "shaxmat-tablo");
      for (const r of t.raundlar) {
        const ustun = el("div", "shaxmat-ustun");
        qosh(ustun, el("div", "shaxmat-raund", r.nomi));
        for (const p of r.partiyalar) {
          const k = el("div", "shaxmat-partiya");
          if (!p.qora) {
            qosh(k, el("div", "shaxmat-oyinchi golib", p.oq.ism), el("div", "shaxmat-kichik", "😴 dam oladi"));
            qosh(ustun, k);
            continue;
          }
          const hal = p.golibId !== null && p.golibId !== undefined;
          const oy = (o, rang) => el("div", "shaxmat-oyinchi" + (hal && p.golibId === o.id ? " golib" : hal ? " yutqazdi" : ""),
            rang + " " + o.ism + (hal && p.golibId === o.id ? " 🏆" : ""));
          qosh(k, oy(p.oq, "⚪"), el("div", "shaxmat-vs", hal ? "—" : "⏳"), oy(p.qora, "⚫"));
          if (t.menEgasimi && r.joriy) {
            qosh(ustun, qosh(el("div", "shaxmat-bir"), k,
              qosh(el("div", "shaxmat-tugmalar"), golibTugmasi(p, p.oq), golibTugmasi(p, p.qora))));
          } else {
            qosh(ustun, k);
          }
        }
        qosh(qator, ustun);
      }
      return qator;
    }

    chiz();
    return q;
  }

  /**
   * Bosh sahifadagi ixcham karta: turnir ketayotgan/tugagan bo'lsa — sovg'a (yoki chempion)
   * va joriy raund juftliklari; bosilsa to'liq jadval ochiladi. Turnir yo'q yoki so'rov
   * yiqilsa — `null` (chaqiruvchi o'rnini jim olib tashlaydi).
   */
  async function shaxmatKarta() {
    let d;
    try { d = await U.api("shaxmat"); } catch (_) { return null; }
    const t = d && d.turnir;
    if (!t || (t.holat !== "ketmoqda" && t.holat !== "tugadi")) return null;

    const k = el("button", "shaxmat-bosh");
    k.type = "button";
    qosh(k, el("b", "shaxmat-bosh-sarlavha", "♟ Shaxmat turniri"));
    const sovga = t.sovga || "Virtual sovg'a";
    qosh(k, el("div", "shaxmat-bosh-sovga",
      t.holat === "tugadi" ? "🏆 Chempion: " + (t.golib ? t.golib.ism : "?") + " · 🎁 " + sovga : sovgaMatni(t)));

    if (t.holat === "ketmoqda") {
      const raundlar = t.raundlar || [];
      const r = raundlar.find((x) => x.joriy) || raundlar[raundlar.length - 1];
      if (r) {
        qosh(k, el("div", "shaxmat-bosh-raund", r.nomi));
        const MAX = 6;
        for (const p of r.partiyalar.slice(0, MAX)) {
          const qator = el("div", "shaxmat-bosh-qator");
          if (!p.qora) qosh(qator, el("span", null, "😴 " + p.oq.ism + " dam oladi"));
          else if (p.golibId === null || p.golibId === undefined) qosh(qator, el("span", null, "⏳ " + p.oq.ism + " — " + p.qora.ism));
          else {
            const golib = p.golibId === p.oq.id ? p.oq : p.qora;
            const yutqazgan = p.golibId === p.oq.id ? p.qora : p.oq;
            qosh(qator, el("span", null, "🏆 " + golib.ism + " — "), el("span", "shaxmat-bosh-yutqazdi", yutqazgan.ism));
          }
          qosh(k, qator);
        }
        if (r.partiyalar.length > MAX) qosh(k, el("div", "shaxmat-bosh-qator shaxmat-bosh-yana", "+" + (r.partiyalar.length - MAX) + " ta"));
      }
    }
    k.addEventListener("click", () => { U.tit(); shaxmat(); });
    return k;
  }

  /** Bosh sahifadagi karta uchun: "Bugun Mafiya: N kishi" (tezkor so'rov). */
  async function mafiyaHolati() {
    try {
      const d = await U.api("mafiya");
      const t = (d.tadbirlar || [])[0];
      return t ? { soni: t.qatnashchilar.length, vaqt: t.soat || t.vaqt } : null;
    } catch (_) { return null; }
  }

  /* ------------------------------------------------------------------ */
  /* 8. Yutuqlar                                                        */
  /* ------------------------------------------------------------------ */

  function progressOl(p) {
    if (typeof p === "number") return { son: Math.max(0, Math.min(1, p > 1 ? p / 100 : p)), matn: "" };
    if (typeof p === "string") {
      const m = /^(\d+)\s*\/\s*(\d+)$/.exec(p);
      if (m) return { son: Math.min(1, Number(m[1]) / Math.max(1, Number(m[2]))), matn: p };
    }
    if (p && typeof p === "object") {
      const j = p.jami || p.maqsad || 1, s = p.joriy !== undefined ? p.joriy : p.soni || 0;
      return { son: Math.min(1, s / j), matn: s + "/" + j };
    }
    return { son: 0, matn: "" };
  }

  /** Yutuqlar javoni: olingani yorqin, yopig'i kulrang va progress bilan. */
  function yutuqJavoni(yutuqlar, sinf) {
    const r = el("div", "yutuq-javon" + (sinf ? " " + sinf : ""));
    for (const y of yutuqlar || []) {
      const b = el("button", "yutuq" + (y.olindi ? " olindi" : ""));
      b.type = "button";
      const p = progressOl(y.progress);
      qosh(b, el("span", "yutuq-belgi", y.emoji), el("span", "yutuq-nom", y.nom));
      if (!y.olindi) {
        const iz = el("span", "yutuq-iz"); const to = el("i"); to.style.width = Math.round(p.son * 100) + "%";
        qosh(b, qosh(iz, to));
      }
      b.addEventListener("click", () => {
        U.tit();
        U.toast(y.emoji + " " + y.nom + ": " + y.izoh + (!y.olindi && p.matn ? " (" + p.matn + ")" : ""));
      });
      qosh(r, b);
    }
    return r;
  }

  function yutuqlarVaraq(yutuqlar) {
    const q = U.varaq({ sarlavha: "🏅 Yutuqlar" });
    const olingan = (yutuqlar || []).filter((y) => y.olindi).length;
    qosh(q.tana, el("p", "varaq-izoh", olingan + "/" + (yutuqlar || []).length + " ta yutuq olingan"));
    qosh(q.tana, yutuqJavoni(yutuqlar, "katta"));
    return q;
  }

  function yangiYutuqlarniKorsat(yutuqlar) {
    const yangi = U.yangiYutuqlar(yutuqlar);
    yangi.forEach((y, i) => setTimeout(() => {
      U.toast("🏅 Yangi yutuq: " + y.nom + "!");
      U.konfetti(); U.ovozChal("g'alaba"); U.tit("togri");
    }, 900 + i * 1800));
  }

  /* ------------------------------------------------------------------ */
  /* 9. Yangi yil qutisi                                                */
  /* ------------------------------------------------------------------ */

  async function qutiOyna() {
    const h = U.holat;
    const qt = h.quti || {};
    const o = U.oyna({ sinf: "quti-oyna" });
    const rasm = el("div", "quti-rasm");
    rasm.innerHTML = U.sahna.qutiSVG("2027");
    qosh(o.el, rasm, el("h2", "quti-sarlavha", "📮 Yangi yil qutisi"));
    const mat = el("p", "quti-matn", "Do'stlaring senga maktub yozadi. 1-yanvar 00:00 da ochiladi, ungacha faqat ishoralar 👀");
    qosh(o.el, mat);
    if (qt.ochiq) {
      mat.textContent = "Quti ochildi! Senga yozilgan maktublar 💌";
      const joy = el("div", "quti-xatlar");
      qosh(o.el, joy);
      try {
        const m = await U.api("maktublarim");
        if (!m.kelgan || !m.kelgan.length) qosh(joy, bosMatn("Hali maktub yo'q…"));
        else for (const x of m.kelgan) qosh(joy, maktubKarta(x));
      } catch (e) { qosh(joy, bosMatn(e.message)); }
    } else {
      const t = U.vaqtOl(qt.ochilish, new Date("2027-01-01T00:00:00+05:00").getTime());
      qosh(o.el, sanoqQuti(t));
      const ish = qt.ishoralar || [];
      if (!(qt.soni > 0) && !ish.length) qosh(o.el, el("p", "quti-yoq", "Hali maktub yo'q…"));
      else {
        qosh(o.el, el("p", "quti-yoq", "📬 " + (qt.soni || ish.length) + " ta maktub kelgan"));
        const r = el("div", "ishoralar");
        for (const i of ish.slice(0, 6)) qosh(r, el("span", "ishora", ishoraMatni(i)));
        qosh(o.el, r);
      }
    }
    const t = el("div", "tugmalar ustun");
    qosh(t,
      U.tugma("📤 Havolamni yuborish", "", () => U.telegramdaUlash()),
      U.tugma("✍️ Maktub yozish", "ikkilamchi", () => { o.yop(); maktubYoz(null); }));
    qosh(o.el, t);
    return o;
  }

  /* ------------------------------------------------------------------ */
  /* 10. Kirish ekrani                                                  */
  /* ------------------------------------------------------------------ */

  /** Sessiyada bir marta. Foydalanuvchi "davom etish" bosganda hal bo'ladigan Promise. */
  function kirish() {
    const h = U.holat;
    return new Promise((hal) => {
      const o = U.oyna({ toliq: true, sinf: "kirish-oyna", yopma: true, yopilganda: hal });
      for (let i = 0; i < 14; i++) {
        const y = el("i", "kirish-yulduz");
        y.style.left = ((i * 37) % 96 + 2) + "%"; y.style.top = ((i * 53) % 70 + 4) + "%";
        y.style.animationDelay = "-" + ((i * 0.7) % 4).toFixed(1) + "s";
        qosh(o.el, y);
      }
      const boshQ = el("div", "kirish-bosh");
      boshQ.appendChild(boshDoira(h.men.korinish, "katta"));
      qosh(o.el, boshQ, el("div", "kirish-yozuv", "Uydoshlar o'yinchilari"));
      const son = el("div", "kirish-son", "0");
      qosh(o.el, son);
      U.sanab(son, h.oyinchilar || 0, 1800, U.raqam);
      qosh(o.el, el("p", "kirish-matn", "sen shu uyning bittasisan 🏠"), el("p", "kirish-kichik", "rahmat, sensiz bo'lmasdi ;)"));
      const t = el("div", "tugmalar ustun");
      qosh(t,
        U.tugma("📸 Storyga qo'yish", "", () => tabloStory()),
        U.tugma("davom etish", "ikkilamchi", () => o.yop()));
      qosh(o.el, t);
    });
  }

  U.varaqlar = {
    chaqirish: chaqirish, tabloStory: tabloStory, guruhgaJoyla: guruhgaJoyla,
    maktubYoz: maktubYoz, maktublar: maktublar, tilakOsish: tilakOsish, tabriknoma: tabriknoma,
    bellashuv: bellashuv, yilYakuni: yilYakuni, kimKoproq: kimKoproq, mafiya: mafiya, mafiyaHolati: mafiyaHolati, shaxmat: shaxmat, shaxmatKarta: shaxmatKarta,
    yutuqJavoni: yutuqJavoni, yutuqlarVaraq: yutuqlarVaraq, yangiYutuqlarniKorsat: yangiYutuqlarniKorsat,
    qutiOyna: qutiOyna, kirish: kirish, boshDoira: boshDoira, odamKatagi: odamKatagi, sanoqQuti: sanoqQuti,
    uydoshTanla: uydoshTanla, bosMatn: bosMatn,
  };
})();
