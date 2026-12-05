/*
 * Personaj chizuvchi — korinish (katalog id'lari) → SVG matni.
 *
 * Rasm butunlay shu yerda, qatlam-qatlam: orqa soch → oyoq/shim → poyabzal →
 * tana/kiyim → bo'yin → bo'yin atrofi (kapyushon orqasi, yoqa, sharf, zanjir...) →
 * bosh → yuz belgisi → qosh → ko'z → soqol (og'iz ostidagi) → og'iz → mo'ylov →
 * soch → ko'zoynak → bosh kiyim/kapyushon → qo'llar → qo'ldagi narsa.
 * Katalogdagi id'lar `src/core/uydosh.ts` KATALOG bilan AYNAN bir xil bo'lishi
 * shart — server saqlashda o'sha ro'yxat bo'yicha tekshiradi. Ranglar ham
 * katalogdan (`Personaj.ornat(katalog)`), bu yerda takrorlanmaydi.
 *
 * Uslub: yirik boshli "chibi", tekis rang + qalin to'q kontur (#2a1f2d), ustidan
 * yengil soya (o'ng tomon to'qroq) va yorug' chiziqlar — kiyim yassi ko'rinmasin.
 *
 * Koordinatalar: viewBox 0 0 200 264, bosh markazi (100, 92).
 */
