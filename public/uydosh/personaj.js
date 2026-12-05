/*
 * Personaj chizuvchi — korinish (katalog id'lari) → SVG matni.
 *
 * Rasm butunlay shu yerda, qatlam-qatlam: orqa soch → tana → bo'yin → bosh →
 * yuz → soch → soqol → ko'zoynak → bosh kiyim → qo'ldagi narsa. Katalogdagi
 * id'lar `src/core/uydosh.ts` KATALOG bilan AYNAN bir xil bo'lishi shart —
 * server saqlashda o'sha ro'yxat bo'yicha tekshiradi. Ranglar ham katalogdan
 * (`Personaj.ornat(katalog)`), bu yerda takrorlanmaydi.
 *
 * Koordinatalar: viewBox 0 0 200 264, bosh markazi (100, 92).
 */
(function () {
  const CHIZIQ = "#2a1f2d";
  let ranglar = {};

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

  const s = (st) => `stroke="${CHIZIQ}" stroke-width="${st || 3}" stroke-linejoin="round" stroke-linecap="round"`;

  /* ---------------- soch ---------------- */
  function sochOrqa(id, c) {
    if (id === "uzun") {
      return `<path d="M46 96 Q40 150 58 176 L142 176 Q160 150 154 96 Q150 40 100 36 Q50 40 46 96Z" fill="${c}" ${s()}/>`;
    }
    return "";
  }

  function soch(id, c) {
    const ch = soya(c, -0.25);
    switch (id) {
      case "qisqa":
        return `<path d="M50 96 Q44 42 100 34 Q156 42 150 96 Q146 70 128 64 Q100 74 72 64 Q54 72 50 96Z" fill="${c}" ${s()}/>
                <path d="M78 46 Q92 40 108 44" stroke="${ch}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      case "yonga":
        return `<path d="M50 96 Q42 40 104 32 Q160 40 150 94 Q148 64 126 58 Q104 82 64 72 Q54 80 50 96Z" fill="${c}" ${s()}/>
                <path d="M118 44 Q96 60 70 62" stroke="${ch}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      case "tikka":
        return `<path d="M50 96 Q46 66 56 52 L60 30 L72 46 L80 22 L92 42 L102 18 L110 42 L122 24 L128 46 L142 32 L144 54 Q154 68 150 96 Q140 70 100 66 Q60 70 50 96Z" fill="${c}" ${s()}/>`;
      case "jingalak": {
        let d = "";
        const nuqtalar = [[54, 80], [56, 60], [68, 46], [84, 38], [100, 35], [116, 38], [132, 46], [144, 60], [146, 80], [76, 56], [100, 50], [124, 56]];
        for (const [x, y] of nuqtalar) d += `<circle cx="${x}" cy="${y}" r="14" fill="${c}" ${s(2.5)}/>`;
        for (const [x, y] of nuqtalar.slice(9)) d += `<circle cx="${x}" cy="${y}" r="13" fill="${c}"/>`;
        return d + `<path d="M80 52 q6 -6 12 0 M108 50 q6 -6 12 0" stroke="${ch}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      }
      case "kal":
        return `<ellipse cx="120" cy="56" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(-20 120 56)"/>`;
      case "chorlama":
        return `<path d="M50 94 Q46 38 100 32 Q154 38 150 94 Q148 60 100 58 Q52 60 50 94Z" fill="${c}" ${s()}/>
                <path d="M70 52 Q100 34 130 52 M66 64 Q100 46 134 64" stroke="${ch}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case "uzun":
        return `<path d="M50 104 Q44 40 100 34 Q156 40 150 104 Q144 68 116 60 Q96 76 70 66 Q54 76 50 104Z" fill="${c}" ${s()}/>`;
      case "irokez":
        return `<path d="M86 66 Q84 34 92 14 Q100 26 104 10 Q110 26 116 16 Q120 40 114 66Z" fill="${c}" ${s()}/>
                <path d="M58 70 Q66 60 84 62 M142 70 Q134 60 116 62" stroke="${soya(c, -0.45)}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>`;
      default:
        return "";
    }
  }

  /* ---------------- yuz ---------------- */
  function qoshlar(koz, c) {
    if (koz === "jiddiy") {
      return `<path d="M68 72 L90 78 M132 72 L110 78" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
    }
    const y = koz === "uyquchi" ? 76 : 72;
    return `<path d="M68 ${y + 2} Q79 ${y - 4} 90 ${y} M110 ${y} Q121 ${y - 4} 132 ${y + 2}" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  }

  function kozOchiq(x) {
    return `<ellipse cx="${x}" cy="92" rx="9" ry="10" fill="#fff" ${s(2.5)}/>
            <circle cx="${x + 1}" cy="94" r="5" fill="${CHIZIQ}"/>
            <circle cx="${x + 3}" cy="91" r="1.8" fill="#fff"/>`;
  }

  function kozlar(id) {
    switch (id) {
      case "kulgan":
        return `<path d="M70 94 Q79 82 88 94 M112 94 Q121 82 130 94" stroke="${CHIZIQ}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      case "uyquchi":
        return `<path d="M70 92 Q79 98 88 92 M112 92 Q121 98 130 92" stroke="${CHIZIQ}" stroke-width="4" fill="none" stroke-linecap="round"/>
                <path d="M70 92 L88 92 M112 92 L130 92" stroke="${CHIZIQ}" stroke-width="3" stroke-linecap="round"/>`;
      case "jiddiy":
        return `<ellipse cx="79" cy="93" rx="8" ry="7" fill="#fff" ${s(2.5)}/><circle cx="80" cy="94" r="4.5" fill="${CHIZIQ}"/>
                <ellipse cx="121" cy="93" rx="8" ry="7" fill="#fff" ${s(2.5)}/><circle cx="120" cy="94" r="4.5" fill="${CHIZIQ}"/>`;
      case "kozmunchoq":
        return kozOchiq(79) + `<path d="M112 93 Q121 86 130 93" stroke="${CHIZIQ}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      default:
        return kozOchiq(79) + kozOchiq(121);
    }
  }

  function ogiz(koz) {
    if (koz === "kulgan") {
      return `<path d="M84 116 Q100 134 116 116 Z" fill="#7a2338" ${s(2.5)}/><path d="M92 124 Q100 130 108 124" fill="#ff8fa3"/>`;
    }
    if (koz === "jiddiy") return `<path d="M88 122 L112 122" stroke="${CHIZIQ}" stroke-width="3.5" stroke-linecap="round"/>`;
    if (koz === "uyquchi") return `<ellipse cx="102" cy="122" rx="5" ry="6" fill="#7a2338" ${s(2.5)}/>`;
    return `<path d="M86 118 Q100 130 114 118" stroke="${CHIZIQ}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  }

  /* ---------------- soqol ---------------- */
  function soqol(id, c) {
    switch (id) {
      case "moylov":
        return `<path d="M84 112 Q92 104 100 110 Q108 104 116 112 Q108 114 100 112 Q92 114 84 112Z" fill="${c}" ${s(2)}/>`;
      case "qalin_moylov":
        return `<path d="M76 116 Q78 102 100 108 Q122 102 124 116 Q118 108 110 114 Q100 112 90 114 Q82 108 76 116Z" fill="${c}" ${s(2.5)}/>`;
      case "qirqma":
        return `<path d="M54 104 Q58 146 100 150 Q142 146 146 104 Q140 128 120 132 Q100 140 80 132 Q60 128 54 104Z" fill="${c}" opacity=".55"/>`;
      case "echki":
        return `<path d="M86 112 Q100 104 114 112 Q100 112 86 112Z" fill="${c}" ${s(2)}/>
                <path d="M92 132 Q100 156 108 132 Q100 136 92 132Z" fill="${c}" ${s(2.5)}/>`;
      case "toliq":
        return `<path d="M50 96 Q50 160 100 164 Q150 160 150 96 Q146 120 128 126 Q116 112 100 114 Q84 112 72 126 Q54 120 50 96Z" fill="${c}" ${s()}/>
                <path d="M84 120 Q100 130 116 120" stroke="${CHIZIQ}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      default:
        return "";
    }
  }

  /* ---------------- ko'zoynak ---------------- */
  function kozoynak(id) {
    if (id === "oddiy") {
      return `<circle cx="79" cy="93" r="14" fill="#cfe8ff" fill-opacity=".25" stroke="${CHIZIQ}" stroke-width="3.5"/>
              <circle cx="121" cy="93" r="14" fill="#cfe8ff" fill-opacity=".25" stroke="${CHIZIQ}" stroke-width="3.5"/>
              <path d="M93 92 Q100 87 107 92 M65 90 L52 86 M135 90 L148 86" stroke="${CHIZIQ}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    }
    if (id === "quyosh") {
      return `<path d="M62 84 L96 84 Q96 106 79 106 Q62 106 62 84Z M104 84 L138 84 Q138 106 121 106 Q104 106 104 84Z" fill="#1d1b26" ${s()}/>
              <path d="M96 88 L104 88 M62 86 L50 84 M138 86 L150 84" stroke="${CHIZIQ}" stroke-width="3.5" stroke-linecap="round"/>
              <path d="M68 90 L76 90 M110 90 L118 90" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
    }
    return "";
  }

  /* ---------------- bosh kiyim ---------------- */
  function boshKiyim(id, kiyimRang) {
    switch (id) {
      case "kepka":
        return `<path d="M52 72 Q52 30 100 28 Q148 30 148 72Z" fill="${kiyimRang}" ${s()}/>
                <path d="M100 72 Q140 66 176 76 Q150 84 100 80Z" fill="${soya(kiyimRang, 0.25)}" ${s()}/>
                <circle cx="100" cy="30" r="4" fill="${soya(kiyimRang, 0.3)}" ${s(2)}/>`;
      case "doppi": {
        // Do'ppi: qora gumbaz, oq "qalampir" naqshlar.
        const naqsh = (x) => `<path d="M${x} 62 Q${x - 7} 50 ${x} 40 Q${x + 7} 50 ${x} 62Z" fill="#fff"/>
                             <path d="M${x} 62 Q${x - 3} 52 ${x} 44" stroke="#1b1b1b" stroke-width="1.5" fill="none"/>`;
        return `<path d="M56 70 L62 34 Q100 24 138 34 L144 70 Q100 62 56 70Z" fill="#141414" ${s()}/>
                ${naqsh(76)}${naqsh(100)}${naqsh(124)}
                <path d="M56 70 Q100 62 144 70" stroke="#fff" stroke-width="2" stroke-dasharray="3 4" fill="none"/>`;
      }
      case "shapka":
        return `<path d="M50 80 Q48 28 100 26 Q152 28 150 80Z" fill="${kiyimRang}" ${s()}/>
                <path d="M46 72 Q100 62 154 72 L154 86 Q100 76 46 86Z" fill="${soya(kiyimRang, 0.2)}" ${s()}/>
                <circle cx="100" cy="22" r="11" fill="#fff" ${s()}/>
                <path d="M70 40 L70 64 M85 33 L85 62 M100 30 L100 62 M115 33 L115 62 M130 40 L130 64" stroke="${soya(kiyimRang, 0.18)}" stroke-width="3"/>`;
      case "quloqchin":
        return `<path d="M52 92 Q48 22 100 22 Q152 22 148 92" stroke="${CHIZIQ}" stroke-width="9" fill="none" stroke-linecap="round"/>
                <path d="M52 92 Q48 22 100 22 Q152 22 148 92" stroke="#ff4d6d" stroke-width="5" fill="none" stroke-linecap="round"/>
                <rect x="36" y="80" width="22" height="34" rx="10" fill="#ff4d6d" ${s()}/>
                <rect x="142" y="80" width="22" height="34" rx="10" fill="#ff4d6d" ${s()}/>`;
      case "toj":
        return `<path d="M60 62 L56 22 L78 40 L100 14 L122 40 L144 22 L140 62Z" fill="#ffcc33" ${s()}/>
                <circle cx="100" cy="46" r="6" fill="#ff4d6d" ${s(2)}/>
                <circle cx="76" cy="52" r="4" fill="#4dabf7" ${s(2)}/><circle cx="124" cy="52" r="4" fill="#4dabf7" ${s(2)}/>`;
      default:
        return "";
    }
  }

  /* ---------------- tana va kiyim ---------------- */
  let chiziqSoni = 0;

  function tana(kiyim, kr, teri) {
    const qoraroq = soya(kr, 0.2);
    const oq = "#ffffff";
    const qol = (x1, x2, rangi) =>
      `<path d="M${x1} 168 L${x2} 220" stroke="${CHIZIQ}" stroke-width="21" stroke-linecap="round"/>
       <path d="M${x1} 168 L${x2} 220" stroke="${rangi}" stroke-width="15" stroke-linecap="round"/>`;
    const yengQisqa = (x1, x2) =>
      `<path d="M${x1} 166 L${x2} 190" stroke="${CHIZIQ}" stroke-width="25" stroke-linecap="round"/>
       <path d="M${x1} 166 L${x2} 190" stroke="${kr}" stroke-width="19" stroke-linecap="round"/>`;
    const korpus = (pastY) =>
      `<path d="M54 ${pastY} L56 182 Q58 156 100 152 Q142 156 144 182 L146 ${pastY} Z" fill="${kr}" ${s()}/>`;

    let qollar, ust;
    switch (kiyim) {
      case "futbolka":
        qollar = qol(62, 46, teri) + qol(138, 154, teri) + yengQisqa(62, 54) + yengQisqa(138, 146);
        ust = korpus(236) + `<path d="M86 154 Q100 166 114 154" stroke="${qoraroq}" stroke-width="4" fill="none"/>`;
        break;
      case "xudi":
        qollar = qol(62, 46, kr) + qol(138, 154, kr);
        ust = `<path d="M70 158 Q100 136 130 158 Q120 150 100 150 Q80 150 70 158Z" fill="${qoraroq}" ${s()}/>` +
          korpus(236) +
          `<path d="M74 206 L126 206 L120 228 L80 228Z" fill="${qoraroq}" ${s(2.5)}/>
           <path d="M92 158 L90 182 M108 158 L110 182" stroke="${oq}" stroke-width="3" stroke-linecap="round"/>`;
        break;
      case "koylak":
        qollar = qol(62, 46, kr) + qol(138, 154, kr);
        ust = korpus(236) +
          `<path d="M86 152 L100 170 L92 176 Z M114 152 L100 170 L108 176 Z" fill="${oq}" ${s(2.5)}/>
           <path d="M100 172 L100 234" stroke="${qoraroq}" stroke-width="2"/>
           <circle cx="100" cy="186" r="2.5" fill="${oq}"/><circle cx="100" cy="202" r="2.5" fill="${oq}"/><circle cx="100" cy="218" r="2.5" fill="${oq}"/>`;
        break;
      case "sport":
        qollar = qol(62, 46, kr) + qol(138, 154, kr) +
          `<path d="M56 172 L42 214 M144 172 L158 214" stroke="${oq}" stroke-width="3" stroke-linecap="round"/>`;
        ust = korpus(236) +
          `<path d="M100 156 L100 234" stroke="${oq}" stroke-width="3"/>
           <path d="M88 154 Q100 160 112 154" stroke="${oq}" stroke-width="4" fill="none"/>`;
        break;
      case "pijama": {
        qollar = qol(62, 46, kr) + qol(138, 154, kr);
        let nuqta = "";
        for (const [x, y] of [[72, 180], [92, 196], [116, 180], [128, 206], [80, 218], [106, 222], [118, 196]]) {
          nuqta += `<circle cx="${x}" cy="${y}" r="4" fill="${soya(kr, -0.5)}"/>`;
        }
        ust = korpus(236) + nuqta + `<path d="M84 154 Q100 166 116 154" stroke="${soya(kr, -0.5)}" stroke-width="5" fill="none"/>`;
        break;
      }
      case "chopon": {
        // Chopon: uzun, chiziqli (atlasga o'xshash), belbog' bilan.
        // clipPath id'si HAR chizishda yangi: bir sahifada o'nlab personaj turadi,
        // takroriy id bo'lsa yashirin (display:none) nusxaga bog'lanib kesish yo'qoladi.
        const cid = "chp" + ++chiziqSoni;
        qollar = qol(62, 46, kr) + qol(138, 154, kr);
        let chiziq = "";
        for (let x = 62; x <= 138; x += 12) {
          chiziq += `<path d="M${x} 158 L${x} 252" stroke="${x % 24 === 2 ? "#ffd166" : soya(kr, 0.3)}" stroke-width="4" opacity=".85"/>`;
        }
        ust = `<path d="M52 254 L56 182 Q58 156 100 152 Q142 156 144 182 L148 254 Z" fill="${kr}" ${s()}/>` +
          `<clipPath id="${cid}"><path d="M52 254 L56 182 Q58 156 100 152 Q142 156 144 182 L148 254 Z"/></clipPath>` +
          `<g clip-path="url(#${cid})">${chiziq}</g>` +
          `<path d="M86 154 L100 200 L114 154" stroke="${CHIZIQ}" stroke-width="3" fill="none"/>
           <rect x="54" y="206" width="92" height="12" rx="4" fill="#c0392b" ${s(2.5)}/>
           <path d="M96 218 L90 238 M104 218 L110 238" stroke="#c0392b" stroke-width="5" stroke-linecap="round"/>`;
        break;
      }
      default:
        qollar = qol(62, 46, kr) + qol(138, 154, kr);
        ust = korpus(236);
    }
    const oyoq = kiyim === "chopon" ? "" :
      `<rect x="66" y="230" width="30" height="22" rx="6" fill="#33415c" ${s()}/>
       <rect x="104" y="230" width="30" height="22" rx="6" fill="#33415c" ${s()}/>`;
    const oyoqKiyim =
      `<ellipse cx="80" cy="254" rx="18" ry="7" fill="#1d1b26" ${s(2.5)}/>
       <ellipse cx="120" cy="254" rx="18" ry="7" fill="#1d1b26" ${s(2.5)}/>`;
    const qolPanja =
      `<circle cx="45" cy="224" r="10" fill="${teri}" ${s()}/><circle cx="155" cy="224" r="10" fill="${teri}" ${s()}/>`;
    return { orqa: oyoq + oyoqKiyim + qollar + ust, panja: qolPanja };
  }

  /* ---------------- qo'ldagi narsa (o'ng qo'l, 155;224) ---------------- */
  function qoldagi(id) {
    switch (id) {
      case "telefon":
        return `<rect x="146" y="200" width="20" height="34" rx="4" fill="#22222b" ${s(2.5)}/>
                <rect x="149" y="204" width="14" height="24" rx="2" fill="#7dd3fc"/>`;
      case "piyola":
        return `<path d="M140 212 L170 212 Q168 232 155 232 Q142 232 140 212Z" fill="#fff" ${s(2.5)}/>
                <path d="M141 216 L169 216" stroke="#2563eb" stroke-width="3"/>
                <circle cx="155" cy="224" r="3" fill="#2563eb"/>
                <path d="M150 206 q3 -6 0 -10 M160 206 q3 -6 0 -10" stroke="#cbd5e1" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      case "kitob":
        return `<rect x="138" y="204" width="34" height="26" rx="3" fill="#e63946" ${s(2.5)}/>
                <path d="M155 204 L155 230" stroke="${CHIZIQ}" stroke-width="2"/>
                <path d="M141 210 L152 210 M141 216 L152 216" stroke="#fff" stroke-width="2"/>`;
      case "gantel":
        return `<rect x="136" y="220" width="38" height="7" rx="3" fill="#9ca3af" ${s(2)}/>
                <rect x="132" y="210" width="10" height="27" rx="3" fill="#374151" ${s(2.5)}/>
                <rect x="168" y="210" width="10" height="27" rx="3" fill="#374151" ${s(2.5)}/>`;
      case "supurgi":
        return `<path d="M164 130 L152 236" stroke="#a16207" stroke-width="6" stroke-linecap="round"/>
                <path d="M138 236 L166 236 L172 258 L132 258Z" fill="#facc15" ${s(2.5)}/>
                <path d="M140 244 L170 244" stroke="#c2410c" stroke-width="3"/>`;
      default:
        return "";
    }
  }

  /**
   * @param k korinish (katalog id'lari)
   * @param opt { bosh: true } — faqat bosh (tablo va kartochkalar uchun)
   */
  function svg(k, opt) {
    opt = opt || {};
    const teri = rang("teri", k.teri, "#e8b48f");
    const sochRang = rang("soch_rang", k.soch_rang, "#1f1a17");
    const kiyimRang = rang("kiyim_rang", k.kiyim_rang, "#3b82f6");
    const t = tana(k.kiyim, kiyimRang, teri);

    const bosh =
      `<ellipse cx="50" cy="98" rx="9" ry="13" fill="${teri}" ${s()}/>
       <ellipse cx="150" cy="98" rx="9" ry="13" fill="${teri}" ${s()}/>
       <ellipse cx="100" cy="92" rx="50" ry="54" fill="${teri}" ${s()}/>
       <ellipse cx="66" cy="112" rx="8" ry="5" fill="#ff7b9c" opacity=".35"/>
       <ellipse cx="134" cy="112" rx="8" ry="5" fill="#ff7b9c" opacity=".35"/>
       ${qoshlar(k.koz, soya(sochRang, 0.1))}
       ${kozlar(k.koz)}
       <path d="M98 100 Q94 108 101 108" stroke="${soya(teri, 0.35)}" stroke-width="3" fill="none" stroke-linecap="round"/>
       ${ogiz(k.koz)}
       ${soqol(k.moylov, sochRang)}
       ${soch(k.soch, sochRang)}
       ${kozoynak(k.kozoynak)}
       ${boshKiyim(k.bosh, kiyimRang === "#f4f4f5" ? "#3b82f6" : kiyimRang)}`;

    if (opt.bosh) {
      return `<svg viewBox="22 8 156 156" xmlns="http://www.w3.org/2000/svg" class="personaj bosh-faqat">${sochOrqa(k.soch, sochRang)}${bosh}</svg>`;
    }
    return `<svg viewBox="0 0 200 264" xmlns="http://www.w3.org/2000/svg" class="personaj">
      ${sochOrqa(k.soch, sochRang)}
      ${t.orqa}
      <rect x="88" y="136" width="24" height="22" rx="6" fill="${soya(teri, 0.12)}" ${s()}/>
      ${bosh}
      ${t.panja}
      ${qoldagi(k.qol)}
    </svg>`;
  }

  window.Personaj = { ornat, svg, soya };
})();
