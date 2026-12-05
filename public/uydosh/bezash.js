/*
 * Bezash — sahna USTIDAGI pastki varaq: odam o'zini xonasida ko'rib turib tanlaydi.
 * 4 ta katta bo'lim (katalogdagi `guruh`), ichida har kategoriya uchun
 * sarlavha + gorizontal katta kataklar. Katak ko'rinishi `oldindan`ga qarab:
 * "rang" (dog'), "bosh" (faqat bosh), "tana" (butun tana), "xona" (mini xona).
 */
(function () {
  "use strict";
  const U = window.Uy;
  const { el, qosh } = U;

  const GURUH_NOMI = { yuz: "🙂 Yuz", soch: "💇 Soch", kiyim: "👕 Kiyim", narsa: "🎒 Narsa va xona" };

  function guruhNomi(g) { return GURUH_NOMI[g] || g; }

  /** Variant ochiqmi: `qulf` (tugatgan testlarim) YOKI `yokiDost` (mening testimni topshirganlar). */
  function ochiqmi(v, ochilgan, topshirganlar) {
    if (!v.qulf && !v.yokiDost) return true;
    if (v.qulf && ochilgan >= v.qulf) return true;
    if (v.yokiDost && topshirganlar >= v.yokiDost) return true;
    return false;
  }

  function qulfMatni(v) {
    const q = [];
    if (v.qulf) q.push(v.qulf + " ta test");
    if (v.yokiDost) q.push(v.yokiDost + " ta uydosh");
    return "🔒 " + q.join(" yoki ");
  }

  function qulfIzohi(v, ochilgan, topshirganlar) {
    const q = [];
    if (v.qulf) q.push("yana " + Math.max(0, v.qulf - ochilgan) + " ta test topshirsang");
    if (v.yokiDost) q.push(Math.max(0, v.yokiDost - topshirganlar) + " ta uydosh sening testingni topshirsa");
    return q.join(" yoki ") + " ochiladi 🔒";
  }

  function kategoriyaTuri(kat) {
    return kat.oldindan || (kat.variantlar.length && kat.variantlar.every((v) => v.rang) ? "rang" : "bosh");
  }

  function boshKiyinMi(kat) { return kat.kod === "soch"; }

  /** Katak ichidagi rasm. Boshqa kategoriyalar tanlovdagicha, shu kategoriya — variantcha. */
  function oldindan(kat, v, tanlov) {
    const tur = kategoriyaTuri(kat);
    const quti = el("div", "tile-korinish tile-" + tur);
    if (tur === "rang") {
      const sw = el("span", "swatch");
      sw.style.background = v.rang || "#bbb";
      qosh(quti, sw);
    } else if (tur === "xona") {
      quti.innerHTML = U.sahna.xonaSVG(v.id, true);
    } else {
      const k2 = Object.assign({}, tanlov);
      k2[kat.kod] = v.id;
      // Soch variantlari bosh kiyim ostida ko'rinmay qolmasin.
      if (boshKiyinMi(kat)) k2.bosh = "yoq";
      quti.innerHTML = window.Personaj.svg(k2, tur === "tana" ? undefined : { bosh: true });
    }
    return quti;
  }

  /**
   * Bitta kategoriya bo'limi.
   * ctx: { tanlov, ochilgan, topshirganlar, ozgardi(kod, id) }
   */
  function bolimYasa(ctx, kat) {
    const r = el("section", "bz-bolim");
    qosh(r, el("h3", "bz-sarlavha", (kat.belgi ? kat.belgi + " " : "") + kat.nom));
    const qator = el("div", "bz-qator");
    const kataklar = [];
    const tur = kategoriyaTuri(kat);
    for (const v of kat.variantlar) {
      const yopiq = !ochiqmi(v, ctx.ochilgan, ctx.topshirganlar);
      const b = el("button", "tile" + (yopiq ? " yopiq" : ""));
      b.type = "button";
      const ko = oldindan(kat, v, ctx.tanlov);
      qosh(b, ko, el("div", "tile-nom", v.nom));
      if (yopiq) qosh(b, el("div", "qulf", qulfMatni(v)));
      b.addEventListener("click", () => {
        if (yopiq) {
          U.tit("xato");
          U.toast(qulfIzohi(v, ctx.ochilgan, ctx.topshirganlar));
          return;
        }
        U.tit("tanlov");
        ctx.tanlov[kat.kod] = v.id;
        ctx.ozgardi(kat.kod, v.id);
      });
      kataklar.push({ v: v, b: b, ko: ko });
      qosh(qator, b);
    }
    qosh(r, qator);

    function belgila() {
      for (const k of kataklar) k.b.classList.toggle("tanlangan", ctx.tanlov[kat.kod] === k.v.id);
    }
    /** Boshqa kategoriya o'zgarganda bosh/tana ko'rinishlari ham o'zgaradi (teri rangi, soch rangi...). */
    function yangila(ozgargan) {
      belgila();
      if (ozgargan === kat.kod || (tur !== "bosh" && tur !== "tana")) return;
      for (const k of kataklar) {
        const yangi = oldindan(kat, k.v, ctx.tanlov);
        k.b.replaceChild(yangi, k.ko);
        k.ko = yangi;
      }
    }
    belgila();
    return { el: r, yangila: yangila, kat: kat };
  }

  /** Ochiq variantlardan tasodifiy ko'rinish. */
  function tasodifiyQil(katalog, tanlov, ochilgan, topshirganlar) {
    for (const kat of katalog) {
      const ochiq = kat.variantlar.filter((v) => ochiqmi(v, ochilgan, topshirganlar));
      if (ochiq.length) tanlov[kat.kod] = U.tasodifiy(ochiq).id;
    }
  }

  /** Katalogda bo'lmagan kategoriya bo'lsa ham to'liq ko'rinish. */
  function tanlovOl(katalog, korinish) {
    const t = Object.assign({}, korinish);
    for (const kat of katalog) {
      if (!kat.variantlar.some((v) => v.id === t[kat.kod])) t[kat.kod] = kat.variantlar[0] && kat.variantlar[0].id;
    }
    return t;
  }

  function guruhlar(katalog) {
    const t = [];
    for (const k of katalog) {
      const g = k.guruh || "narsa";
      let q = t.find((x) => x.nom === g);
      if (!q) { q = { nom: g, kategoriyalar: [] }; t.push(q); }
      q.kategoriyalar.push(k);
    }
    return t;
  }

  /**
   * Bezash varag'ini ochadi.
   * o: { h, sahna, onOchildi(varaq), onYopildi(), saqlandi(korinish) }
   */
  function och(o) {
    const h = o.h;
    const asl = tanlovOl(h.katalog, h.men.korinish);
    const tanlov = Object.assign({}, asl);
    const bolimlar = guruhlar(h.katalog);
    let faol = 0;
    let saqlandi = false;
    let royxat = [];

    const q = U.varaq({
      sinf: "varaq-bezash", fonsiz: true, sarlavha: "🎨 Bezash",
      yopilganda: () => {
        if (!saqlandi) o.sahna.korinishniOrnat(asl);
        if (o.onYopildi) o.onYopildi();
      },
    });

    const tasodif = el("button", "bz-ikon", "🎲");
    tasodif.type = "button";
    tasodif.setAttribute("aria-label", "Tasodifiy");
    tasodif.addEventListener("click", () => {
      tasodifiyQil(h.katalog, tanlov, h.men.ochilgan, h.men.topshirganlar || 0);
      U.tit("tanlov");
      o.sahna.korinishniOrnat(tanlov);
      tabChiz();
    });
    const saqla = el("button", "bz-saqla", "💾 Saqlash");
    saqla.type = "button";
    saqla.addEventListener("click", async () => {
      saqla.disabled = true;
      try {
        await U.api("korinish", { korinish: tanlov });
        saqlandi = true;
        U.tit("togri");
        U.toast("Saqlandi ✨");
        U.holatniEskirt();
        if (o.saqlandi) o.saqlandi(Object.assign({}, tanlov));
        q.yop();
      } catch (e) {
        U.toast(e.message, "xato");
        saqla.disabled = false;
      }
    });
    q.bosh.insertBefore(tasodif, q.bosh.querySelector(".varaq-yop"));
    q.bosh.insertBefore(saqla, q.bosh.querySelector(".varaq-yop"));

    const tablar = el("div", "bz-tablar");
    const ichi = el("div", "bz-ichi");
    qosh(q.tana, tablar, ichi);

    const ctx = {
      tanlov: tanlov, ochilgan: h.men.ochilgan, topshirganlar: h.men.topshirganlar || 0,
      ozgardi: (kod) => {
        o.sahna.korinishniOrnat(tanlov);
        for (const b of royxat) b.yangila(kod);
      },
    };

    function tabChiz() {
      tablar.replaceChildren();
      bolimlar.forEach((g, i) => {
        const b = el("button", "bz-tab" + (i === faol ? " faol" : ""), guruhNomi(g.nom));
        b.type = "button";
        b.addEventListener("click", () => { faol = i; U.tit("tanlov"); tabChiz(); });
        qosh(tablar, b);
      });
      ichi.replaceChildren();
      royxat = bolimlar[faol].kategoriyalar.map((kat) => bolimYasa(ctx, kat));
      for (const b of royxat) qosh(ichi, b.el);
      ichi.scrollTop = 0;
    }
    tabChiz();
    if (o.onOchildi) o.onOchildi(q);
    return q;
  }

  /** Faqat xona turi (🏠 tugmasi): bitta qator katak, tanlangani darrov saqlanadi. */
  function xonaTuriOch(o) {
    const h = o.h;
    const kat = h.katalog.find((k) => k.kod === "xona");
    if (!kat) return U.toast("Xona turlari hali yo'q", "xato");
    const tanlov = tanlovOl(h.katalog, h.men.korinish);
    const q = U.varaq({ sinf: "varaq-xona", sarlavha: "🏠 Xona turi" });
    const ctx = {
      tanlov: tanlov, ochilgan: h.men.ochilgan, topshirganlar: h.men.topshirganlar || 0,
      ozgardi: async (kod, id) => {
        o.sahna.korinishniOrnat(tanlov);
        b.yangila(kod);
        try {
          await U.api("korinish", { korinish: tanlov });
          U.holatniEskirt();
          h.men.korinish = Object.assign({}, tanlov);
          U.toast("Xona almashtirildi 🏠");
          if (o.saqlandi) o.saqlandi(Object.assign({}, tanlov));
        } catch (e) { U.toast(e.message, "xato"); }
      },
    };
    qosh(q.tana, el("p", "varaq-izoh", "Xonangni tanla — uydoshlaring seni shu xonada ko'radi"));
    const b = bolimYasa(ctx, kat);
    qosh(q.tana, b.el);
    return q;
  }

  U.bezash = {
    och: och, xonaTuriOch: xonaTuriOch, bolimYasa: bolimYasa, tasodifiyQil: tasodifiyQil,
    tanlovOl: tanlovOl, ochiqmi: ochiqmi, guruhNomi: guruhNomi,
  };
})();