(function () {
  const CHIZIQ = "#2a1f2d";
  let ranglar = {};
  /* Har chizishda yangi: bir sahifada o'nlab personaj turadi, takroriy gradient/clipPath id'si
     bo'lsa yashirin (display:none) nusxaga bog'lanib soya va kesish yo'qoladi. */
  let hisob = 0;

  function ornat(katalog) {
    ranglar = {};
    for (const k of katalog) {
      ranglar[k.kod] = {};
      for (const v of k.variantlar) if (v.rang) ranglar[k.kod][v.id] = v.rang;
    }
  }

  function rang(kat, id, zaxira) {
    return (ranglar[kat] && ranglar[kat][id]) || zaxira;
  }

  /** #rrggbb rangni `f` (0..1) marta qoraytiradi (f<0 — oqartiradi). */
  function soya(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const t = (c) => Math.max(0, Math.min(255, Math.round(f >= 0 ? c * (1 - f) : c + (255 - c) * -f)));
    r = t(r); g = t(g); b = t(b);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  function yorqinlik(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }

  /** `royxat` ichidan `hex`ga eng uzoq (eng ajralib turadigan) rang — bezaklar kiyimga qo'shilib ketmasin. */
  function qarshi(hex, royxat) {
    const n = parseInt(hex.slice(1), 16);
    const a = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    let eng = royxat[0], masofa = -1;
    for (const q of royxat) {
      const m = parseInt(q.slice(1), 16);
      const d = (a[0] - ((m >> 16) & 255)) ** 2 + (a[1] - ((m >> 8) & 255)) ** 2 + (a[2] - (m & 255)) ** 2;
      if (d > masofa) { masofa = d; eng = q; }
    }
    return eng;
  }

  const s = (st) => `stroke="${CHIZIQ}" stroke-width="${st || 3}" stroke-linejoin="round" stroke-linecap="round"`;
  const f2 = (n) => Math.round(n * 10) / 10;

  /** Yengil soya: chap tomon yorug', o'ng tomon to'q. `m` — ko'zgulangan guruh ichida (gradient teskari). */
  const kol = (c, d, op, m) => `<path d="${d}" fill="url(#${c.u}${m ? "gm" : "g"})"${op ? ` opacity="${op}"` : ""}/>`;
  const kolV = (c, d, op) => `<path d="${d}" fill="url(#${c.u}v)"${op ? ` opacity="${op}"` : ""}/>`;
  /** To'ldirilgan + konturli shakl + soya. */
  const shakl = (c, d, fill, st, op, m) => `<path d="${d}" fill="${fill}" ${s(st)}/>${kol(c, d, op, m)}`;

  function yulduzYo(cx, cy, R, r) {
    let d = "";
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? r : R;
      d += (i ? "L" : "M") + f2(cx + q * Math.cos(a)) + " " + f2(cy + q * Math.sin(a));
    }
    return d + "Z";
  }

  function qorParcha(x, y, r, rangi, w) {
    let d = "";
    for (const a of [0, 60, 120]) {
      const R = (a * Math.PI) / 180;
      d += `M${f2(x - r * Math.cos(R))} ${f2(y - r * Math.sin(R))} L${f2(x + r * Math.cos(R))} ${f2(y + r * Math.sin(R))} `;
    }
    return `<path d="${d}" stroke="${rangi}" stroke-width="${w || 1.8}" stroke-linecap="round" fill="none"/>`;
  }

  /** Doiralar birlashmasi: avval hammasi konturli, keyin ichkarisi qoplanadi — faqat tashqi kontur qoladi. */
  function donalar(c, nuqtalar, r, fill) {
    let a = "", b = "", v = "";
    for (const [x, y] of nuqtalar) a += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${s(2.6)}/>`;
    for (const [x, y] of nuqtalar) b += `<circle cx="${x}" cy="${y}" r="${f2(r - 1.5)}" fill="${fill}"/>`;
    for (const [x, y] of nuqtalar) v += `<circle cx="${x}" cy="${y}" r="${f2(r - 1.5)}" fill="url(#${c.u}g)" opacity=".75"/>`;
    return a + b + v;
  }

  /* ======================================================================
   * SOCH
   * ====================================================================== */
  const H = (c, d, st) => shakl(c, d, c.soch, st || 3, ".9");
  const HL = (c, d, w) => `<path d="${d}" stroke="${c.sochAchiq}" stroke-width="${w || 3.5}" fill="none" stroke-linecap="round" opacity=".75"/>`;
  const SL = (c, d) => `<path d="${d}" stroke="${c.sochQora}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".45"/>`;

  /** Orqa soch (bosh va tana ortida) */
  function sochOrqa(c) {
    switch (c.k.soch) {
      case "uzun":
        return H(c, "M46 96 Q40 150 58 176 L142 176 Q160 150 154 96 Q150 40 100 36 Q50 40 46 96Z");
      case "tolqin":
        return H(c, "M100 34 Q42 40 46 100 Q36 114 46 128 Q56 140 46 152 Q60 160 74 152 L126 152 Q140 160 154 152 Q146 140 154 128 Q164 114 154 100 Q158 40 100 34Z");
      case "afro": {
        const p = [];
        for (let a = 192; a >= -12; a -= 17) p.push([f2(100 + 54 * Math.cos((a * Math.PI) / 180)), f2(80 - 50 * Math.sin((a * Math.PI) / 180))]);
        p.push([100, 74], [76, 70], [124, 70]);
        const g = donalar(c, p, 21, c.soch);
        return c.shapkaBor ? `<g clip-path="url(#${c.u}bk2)">${g}</g>` : g;
      }
      default:
        return "";
    }
  }

  /** Old soch — `m` true bo'lsa ko'zgulangan guruh ichida chiziladi (gradient teskari). */
  function sochOld(c, m) {
    const id = c.k.soch;
    const h = (d, st) => shakl(c, d, c.soch, st || 3, ".9", m);
    switch (id) {
      case "qisqa":
        return h("M50 96 Q44 42 100 34 Q156 42 150 96 Q146 70 128 64 Q100 74 72 64 Q54 72 50 96Z") + HL(c, "M78 46 Q92 40 108 44", 4);
      case "yonga":
      case "yonga_chap": {
        const g = h("M50 96 Q42 40 104 32 Q160 40 150 94 Q148 64 126 58 Q104 82 64 72 Q54 80 50 96Z") +
          HL(c, "M118 44 Q96 60 70 62", 4) + SL(c, "M110 40 Q86 56 62 66 M126 52 Q100 70 66 74");
        if (id === "yonga_chap" && !m) return `<g transform="translate(200 0) scale(-1 1)">${sochOld(Object.assign({}, c, { k: Object.assign({}, c.k, { soch: "yonga_chap" }) }), true)}</g>`;
        return g;
      }
      case "tikka":
        return h("M50 96 Q46 66 56 52 L60 30 L72 46 L80 22 L92 42 L102 18 L110 42 L122 24 L128 46 L142 32 L144 54 Q154 68 150 96 Q140 70 100 66 Q60 70 50 96Z") +
          HL(c, "M66 52 L72 40 M100 46 L104 32", 3);
      case "jingalak": {
        const p = [[54, 80], [56, 60], [68, 46], [84, 38], [100, 35], [116, 38], [132, 46], [144, 60], [146, 80], [76, 56], [100, 50], [124, 56]];
        return donalar(c, p, 14, c.soch) + HL(c, "M80 52 q6 -6 12 0 M108 50 q6 -6 12 0", 3);
      }
      case "mayda_jingalak": {
        const p = [];
        for (let a = 190; a >= -10; a -= 15) p.push([f2(100 + 52 * Math.cos((a * Math.PI) / 180)), f2(90 - 56 * Math.sin((a * Math.PI) / 180))]);
        for (let a = 140; a >= 40; a -= 20) p.push([f2(100 + 38 * Math.cos((a * Math.PI) / 180)), f2(86 - 44 * Math.sin((a * Math.PI) / 180))]);
        p.push([86, 56], [100, 54], [114, 56], [72, 62], [128, 62]);
        return donalar(c, p, 9.5, c.soch);
      }
      case "kal":
        return `<ellipse cx="120" cy="56" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(-20 120 56)"/>`;
      case "chorlama":
        return h("M50 94 Q46 38 100 32 Q154 38 150 94 Q148 60 100 58 Q52 60 50 94Z") +
          `<path d="M70 52 Q100 34 130 52 M66 64 Q100 46 134 64" stroke="${c.sochAchiq}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>`;
      case "uzun":
        return h("M50 104 Q44 40 100 34 Q156 40 150 104 Q144 68 116 60 Q96 76 70 66 Q54 76 50 104Z") +
          HL(c, "M72 50 Q100 36 128 50", 3.5);
      case "irokez":
        return h("M86 66 Q84 34 92 14 Q100 26 104 10 Q110 26 116 16 Q120 40 114 66Z") +
          `<path d="M58 70 Q66 60 84 62 M142 70 Q134 60 116 62" stroke="${soya(c.soch, -0.45)}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>`;
      case "ikkiga":
        return h("M49 104 Q38 40 100 31 Q162 40 151 104 L143 90 Q138 60 100 40 Q62 60 57 90Z") +
          HL(c, "M96 38 Q70 46 58 70 M104 38 Q130 46 142 70", 3) + SL(c, "M92 42 Q72 54 62 80 M108 42 Q128 54 138 80");
      case "yonga_uzun":
        return h("M50 96 Q42 40 104 32 Q160 40 150 94 Q148 64 128 56 Q104 62 96 88 Q94 100 86 108 Q70 106 50 98Z") +
          HL(c, "M122 48 Q100 60 90 84", 4) + SL(c, "M114 56 Q96 70 90 98 M100 64 Q84 80 82 102");
      case "chelka":
        return h("M49 102 Q40 40 100 31 Q160 40 151 102 L146 78 Q145 70 138 68 L128 66 L120 70 L108 65 L96 70 L86 65 L74 69 L62 67 Q55 70 54 80Z") +
          SL(c, "M68 44 L72 64 M88 38 L92 64 M110 38 L108 62 M132 44 L128 64") + HL(c, "M72 42 Q100 34 128 42", 3.5);
      case "kok":
        return h("M50 98 Q40 62 60 44 Q50 12 100 10 Q148 8 150 42 Q162 64 150 98 Q148 66 132 58 Q112 50 94 56 Q72 54 62 76 Q54 80 50 98Z") +
          HL(c, "M70 34 Q98 14 130 26", 4) + SL(c, "M66 56 Q96 40 126 50");
      case "tepa_kalta": {
        let t = "";
        for (const [x, y] of [[70, 56], [82, 46], [96, 42], [110, 44], [124, 50], [132, 62], [60, 70], [140, 74], [90, 52], [116, 56], [76, 64]]) {
          t += `M${x} ${y} l2 3 `;
        }
        return `<path d="M52 92 Q48 46 100 38 Q152 46 148 92 Q146 70 132 62 Q100 54 68 62 Q54 70 52 92Z" fill="${c.soch}" fill-opacity=".78" stroke="${c.sochQora}" stroke-width="2" stroke-linejoin="round"/>` +
          `<path d="${t}" stroke="${c.sochAchiq}" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>`;
      }
      case "afro": {
        const p = [[58, 72], [62, 58], [76, 50], [94, 46], [112, 46], [128, 50], [140, 58], [143, 72]];
        return donalar(c, p, 12, c.soch);
      }
      case "dum":
        // Tugun (bun) avval — yassi qalpoq uning pastki qismini yopadi; rezinka esa eng ustidan.
        return `<circle cx="100" cy="25" r="16" fill="${c.soch}" ${s()}/>${kol(c, "M84 25 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0Z", ".8", m)}` +
          HL(c, "M92 18 Q98 14 106 17", 3) +
          h("M50 94 Q46 40 100 34 Q154 40 150 94 Q148 62 100 60 Q52 62 50 94Z") +
          `<path d="M86 37 Q100 44 114 37" stroke="#e63946" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M86 37 Q100 44 114 37" stroke="#ff8a95" stroke-width="2" fill="none" stroke-linecap="round"/>` +
          HL(c, "M68 52 Q100 38 132 52", 3);
      case "tolqin":
        return h("M49 110 Q36 42 100 30 Q164 42 151 110 Q144 120 148 130 Q136 122 140 106 Q142 82 132 72 Q120 60 104 62 Q90 56 78 66 Q66 76 62 92 Q60 106 62 118 Q56 124 52 132 Q58 120 49 110Z") +
          HL(c, "M72 46 Q100 32 130 46", 3.5) + SL(c, "M74 70 Q86 62 98 68 M108 66 Q122 62 132 76");
      case "fade":
        return `<path d="M50 98 Q46 64 58 52 L66 62 Q58 80 60 100Z M150 98 Q154 64 142 52 L134 62 Q142 80 140 100Z" fill="${c.soch}" opacity=".36"/>` +
          h("M62 64 Q54 32 100 22 Q146 32 138 64 Q124 52 100 54 Q76 52 62 64Z") +
          HL(c, "M76 34 Q100 24 124 34", 3.5) + SL(c, "M70 56 Q100 46 130 56");
      default:
        return "";
    }
  }

  /* ======================================================================
   * YUZ
   * ====================================================================== */
  function qoshlar(c) {
    const col = c.qoshRang;
    const dy = { uyquchi: 3, katta: -2, yulduz: -2, yurak: -2 }[c.k.koz] || 0;
    const L = (d, w) => `<path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
    const Y = (n) => n + dy;
    switch (c.k.qosh) {
      case "qalin":
        return L(`M65 ${Y(75)} Q79 ${Y(66)} 91 ${Y(72)} M109 ${Y(72)} Q121 ${Y(66)} 135 ${Y(75)}`, 8.5);
      case "ingichka":
        return L(`M68 ${Y(72)} Q80 ${Y(63)} 91 ${Y(69)} M109 ${Y(69)} Q120 ${Y(63)} 132 ${Y(72)}`, 2.6);
      case "birlashgan":
        return L(`M68 ${Y(75)} Q79 ${Y(69)} 90 ${Y(73)} L110 ${Y(73)} Q121 ${Y(69)} 132 ${Y(75)}`, 5.5);
      case "jahldor":
        return L(`M66 ${Y(69)} L91 ${Y(77)} M134 ${Y(69)} L109 ${Y(77)}`, 5.5);
      case "baland":
        return L(`M68 ${Y(75)} Q79 ${Y(69)} 90 ${Y(73)}`, 5) + L(`M109 ${Y(67)} Q121 ${Y(55)} 133 ${Y(64)}`, 5);
      case "chandiqli":
        return L(`M68 ${Y(75)} Q79 ${Y(69)} 90 ${Y(73)} M110 ${Y(73)} Q121 ${Y(69)} 132 ${Y(75)}`, 5.2) +
          `<path d="M76 ${Y(65)} L83 ${Y(79)}" stroke="${c.teri}" stroke-width="3.6" stroke-linecap="round"/>` +
          `<path d="M73 ${Y(70)} l5 -1.5 M79 ${Y(75)} l5 -1.5" stroke="${c.teriQora}" stroke-width="1.6" stroke-linecap="round"/>`;
      default:
        return L(`M68 ${Y(75)} Q79 ${Y(69)} 90 ${Y(73)} M110 ${Y(73)} Q121 ${Y(69)} 132 ${Y(75)}`, 5);
    }
  }

  function kozOchiq(x, pupilDx) {
    return `<ellipse cx="${x}" cy="92" rx="9" ry="10" fill="#fff" ${s(2.5)}/>
            <circle cx="${x + (pupilDx === undefined ? 1 : pupilDx)}" cy="94" r="5" fill="${CHIZIQ}"/>
            <circle cx="${x + (pupilDx === undefined ? 3 : pupilDx + 2)}" cy="91" r="1.8" fill="#fff"/>`;
  }

  function kozlar(c) {
    const T = (d, w) => `<path d="${d}" stroke="${CHIZIQ}" stroke-width="${w || 4}" fill="none" stroke-linecap="round"/>`;
    switch (c.k.koz) {
      case "kulgan":
        return T("M70 94 Q79 82 88 94 M112 94 Q121 82 130 94");
      case "uyquchi":
        return T("M70 92 Q79 98 88 92 M112 92 Q121 98 130 92") + T("M70 92 L88 92 M112 92 L130 92", 3);
      case "jiddiy":
        return `<ellipse cx="79" cy="93" rx="8" ry="7" fill="#fff" ${s(2.5)}/><circle cx="80" cy="94" r="4.5" fill="${CHIZIQ}"/>
                <ellipse cx="121" cy="93" rx="8" ry="7" fill="#fff" ${s(2.5)}/><circle cx="120" cy="94" r="4.5" fill="${CHIZIQ}"/>`;
      case "kozmunchoq":
        return kozOchiq(79) + T("M112 93 Q121 86 130 93");
      case "katta": {
        const bir = (x) => `<ellipse cx="${x}" cy="92" rx="11" ry="13" fill="#fff" ${s(2.5)}/>
          <ellipse cx="${x}" cy="95" rx="8" ry="9.5" fill="#3b2a3d"/><circle cx="${x}" cy="96" r="5" fill="${CHIZIQ}"/>
          <circle cx="${x + 3.5}" cy="90" r="3.4" fill="#fff"/><circle cx="${x - 3.5}" cy="99" r="1.7" fill="#fff"/>
          <path d="M${x === 79 ? 67 : 133} 84 l${x === 79 ? -4 : 4} -3" stroke="${CHIZIQ}" stroke-width="2.4" stroke-linecap="round"/>`;
        return bir(79) + bir(121);
      }
      case "yarim": {
        const bir = (x) => `<path d="M${x - 9} 92 L${x + 9} 92 Q${x + 9} 102 ${x} 102 Q${x - 9} 102 ${x - 9} 92Z" fill="#fff" ${s(2.5)}/>
          <circle cx="${x + 3}" cy="95" r="4.4" fill="${CHIZIQ}"/>
          <path d="M${x - 10} 92 Q${x} 80 ${x + 10} 92Z" fill="${c.teriLid}" ${s(2.5)}/>`;
        return bir(79) + bir(121);
      }
      case "yulduz": {
        const bir = (x) => `<ellipse cx="${x}" cy="92" rx="11" ry="12" fill="#fff" ${s(2.5)}/>
          <path d="${yulduzYo(x, 93, 9, 4)}" fill="#ffd43b" stroke="${CHIZIQ}" stroke-width="1.8" stroke-linejoin="round"/>`;
        return bir(79) + bir(121);
      }
      case "yurak": {
        const bir = (x) => `<path d="M${x} 103 C${x - 15} 91 ${x - 9} 79 ${x} 87 C${x + 9} 79 ${x + 15} 91 ${x} 103Z" fill="#ef4458" ${s(2.5)}/>
          <path d="M${x - 7} 88 q2 -3 5 -1" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
        return bir(79) + bir(121);
      }
      default:
        return kozOchiq(79) + kozOchiq(121);
    }
  }

  function ogiz(c) {
    const P = CHIZIQ;
    switch (c.k.ogiz) {
      case "kulgi":
        return `<path d="M83 115 L117 115 Q116 136 100 136 Q84 136 83 115Z" fill="#7a2338" ${s(2.5)}/>
                <path d="M85 116 L115 116 L114 121 L86 121Z" fill="#fff"/>
                <ellipse cx="100" cy="130" rx="9" ry="4.5" fill="#ff8fa3"/>`;
      case "jiddiy":
        return `<path d="M88 122 L112 122" stroke="${P}" stroke-width="3.5" stroke-linecap="round"/>`;
      case "til":
        return `<path d="M86 117 Q100 129 114 117" stroke="${P}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
                <path d="M94 123 L94 132 Q100 140 106 132 L106 123Z" fill="#ff7b9c" ${s(2.5)}/>
                <path d="M100 126 L100 133" stroke="#d9486b" stroke-width="2" stroke-linecap="round"/>`;
      case "hayron":
        return `<ellipse cx="100" cy="124" rx="6" ry="8.5" fill="#7a2338" ${s(2.8)}/><ellipse cx="100" cy="128" rx="3.4" ry="3" fill="#ff8fa3"/>`;
      case "qiyshiq":
        return `<path d="M87 123 Q100 125 114 114" stroke="${P}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
                <path d="M115 112 q3 3 1 7" stroke="${P}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      case "tishli":
        return `<path d="M82 117 Q100 138 118 117Z" fill="#fff" ${s(2.8)}/>
                <path d="M86 123 Q100 129 114 123 M93 119 L93 128 M100 120 L100 130 M107 119 L107 128" stroke="${P}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
      case "mushuk":
        return `<path d="M85 118 Q92 128 100 119 Q108 128 115 118" stroke="${P}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      default:
        return `<path d="M86 118 Q100 130 114 118" stroke="${P}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    }
  }

  function yuzBelgi(c) {
    switch (c.k.yuz_belgi) {
      case "sepkil": {
        let d = "";
        for (const [x, y] of [[64, 106], [70, 111], [76, 106], [72, 102], [124, 106], [130, 111], [136, 106], [128, 102], [94, 101], [106, 101], [100, 104]]) {
          d += `<circle cx="${x}" cy="${y}" r="1.7" fill="${c.teriQora}"/>`;
        }
        return d;
      }
      case "qizargan":
        return `<ellipse cx="65" cy="112" rx="12" ry="8" fill="#ff4d79" opacity=".45"/><ellipse cx="135" cy="112" rx="12" ry="8" fill="#ff4d79" opacity=".45"/>
                <path d="M58 108 l3 -4 M64 109 l3 -4 M70 110 l3 -4 M130 110 l3 -4 M136 109 l3 -4 M142 108 l3 -4" stroke="#ff3d6e" stroke-width="1.8" stroke-linecap="round"/>`;
      case "kulgich":
        return `<path d="M81 116 Q77 121 81 126 M119 116 Q123 121 119 126" stroke="${c.teriQora}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
      case "xol":
        return `<circle cx="118" cy="127" r="2.8" fill="${CHIZIQ}"/>`;
      case "plaster":
        return `<g transform="rotate(-28 70 108)"><rect x="56" y="102" width="28" height="12" rx="6" fill="#f3c9a0" ${s(2)}/>
                <rect x="64" y="102" width="12" height="12" fill="#e7b07f" ${s(1.6)}/>
                <circle cx="59.5" cy="108" r="1" fill="#c88c5c"/><circle cx="80.5" cy="108" r="1" fill="#c88c5c"/><circle cx="59.5" cy="105.5" r="1" fill="#c88c5c"/><circle cx="80.5" cy="105.5" r="1" fill="#c88c5c"/></g>`;
      case "chandiq":
        return `<path d="M128 94 L140 118" stroke="#d6727a" stroke-width="3.4" stroke-linecap="round"/>
                <path d="M128 94 L140 118" stroke="${CHIZIQ}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>
                <path d="M126 101 l6 -2 M129 107 l6 -2 M132 113 l6 -2" stroke="${CHIZIQ}" stroke-width="1.6" stroke-linecap="round"/>`;
      case "yulduzcha":
        return `<path d="${yulduzYo(134, 110, 8, 3.6)}" fill="#ffd43b" ${s(1.8)}/><path d="M132 106 l2 -2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;
      case "yangi_yil":
        return `<g>${qorParcha(70, 110, 7, "#fff", 2.6)}${qorParcha(70, 110, 7, "#5bb8ff", 1.4)}<circle cx="70" cy="110" r="1.6" fill="#5bb8ff"/>
                ${qorParcha(130, 112, 4.5, "#5bb8ff", 1.6)}</g>`;
      default:
        return "";
    }
  }

  /** Og'izdan OLDIN chiziladigan soqol: og'iz teri rangli "yamoq"dan ko'rinib turadi. */
  function soqolOrqa(c) {
    const yamoq = `<ellipse cx="100" cy="124" rx="19" ry="11" fill="${c.teri}"/>`;
    switch (c.k.moylov) {
      case "qirqma":
        return `<path d="M54 104 Q58 146 100 150 Q142 146 146 104 Q140 128 120 132 Q100 140 80 132 Q60 128 54 104Z" fill="${c.soch}" opacity=".55"/>`;
      case "qirra":
        return `<path d="M51 92 Q54 138 100 148 Q146 138 149 92 L145 102 Q140 128 100 139 Q60 128 55 102Z" fill="${c.soch}" ${s(2.2)}/>`;
      case "echki":
        return `<path d="M90 130 Q100 158 110 130 Q100 134 90 130Z" fill="${c.soch}" ${s(2.5)}/>` + kol(c, "M90 130 Q100 158 110 130 Q100 134 90 130Z", ".8");
      case "ortacha":
        return shakl(c, "M51 100 Q52 152 100 154 Q148 152 149 100 Q144 124 128 128 Q114 118 100 120 Q86 118 72 128 Q56 124 51 100Z", c.soch, 3, ".85") + yamoq;
      case "toliq":
        return shakl(c, "M50 96 Q50 160 100 164 Q150 160 150 96 Q146 120 128 126 Q116 112 100 114 Q84 112 72 126 Q54 120 50 96Z", c.soch, 3, ".85") + yamoq +
          HL(c, "M64 130 Q70 148 84 154", 3);
      default:
        return "";
    }
  }

  /** Og'izdan KEYIN chiziladigan mo'ylov. */
  function moylov(c) {
    const mo = (d, st) => `<path d="${d}" fill="${c.soch}" ${s(st || 2)}/>`;
    switch (c.k.moylov) {
      case "moylov":
      case "echki":
      case "ortacha":
      case "toliq":
        if (c.k.moylov === "moylov") return mo("M84 112 Q92 104 100 110 Q108 104 116 112 Q108 114 100 112 Q92 114 84 112Z");
        return mo("M84 111 Q92 104 100 109 Q108 104 116 111 Q108 113 100 112 Q92 113 84 111Z", 1.8);
      case "qalin_moylov":
        return mo("M76 116 Q78 102 100 108 Q122 102 124 116 Q118 108 110 114 Q100 112 90 114 Q82 108 76 116Z", 2.5);
      case "ingichka":
        return mo("M80 114 Q92 103 100 109 Q108 103 120 114 Q108 107 100 112 Q92 107 80 114Z", 1.6) +
          `<path d="M80 114 q-3 2 -2 5 M120 114 q3 2 2 5" stroke="${CHIZIQ}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
      default:
        return "";
    }
  }

  /* ======================================================================
   * KO'ZOYNAK
   * ====================================================================== */
  function kozoynak(c) {
    switch (c.k.kozoynak) {
      case "oddiy":
        return `<circle cx="79" cy="93" r="14" fill="#cfe8ff" fill-opacity=".25" stroke="${CHIZIQ}" stroke-width="3.5"/>
              <circle cx="121" cy="93" r="14" fill="#cfe8ff" fill-opacity=".25" stroke="${CHIZIQ}" stroke-width="3.5"/>
              <path d="M93 92 Q100 87 107 92 M65 90 L52 86 M135 90 L148 86" stroke="${CHIZIQ}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      case "quyosh":
        return `<path d="M62 84 L96 84 Q96 106 79 106 Q62 106 62 84Z M104 84 L138 84 Q138 106 121 106 Q104 106 104 84Z" fill="#1d1b26" ${s()}/>
              <path d="M96 88 L104 88 M62 86 L50 84 M138 86 L150 84" stroke="${CHIZIQ}" stroke-width="3.5" stroke-linecap="round"/>
              <path d="M68 90 L76 90 M110 90 L118 90" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
      case "dumaloq":
        return `<circle cx="79" cy="93" r="15.5" fill="#dff1ff" fill-opacity=".3" stroke="${CHIZIQ}" stroke-width="5.5"/>
              <circle cx="121" cy="93" r="15.5" fill="#dff1ff" fill-opacity=".3" stroke="${CHIZIQ}" stroke-width="5.5"/>
              <path d="M94 91 Q100 86 106 91 M63 90 L51 86 M137 90 L149 86" stroke="${CHIZIQ}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
              <path d="M70 85 Q74 82 79 82 M112 85 Q116 82 121 82" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>`;
      case "kvadrat":
        return `<rect x="63" y="80" width="31" height="25" rx="6" fill="#dff1ff" fill-opacity=".25" stroke="${CHIZIQ}" stroke-width="4"/>
              <rect x="106" y="80" width="31" height="25" rx="6" fill="#dff1ff" fill-opacity=".25" stroke="${CHIZIQ}" stroke-width="4"/>
              <path d="M94 88 L106 88 M63 86 L51 83 M137 86 L149 83" stroke="${CHIZIQ}" stroke-width="3.5" stroke-linecap="round"/>
              <path d="M62 80 L95 80 M105 80 L138 80" stroke="${CHIZIQ}" stroke-width="6.5" stroke-linecap="round"/>
              <path d="M69 88 L73 88 M112 88 L116 88" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>`;
      case "sport":
        return `<path d="M54 84 Q100 74 146 84 L143 97 Q137 109 119 107 Q105 105 100 96 Q95 105 81 107 Q63 109 57 97Z" fill="url(#${c.u}lz)" ${s(3.2)}/>
              <path d="M66 86 Q80 83 94 86 M110 86 Q124 83 138 86" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".75"/>
              <path d="M54 86 L46 84 M146 86 L154 84" stroke="${CHIZIQ}" stroke-width="3.5" stroke-linecap="round"/>`;
      default:
        return "";
    }
  }

  /* ======================================================================
   * BOSH KIYIM — { arqa (bosh ortida, bo'yin atrofida), old (soch ustida) }
   * ====================================================================== */
  function boshKiyim(c) {
    const kr = c.sapkaRang;
    const d = soya(kr, 0.25);
    switch (c.k.bosh) {
      case "kepka":
        return { old: shakl(c, "M52 72 Q52 30 100 28 Q148 30 148 72Z", kr, 3, ".9") +
          `<path d="M100 28 L100 70 M76 36 Q72 54 70 72 M124 36 Q128 54 130 72" stroke="${d}" stroke-width="2" fill="none" opacity=".7"/>` +
          shakl(c, "M100 72 Q140 66 176 76 Q150 84 100 80Z", d, 3, ".7") +
          `<circle cx="100" cy="30" r="4" fill="${soya(kr, 0.3)}" ${s(2)}/>` +
          `<path d="M62 44 Q76 32 92 30" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".35"/>` };
      case "teskari_kepka":
        // Teskari kepka: kozyorek orqada — oldindan faqat qalpoqning old paneli va yon tomonlardan chiqib turgan chetlari.
        return { old: `<path d="M52 78 Q40 76 34 82 Q44 88 54 84Z" fill="${d}" ${s(2.6)}/><path d="M148 78 Q160 76 166 82 Q156 88 146 84Z" fill="${d}" ${s(2.6)}/>` +
          shakl(c, "M52 76 Q50 30 100 26 Q150 30 148 76 Q100 68 52 76Z", kr, 3, ".9") +
          `<path d="M100 28 L100 72 M74 36 Q68 54 66 74 M126 36 Q132 54 134 74" stroke="${d}" stroke-width="2" fill="none" opacity=".7"/>` +
          `<path d="M52 72 Q100 64 148 72" stroke="${soya(kr, 0.3)}" stroke-width="5" fill="none"/>` +
          `<circle cx="100" cy="28" r="4" fill="${soya(kr, 0.3)}" ${s(2)}/>` +
          `<path d="M64 44 Q76 32 92 30" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".35"/>` };
      case "doppi": {
        // Do'ppi: qora gumbaz, oq "qalampir" naqshlar.
        const naqsh = (x) => `<path d="M${x} 62 Q${x - 7} 50 ${x} 40 Q${x + 7} 50 ${x} 62Z" fill="#fff"/>
                             <path d="M${x} 62 Q${x - 3} 52 ${x} 44" stroke="#1b1b1b" stroke-width="1.5" fill="none"/>`;
        return { old: shakl(c, "M56 70 L62 34 Q100 24 138 34 L144 70 Q100 62 56 70Z", "#141414", 3, ".5") +
          naqsh(76) + naqsh(100) + naqsh(124) +
          `<path d="M56 70 Q100 62 144 70" stroke="#fff" stroke-width="2" stroke-dasharray="3 4" fill="none"/>` };
      }
      case "shapka":
        return { old: shakl(c, "M50 80 Q48 28 100 26 Q152 28 150 80Z", kr, 3, ".9") +
          shakl(c, "M46 72 Q100 62 154 72 L154 86 Q100 76 46 86Z", soya(kr, 0.2), 3, ".8") +
          `<circle cx="100" cy="22" r="11" fill="#fff" ${s()}/>${kol(c, "M89 22 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0Z", ".6")}` +
          `<path d="M70 40 L70 64 M85 33 L85 62 M100 30 L100 62 M115 33 L115 62 M130 40 L130 64" stroke="${soya(kr, 0.18)}" stroke-width="3"/>` };
      case "quloqchin":
        return { old: `<path d="M52 92 Q48 22 100 22 Q152 22 148 92" stroke="${CHIZIQ}" stroke-width="9" fill="none" stroke-linecap="round"/>
                <path d="M52 92 Q48 22 100 22 Q152 22 148 92" stroke="#ff4d6d" stroke-width="5" fill="none" stroke-linecap="round"/>
                <rect x="36" y="80" width="22" height="34" rx="10" fill="#ff4d6d" ${s()}/>
                <rect x="142" y="80" width="22" height="34" rx="10" fill="#ff4d6d" ${s()}/>
                <path d="M42 90 Q44 84 50 84 M148 84 Q154 84 156 90" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".5"/>` };
      case "toj":
        return { old: shakl(c, "M60 62 L56 22 L78 40 L100 14 L122 40 L144 22 L140 62Z", "#ffcc33", 3, ".7") +
          `<circle cx="100" cy="46" r="6" fill="#ff4d6d" ${s(2)}/>
                <circle cx="76" cy="52" r="4" fill="#4dabf7" ${s(2)}/><circle cx="124" cy="52" r="4" fill="#4dabf7" ${s(2)}/>
                <circle cx="56" cy="22" r="3" fill="#fff" ${s(1.6)}/><circle cx="144" cy="22" r="3" fill="#fff" ${s(1.6)}/><circle cx="100" cy="14" r="3" fill="#fff" ${s(1.6)}/>` };
      case "bandana": {
        const pt = (x, y) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#fff" opacity=".85"/>`;
        return { old: `<path d="M144 70 L172 62 L166 78 L178 92 L148 86Z" fill="${kr}" ${s()}/>${kol(c, "M144 70 L172 62 L166 78 L178 92 L148 86Z", ".7")}` +
          shakl(c, "M52 78 Q50 32 100 28 Q150 32 148 78 Q100 66 52 78Z", kr, 3, ".9") +
          pt(70, 50) + pt(88, 40) + pt(110, 38) + pt(128, 48) + pt(100, 52) + pt(78, 64) + pt(122, 62) +
          `<path d="M50 78 Q100 64 150 78" stroke="${soya(kr, 0.28)}" stroke-width="7" fill="none" stroke-linecap="round"/>` +
          `<path d="M52 78 Q100 66 148 78" stroke="${CHIZIQ}" stroke-width="2" fill="none"/>` +
          `<circle cx="146" cy="78" r="6" fill="${soya(kr, 0.15)}" ${s(2.4)}/>` };
      }
      case "qorbobo":
        return { old: shakl(c, "M48 78 Q42 32 92 22 Q146 12 162 56 Q168 74 170 92 Q152 76 138 72 L150 80Z", "#d62839", 3, ".9") +
          `<path d="M70 44 Q92 28 124 32" stroke="#ff7a85" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".7"/>` +
          `<circle cx="170" cy="96" r="12" fill="#fff" ${s()}/>${kol(c, "M158 96 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0Z", ".6")}` +
          shakl(c, "M42 74 Q42 62 54 62 L146 62 Q158 62 158 74 Q158 88 146 88 L54 88 Q42 88 42 74Z", "#fff", 3, ".7") +
          `<path d="M54 80 q6 4 12 0 M80 82 q6 4 12 0 M108 82 q6 4 12 0 M134 80 q6 4 12 0" stroke="#d4d7e6" stroke-width="2.4" fill="none" stroke-linecap="round"/>` };
      case "beret":
        return { old: shakl(c, "M50 74 Q40 40 88 30 Q148 22 162 52 Q168 68 152 74 Q100 64 50 80Z", kr, 3, ".9") +
          `<path d="M98 29 Q96 20 104 18" stroke="${CHIZIQ}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M98 29 Q96 20 104 18" stroke="${soya(kr, 0.25)}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
          `<path d="M52 76 Q100 66 150 74" stroke="${soya(kr, 0.28)}" stroke-width="6" fill="none"/><path d="M52 76 Q100 66 150 74" stroke="${CHIZIQ}" stroke-width="2" fill="none"/>` +
          `<path d="M70 48 Q92 36 126 38" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".35"/>` };
      case "kapyushon": {
        // Kapyushon: ORQA qismi (bosh ortida, yelkaga tushgan) va OLD ramka (yuz teshigi atrofi, soch ustida).
        const tash = "M100 18 C146 18 168 56 164 104 C162 134 150 152 100 156 C50 152 38 134 36 104 C32 56 54 18 100 18Z";
        const tesh = "M100 44 C134 44 148 68 148 98 C148 128 130 148 100 148 C70 148 52 128 52 98 C52 68 66 44 100 44Z";
        const cid = c.u + "hd";
        return {
          arqa: `<path d="${tash}" fill="${soya(kr, 0.22)}" ${s()}/>${kol(c, tash, ".7")}`,
          old: `<path d="${tash} ${tesh}" fill="${kr}" fill-rule="evenodd"/>${kol(c, tash + " " + tesh, ".9").replace("<path ", '<path fill-rule="evenodd" ')}` +
            `<clipPath id="${cid}"><path d="${tash} ${tesh}" clip-rule="evenodd"/></clipPath>` +
            `<path d="${tesh}" fill="none" stroke="${soya(kr, 0.3)}" stroke-width="12" clip-path="url(#${cid})" opacity=".8"/>` +
            `<path d="${tesh}" fill="none" ${s(3)}/><path d="${tash}" fill="none" ${s(3)}/>` +
            `<path d="M44 48 Q60 24 96 18" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round" opacity=".35"/>` +
            `<path d="M84 150 L82 176 M116 150 L118 176" stroke="${CHIZIQ}" stroke-width="6" stroke-linecap="round"/><path d="M84 150 L82 176 M116 150 L118 176" stroke="#fff" stroke-width="3" stroke-linecap="round"/>` +
            `<circle cx="82" cy="178" r="3" fill="${CHIZIQ}"/><circle cx="118" cy="178" r="3" fill="${CHIZIQ}"/>`,
        };
      }
      default:
        return { old: "" };
    }
  }

  /* ======================================================================
   * TANA va KIYIM
   * ====================================================================== */
  const TEP = 228; // tana etagi (chibi: oyoqlar ko'rinsin)
  const korpusYo = (past) => `M54 ${past} L56 182 Q58 156 100 152 Q142 156 144 182 L146 ${past} Z`;

  /** Qo'l: kontur + rang + yengil soya. Yorug'lik chapdan: chizig'ining o'ng tomoni to'qroq. */
  function qolChiz(x1, x2, rangi, kenglik) {
    const w = kenglik || 15;
    return `<path d="M${x1} 168 L${x2} 220" stroke="${CHIZIQ}" stroke-width="${w + 6}" stroke-linecap="round"/>
      <path d="M${x1} 168 L${x2} 220" stroke="${rangi}" stroke-width="${w}" stroke-linecap="round"/>
      <path d="M${f2(x1 + 4.2)} 170 L${f2(x2 + 4.2)} 218" stroke="#000" stroke-width="4.5" stroke-linecap="round" opacity=".13"/>
      <path d="M${f2(x1 - 4)} 171 L${f2(x2 - 4)} 214" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".2"/>`;
  }
  const yengQisqa = (c, x1, x2) =>
    `<path d="M${x1} 166 L${x2} 190" stroke="${CHIZIQ}" stroke-width="25" stroke-linecap="round"/>
     <path d="M${x1} 166 L${x2} 190" stroke="${c.kr}" stroke-width="19" stroke-linecap="round"/>
     <path d="M${f2(x1 + 5)} 167 L${f2(x2 + 5)} 188" stroke="#000" stroke-width="5" stroke-linecap="round" opacity=".13"/>`;

  /** Manjet: qo'l oxirida rangli tasma (rib). */
  function manjet(rangi, kenglik, qalin) {
    const w = kenglik || 15;
    const bir = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${CHIZIQ}" stroke-width="${w + 6}" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${rangi}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="#000" stroke-width="${w}" opacity=".12" stroke-dasharray="1 3"/>`;
    const y = qalin || 0;
    return bir(48.4, 211 - y, 46, 219) + bir(151.6, 211 - y, 154, 219);
  }

  /** Orqada qolgan kapyushon (xudi/kapyushonka bo'yin ortida): bosh kapyushonda bo'lsa chizilmaydi. */
  function kapyushonPast(c, kr) {
    return `<path d="M60 168 Q56 132 100 128 Q144 132 140 168 Q120 148 100 148 Q80 148 60 168Z" fill="${soya(kr, 0.25)}" ${s()}/>` +
      kol(c, "M60 168 Q56 132 100 128 Q144 132 140 168 Q120 148 100 148 Q80 148 60 168Z", ".6") +
      `<path d="M72 162 Q100 142 128 162 Q100 152 72 162Z" fill="${soya(kr, -0.25)}" opacity=".7"/>`;
  }

  function tana(c) {
    const { kr, teri } = c;
    const qoraroq = soya(kr, 0.2);
    const oq = "#ffffff";
    const korpus = (past) => shakl(c, korpusYo(past), kr, 3, ".9");
    const qolTeri = qolChiz(62, 46, teri) + qolChiz(138, 154, teri);
    const qolKr = (w) => qolChiz(62, 46, kr, w) + qolChiz(138, 154, kr, w);
    const kapDown = c.k.bosh !== "kapyushon";
    let orqa = "", qollar = "", ust = "", yoqa = "", tepa = TEP;
    const kiyim = c.k.kiyim;

    switch (kiyim) {
      case "futbolka":
      case "futbolka_rasm": {
        qollar = qolTeri + yengQisqa(c, 62, 54) + yengQisqa(c, 138, 146);
        ust = korpus(tepa) + `<path d="M56 ${tepa - 6} L144 ${tepa - 6}" stroke="${qoraroq}" stroke-width="2" opacity=".5"/>`;
        yoqa = `<path d="M84 153 Q100 171 116 153" stroke="${CHIZIQ}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M84 153 Q100 171 116 153" stroke="${soya(kr, 0.12)}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
        if (kiyim === "futbolka_rasm") {
          const tg = "#facc15";
          let nur = "";
          for (let a = 0; a < 360; a += 45) {
            const r = (a * Math.PI) / 180;
            nur += `M${f2(100 + 11 * Math.cos(r))} ${f2(196 + 11 * Math.sin(r))} L${f2(100 + 15 * Math.cos(r))} ${f2(196 + 15 * Math.sin(r))} `;
          }
          ust += `<circle cx="100" cy="196" r="17" fill="#fff" ${s(2.4)}/><path d="${nur}" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/>` +
            `<circle cx="100" cy="196" r="9" fill="${tg}" ${s(2)}/><circle cx="97" cy="194" r="1.3" fill="${CHIZIQ}"/><circle cx="103" cy="194" r="1.3" fill="${CHIZIQ}"/><path d="M96 198 Q100 202 104 198" stroke="${CHIZIQ}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
        }
        break;
      }
      case "xudi": {
        qollar = qolKr();
        if (kapDown) orqa = kapyushonPast(c, kr);
        ust = korpus(tepa) +
          `<path d="M74 200 L126 200 L134 ${tepa - 5} L66 ${tepa - 5}Z" fill="${soya(kr, 0.12)}" ${s(2.5)}/>` +
          `<path d="M74 202 L68 ${tepa - 8} M126 202 L132 ${tepa - 8}" stroke="${CHIZIQ}" stroke-width="2" opacity=".6"/>` +
          `<rect x="54" y="${tepa - 6}" width="92" height="6" fill="${soya(kr, 0.2)}" opacity=".85"/><path d="M54 ${tepa - 6} L146 ${tepa - 6}" stroke="${CHIZIQ}" stroke-width="2"/>`;
        yoqa = `<path d="M76 154 Q100 178 124 154" stroke="${CHIZIQ}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M76 154 Q100 178 124 154" stroke="${soya(kr, 0.16)}" stroke-width="6" fill="none" stroke-linecap="round"/>` +
          `<path d="M90 166 L88 190 M110 166 L112 190" stroke="${CHIZIQ}" stroke-width="5.4" stroke-linecap="round"/><path d="M90 166 L88 190 M110 166 L112 190" stroke="${oq}" stroke-width="3" stroke-linecap="round"/>` +
          `<circle cx="88" cy="192" r="2.6" fill="${CHIZIQ}"/><circle cx="112" cy="192" r="2.6" fill="${CHIZIQ}"/>`;
        qollar += manjet(soya(kr, 0.2));
        break;
      }
      case "kapyushonka": {
        const ich = kr === "#f4f4f5" ? "#9ca3af" : "#f4f4f5";
        qollar = qolKr();
        if (kapDown) orqa = kapyushonPast(c, kr);
        ust = korpus(tepa) +
          `<path d="M86 153 L114 153 L118 ${tepa} L82 ${tepa}Z" fill="${ich}"/>` + kol(c, "M86 153 L114 153 L118 " + tepa + " L82 " + tepa + "Z", ".7") +
          `<path d="M86 153 L82 ${tepa} M114 153 L118 ${tepa}" stroke="${CHIZIQ}" stroke-width="3" stroke-linecap="round"/>` +
          `<path d="M86 156 L82.5 ${tepa - 2} M114 156 L117.5 ${tepa - 2}" stroke="#d1d5db" stroke-width="2" stroke-dasharray="1.6 2.6"/>` +
          `<path d="M64 204 L72 220 M136 204 L128 220" stroke="${CHIZIQ}" stroke-width="2.4" stroke-linecap="round"/>` +
          `<rect x="54" y="${tepa - 6}" width="28" height="6" fill="${soya(kr, 0.2)}" opacity=".85"/><rect x="118" y="${tepa - 6}" width="28" height="6" fill="${soya(kr, 0.2)}" opacity=".85"/>` +
          `<path d="M90 168 Q100 176 110 168" stroke="${soya(ich, 0.25)}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0"/>`;
        yoqa = `<path d="M90 153 Q100 165 110 153" stroke="${CHIZIQ}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M90 153 Q100 165 110 153" stroke="${soya(ich, 0.1)}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
          `<path d="M80 158 Q76 164 74 170 M120 158 Q124 164 126 170" stroke="${soya(kr, 0.3)}" stroke-width="5" fill="none" stroke-linecap="round" opacity="0"/>` +
          `<path d="M80 160 L78 184 M120 160 L122 184" stroke="${CHIZIQ}" stroke-width="5.4" stroke-linecap="round"/><path d="M80 160 L78 184 M120 160 L122 184" stroke="${oq}" stroke-width="3" stroke-linecap="round"/>` +
          `<circle cx="78" cy="186" r="2.6" fill="${CHIZIQ}"/><circle cx="122" cy="186" r="2.6" fill="${CHIZIQ}"/>`;
        qollar += manjet(soya(kr, 0.2));
        break;
      }
      case "koylak": {
        qollar = qolKr() + manjet(oq, 14, 1);
        ust = korpus(tepa) +
          `<path d="M100 172 L100 ${tepa}" stroke="${qoraroq}" stroke-width="2"/>` +
          `<rect x="68" y="190" width="18" height="16" rx="2" fill="${soya(kr, 0.08)}" ${s(2)}/><path d="M68 195 L86 195" stroke="${CHIZIQ}" stroke-width="1.4"/>` +
          `<circle cx="100" cy="186" r="2.5" fill="${oq}"/><circle cx="100" cy="202" r="2.5" fill="${oq}"/><circle cx="100" cy="218" r="2.5" fill="${oq}"/>`;
        yoqa = `<path d="M82 150 L100 172 L90 178 L76 158Z M118 150 L100 172 L110 178 L124 158Z" fill="${oq}" ${s(2.5)}/>` +
          kol(c, "M82 150 L100 172 L90 178 L76 158Z", ".5");
        break;
      }
      case "sport": {
        qollar = qolKr() + `<path d="M56 172 L42 214 M144 172 L158 214" stroke="${oq}" stroke-width="3" stroke-linecap="round"/>` + manjet(soya(kr, 0.25));
        ust = korpus(tepa) +
          `<path d="M100 156 L100 ${tepa}" stroke="${oq}" stroke-width="3"/><path d="M58 ${tepa - 6} L142 ${tepa - 6}" stroke="${oq}" stroke-width="3" opacity=".85"/>` +
          `<path d="M64 176 L62 ${tepa - 6} M136 176 L138 ${tepa - 6}" stroke="${oq}" stroke-width="3" stroke-linecap="round" opacity=".8"/>`;
        yoqa = `<path d="M82 154 Q100 164 118 154" stroke="${CHIZIQ}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M82 154 Q100 164 118 154" stroke="${oq}" stroke-width="5" fill="none" stroke-linecap="round"/>` +
          `<rect x="97" y="160" width="6" height="9" rx="2" fill="#d1d5db" ${s(1.6)}/>`;
        break;
      }
      case "pijama": {
        qollar = qolKr() + manjet(soya(kr, -0.5), 14);
        let nuqta = "";
        for (const [x, y] of [[72, 178], [92, 194], [116, 178], [128, 204], [78, 214], [106, 218], [118, 194], [64, 198]]) nuqta += `<circle cx="${x}" cy="${y}" r="4" fill="${soya(kr, -0.5)}"/>`;
        ust = korpus(tepa) + nuqta + `<path d="M56 ${tepa - 1} L144 ${tepa - 1}" stroke="${soya(kr, -0.5)}" stroke-width="3"/>`;
        yoqa = `<path d="M82 153 Q100 172 118 153" stroke="${CHIZIQ}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M82 153 Q100 172 118 153" stroke="${soya(kr, -0.5)}" stroke-width="6" fill="none" stroke-linecap="round"/>` +
          `<circle cx="100" cy="186" r="2.6" fill="${oq}" ${s(1.4)}/><circle cx="100" cy="204" r="2.6" fill="${oq}" ${s(1.4)}/>`;
        break;
      }
      case "chopon": {
        // Chopon: uzun, chiziqli (atlasga o'xshash), belbog' bilan.
        // clipPath id'si HAR chizishda yangi — yuqoridagi `hisob` sababi.
        const cid = c.u + "chp";
        tepa = 254;
        qollar = qolKr();
        let chiziq = "";
        for (let x = 62; x <= 138; x += 12) chiziq += `<path d="M${x} 158 L${x} 252" stroke="${x % 24 === 2 ? "#ffd166" : soya(kr, 0.3)}" stroke-width="4" opacity=".85"/>`;
        const yo = "M52 254 L56 182 Q58 156 100 152 Q142 156 144 182 L148 254 Z";
        ust = shakl(c, yo, kr, 3, ".9") +
          `<clipPath id="${cid}"><path d="${yo}"/></clipPath><g clip-path="url(#${cid})">${chiziq}</g>` + kol(c, yo, ".9") +
          `<path d="${yo}" fill="none" ${s()}/>` +
          `<path d="M86 154 L100 200 L114 154" stroke="${CHIZIQ}" stroke-width="3" fill="none"/>
           <rect x="54" y="206" width="92" height="12" rx="4" fill="#c0392b" ${s(2.5)}/>
           <path d="M96 218 L90 238 M104 218 L110 238" stroke="#c0392b" stroke-width="5" stroke-linecap="round"/>`;
        yoqa = `<path d="M84 153 L100 196 L116 153" stroke="${CHIZIQ}" stroke-width="3" fill="none"/>`;
        break;
      }
      case "jinsi": {
        const ip = soya(kr, -0.4);
        const tik = (d) => `<path d="${d}" stroke="${ip}" stroke-width="1.3" stroke-dasharray="3 2.4" fill="none" opacity=".9"/>`;
        qollar = qolKr() + manjet(soya(kr, 0.2)) + `<path d="M60 176 L50 206 M140 176 L150 206" stroke="${ip}" stroke-width="1.3" stroke-dasharray="3 2.4" opacity=".8"/>`;
        ust = korpus(tepa) + `<path d="M88 153 L100 178 L112 153Z" fill="#fff" ${s(2)}/>` +
          tik("M72 174 L68 " + (tepa - 10) + " M128 174 L132 " + (tepa - 10)) +
          `<rect x="54" y="${tepa - 10}" width="92" height="10" fill="${soya(kr, 0.18)}" opacity=".8"/>` + tik(`M56 ${tepa - 10} L144 ${tepa - 10}`) +
          `<path d="M100 178 L100 ${tepa}" stroke="${CHIZIQ}" stroke-width="2" opacity=".7"/>` +
          `<path d="M68 184 L88 184 L88 196 L78 200 L68 196Z M112 184 L132 184 L132 196 L122 200 L112 196Z" fill="${soya(kr, 0.1)}" ${s(2)}/>` +
          `<circle cx="78" cy="190" r="2" fill="#ffd166" ${s(1)}/><circle cx="122" cy="190" r="2" fill="#ffd166" ${s(1)}/>` +
          `<circle cx="100" cy="190" r="2.6" fill="#ffd166" ${s(1.2)}/><circle cx="100" cy="204" r="2.6" fill="#ffd166" ${s(1.2)}/><circle cx="100" cy="218" r="2.6" fill="#ffd166" ${s(1.2)}/>`;
        yoqa = `<path d="M82 150 L100 178 L88 182 L74 160Z M118 150 L100 178 L112 182 L126 160Z" fill="${kr}" ${s(2.5)}/>` +
          kol(c, "M82 150 L100 178 L88 182 L74 160Z", ".6") + tik("M80 154 L98 177 M120 154 L102 177");
        break;
      }
      case "kurtka": {
        // Puxovik: yostiqchali (puffy) gorizontal segmentlar, yuqori yoqa.
        qollar = qolChiz(62, 46, kr, 19) + qolChiz(138, 154, kr, 19) +
          `<path d="M52 186 L72 190 M48 200 L68 205 M148 186 L128 190 M152 200 L132 205" stroke="${CHIZIQ}" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>` +
          manjet(soya(kr, 0.28), 16);
        let bo = "";
        for (const [y1, y2] of [[210, tepa + 1], [192, 213], [174, 195], [154, 177]]) {
          const d = `M52 ${y1 + 6} Q52 ${y1} 58 ${y1} L142 ${y1} Q148 ${y1} 148 ${y1 + 6} L148 ${y2 - 5} Q148 ${y2} 142 ${y2} L58 ${y2} Q52 ${y2} 52 ${y2 - 5}Z`;
          bo += `<path d="${d}" fill="${kr}" ${s(2.8)}/>${kolV(c, d, ".9")}${kol(c, d, ".5")}`;
        }
        ust = bo + `<path d="M100 160 L100 ${tepa}" stroke="${CHIZIQ}" stroke-width="2.4"/><rect x="97" y="176" width="6" height="10" rx="2" fill="#d1d5db" ${s(1.6)}/>`;
        yoqa = `<ellipse cx="100" cy="153" rx="33" ry="12" fill="${kr}" ${s(2.8)}/>${kol(c, "M67 153 a33 12 0 1 0 66 0 a33 12 0 1 0 -66 0Z", ".8")}` +
          `<path d="M72 158 Q100 170 128 158" stroke="${CHIZIQ}" stroke-width="2" fill="none" opacity=".6"/>`;
        break;
      }
      case "svitr": {
        const aks = qarshi(kr, ["#ef4444", "#22c55e", "#facc15"]);
        const cid = c.u + "sv";
        const yo = korpusYo(tepa);
        qollar = qolKr() + `<path d="M58 178 L54 190" stroke="#fff" stroke-width="12" stroke-linecap="butt" opacity=".9"/><path d="M142 178 L146 190" stroke="#fff" stroke-width="12" stroke-linecap="butt" opacity=".9"/>` + manjet(soya(kr, 0.25), 15);
        let zz1 = "M52 188", zz2 = "M52 218";
        for (let x = 52; x <= 148; x += 8) { zz1 += ` L${x + 4} 182 L${x + 8} 188`; zz2 += ` L${x + 4} 212 L${x + 8} 218`; }
        ust = korpus(tepa) + `<clipPath id="${cid}"><path d="${yo}"/></clipPath><g clip-path="url(#${cid})">` +
          `<rect x="50" y="178" width="100" height="14" fill="#fff" opacity=".92"/><path d="${zz1}" stroke="${aks}" stroke-width="3" fill="none"/>` +
          `<rect x="50" y="208" width="100" height="14" fill="#fff" opacity=".92"/><path d="${zz2}" stroke="${aks}" stroke-width="3" fill="none"/>` +
          `${qorParcha(72, 200, 6.5, "#fff", 2)}${qorParcha(100, 200, 6.5, "#fff", 2)}${qorParcha(128, 200, 6.5, "#fff", 2)}` +
          `<circle cx="86" cy="200" r="1.6" fill="${aks}"/><circle cx="114" cy="200" r="1.6" fill="${aks}"/>` +
          `<path d="M54 ${tepa - 4} L146 ${tepa - 4}" stroke="${CHIZIQ}" stroke-width="1.4" stroke-dasharray="1.4 3" opacity=".7"/></g>` +
          kol(c, yo, ".6") + `<path d="${yo}" fill="none" ${s()}/>`;
        yoqa = `<path d="M78 152 Q100 172 122 152" stroke="${CHIZIQ}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M78 152 Q100 172 122 152" stroke="${soya(kr, -0.1)}" stroke-width="7" fill="none" stroke-linecap="round"/>` +
          `<path d="M84 154 Q100 170 116 154" stroke="${soya(kr, 0.3)}" stroke-width="1.8" fill="none" stroke-dasharray="1.6 2.6"/>`;
        break;
      }
      case "kostyum": {
        const galstuk = qarshi(kr, ["#c1121f", "#1d4ed8", "#facc15"]);
        qollar = qolKr() + `<path d="M47 212 L45 220" stroke="#fff" stroke-width="12" opacity=".95"/><path d="M153 212 L155 220" stroke="#fff" stroke-width="12" opacity=".95"/>`;
        ust = korpus(tepa) + `<path d="M88 153 L100 200 L112 153Z" fill="#fff"/>` +
          `<path d="M79 156 L90 152 L100 200 L88 212 L74 180Z M121 156 L110 152 L100 200 L112 212 L126 180Z" fill="${soya(kr, 0.14)}" ${s(2.4)}/>` +
          `<path d="M96 156 L104 156 L106 166 L100 168 L94 166Z" fill="${galstuk}" ${s(1.8)}/><path d="M95 168 L105 168 L108 200 L100 208 L92 200Z" fill="${galstuk}" ${s(1.8)}/>` +
          `<path d="M97 176 L103 184 M96 186 L103 194" stroke="#fff" stroke-width="1.6" opacity=".5"/>` +
          `<path d="M68 192 L78 190 L78 196 L68 198Z" fill="#fff" ${s(1.4)}/>` +
          `<circle cx="100" cy="216" r="2.6" fill="${CHIZIQ}"/><path d="M100 200 L100 ${tepa}" stroke="${CHIZIQ}" stroke-width="1.6" opacity=".6"/>`;
        yoqa = `<path d="M84 152 L100 166 L116 152 L112 148 L100 154 L88 148Z" fill="#fff" ${s(2.2)}/>`;
        break;
      }
      case "palto": {
        tepa = 246;
        const yo = "M50 246 L56 182 Q58 156 100 152 Q142 156 144 182 L150 246 Z";
        qollar = qolKr(17) + manjet(soya(kr, 0.28), 16);
        ust = shakl(c, yo, kr, 3, ".9") +
          `<path d="M100 170 L100 246" stroke="${CHIZIQ}" stroke-width="2.2"/><path d="M100 170 L118 170 L118 246" stroke="${CHIZIQ}" stroke-width="2" fill="none" opacity=".5"/>` +
          `<circle cx="88" cy="196" r="3" fill="${soya(kr, 0.45)}" ${s(1.4)}/><circle cx="112" cy="196" r="3" fill="${soya(kr, 0.45)}" ${s(1.4)}/><circle cx="88" cy="218" r="3" fill="${soya(kr, 0.45)}" ${s(1.4)}/><circle cx="112" cy="218" r="3" fill="${soya(kr, 0.45)}" ${s(1.4)}/>` +
          `<path d="M60 214 L72 224 M140 214 L128 224" stroke="${CHIZIQ}" stroke-width="2.2" stroke-linecap="round"/>` + `<path d="M56 242 L144 242" stroke="${CHIZIQ}" stroke-width="1.6" opacity=".4"/>`;
        yoqa = `<path d="M76 150 L100 200 L84 198 L70 168Z M124 150 L100 200 L116 198 L130 168Z" fill="${soya(kr, 0.12)}" ${s(2.6)}/>` + kol(c, "M76 150 L100 200 L84 198 L70 168Z", ".6") +
          `<path d="M84 150 L100 166 L116 150" fill="#e5e7eb" ${s(2.2)}/>`;
        break;
      }
      default:
        qollar = qolKr();
        ust = korpus(tepa);
    }
    return { orqa, qollar, ust, yoqa, tepa };
  }

  /* ---------------- shim va oyoq kiyim ---------------- */
  function oyoqlar(c, tepa) {
    const id = c.k.shim;
    const rangi = { kok_jinsi: "#40629b", qora: "#2b2b33", kulrang: "#8b8f9b", xaki: "#8c8458", sport: "#1f2937", shorti: "#6f94cf", yirtiq: "#4a6aa0" }[id] || "#40629b";
    const uz = "M67 222 L97 222 L97 250 L67 250Z";
    const bir = (m) => {
      let d = `<rect x="67" y="220" width="30" height="31" rx="7" fill="${rangi}" ${s()}/>` + kol(c, uz, ".9", m);
      const tik = `stroke="${soya(rangi, -0.35)}" stroke-width="1.3" stroke-dasharray="3 2.4" fill="none"`;
      switch (id) {
        case "kok_jinsi":
        case "yirtiq":
          d += `<path d="M71 228 L71 246" ${tik} opacity=".9"/><path d="M68 246 L96 246" ${tik} opacity=".9"/>`;
          if (id === "yirtiq" && !m) d += `<path d="M72 236 Q80 232 90 237 L89 243 Q80 246 73 242Z" fill="${c.teri}" ${s(1.8)}/><path d="M74 233 l1 -4 M80 232 l0 -4 M86 234 l1 -4" stroke="${soya(rangi, -0.4)}" stroke-width="1.4" stroke-linecap="round"/>`;
          break;
        case "xaki":
          d += `<rect x="69" y="231" width="11" height="10" rx="2" fill="${soya(rangi, 0.1)}" ${s(1.8)}/><path d="M69 235 L80 235" stroke="${CHIZIQ}" stroke-width="1.2"/>`;
          break;
        case "sport":
          d += `<path d="M70 224 L70 246" stroke="#fff" stroke-width="3"/><rect x="67" y="244" width="30" height="6" rx="2" fill="${soya(rangi, 0.25)}" ${s(2)}/>`;
          break;
        case "shorti":
          d = `<rect x="73" y="230" width="18" height="21" rx="5" fill="${c.teri}" ${s(2.6)}/>` + kol(c, "M73 230 L91 230 L91 251 L73 251Z", ".8", m) +
            `<rect x="65" y="220" width="34" height="16" rx="6" fill="${rangi}" ${s()}/>` + kol(c, "M65 220 L99 220 L99 236 L65 236Z", ".9", m) +
            `<path d="M66 232 L98 232" stroke="${soya(rangi, 0.25)}" stroke-width="2.4"/>`;
          break;
        default:
          d += `<path d="M71 228 L71 246" stroke="${soya(rangi, -0.25)}" stroke-width="1.4" opacity=".6"/>`;
      }
      return d;
    };
    return bir(false) + `<g transform="translate(200 0) scale(-1 1)">${bir(true)}</g>`;
  }

  function poyabzal(c) {
    const id = c.k.oyoq;
    const bir = (m) => {
      switch (id) {
        case "oq_krossovka":
        case "krossovka": {
          const ust = id === "krossovka" ? "#2b3a67" : "#f6f6f8";
          const aks = id === "krossovka" ? "#ef4444" : "#9ca3af";
          return `<path d="M58 258 Q54 246 70 245 L88 243 Q99 244 99 256 L99 259 L58 259Z" fill="${ust}" ${s()}/>` + kol(c, "M58 258 Q54 246 70 245 L88 243 Q99 244 99 256 L99 259 L58 259Z", ".8", m) +
            `<path d="M56 258 L100 258 L100 262 Q100 264 97 264 L60 264 Q55 264 56 260Z" fill="#fff" ${s(2.6)}/>` +
            `<path d="M79 246 L88 252 M82 244 L91 250" stroke="${aks}" stroke-width="2.4" stroke-linecap="round"/><path d="M60 252 Q66 249 74 250" stroke="${aks}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
        }
        case "qora_tufli":
          return `<path d="M58 258 Q54 247 70 246 L88 244 Q99 246 99 256 L99 259 L58 259Z" fill="#17151c" ${s()}/>` +
            `<path d="M56 258 L100 258 L100 262 Q100 264 97 264 L60 264 Q55 264 56 260Z" fill="#4a3426" ${s(2.6)}/>` +
            `<path d="M62 251 Q70 248 80 249" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".5"/>`;
        case "shippak":
          // Uy shippagi: yumshoq, ochiq old qismi + oq paypoq.
          return `<path d="M72 244 L92 244 L92 256 L72 256Z" fill="#fff" ${s(2.4)}/>` +
            `<path d="M58 259 Q54 250 66 250 L82 248 Q99 248 99 258 L99 260 L58 260Z" fill="#e9a23b" ${s()}/>` + kol(c, "M58 259 Q54 250 66 250 L82 248 Q99 248 99 258 L99 260 L58 260Z", ".7", m) +
            `<path d="M56 260 L100 260 L100 263 Q100 264 97 264 L60 264 Q55 264 56 262Z" fill="#a8641a" ${s(2.4)}/>` +
            `<path d="M62 254 q3 -3 6 0 M70 252 q3 -3 6 0" stroke="#fff3c9" stroke-width="2" fill="none" stroke-linecap="round"/>`;
        case "etik":
          return `<path d="M66 232 L97 232 L97 258 L58 258 Q55 250 66 247Z" fill="#7a4a21" ${s()}/>` + kol(c, "M66 232 L97 232 L97 258 L58 258 Q55 250 66 247Z", ".8", m) +
            `<rect x="64" y="230" width="34" height="7" rx="2" fill="#9a6230" ${s(2.2)}/>` +
            `<path d="M80 240 L90 240 M80 245 L90 245 M80 250 L90 250" stroke="#f4d9a8" stroke-width="2.2" stroke-linecap="round"/>` +
            `<path d="M56 258 L100 258 L100 262 Q100 264 97 264 L60 264 Q55 264 56 260Z" fill="#2f2118" ${s(2.6)}/>`;
        default:
          return "";
      }
    };
    return bir(false) + `<g transform="translate(200 0) scale(-1 1)">${bir(true)}</g>`;
  }

  /* ---------------- aksessuar (yoqa qatlami) va ryukzak ---------------- */
  function aksessuarOrqa(c) {
    if (c.k.aksessuar !== "ryukzak") return "";
    const r = qarshi(c.kr, ["#f97316", "#0ea5e9", "#a3e635", "#e11d48"]);
    return `<path d="M42 160 Q42 146 66 146 L134 146 Q158 146 158 160 L160 222 Q160 236 146 236 L54 236 Q40 236 40 222Z" fill="${r}" ${s()}/>${kol(c, "M42 160 Q42 146 66 146 L134 146 Q158 146 158 160 L160 222 Q160 236 146 236 L54 236 Q40 236 40 222Z", ".9")}` +
      `<path d="M52 150 Q100 134 148 150" stroke="${CHIZIQ}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  }

  function aksessuarOld(c) {
    const id = c.k.aksessuar;
    switch (id) {
      case "zanjir":
        return `<path d="M82 148 Q100 186 118 148" stroke="${CHIZIQ}" stroke-width="5.6" fill="none" stroke-linecap="round"/>
                <path d="M82 148 Q100 186 118 148" stroke="#ffd43b" stroke-width="3.2" fill="none" stroke-dasharray="4 2" stroke-linecap="round"/>
                <circle cx="100" cy="180" r="7" fill="#ffd43b" ${s(2.2)}/><path d="${yulduzYo(100, 180, 4, 1.8)}" fill="#fff3a6"/>`;
      case "sharf": {
        const a = qarshi(c.kr, ["#d62828", "#2a9d8f", "#f4f4f5"]);
        const b = a === "#f4f4f5" ? "#d62828" : "#f4f4f5";
        return `<path d="M104 164 L124 204 L106 210 L96 172Z" fill="${a}" ${s(2.6)}/>${kol(c, "M104 164 L124 204 L106 210 L96 172Z", ".8")}
                <path d="M104 178 L120 175 M110 190 L123 187" stroke="${b}" stroke-width="3"/>
                <path d="M108 210 L106 218 M113 208 L112 216 M118 207 L118 215 M123 205 L124 213" stroke="${a}" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M68 150 Q100 176 132 150 L134 166 Q100 192 66 166Z" fill="${a}" ${s(2.8)}/>${kol(c, "M68 150 Q100 176 132 150 L134 166 Q100 192 66 166Z", ".8")}
                <path d="M78 160 L76 176 M96 168 L96 184 M116 166 L118 182" stroke="${b}" stroke-width="3.4" stroke-linecap="round"/>`;
      }
      case "babochka": {
        const a = qarshi(c.kr, ["#c1121f", "#1d4ed8", "#facc15"]);
        return `<path d="M100 162 L80 152 L80 172Z M100 162 L120 152 L120 172Z" fill="${a}" ${s(2.4)}/>${kol(c, "M100 162 L80 152 L80 172Z", ".6")}
                <rect x="94" y="155" width="12" height="14" rx="3" fill="${soya(a, 0.15)}" ${s(2.2)}/>`;
      }
      case "ryukzak": {
        const r = qarshi(c.kr, ["#f97316", "#0ea5e9", "#a3e635", "#e11d48"]);
        const str = (m) => `<path d="M76 150 Q70 176 66 214" stroke="${CHIZIQ}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M76 150 Q70 176 66 214" stroke="${soya(r, 0.1)}" stroke-width="7.4" fill="none" stroke-linecap="round"/><path d="M73 160 Q69 180 66 205" stroke="#fff" stroke-width="1.6" fill="none" stroke-dasharray="3 3" opacity=".6"/>`;
        return str(false) + `<g transform="translate(200 0) scale(-1 1)">${str(true)}</g>` +
          `<path d="M70 186 L130 186" stroke="${CHIZIQ}" stroke-width="6" stroke-linecap="round"/><path d="M70 186 L130 186" stroke="${soya(r, 0.1)}" stroke-width="3" stroke-linecap="round"/><rect x="95" y="182" width="10" height="8" rx="2" fill="#d1d5db" ${s(1.6)}/>`;
      }
      case "soat":
        return `<path d="M38 198 L62 205" stroke="${CHIZIQ}" stroke-width="10" stroke-linecap="round"/><path d="M38 198 L62 205" stroke="#3a3a46" stroke-width="6" stroke-linecap="round"/>
                <circle cx="50" cy="201.5" r="8.4" fill="#e5e7eb" ${s(2.2)}/><circle cx="50" cy="201.5" r="5.8" fill="#0f172a"/><path d="M50 201.5 L50 197.5 M50 201.5 L53 202.8" stroke="#7dd3fc" stroke-width="1.5" stroke-linecap="round"/>`;
      case "quloqchin_boyin": {
        const q = qarshi(c.kr, ["#ef4444", "#22d3ee", "#facc15", "#f4f4f5"]);
        const bir = () => `<path d="M82 150 Q74 154 72 164" stroke="${CHIZIQ}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M82 150 Q74 154 72 164" stroke="#3a3a46" stroke-width="4.4" fill="none" stroke-linecap="round"/>
          <ellipse cx="72" cy="172" rx="9" ry="12" fill="#2b2b36" ${s(2.6)}/><ellipse cx="72" cy="172" rx="5" ry="8" fill="${q}" ${s(1.6)}/>`;
        return bir() + `<g transform="translate(200 0) scale(-1 1)">${bir()}</g>`;
      }
      case "medal":
        return `<path d="M88 150 L100 176 L112 150" stroke="${CHIZIQ}" stroke-width="7" fill="none" stroke-linejoin="round"/><path d="M88 150 L100 176 L112 150" stroke="#e11d48" stroke-width="3.6" fill="none" stroke-linejoin="round"/>
                <circle cx="100" cy="184" r="10" fill="#ffd43b" ${s(2.4)}/><path d="${yulduzYo(100, 184, 6, 2.6)}" fill="#f59e0b" stroke="${CHIZIQ}" stroke-width="1" stroke-linejoin="round"/>`;
      default:
        return "";
    }
  }

  /* ======================================================================
   * QO'LDAGI NARSA (o'ng qo'l, 155;224). `musht` — narsa ustidan qo'l: ushlab turgandek.
   * ====================================================================== */
  function musht(c, x, y) {
    return `<circle cx="${x}" cy="${y}" r="9.6" fill="${c.teri}" ${s()}/>${kol(c, `M${x - 9.6} ${y} a9.6 9.6 0 1 0 19.2 0 a9.6 9.6 0 1 0 -19.2 0Z`, ".8")}<path d="M${x - 4} ${y - 2} Q${x} ${y - 5} ${x + 4} ${y - 2}" stroke="${c.teriQora}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  }

  function qoldagi(c) {
    switch (c.k.qol) {
      case "telefon":
        return `<rect x="146" y="198" width="20" height="34" rx="4" fill="#22222b" ${s(2.5)}/><rect x="149" y="202" width="14" height="24" rx="2" fill="#7dd3fc"/><path d="M151 205 L158 205" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>` + musht(c, 156, 230);
      case "piyola":
        return `<path d="M140 210 L170 210 Q168 230 155 230 Q142 230 140 210Z" fill="#fff" ${s(2.5)}/>
                <path d="M141 215 L169 215" stroke="#2563eb" stroke-width="3"/>
                <path d="M150 204 q3 -6 0 -10 M160 204 q3 -6 0 -10" stroke="#cbd5e1" stroke-width="2" fill="none" stroke-linecap="round"/>` + musht(c, 155, 230);
      case "kitob":
        return `<rect x="138" y="202" width="34" height="26" rx="3" fill="#e63946" ${s(2.5)}/>
                <path d="M155 202 L155 228" stroke="${CHIZIQ}" stroke-width="2"/>
                <path d="M141 208 L152 208 M141 214 L152 214" stroke="#fff" stroke-width="2"/>` + musht(c, 150, 230);
      case "gantel":
        return `<rect x="136" y="220" width="38" height="7" rx="3" fill="#9ca3af" ${s(2)}/>
                <rect x="132" y="210" width="10" height="27" rx="3" fill="#374151" ${s(2.5)}/>
                <rect x="168" y="210" width="10" height="27" rx="3" fill="#374151" ${s(2.5)}/>` + musht(c, 155, 224);
      case "supurgi":
        return `<path d="M164 130 L152 236" stroke="#a16207" stroke-width="6" stroke-linecap="round"/>
                <path d="M138 236 L166 236 L172 258 L132 258Z" fill="#facc15" ${s(2.5)}/>
                <path d="M140 244 L170 244" stroke="#c2410c" stroke-width="3"/>` + musht(c, 155, 218);
      case "noutbuk":
        return `<g transform="rotate(-10 160 222)"><rect x="134" y="204" width="52" height="34" rx="4" fill="#cdd3dc" ${s(2.6)}/>${kol(c, "M134 204 h52 v34 h-52Z", ".8")}
                <rect x="134" y="234" width="52" height="4" fill="#9aa3b2" ${s(2)}/><circle cx="160" cy="220" r="5" fill="#fff" opacity=".85"/><path d="M158 214 q2 -3 5 -2" stroke="#fff" stroke-width="2" fill="none" opacity=".85" stroke-linecap="round"/></g>` + musht(c, 148, 236);
      case "gitara":
        return `<path d="M154 224 L158 220 L180 148 L174 146Z" fill="#6b3d1a" ${s(2.4)}/>
                <path d="M172 148 L183 141 L188 152 L177 158Z" fill="#3b2412" ${s(2.4)}/><circle cx="181" cy="146" r="1.6" fill="#ffd43b"/><circle cx="184" cy="151" r="1.6" fill="#ffd43b"/>
                <path d="M132 238 Q130 222 144 220 Q150 218 156 220 Q170 222 168 238 Q176 250 160 258 Q150 262 140 258 Q124 250 132 238Z" fill="#d9903e" ${s(2.8)}/>${kol(c, "M132 238 Q130 222 144 220 Q150 218 156 220 Q170 222 168 238 Q176 250 160 258 Q150 262 140 258 Q124 250 132 238Z", ".9")}
                <circle cx="150" cy="238" r="7" fill="#2a1a10" ${s(2)}/><rect x="143" y="250" width="14" height="3.4" rx="1.4" fill="#3b2412"/>
                <path d="M156 224 L178 150" stroke="#f1e4c8" stroke-width="1.2" opacity=".8"/>` + musht(c, 156, 224);
      case "top": {
        const cid = c.u + "tp";
        return `<circle cx="164" cy="236" r="18" fill="#fff" ${s(2.8)}/><clipPath id="${cid}"><circle cx="164" cy="236" r="18"/></clipPath>
                <g clip-path="url(#${cid})"><path d="M164 229 L171 234 L168 242 L160 242 L157 234Z" fill="${CHIZIQ}"/>
                <path d="M164 229 L164 220 M171 234 L180 231 M168 242 L174 250 M160 242 L154 250 M157 234 L148 231" stroke="${CHIZIQ}" stroke-width="2.4"/>
                <path d="M164 220 L172 218 L176 224 L170 228Z M148 231 L146 224 L152 220 L156 226Z M174 250 L182 246 L184 240 L180 238Z M154 250 L146 246 L146 240 L150 242Z" fill="${CHIZIQ}"/></g>${kol(c, "M146 236 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0Z", ".9")}` + musht(c, 150, 226);
      }
      case "non": {
        let nuq = "";
        for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; nuq += `<circle cx="${f2(162 + 9 * Math.cos(a))}" cy="${f2(226 + 9 * Math.sin(a))}" r="1.3" fill="#a85a1c"/>`; }
        let un = "";
        for (const [x, y] of [[148, 214], [176, 214], [150, 240], [176, 238], [162, 207], [162, 246], [143, 227], [181, 226]]) un += `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="1" fill="#fff3c9"/>`;
        return `<circle cx="162" cy="226" r="23" fill="#e0a24b" ${s(2.8)}/><circle cx="162" cy="226" r="16" fill="#efbd6a" stroke="#c4782a" stroke-width="2"/>${kol(c, "M139 226 a23 23 0 1 0 46 0 a23 23 0 1 0 -46 0Z", ".8")}
                <circle cx="162" cy="226" r="8" fill="#e8ad55" stroke="#c4782a" stroke-width="1.6"/>${nuq}${un}
                <path d="M162 214 q4 -6 0 -10 M170 212 q4 -6 0 -10" stroke="#cbd5e1" stroke-width="2" fill="none" stroke-linecap="round" opacity="0"/>` + musht(c, 150, 242);
      }
      case "choynak":
        return `<path d="M124 218 Q112 212 108 200 L114 198 Q120 208 130 212Z" fill="#fff" ${s(2.4)}/>
                <path d="M154 212 Q170 214 168 226 Q166 234 156 232" stroke="${CHIZIQ}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M154 212 Q170 214 168 226 Q166 234 156 232" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/>
                <ellipse cx="140" cy="222" rx="18" ry="14" fill="#fff" ${s(2.8)}/>${kol(c, "M122 222 a18 14 0 1 0 36 0 a18 14 0 1 0 -36 0Z", ".8")}
                <path d="M123 220 Q140 226 157 220" stroke="#2563eb" stroke-width="3" fill="none"/>
                <path d="M132 214 q3 -4 6 0 q3 -4 6 0 M134 230 q3 -3 6 0 q3 -3 6 0" stroke="#2563eb" stroke-width="1.8" fill="none" stroke-linecap="round"/>
                <ellipse cx="140" cy="208" rx="9" ry="4" fill="#fff" ${s(2.2)}/><circle cx="140" cy="203" r="3" fill="#2563eb" ${s(1.6)}/>
                <path d="M110 194 q3 -6 0 -10 M118 192 q3 -6 0 -10" stroke="#cbd5e1" stroke-width="2" fill="none" stroke-linecap="round"/>` + musht(c, 162, 224);
      case "sovga":
        return `<rect x="138" y="212" width="36" height="28" rx="3" fill="#16a34a" ${s(2.6)}/>${kol(c, "M138 212 h36 v28 h-36Z", ".8")}
                <rect x="152" y="212" width="8" height="28" fill="#dc2626"/><rect x="138" y="223" width="36" height="7" fill="#dc2626"/>
                <path d="M138 212 L174 212 L174 240 L138 240Z" fill="none" ${s(2.6)}/>
                <path d="M156 212 Q144 198 148 206 Q146 212 156 212 Q166 212 164 206 Q168 198 156 212Z" fill="#dc2626" ${s(2.2)}/>
                <path d="${yulduzYo(166, 232, 3.4, 1.5)}" fill="#fff3a6"/>` + musht(c, 146, 238);
      case "qahva":
        return `<path d="M144 206 L168 206 L164 238 L148 238Z" fill="#fff" ${s(2.6)}/>
                <path d="M145.6 217 L166.4 217 L165.2 229 L146.8 229Z" fill="#8a5a32" ${s(1.8)}/>
                <path d="M141 200 L171 200 L169 207 L143 207Z" fill="#3a2b22" ${s(2.4)}/>
                <path d="M155.5 224 q-3 -3 0 -4 q3 -1 0 4Z" fill="#fff" opacity=".9"/>
                <path d="M150 194 q3 -6 0 -10 M160 194 q3 -6 0 -10" stroke="#cbd5e1" stroke-width="2" fill="none" stroke-linecap="round"/>` + musht(c, 156, 224);
      case "shashlik": {
        const cl = [[".55", "#a8452a"], [".67", "#4ea04a"], [".79", "#a8452a"], [".91", "#e9d8f5"]].map(([t, rg]) => {
          const x = f2(140 + 40 * t), y = f2(254 - 78 * t);
          return `<rect x="${x - 7}" y="${y - 6}" width="14" height="12" rx="4" fill="${rg}" ${s(2.2)} transform="rotate(26 ${x} ${y})"/>`;
        }).join("");
        return `<path d="M138 258 L182 172" stroke="${CHIZIQ}" stroke-width="5" stroke-linecap="round"/><path d="M138 258 L182 172" stroke="#d4a264" stroke-width="2.6" stroke-linecap="round"/>${cl}
                <path d="M158 196 q3 -5 0 -9 M168 190 q3 -5 0 -9" stroke="#cbd5e1" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>` + musht(c, 155, 226);
      }
      default:
        return "";
    }
  }

  /* ======================================================================
   * YIG'ISH
   * ====================================================================== */
  /**
   * @param k korinish (katalog id'lari)
   * @param opt { bosh: true } — faqat bosh (tablo va kartochkalar uchun)
   */
  function svg(k, opt) {
    opt = opt || {};
    k = Object.assign({ ogiz: "tabassum", qosh: "oddiy", yuz_belgi: "yoq", shim: "kok_jinsi", oyoq: "krossovka", aksessuar: "yoq" }, k);
    const u = "pj" + ++hisob;
    const teri = rang("teri", k.teri, "#e8b48f");
    const soch = rang("soch_rang", k.soch_rang, "#1f1a17");
    const kr = rang("kiyim_rang", k.kiyim_rang, "#3b82f6");
    const kiyilgan = !!k.bosh && k.bosh !== "yoq";
    const c = {
      u, k, teri, soch, kr,
      teriQora: soya(teri, 0.32),
      teriLid: soya(teri, 0.08),
      sochAchiq: soya(soch, -0.28),
      sochQora: soya(soch, 0.35),
      qoshRang: yorqinlik(soch) > 0.62 ? soya(soch, 0.4) : soya(soch, 0.1),
      sapkaRang: kr === "#f4f4f5" && k.bosh !== "kapyushon" ? "#3b82f6" : kr,
      shapkaBor: kiyilgan,
    };

    const defs = `<defs>
      <linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
      <linearGradient id="${u}gm" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
      <linearGradient id="${u}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
      <linearGradient id="${u}lz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#38bdf8"/></linearGradient>
      <clipPath id="${u}bk"><ellipse cx="100" cy="90" rx="57" ry="57"/></clipPath>
      <clipPath id="${u}bk2"><ellipse cx="100" cy="78" rx="62" ry="64"/></clipPath>
    </defs>`;

    // Bosh kiyim kiyilganda soch uning ostidan chiqib ketmasin: bosh atrofidagi oval bilan kesiladi.
    const sochOldS = sochOld(c, false);
    const sochBlok = kiyilgan ? `<g clip-path="url(#${u}bk)">${sochOldS}</g>` : sochOldS;
    const hat = boshKiyim(c);

    const bosh =
      `<ellipse cx="50" cy="98" rx="9" ry="13" fill="${teri}" ${s()}/><ellipse cx="51" cy="99" rx="4" ry="7" fill="${c.teriQora}" opacity=".35"/>
       <ellipse cx="150" cy="98" rx="9" ry="13" fill="${teri}" ${s()}/><ellipse cx="149" cy="99" rx="4" ry="7" fill="${c.teriQora}" opacity=".35"/>
       <ellipse cx="100" cy="92" rx="50" ry="54" fill="${teri}" ${s()}/>
       <ellipse cx="100" cy="92" rx="50" ry="54" fill="url(#${u}g)" opacity=".8"/>
       <ellipse cx="66" cy="112" rx="8" ry="5" fill="#ff7b9c" opacity=".35"/>
       <ellipse cx="134" cy="112" rx="8" ry="5" fill="#ff7b9c" opacity=".35"/>
       ${yuzBelgi(c)}
       ${qoshlar(c)}
       ${kozlar(c)}
       <path d="M98 100 Q94 108 101 108" stroke="${soya(teri, 0.35)}" stroke-width="3" fill="none" stroke-linecap="round"/>
       ${soqolOrqa(c)}
       ${ogiz(c)}
       ${moylov(c)}
       ${sochBlok}
       ${kozoynak(c)}
       ${hat.old || ""}`;

    if (opt.bosh) {
      return `<svg viewBox="16 4 168 168" xmlns="http://www.w3.org/2000/svg" class="personaj bosh-faqat">${defs}${sochOrqa(c)}${hat.arqa || ""}${bosh}</svg>`;
    }

    const t = tana(c);
    return `<svg viewBox="0 0 200 264" xmlns="http://www.w3.org/2000/svg" class="personaj">${defs}
      ${sochOrqa(c)}
      ${aksessuarOrqa(c)}
      ${t.orqa}
      ${oyoqlar(c, t.tepa)}
      ${poyabzal(c)}
      ${t.qollar}
      ${t.ust}
      <path d="M88 130 L88 148 Q100 158 112 148 L112 130Z" fill="${soya(teri, 0.12)}" ${s()}/>
      <ellipse cx="100" cy="148" rx="17" ry="5" fill="#000" opacity=".16"/>
      ${t.yoqa}
      ${hat.arqa || ""}
      ${aksessuarOld(c)}
      ${bosh}
      <circle cx="45" cy="224" r="10" fill="${teri}" ${s()}/><circle cx="155" cy="224" r="10" fill="${teri}" ${s()}/>
      ${qoldagi(c)}
    </svg>`;
  }

  window.Personaj = { ornat, svg, soya };
})();
