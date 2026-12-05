(function () {
  "use strict";

  const BOLIMLAR = [
    { kod: "savol", nom: "Savol", belgi: "❔" },
    { kod: "mafiya", nom: "Mafiya", belgi: "🎭" },
    { kod: "yutuqlar", nom: "Yutuqlar", belgi: "🏅" },
  ];

  function el(teg, sinf, matn) {
    const element = document.createElement(teg);
    if (sinf) element.className = sinf;
    if (matn !== undefined) element.textContent = matn;
    return element;
  }

  function tugma(matn, sinf, bosilganda) {
    const b = el("button", sinf, matn);
    b.type = "button";
    b.addEventListener("click", bosilganda);
    return b;
  }

  function belgi(matn, sinf) {
    const element = el("span", sinf, matn);
    element.setAttribute("aria-hidden", "true");
    return element;
  }

  function progress(soni, jami, nom, sinf) {
    const iz = el("progress", `davra-iz ${sinf || ""}`);
    iz.max = Math.max(1, jami);
    iz.value = soni;
    iz.setAttribute("aria-label", nom);
    return iz;
  }

  function kutishKarti() {
    const karta = el("div", "davra-karta davra-kutish");
    const satr = el("p", "davra-holat", "Yuklanmoqda…");
    satr.setAttribute("role", "status");
    karta.append(satr);
    return karta;
  }

  function xatoKarti(xato, qayta, saqlash) {
    const karta = el("div", "davra-karta davra-xato");
    const satr = el("p", "davra-holat", xato?.message || "Xatolik yuz berdi.");
    satr.setAttribute("role", "alert");
    karta.append(satr, tugma(saqlash ? "Yangilash" : "Qayta urinish", "davra-matn-tugma", qayta));
    return karta;
  }

  function savolKarti(holat, yoz, yangila, tahrir = false) {
    const karta = el("article", "davra-karta davra-savol");
    const sarlavha = el("header", "davra-savol-boshi");
    const meta = el("p", "davra-meta", `${holat.sanaYozuvi} · Anonim ovoz`);
    const savol = el("h2", "davra-savol-nomi", holat.savol);
    savol.id = "davra-kun-savoli";
    sarlavha.append(meta, savol);
    karta.append(sarlavha);

    const tanlov = holat.meningTanlovim;
    if (tanlov && !tahrir) {
      const natijaBoshi = el("div", "davra-qator davra-natija-boshi");
      natijaBoshi.append(el("p", null, `${holat.jamiOvoz} ta ovoz`), tugma("Yangilash", "davra-matn-tugma", yangila));
      const natijalar = el("ul", "davra-variantlar");
      for (const variant of holat.variantlar) {
        const meniki = tanlov.id === variant.id;
        const ovoz = variant.ovoz ?? 0;
        const qator = el("li", `davra-natija${meniki ? " davra-meniki" : ""}`);
        const nom = el("p", "davra-qator");
        const ism = el("span", "davra-variant-ism", variant.ism);
        if (meniki) ism.append(el("small", "davra-mening-ovozim", "Sening ovozing"));
        nom.append(ism, el("span", "davra-ovoz-soni", String(ovoz)));
        qator.append(nom, progress(ovoz, holat.jamiOvoz, variant.ism));
        natijalar.append(qator);
      }
      const ozgartir = tugma("Ovozni o‘zgartirish", "davra-matn-tugma davra-ovoz-tahrir", () => {
        const forma = savolKarti(holat, yoz, yangila, true);
        karta.replaceWith(forma);
        forma.querySelector("input:checked")?.focus();
      });
      karta.append(natijaBoshi, natijalar, ozgartir);
      return karta;
    }

    if (holat.variantlar.filter((variant) => variant.id !== null).length < 2) {
      karta.append(el("p", "davra-holat davra-bosh", "Ovoz berish uchun kamida ikki uydosh kerak."));
      return karta;
    }

    const forma = el("form", "davra-ovoz-forma");
    const variantlar = el("fieldset", "davra-variantlar");
    variantlar.setAttribute("aria-labelledby", savol.id);
    const yubor = el("button", "tugma davra-asosiy", tahrir ? "Ovozni saqlash" : "Ovoz berish");
    yubor.type = "submit";
    yubor.disabled = true;
    let belgilangan = tanlov?.id;

    for (const variant of holat.variantlar) {
      const qator = el("label", "davra-variant");
      const belgilash = el("input", "davra-radio");
      belgilash.type = "radio";
      belgilash.name = "davra-ovoz";
      belgilash.checked = belgilangan === variant.id;
      belgilash.addEventListener("change", () => {
        belgilangan = variant.id;
        yubor.disabled = tanlov?.id === belgilangan;
      });
      qator.append(belgilash, el("span", "davra-variant-ism", variant.ism));
      variantlar.append(qator);
    }
    forma.append(variantlar, yubor);
    if (tahrir) {
      const bekor = tugma("Bekor qilish", "davra-matn-tugma", () => {
        const natijalar = savolKarti(holat, yoz, yangila);
        karta.replaceWith(natijalar);
        natijalar.querySelector(".davra-ovoz-tahrir")?.focus();
      });
      forma.append(bekor);
    }
    forma.addEventListener("submit", (hodisa) => {
      hodisa.preventDefault();
      if (!yubor.disabled) yoz("ovoz", { sana: holat.sana, tanlov: belgilangan });
    });
    karta.append(forma);
    return karta;
  }

  function mafiyaKarti(holat, yoz, yangila) {
    const konteyner = el("div", "davra-mafiya");
    const elon = el("article", "davra-karta davra-bilet");
    const tepa = el("header", "davra-bilet-boshi");
    const matn = el("div");
    matn.append(el("p", "davra-meta", holat.sanaYozuvi), el("h2", null, "Mafiya kechasi"));
    const vaqt = el("div", "davra-vaqt");
    vaqt.append(el("strong", null, holat.soat), el("span", null, "Toshkent vaqti"));
    tepa.append(matn, vaqt);
    elon.append(tepa);

    const ariza = el("div", "davra-ariza");
    if (holat.meningArizam) {
      ariza.append(el("p", "davra-ariza-holat", "✓ Ro‘yxatdasan"));
    }
    if (holat.ochiq) {
      const yozilish = !holat.meningArizam;
      ariza.append(tugma(
        yozilish ? "Men ham o‘ynayman" : "Ro‘yxatdan chiqish",
        `tugma davra-asosiy${yozilish ? "" : " ikkilamchi"}`,
        () => yoz("mafiyaAriza", { sana: holat.sana, yozilish }),
      ));
    } else {
      ariza.append(el("p", "davra-holat", "Bugungi ro‘yxat yopildi."));
    }
    elon.append(ariza);

    const jamoa = el("section", "davra-karta davra-jamoa");
    const qator = el("header", "davra-qator");
    const jami = holat.qatnashchilar.length;
    qator.append(el("h2", null, `Yozilganlar (${jami})`), tugma("Yangilash", "davra-matn-tugma", yangila));
    jamoa.append(qator);
    if (jami === 0) {
      jamoa.append(el("p", "davra-holat", "Hali hech kim yozilmadi."));
    } else {
      const odamlar = el("ul", "davra-qatnashchilar");
      for (const qatnashchi of holat.qatnashchilar) {
        const kishi = el("li", "davra-qatnashchi");
        const boshHarf = [...qatnashchi.ism.trim()][0]?.toLocaleUpperCase("uz") ?? "?";
        kishi.append(belgi(boshHarf, "davra-bosh-harf"), el("span", null, qatnashchi.ism));
        odamlar.append(kishi);
      }
      jamoa.append(odamlar);
    }
    konteyner.append(elon, jamoa);
    return konteyner;
  }

  function yutuqlarKarti(holat) {
    const konteyner = el("div", "davra-yutuqlar");
    const sarlavha = el("header", "davra-karta davra-yutuq-boshi");
    const jami = holat.yutuqlar.length;
    const ochilgan = holat.yutuqlar.filter((yutuq) => yutuq.ochildi).length;
    const yozuv = el("div");
    yozuv.append(el("h2", null, "Mening yutuqlarim"));
    if (jami > 0) yozuv.append(el("p", "davra-holat", `${ochilgan}/${jami} ta yutuq ochildi`));
    sarlavha.append(yozuv, belgi("🏆", "davra-kubok"));
    konteyner.append(sarlavha);

    if (jami === 0) {
      konteyner.append(el("p", "davra-karta davra-holat", "Hozircha yutuqlar yo‘q."));
      return konteyner;
    }
    const royxat = el("ul", "davra-yutuq-royxati");
    for (const yutuq of holat.yutuqlar) {
      const qator = el("li", `davra-karta davra-yutuq${yutuq.ochildi ? " davra-yutuq-ochiq" : ""}`);
      const yuqori = el("div", "davra-qator");
      yuqori.append(
        el("h3", null, yutuq.nom),
        el("span", "davra-yutuq-soni", yutuq.ochildi ? "✓ Ochildi" : `${yutuq.bajarildi}/${yutuq.kerak}`),
      );
      qator.append(yuqori, el("p", "davra-holat", yutuq.izoh));
      if (!yutuq.ochildi) qator.append(progress(yutuq.bajarildi, yutuq.kerak, yutuq.nom, "davra-yutuq-iz"));
      royxat.append(qator);
    }
    konteyner.append(royxat);
    return konteyner;
  }

  function chiz(s, api, bolim) {
    const davra = el("div", "davra");
    const tablar = el("div", "davra-tablar");
    tablar.setAttribute("role", "tablist");
    tablar.setAttribute("aria-label", "Davra bo‘limlari");
    const panel = el("div", "davra-panel");
    panel.id = "davra-panel";
    panel.setAttribute("role", "tabpanel");
    panel.tabIndex = 0;
    const band = new Map();
    let tartib = 0;

    const tabTugmalari = BOLIMLAR.map((bo, index) => {
      const b = tugma("", "davra-tab", () => {
        if (b.getAttribute("aria-selected") !== "true") void yukla(bo.kod);
      });
      b.id = `davra-tab-${bo.kod}`;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", panel.id);
      b.append(belgi(bo.belgi, "davra-tab-belgi"), el("span", null, bo.nom));
      b.addEventListener("keydown", (hodisa) => {
        const oxiri = BOLIMLAR.length - 1;
        const yonalish = { ArrowLeft: (index + oxiri) % BOLIMLAR.length, ArrowRight: (index + 1) % BOLIMLAR.length, Home: 0, End: oxiri };
        const keyingi = yonalish[hodisa.key];
        if (!Number.isInteger(keyingi)) return;
        hodisa.preventDefault();
        tabTugmalari[keyingi].focus();
        if (keyingi !== index) void yukla(BOLIMLAR[keyingi].kod);
      });
      return b;
    });
    tablar.append(...tabTugmalari);
    davra.append(tablar, panel);
    s.append(davra);

    function shuSorov(raqam) {
      return raqam === tartib && s.isConnected;
    }

    function korsat(kod, holat) {
      const yangila = () => void yukla(kod);
      const yoz = (amal, qiymat) => void saqla(kod, holat, amal, qiymat);
      const kartalar = { savol: savolKarti, mafiya: mafiyaKarti, yutuqlar: yutuqlarKarti };
      panel.replaceChildren(kartalar[kod](holat, yoz, yangila));
    }

    async function yukla(kod) {
      const raqam = ++tartib;
      const faolTab = `davra-tab-${kod}`;
      for (const tab of tabTugmalari) {
        const faol = tab.id === faolTab;
        tab.setAttribute("aria-selected", String(faol));
        tab.tabIndex = faol ? 0 : -1;
      }
      panel.setAttribute("aria-labelledby", faolTab);
      panel.setAttribute("aria-busy", "true");
      panel.replaceChildren(kutishKarti());
      try {
        const oldingi = band.get(kod);
        if (oldingi) await oldingi.catch(() => {});
        if (!shuSorov(raqam)) return;
        const holat = await api(kod);
        if (shuSorov(raqam)) korsat(kod, holat);
      } catch (xato) {
        if (shuSorov(raqam)) panel.replaceChildren(xatoKarti(xato, () => void yukla(kod), false));
      } finally {
        if (shuSorov(raqam)) panel.setAttribute("aria-busy", "false");
      }
    }

    async function saqla(kod, avvalgi, amal, qiymat) {
      if (band.has(kod)) return;
      const raqam = ++tartib;
      panel.setAttribute("aria-busy", "true");
      for (const nazorat of panel.querySelectorAll("button, input")) nazorat.disabled = true;
      const xabar = el("p", "davra-saqlash", "Saqlanmoqda…");
      xabar.setAttribute("role", "status");
      panel.append(xabar);
      const sorov = Promise.resolve().then(() => api(amal, qiymat));
      band.set(kod, sorov);
      try {
        const holat = await sorov;
        if (shuSorov(raqam)) korsat(kod, holat);
      } catch (xato) {
        if (shuSorov(raqam)) {
          korsat(kod, avvalgi);
          panel.prepend(xatoKarti(xato, () => void yukla(kod), true));
        }
      } finally {
        band.delete(kod);
        if (shuSorov(raqam)) panel.setAttribute("aria-busy", "false");
      }
    }

    void yukla(BOLIMLAR.some((bo) => bo.kod === bolim) ? bolim : BOLIMLAR[0].kod);
  }

  window.UydoshDavrasi = { chiz };
})();
