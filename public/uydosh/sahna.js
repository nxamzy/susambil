/*
 * Sahna — odamning "xonasi": xona foni (6 mavzu, SVG), tepada girlanda,
 * unga ipda osilgan uydoshlar boshi va o'rtada KATTA personaj.
 *
 * Hamma o'lcham 400x540 "birlik"da; CSS aspect-ratio bilan foizga o'giradi,
 * shuning uchun sahna 360–430 kenglikda bir xil ko'rinadi, JS o'lchamsiz.
 *
 * `xonaSVG` bitta funksiya ikki ishga: sahnada (animatsiyali, CSS sinflar bilan)
 * va rasm eksportida (`statik` — canvas'ga o'tganda CSS yo'q, shuning uchun
 * har bir ko'rinish atribut bilan beriladi, animatsiya faqat bonus).
 */
(function () {
  "use strict";
  const U = window.Uy;
  const { el, qosh } = U;

  const E = 400, B = 540, POL = 430;

  /** Mavzu: devor/pol rangi (rasm eksportida lenta uchun) va bosh doirasining foni. */
  const TEMALAR = {
    kechki: { nom: "Kechki xona", devor: "#432659", pol: "#4a2638", doira: "#6b4a86", matn: "#fff7ec" },
    qishki: { nom: "Qishki xona", devor: "#a9cde8", pol: "#d8c4a8", doira: "#d9ecf8", matn: "#25405a" },
    choyxona: { nom: "Choyxona", devor: "#a94e27", pol: "#6a1f2b", doira: "#e9c28e", matn: "#fff3df" },
    bog: { nom: "Bog'", devor: "#12372f", pol: "#0e3524", doira: "#4f8f6b", matn: "#eaffe9" },
    neon: { nom: "Neon", devor: "#150c2e", pol: "#1c0f3a", doira: "#3a2470", matn: "#ffe9ff" },
    kosmos: { nom: "Kosmos", devor: "#120a35", pol: "#262a44", doira: "#4b3a8c", matn: "#eae6ff" },
  };

  function xonaNomi(korinish) {
    const n = korinish && korinish.xona;
    return TEMALAR[n] ? n : "kechki";
  }
  const tema = (nom) => TEMALAR[nom] || TEMALAR.kechki;

  // Tablo o'rinlari (x, y — markaz, o — diametr). 0 — eng katta, tepada.
  const SLOTLAR = [
    { x: 200, y: 118, o: 82 },
    { x: 84, y: 112, o: 56 }, { x: 316, y: 112, o: 56 },
    { x: 132, y: 176, o: 50 }, { x: 268, y: 176, o: 50 },
    { x: 64, y: 226, o: 46 }, { x: 330, y: 226, o: 46 },
    { x: 92, y: 284, o: 46 }, { x: 308, y: 284, o: 46 },
    { x: 78, y: 346, o: 44 }, { x: 330, y: 346, o: 44 },
  ];

  // Personaj: 210 birlik kenglikda, oyoqlari 478 da turadi.
  const EGASI = { x: 95, e: 210, past: 478 };

  function urug(n) {
    let s = n * 9301 + 49297;
    return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  let idSoni = 0;

  /* ------------------------------------------------------------------ */
  /* Umumiy bo'laklar                                                   */
  /* ------------------------------------------------------------------ */

  function yulduzlar(n, sd, y0, y1, st, rang) {
    const r = urug(sd);
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = (r() * 392 + 4).toFixed(1), y = (y0 + r() * (y1 - y0)).toFixed(1), q = (0.7 + r() * 1.3).toFixed(1);
      const d = (r() * 4).toFixed(2);
      s += '<circle ' + (st ? "" : 'class="yul" style="animation-delay:-' + d + 's" ') + 'cx="' + x + '" cy="' + y + '" r="' + q + '" fill="' + (rang || "#fff") + '" opacity=".75"/>';
    }
    return s;
  }

  function qor(n, x0, x1, y0, y1, st, sd, rangi) {
    const r = urug(sd);
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), q = 1 + r() * 1.9, dur = 4 + r() * 4, del = r() * dur;
      const dx = (r() - 0.5) * 26, dy = y1 - y0;
      if (st) s += '<circle cx="' + x.toFixed(1) + '" cy="' + (y0 + r() * dy).toFixed(1) + '" r="' + q.toFixed(1) + '" fill="' + (rangi || "#fff") + '" opacity=".85"/>';
      else s += '<circle class="qor" cx="' + x.toFixed(1) + '" cy="' + y0 + '" r="' + q.toFixed(1) + '" fill="' + (rangi || "#fff") + '" style="--dx:' + dx.toFixed(0) + "px;--dy:" + dy + "px;animation-duration:" + dur.toFixed(1) + "s;animation-delay:-" + del.toFixed(1) + 's"/>';
    }
    return s;
  }

  function taxtalar(y0, rang, n) {
    let s = "";
    for (let i = 1; i < n; i++) s += '<path d="M0 ' + (y0 + i * 14) + " H400" + '" stroke="' + rang + '" stroke-width="1.5" opacity=".5"/>';
    return s;
  }

  /* ------------------------------------------------------------------ */
  /* 6 ta xona mavzusi                                                  */
  /* ------------------------------------------------------------------ */

  function kechki(p, st) {
    let g = '<defs>' +
      '<linearGradient id="' + p + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34194a"/><stop offset="1" stop-color="#5a3270"/></linearGradient>' +
      '<linearGradient id="' + p + 'f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c3142"/><stop offset="1" stop-color="#341b2a"/></linearGradient>' +
      '<linearGradient id="' + p + 'o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1233"/><stop offset="1" stop-color="#34307a"/></linearGradient>' +
      '<linearGradient id="' + p + 'p" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c24c1e"/><stop offset=".5" stop-color="#ee7c35"/><stop offset="1" stop-color="#c24c1e"/></linearGradient>' +
      '<radialGradient id="' + p + 'h"><stop offset="0" stop-color="#fff6d0" stop-opacity=".6"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + p + 'l"><stop offset="0" stop-color="#ffcf70" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="' + p + 'c"><rect x="116" y="160" width="168" height="192"/></clipPath></defs>';
    g += '<rect width="400" height="430" fill="url(#' + p + 'd)"/>';
    for (let x = 6; x < 400; x += 30) g += '<rect x="' + x + '" y="0" width="12" height="430" fill="#fff" opacity=".035"/>';
    // oyna
    g += '<rect x="104" y="148" width="192" height="216" rx="8" fill="#6a4330"/>';
    g += '<rect x="116" y="160" width="168" height="192" fill="url(#' + p + 'o)"/>';
    g += '<g clip-path="url(#' + p + 'c)">' + yulduzlar(16, 5, 164, 300, st, "#fff") +
      '<circle cx="236" cy="198" r="46" fill="url(#' + p + 'h)"/><circle cx="236" cy="198" r="22" fill="#fff1c4"/>' +
      '<circle cx="228" cy="192" r="4" fill="#f1dca0"/><circle cx="244" cy="206" r="5.5" fill="#f1dca0"/><circle cx="240" cy="188" r="2.6" fill="#f1dca0"/>' +
      '<path d="M116 340 Q160 322 200 334 Q250 320 284 338 V352 H116Z" fill="#dfe8ff" opacity=".9"/>' +
      qor(26, 118, 282, 160, 346, st, 7) + '</g>';
    g += '<path d="M200 160 V352 M116 256 H284" stroke="#6a4330" stroke-width="6"/>';
    g += '<rect x="96" y="352" width="208" height="12" rx="4" fill="#85553b"/><ellipse cx="170" cy="352" rx="46" ry="5" fill="#fff"/>';
    // pardalar
    g += '<rect x="76" y="136" width="248" height="7" rx="3.5" fill="#d4a24a"/><circle cx="76" cy="139" r="7" fill="#e8bd62"/><circle cx="324" cy="139" r="7" fill="#e8bd62"/>';
    g += '<path d="M84 143 H122 Q116 220 126 292 Q108 318 104 372 H78 Q82 260 84 143Z" fill="url(#' + p + 'p)"/>' +
      '<path d="M316 143 H278 Q284 220 274 292 Q292 318 296 372 H322 Q318 260 316 143Z" fill="url(#' + p + 'p)"/>' +
      '<path d="M96 150 Q102 250 96 366 M108 150 Q112 250 110 366 M304 150 Q298 250 304 366 M292 150 Q288 250 290 366" stroke="#a63f14" stroke-width="2.4" fill="none" opacity=".6"/>' +
      '<rect x="102" y="288" width="26" height="8" rx="4" fill="#ffd166"/><rect x="272" y="288" width="26" height="8" rx="4" fill="#ffd166"/>';
    // pol
    g += '<rect x="0" y="426" width="400" height="10" fill="#27122f"/>';
    g += '<rect y="430" width="400" height="110" fill="url(#' + p + 'f)"/>' + taxtalar(430, "#26121f", 8);
    g += '<ellipse cx="200" cy="486" rx="176" ry="32" fill="#e9a35a"/><ellipse cx="200" cy="486" rx="160" ry="26" fill="#b94a2c"/><ellipse cx="200" cy="486" rx="140" ry="20" fill="none" stroke="#ffd9a0" stroke-width="3" stroke-dasharray="10 8"/>';
    // torsher
    g += '<ellipse cx="48" cy="410" rx="46" ry="60" fill="url(#' + p + 'l)"/>' +
      '<rect x="46" y="394" width="5" height="50" fill="#2a1830"/><ellipse cx="48" cy="446" rx="18" ry="5" fill="#2a1830"/>' +
      '<path d="M30 394 L66 394 L58 370 L38 370Z" fill="#ffd9a0"/>';
    // yangi yil daraxti (burchakda)
    g += '<ellipse cx="346" cy="452" rx="44" ry="8" fill="#000" opacity=".25"/><rect x="341" y="436" width="10" height="16" fill="#6a4330"/>' +
      '<path d="M346 350 L322 392 H334 L312 426 H346 H380 L358 392 H370Z" fill="#2c8c58"/>' +
      '<path d="M346 366 L330 394 H362Z M346 396 L322 428 H370Z" fill="#35a86a" opacity=".55"/>' +
      '<path d="M320 424 Q346 410 372 424" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>' +
      '<polygon points="346,340 349,349 358,349 351,355 354,364 346,358 338,364 341,355 334,349 343,349" fill="#ffd166"/>';
    const bezak = [[336, 392, "#ff5a6e"], [356, 398, "#6ec1ff"], [346, 416, "#ffd166"], [330, 420, "#ffd166"], [364, 422, "#ff5a6e"], [346, 380, "#ff8a3d"]];
    bezak.forEach((b, i) => { g += '<circle ' + (st ? "" : 'class="yul" style="animation-delay:-' + i * 0.5 + 's" ') + 'cx="' + b[0] + '" cy="' + b[1] + '" r="3.6" fill="' + b[2] + '"/>'; });
    g += '<rect x="298" y="436" width="22" height="18" fill="#ff5a6e"/><rect x="306" y="436" width="6" height="18" fill="#ffd166"/><rect x="372" y="440" width="18" height="14" fill="#6ec1ff"/><rect x="378" y="440" width="5" height="14" fill="#fff"/>';
    return g;
  }

  function qishki(p, st) {
    let g = '<defs>' +
      '<linearGradient id="' + p + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3f1fb"/><stop offset="1" stop-color="#a8cbe6"/></linearGradient>' +
      '<linearGradient id="' + p + 'o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb9e0"/><stop offset="1" stop-color="#f1e6f3"/></linearGradient>' +
      '<linearGradient id="' + p + 'f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9c4a5"/><stop offset="1" stop-color="#b79d7d"/></linearGradient>' +
      '<clipPath id="' + p + 'c"><rect x="104" y="150" width="192" height="206"/></clipPath></defs>';
    g += '<rect width="400" height="430" fill="url(#' + p + 'd)"/>';
    g += qor(10, 0, 400, 0, 420, st, 3, "#fff").replace(/opacity=".85"/g, 'opacity=".5"');
    g += '<rect x="88" y="134" width="224" height="236" rx="10" fill="#f4fbff"/><rect x="104" y="150" width="192" height="206" fill="url(#' + p + 'o)"/>';
    g += '<g clip-path="url(#' + p + 'c)">' +
      '<ellipse cx="150" cy="352" rx="120" ry="34" fill="#fff"/><ellipse cx="270" cy="360" rx="110" ry="30" fill="#f4f9ff"/>' +
      '<path d="M120 330 l12 -34 l12 34Z M132 312 l10 -28 l10 28Z M126 300 l6 -18 l6 18Z" fill="#3f7a73"/>' +
      '<circle cx="262" cy="330" r="24" fill="#fff"/><circle cx="262" cy="298" r="17" fill="#fff"/><circle cx="262" cy="276" r="12" fill="#fff"/>' +
      '<path d="M248 288 Q262 298 276 288 L278 296 Q262 306 246 296Z" fill="#ff5a6e"/><circle cx="258" cy="274" r="1.8" fill="#222"/><circle cx="267" cy="274" r="1.8" fill="#222"/><path d="M262 277 L274 280 L262 282Z" fill="#ff8a3d"/>' +
      '<path d="M252 266 H272 L270 254 H254Z" fill="#7a4a8a"/><rect x="249" y="264" width="26" height="4" rx="2" fill="#7a4a8a"/>' +
      qor(30, 106, 294, 150, 350, st, 9) + '</g>';
    g += '<path d="M200 150 V356 M104 253 H296" stroke="#f4fbff" stroke-width="6"/>';
    g += '<path d="M104 150 L150 150 L104 196Z M296 150 L250 150 L296 196Z" fill="#fff" opacity=".55"/>';
    g += '<rect x="80" y="364" width="240" height="14" rx="6" fill="#fff"/><ellipse cx="200" cy="364" rx="110" ry="7" fill="#fff"/>';
    g += '<rect x="226" y="346" width="16" height="18" rx="3" fill="#c84c3a"/><path d="M242 350 h6 v8 h-6" stroke="#c84c3a" stroke-width="3" fill="none"/>';
    // muzlama
    for (let x = 4; x < 400; x += 18) {
      const h = 10 + ((x * 7) % 22);
      g += '<path d="M' + x + ' 0 L' + (x + 14) + ' 0 L' + (x + 7) + " " + h + 'Z" fill="#f7fcff" opacity=".9"/>';
    }
    g += '<rect x="0" y="426" width="400" height="10" fill="#9bb8cd"/><rect y="430" width="400" height="110" fill="url(#' + p + 'f)"/>' + taxtalar(430, "#a68b6a", 8);
    g += '<ellipse cx="200" cy="490" rx="178" ry="34" fill="#fff"/><ellipse cx="200" cy="490" rx="150" ry="26" fill="#eef5fb"/>';
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * 6.283;
      g += '<circle cx="' + (200 + Math.cos(a) * 176).toFixed(1) + '" cy="' + (490 + Math.sin(a) * 33).toFixed(1) + '" r="6" fill="#fff"/>';
    }
    g += '<ellipse cx="344" cy="446" rx="30" ry="6" fill="#000" opacity=".12"/><rect x="326" y="400" width="36" height="44" rx="4" fill="#c84c3a"/><rect x="326" y="418" width="36" height="6" fill="#ffd166"/><circle cx="344" cy="396" r="10" fill="#fff"/>';
    return g;
  }

  function suzaniGul(cx, cy, r, c1, c2) {
    let s = "";
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 360;
      s += '<ellipse cx="' + cx + '" cy="' + (cy - r * 0.62) + '" rx="' + r * 0.17 + '" ry="' + r * 0.34 + '" fill="' + (i % 2 ? c1 : c2) + '" transform="rotate(' + a + " " + cx + " " + cy + ')"/>';
    }
    return s;
  }

  function choyxona(p, st) {
    let g = '<defs><linearGradient id="' + p + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c46c3e"/><stop offset="1" stop-color="#97431f"/></linearGradient></defs>';
    g += '<rect width="400" height="430" fill="url(#' + p + 'd)"/>';
    const r = urug(21);
    for (let i = 0; i < 70; i++) g += '<circle cx="' + (r() * 400).toFixed(0) + '" cy="' + (r() * 420).toFixed(0) + '" r="' + (0.8 + r() * 1.4).toFixed(1) + '" fill="#fff" opacity=".07"/>';
    // suzani medalyon
    g += '<circle cx="200" cy="252" r="96" fill="#7a1f2b"/><circle cx="200" cy="252" r="88" fill="#b3263a"/>' +
      '<circle cx="200" cy="252" r="80" fill="none" stroke="#f2c14e" stroke-width="3" stroke-dasharray="7 6"/>' +
      suzaniGul(200, 252, 62, "#fff1d6", "#2a6f6b") +
      '<circle cx="200" cy="252" r="30" fill="#f2c14e"/><circle cx="200" cy="252" r="20" fill="#7a1f2b"/><circle cx="200" cy="252" r="9" fill="#f2c14e"/>';
    // kichik yarim gullar
    g += '<g opacity=".9">' + suzaniGul(36, 170, 26, "#f2c14e", "#fff1d6") + '<circle cx="36" cy="170" r="7" fill="#7a1f2b"/>' + suzaniGul(364, 170, 26, "#f2c14e", "#fff1d6") + '<circle cx="364" cy="170" r="7" fill="#7a1f2b"/></g>';
    // ikat lenta
    g += '<rect y="372" width="400" height="54" fill="#2f2a6b"/>';
    for (let x = -10; x < 410; x += 34) {
      g += '<path d="M' + x + ' 399 L' + (x + 17) + ' 378 L' + (x + 34) + ' 399 L' + (x + 17) + ' 420Z" fill="#fff1d6"/>' +
        '<path d="M' + (x + 17) + ' 386 L' + (x + 26) + ' 399 L' + (x + 17) + ' 412 L' + (x + 8) + ' 399Z" fill="#c9304a"/>' +
        '<circle cx="' + (x + 17) + '" cy="399" r="3" fill="#f2c14e"/>';
    }
    g += '<rect y="372" width="400" height="5" fill="#f2c14e"/><rect y="421" width="400" height="5" fill="#f2c14e"/>';
    // gilam (pol)
    g += '<rect y="430" width="400" height="110" fill="#6a1f2b"/>';
    for (let y = 440; y < 540; y += 26) {
      for (let x = -14; x < 420; x += 40) g += '<path d="M' + x + " " + (y + 10) + " L" + (x + 20) + " " + y + " L" + (x + 40) + " " + (y + 10) + " L" + (x + 20) + " " + (y + 20) + 'Z" fill="' + ((x / 40 + y / 26) % 2 === 0 ? "#e9c28e" : "#2f2a6b") + '" opacity=".85"/>';
    }
    g += '<rect y="430" width="400" height="6" fill="#f2c14e"/>';
    // kurpacha
    g += '<ellipse cx="62" cy="470" rx="54" ry="9" fill="#000" opacity=".25"/>' +
      '<rect x="14" y="442" width="96" height="26" rx="12" fill="#2a6f6b"/><rect x="14" y="442" width="96" height="9" rx="4" fill="#3b9690"/>' +
      '<rect x="26" y="430" width="38" height="20" rx="8" fill="#f2c14e"/><path d="M32 440 H58" stroke="#b3263a" stroke-width="3"/>';
    // dasturxon-stol + choynak
    g += '<ellipse cx="340" cy="478" rx="52" ry="8" fill="#000" opacity=".25"/><ellipse cx="340" cy="448" rx="48" ry="12" fill="#5a3216"/><rect x="298" y="448" width="8" height="26" fill="#4a2810"/><rect x="374" y="448" width="8" height="26" fill="#4a2810"/>' +
      '<ellipse cx="340" cy="444" rx="48" ry="11" fill="#8a5a2a"/>' +
      '<path d="M326 440 Q326 418 342 418 Q358 418 358 440Z" fill="#eaf4f3" stroke="#2a6f6b" stroke-width="2"/><path d="M358 428 Q372 426 366 438" stroke="#2a6f6b" stroke-width="3" fill="none"/><path d="M326 426 Q312 420 316 410" stroke="#2a6f6b" stroke-width="3" fill="none"/><rect x="336" y="412" width="12" height="6" rx="3" fill="#2a6f6b"/>' +
      '<ellipse cx="310" cy="444" rx="9" ry="3" fill="#fff"/><path d="M301 441 h18 l-3 7 h-12Z" fill="#eaf4f3" stroke="#2a6f6b" stroke-width="1.5"/>' +
      '<circle cx="372" cy="442" r="9" fill="#e9b25a"/><circle cx="372" cy="442" r="5" fill="#d99a3a"/>';
    if (!st) g += '<path class="bugi" d="M334 410 q-5 -10 0 -18 q5 -8 0 -16" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/><path class="bugi" style="animation-delay:-1s" d="M346 410 q5 -10 0 -18 q-5 -8 0 -16" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>';
    return g;
  }

  function bog(p, st) {
    let g = '<defs>' +
      '<linearGradient id="' + p + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07162a"/><stop offset=".7" stop-color="#103a3b"/><stop offset="1" stop-color="#16543a"/></linearGradient>' +
      '<linearGradient id="' + p + 'f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d5a3a"/><stop offset="1" stop-color="#0c2c1c"/></linearGradient>' +
      '<radialGradient id="' + p + 'y"><stop offset="0" stop-color="#e6ff7a" stop-opacity="1"/><stop offset="1" stop-color="#e6ff7a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + p + 'l"><stop offset="0" stop-color="#ffcf70" stop-opacity=".7"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient></defs>';
    g += '<rect width="400" height="430" fill="url(#' + p + 'd)"/>' + yulduzlar(30, 8, 8, 230, st, "#fff");
    g += '<circle cx="306" cy="64" r="20" fill="#f4f1c8"/><circle cx="314" cy="58" r="18" fill="#0b2033"/>';
    // butalar
    g += '<path d="M0 360 Q30 320 60 350 Q90 310 130 345 Q160 315 200 350 Q240 312 280 346 Q320 318 360 350 Q385 330 400 352 V430 H0Z" fill="#0b2a22"/>' +
      '<path d="M0 392 Q40 364 80 390 Q120 366 170 392 Q220 366 270 392 Q320 368 360 392 Q385 380 400 394 V430 H0Z" fill="#0f3a2a"/>';
    // uzumzor (chorbog')
    g += '<rect x="22" y="22" width="14" height="410" fill="#6a4a2c"/><rect x="364" y="22" width="14" height="410" fill="#6a4a2c"/>' +
      '<rect x="6" y="20" width="388" height="14" rx="4" fill="#7d5a36"/>';
    for (let x = 40; x < 380; x += 52) g += '<rect x="' + x + '" y="34" width="8" height="12" fill="#5c4026"/>';
    g += '<path d="M10 40 Q60 62 110 40 Q160 64 210 40 Q260 62 310 40 Q350 60 392 40" stroke="#2f8a3c" stroke-width="5" fill="none"/>';
    const r = urug(33);
    for (let i = 0; i < 26; i++) {
      const x = 14 + i * 15, y = 42 + Math.sin(i * 0.9) * 8;
      g += '<path d="M' + x + " " + y + " q8 -9 14 2 q-4 10 -14 -2Z" + '" fill="' + (i % 3 ? "#3fa24a" : "#2b8438") + '"/>';
    }
    const guj = [[70, 60], [140, 62], [212, 60], [290, 60], [348, 58]];
    guj.forEach((q, i) => {
      g += '<path d="M' + q[0] + " " + q[1] + " v8" + '" stroke="#2f6a2c" stroke-width="2"/>';
      for (let j = 0; j < 7; j++) {
        const gx = q[0] + (j % 2 ? 5 : -5) + (j > 4 ? 0 : 0), gy = q[1] + 10 + Math.floor(j / 2) * 8 + (j === 6 ? 2 : 0);
        g += '<circle cx="' + (j === 6 ? q[0] : gx) + '" cy="' + gy + '" r="5.4" fill="' + (i % 2 ? "#7a3fb0" : "#5b2d94") + '"/><circle cx="' + ((j === 6 ? q[0] : gx) - 1.6) + '" cy="' + (gy - 1.6) + '" r="1.4" fill="#fff" opacity=".5"/>';
      }
    });
    // chiroq
    g += '<ellipse cx="56" cy="430" rx="40" ry="46" fill="url(#' + p + 'l)"/><rect x="48" y="404" width="16" height="24" rx="3" fill="#2a1a10"/><rect x="51" y="408" width="10" height="16" fill="#ffd98a"/><path d="M50 404 q6 -8 12 0" stroke="#2a1a10" stroke-width="2" fill="none"/>';
    // o't + yo'l
    g += '<rect y="430" width="400" height="110" fill="url(#' + p + 'f)"/>';
    g += '<ellipse cx="200" cy="490" rx="170" ry="30" fill="#6d6a55" opacity=".7"/>';
    for (let i = 0; i < 9; i++) g += '<ellipse cx="' + (60 + i * 35) + '" cy="' + (486 + (i % 2) * 8) + '" rx="14" ry="6" fill="#8d8a72"/>';
    for (let i = 0; i < 18; i++) g += '<circle cx="' + (r() * 400).toFixed(0) + '" cy="' + (440 + r() * 90).toFixed(0) + '" r="2" fill="' + (i % 3 ? "#ff8fb0" : "#ffe27a") + '"/>';
    // shomillar
    for (let i = 0; i < 16; i++) {
      const x = 30 + r() * 340, y = 180 + r() * 250;
      const a = () => ((r() - 0.5) * 50).toFixed(0);
      if (st) g += '<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="7" fill="url(#' + p + 'y)"/>';
      else g += '<circle class="shomil" cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="7" fill="url(#' + p + 'y)" style="--ax:' + a() + "px;--ay:" + a() + "px;--bx:" + a() + "px;--by:" + a() + "px;--cx:" + a() + "px;--cy:" + a() + "px;animation-duration:" + (6 + r() * 6).toFixed(1) + "s;animation-delay:-" + (r() * 8).toFixed(1) + 's"/>';
    }
    return g;
  }

  function neon(p, st) {
    let g = '<defs>' +
      '<linearGradient id="' + p + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#090818"/><stop offset="1" stop-color="#21103f"/></linearGradient>' +
      '<filter id="' + p + 'g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<radialGradient id="' + p + 'k"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#cfd3ee"/><stop offset="1" stop-color="#6c6f9c"/></radialGradient></defs>';
    g += '<rect width="400" height="430" fill="url(#' + p + 'd)"/>';
    for (let y = 0; y < 430; y += 28) g += '<path d="M0 ' + y + ' H400" stroke="#fff" stroke-opacity=".035" stroke-width="2"/>';
    g += '<g filter="url(#' + p + 'g)" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="200" cy="262" r="110" stroke="#2ef2ff" stroke-width="5"/><circle cx="200" cy="262" r="92" stroke="#ff3fa8" stroke-width="4" stroke-dasharray="14 12"/>' +
      '<path d="M18 10 V420" stroke="#ff3fa8" stroke-width="5"/><path d="M382 10 V420" stroke="#2ef2ff" stroke-width="5"/>' +
      '<path d="M40 150 L66 150 L52 190 L78 190 L46 256" stroke="#ffe14a" stroke-width="4"/>' +
      '<path d="M340 330 l16 -30 l16 30 l-32 -20 h32Z" stroke="#ff3fa8" stroke-width="4"/>' +
      '<path d="M30 372 H370" stroke="#2ef2ff" stroke-width="3" opacity=".7"/></g>';
    // disko shar
    g += '<path d="M40 0 V122" stroke="#9aa0c8" stroke-width="2"/><circle cx="40" cy="150" r="26" fill="url(#' + p + 'k)"/>';
    for (let i = -2; i <= 2; i++) g += '<path d="M' + (40 + i * 10) + ' 126 Q' + (40 + i * 14) + ' 150 ' + (40 + i * 10) + ' 174" stroke="#7a7fb0" stroke-width="1" fill="none"/>';
    for (let j = 0; j < 4; j++) g += '<path d="M16 ' + (136 + j * 11) + ' H64" stroke="#7a7fb0" stroke-width="1"/>';
    if (!st) g += '<g class="yul"><circle cx="30" cy="140" r="2.5" fill="#fff"/><circle cx="52" cy="160" r="2" fill="#2ef2ff"/><circle cx="26" cy="168" r="2" fill="#ff3fa8"/></g>';
    else g += '<circle cx="30" cy="140" r="2.5" fill="#fff"/><circle cx="52" cy="160" r="2" fill="#2ef2ff"/>';
    // pol (retro to'r)
    g += '<rect y="430" width="400" height="110" fill="#1b0d38"/><g filter="url(#' + p + 'g)" stroke="#ff3fa8" stroke-width="2" opacity=".85">';
    for (let i = -8; i <= 8; i++) g += '<path d="M' + (200 + i * 10) + ' 430 L' + (200 + i * 62) + ' 540"/>';
    for (let k = 0; k < 6; k++) g += '<path d="M0 ' + (436 + k * k * 3.2) + ' H400"/>';
    g += '</g>';
    g += '<path d="M0 430 H400" stroke="#2ef2ff" stroke-width="3" opacity=".8"/>';
    return g;
  }

  function kosmos(p, st) {
    let g = '<defs>' +
      '<radialGradient id="' + p + 'd" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#2a1260"/><stop offset=".6" stop-color="#120a35"/><stop offset="1" stop-color="#05031a"/></radialGradient>' +
      '<radialGradient id="' + p + 'n1"><stop offset="0" stop-color="#ff5fa8" stop-opacity=".35"/><stop offset="1" stop-color="#ff5fa8" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + p + 'n2"><stop offset="0" stop-color="#5fa8ff" stop-opacity=".35"/><stop offset="1" stop-color="#5fa8ff" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + p + 'm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe3f0"/><stop offset=".5" stop-color="#8d95b0"/><stop offset="1" stop-color="#c9cee0"/></linearGradient>' +
      '<linearGradient id="' + p + 'e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fc3f7"/><stop offset="1" stop-color="#1a5fb4"/></linearGradient>' +
      '<clipPath id="' + p + 'c"><circle cx="200" cy="256" r="100"/></clipPath></defs>';
    g += '<rect width="400" height="430" fill="url(#' + p + 'd)"/>' +
      '<circle cx="70" cy="120" r="120" fill="url(#' + p + 'n1)"/><circle cx="350" cy="300" r="140" fill="url(#' + p + 'n2)"/>' + yulduzlar(46, 4, 4, 420, st, "#fff");
    // saturn
    g += '<g transform="rotate(-18 336 70)"><ellipse cx="336" cy="70" rx="46" ry="11" fill="none" stroke="#e8c37a" stroke-width="5" opacity=".7"/><circle cx="336" cy="70" r="22" fill="#e8a65a"/><path d="M316 62 Q336 56 356 64 M314 76 Q336 82 358 74" stroke="#c9843c" stroke-width="3" fill="none"/><path d="M290 70 A46 11 0 0 0 382 70" stroke="#e8c37a" stroke-width="5" fill="none"/></g>';
    g += '<circle cx="20" cy="372" r="64" fill="#c9503a"/><circle cx="4" cy="356" r="9" fill="#a53a28"/><circle cx="30" cy="392" r="12" fill="#a53a28"/><circle cx="50" cy="352" r="5" fill="#a53a28"/>';
    // illyuminator
    g += '<circle cx="200" cy="256" r="100" fill="#050316"/><g clip-path="url(#' + p + 'c)">' + yulduzlar(20, 12, 160, 350, st, "#fff") +
      '<circle cx="150" cy="330" r="86" fill="url(#' + p + 'e)"/><path d="M104 300 Q130 280 160 292 Q176 308 150 318 Q120 320 104 300Z M146 340 Q180 332 196 352 Q176 372 146 366Z" fill="#4caf6a"/><path d="M92 308 Q150 250 214 300" stroke="#fff" stroke-width="10" fill="none" opacity=".25"/></g>';
    g += '<circle cx="200" cy="256" r="108" fill="none" stroke="url(#' + p + 'm)" stroke-width="16"/><circle cx="200" cy="256" r="116" fill="none" stroke="#4a5070" stroke-width="3"/>';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      g += '<circle cx="' + (200 + Math.cos(a) * 108).toFixed(1) + '" cy="' + (256 + Math.sin(a) * 108).toFixed(1) + '" r="3.6" fill="#59607f"/>';
    }
    if (!st) g += '<path class="meteor" d="M60 40 L110 62" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>';
    // pol (kema pallubasi)
    g += '<rect y="426" width="400" height="10" fill="#10122a"/><rect y="430" width="400" height="110" fill="#262a44"/>';
    for (let x = 0; x < 400; x += 66) g += '<path d="M' + x + ' 430 V540" stroke="#161a30" stroke-width="3"/>';
    for (let y = 462; y < 540; y += 36) g += '<path d="M0 ' + y + ' H400" stroke="#161a30" stroke-width="3"/>';
    g += '<rect x="20" y="440" width="360" height="4" rx="2" fill="#37e8ff" opacity=".8"/><rect x="20" y="440" width="360" height="12" rx="6" fill="#37e8ff" opacity=".18"/>';
    g += '<g transform="translate(332 400)"><rect x="-14" y="-6" width="28" height="30" rx="5" fill="#8d95b0"/><circle cx="0" cy="-12" r="12" fill="#dfe3f0"/><rect x="-8" y="-18" width="16" height="10" rx="4" fill="#27304f"/></g>';
    return g;
  }

  const MAVZULAR = { kechki: kechki, qishki: qishki, choyxona: choyxona, bog: bog, neon: neon, kosmos: kosmos };

  /** Xona foni (faqat devor+pol+buyumlar). `statik` — canvas eksporti uchun. */
  function xonaSVG(nom, statik) {
    const p = "x" + ++idSoni;
    const ichki = (MAVZULAR[nom] || kechki)(p, Boolean(statik));
    return '<svg xmlns="http://www.w3.org/2000/svg" class="xona-svg" viewBox="0 0 400 540" width="400" height="540" preserveAspectRatio="xMidYMid slice">' + ichki + "</svg>";
  }

  /* ------------------------------------------------------------------ */
  /* Girlanda va iplar                                                  */
  /* ------------------------------------------------------------------ */

  const TAYANCH = [[0, 6], [133, 12], [267, 12], [400, 6]];
  const OSILISH = 40;
  const LAMPA_RANGI = ["#ffd166", "#ff8a3d", "#ff5a6e", "#7be0ad", "#6ec1ff"];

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

  /** Girlanda + osma iplar (soni = nechta bosh). `statik` — animatsiyasiz. */
  function girlandaIchki(soni, statik) {
    const p = "g" + ++idSoni;
    let yol = "M" + TAYANCH[0][0] + " " + TAYANCH[0][1];
    for (let i = 0; i < 3; i++) {
      const a = TAYANCH[i], b = TAYANCH[i + 1];
      yol += " Q" + (a[0] + b[0]) / 2 + " " + ((a[1] + b[1]) / 2 + OSILISH * 2) + " " + b[0] + " " + b[1];
    }
    let g = "<defs>";
    LAMPA_RANGI.forEach((r, i) => {
      g += '<radialGradient id="' + p + i + '"><stop offset="0" stop-color="' + r + '" stop-opacity=".95"/><stop offset=".45" stop-color="' + r + '" stop-opacity=".35"/><stop offset="1" stop-color="' + r + '" stop-opacity="0"/></radialGradient>';
    });
    g += "</defs>";
    // iplar (girlandadan orqada)
    for (let i = 0; i < Math.min(soni, SLOTLAR.length); i++) {
      const s = SLOTLAR[i];
      g += '<line x1="' + s.x + '" y1="' + girlandaY(s.x).toFixed(1) + '" x2="' + s.x + '" y2="' + (s.y - s.o / 2 + 4) + '" stroke="#f3dcb4" stroke-opacity=".8" stroke-width="1.8"/>';
    }
    g += '<path d="' + yol + '" fill="none" stroke="#2a1830" stroke-opacity=".8" stroke-width="2.6" stroke-linecap="round"/>';
    let n = 0;
    for (let i = 0; i < 3; i++) {
      for (const t of [0.14, 0.38, 0.62, 0.86]) {
        const x = TAYANCH[i][0] + t * (TAYANCH[i + 1][0] - TAYANCH[i][0]);
        const y = girlandaY(x);
        const r = n % LAMPA_RANGI.length;
        const kech = ((n * 0.37) % 2).toFixed(2);
        g += '<g ' + (statik ? "" : 'class="lampa" style="animation-delay:-' + kech + 's"') + ">" +
          '<circle cx="' + x.toFixed(1) + '" cy="' + (y + 5).toFixed(1) + '" r="15" fill="url(#' + p + r + ')"/>' +
          '<rect x="' + (x - 2).toFixed(1) + '" y="' + (y - 1).toFixed(1) + '" width="4" height="5" rx="1" fill="#150b22"/>' +
          '<ellipse cx="' + x.toFixed(1) + '" cy="' + (y + 8).toFixed(1) + '" rx="4.2" ry="5.4" fill="' + LAMPA_RANGI[r] + '"/>' +
          '<ellipse cx="' + (x - 1.4).toFixed(1) + '" cy="' + (y + 6).toFixed(1) + '" rx="1.2" ry="1.8" fill="#fff" opacity=".7"/></g>';
        n++;
      }
    }
    return g;
  }

  function girlandaSVG(soni, statik) {
    return '<svg xmlns="http://www.w3.org/2000/svg" class="girlanda" viewBox="0 0 400 540" width="400" height="540" aria-hidden="true">' + girlandaIchki(soni, statik) + "</svg>";
  }

  /** Rasm eksporti uchun: xona + iplar + girlanda, bitta statik SVG. */
  function fonSVG(nom, soni) {
    const x = xonaSVG(nom, true).replace(/<\/svg>$/, "");
    return x + girlandaIchki(soni, true) + "</svg>";
  }

  /* ------------------------------------------------------------------ */
  /* Quti (pochta qutisi) rasmi                                         */
  /* ------------------------------------------------------------------ */

  function qutiSVG(matn) {
    return '<svg xmlns="http://www.w3.org/2000/svg" class="quti-svg" viewBox="0 0 160 190" aria-hidden="true">' +
      '<ellipse cx="80" cy="182" rx="50" ry="6" fill="#000" opacity=".25"/>' +
      '<rect x="72" y="104" width="16" height="78" rx="3" fill="#8a5a2a"/><rect x="72" y="104" width="6" height="78" rx="3" fill="#a8703a"/>' +
      '<path d="M22 70 Q22 24 80 24 Q138 24 138 70 V108 H22Z" fill="#d9442f"/><path d="M22 70 Q22 24 80 24 Q138 24 138 70 H22Z" fill="#ef5a43"/>' +
      '<rect x="22" y="66" width="116" height="42" fill="#d9442f"/><rect x="22" y="104" width="116" height="8" rx="3" fill="#a8301f"/>' +
      '<rect x="44" y="74" width="72" height="9" rx="4.5" fill="#5a1a14"/>' +
      '<path d="M30 40 Q80 6 130 40 Q130 30 80 22 Q30 30 30 40Z" fill="#fff"/>' +
      '<path d="M138 50 H162 V68 H138Z" fill="#ffd166" transform="rotate(-12 138 60)"/><rect x="134" y="44" width="4" height="46" fill="#a8301f"/>' +
      '<text x="80" y="102" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="17" fill="#fff7ec">' + (matn || "2027") + "</text>" +
      '<path d="M50 54 L110 54 L80 36Z" fill="#fff7ec" opacity=".0"/></svg>';
  }

  /* ------------------------------------------------------------------ */
  /* Sahna                                                              */
  /* ------------------------------------------------------------------ */

  let zoomQiymati = 1;
  try { zoomQiymati = Number(localStorage.getItem("uydosh_zoom")) || 1; } catch (_) { zoomQiymati = 1; }
  zoomQiymati = Math.min(1.35, Math.max(0.75, zoomQiymati));

  const foiz = (v, j) => (v / j * 100).toFixed(3) + "%";

  function personaj(korinish, faqatBosh) {
    const d = el("div");
    d.innerHTML = window.Personaj.svg(korinish, faqatBosh ? { bosh: true } : undefined);
    return d.firstElementChild || d;
  }

  function dumaloqBosh(korinish, sinf) {
    const d = el("div", sinf);
    d.innerHTML = window.Personaj.svg(korinish, { bosh: true });
    return d;
  }

  function tugmaYasa(belgi, sinf, nom, bosilganda) {
    const b = el("button", "sahna-tugma " + sinf, belgi);
    b.type = "button";
    b.setAttribute("aria-label", nom);
    b.addEventListener("click", (e) => { e.stopPropagation(); U.tit(); bosilganda(); });
    return b;
  }

  /**
   * @param o.odam   {id, ism, xona, korinish, daraja, unvonlar?}
   * @param o.tablo  [{id, ism, korinish, togri, jami, tilak}]
   * @param o.menmi  o'zimning sahnamnimi
   * @param o.boshBosildi(id)  bosh bosilganda
   * @param o.bosJoyBosildi()  bo'sh ("?") o'rin bosilganda (faqat men)
   * @param o.tugmalar { ovoz, bezash, xonaTuri, uy, quti:{son, bosildi} }
   */
  function yasa(o) {
    const odam = o.odam;
    const r = el("div", "sahna" + (o.menmi ? " sahna-men" : ""));
    const xona = el("div", "sahna-xona");
    const ichi = el("div", "sahna-ichi");
    qosh(r, xona, ichi);

    const soni = Math.min(o.tablo.length, SLOTLAR.length);
    const gir = el("div", "girlanda-qatlam");
    gir.innerHTML = girlandaSVG(Math.max(soni, 3), false);
    qosh(ichi, gir);

    // Bo'sh o'rinlar: hech kim topshirmagan joyda "?" — sahna bo'm-bo'sh ko'rinmasin.
    for (let i = soni; i < (o.bosJoylar === false ? 0 : 3); i++) {
      const s = SLOTLAR[i];
      const sh = el(o.menmi ? "button" : "div", "osma osma-bosh", "?");
      if (o.menmi) { sh.type = "button"; sh.addEventListener("click", () => { U.tit(); if (o.bosJoyBosildi) o.bosJoyBosildi(); }); }
      sh.style.left = foiz(s.x - s.o / 2, E);
      sh.style.top = foiz(s.y - s.o / 2, B);
      sh.style.width = foiz(s.o, E);
      sh.style.animationDelay = "-" + (i * 1.1).toFixed(2) + "s";
      qosh(ichi, sh);
    }
    for (let i = 0; i < soni; i++) {
      const q = o.tablo[i], s = SLOTLAR[i];
      const b = el("button", "osma" + (i === 0 ? " birinchi" : ""));
      b.type = "button";
      b.style.left = foiz(s.x - s.o / 2, E);
      b.style.top = foiz(s.y - s.o / 2, B);
      b.style.width = foiz(s.o, E);
      b.style.animationDelay = "-" + ((i * 0.83) % 3).toFixed(2) + "s";
      b.setAttribute("aria-label", q.ism);
      const d = dumaloqBosh(q.korinish, "osma-doira");
      qosh(b, d, el("span", "osma-ball", q.togri + "/" + q.jami));
      if (i === 0) qosh(b, el("span", "toj", "👑"));
      if (q.tilak) qosh(b, el("span", "osma-tilak", "💌"));
      b.addEventListener("click", () => { U.tit(); if (o.boshBosildi) o.boshBosildi(q.id); });
      qosh(ichi, b);
    }

    const soya = el("div", "egasi-soya");
    const egasi = el("div", "egasi");
    qosh(ichi, soya, egasi);

    // Ustki qatlam: tugmalar va nom taxtasi (zoom'ga tushmaydi).
    const taxta = el("div", "taxta");
    const nomEl = el("div", "taxta-nom");
    const dar = el("div", "taxta-daraja");
    const unv = el("div", "taxta-unvon");
    qosh(taxta, nomEl, dar, unv);
    qosh(r, taxta);

    const t = o.tugmalar || {};
    if (t.ovoz) {
      const ov = tugmaYasa(U.ovozYoqilgan() ? "🔊" : "🔇", "sahna-ovoz", "Ovoz", () => {
        const yoq = !U.ovozYoqilgan();
        U.ovozniOrnat(yoq);
        ov.textContent = yoq ? "🔊" : "🔇";
        if (yoq) U.ovozChal("togri");
      });
      qosh(r, ov);
    }
    const ong = el("div", "sahna-ong");
    if (t.bezash) qosh(ong, tugmaYasa("🎨", "", "Bezash", t.bezash));
    if (t.xonaTuri) qosh(ong, tugmaYasa("🏠", "", "Xona turi", t.xonaTuri));
    if (t.uy) qosh(ong, tugmaYasa("🏡", "", "Mening xonam", t.uy));
    if (t.zoom !== false) {
      qosh(ong, tugmaYasa("＋", "yozuv", "Kattalashtirish", () => zoomOz(0.15)));
      qosh(ong, tugmaYasa("－", "yozuv", "Kichraytirish", () => zoomOz(-0.15)));
    }
    qosh(r, ong);

    if (t.quti) {
      const q = el("button", "sahna-quti");
      q.type = "button";
      q.setAttribute("aria-label", "Yangi yil qutisi");
      q.innerHTML = qutiSVG("2027");
      if (t.quti.son > 0) qosh(q, el("span", "sahna-quti-son", String(t.quti.son)));
      q.addEventListener("click", () => { U.tit(); t.quti.bosildi(); });
      qosh(r, q);
    }

    function zoomOz(d) {
      zoomQiymati = Math.min(1.35, Math.max(0.75, +(zoomQiymati + d).toFixed(2)));
      try { localStorage.setItem("uydosh_zoom", String(zoomQiymati)); } catch (_) { /* */ }
      zoomQoy();
    }
    function zoomQoy() { ichi.style.setProperty("--zoom", String(zoomQiymati)); }
    zoomQoy();

    let hozirgiXona = "";
    function korinishniOrnat(k, yangiOdam) {
      const x = xonaNomi(k);
      if (x !== hozirgiXona) {
        hozirgiXona = x;
        xona.innerHTML = xonaSVG(x, false);
        r.style.setProperty("--doira", tema(x).doira);
        r.style.setProperty("--doira-matn", tema(x).matn);
        r.dataset.xona = x;
      }
      egasi.replaceChildren(personaj(k, false));
      if (yangiOdam) odamniOrnat(yangiOdam);
    }
    function odamniOrnat(od) {
      nomEl.textContent = od.ism + "ning xonasi";
      dar.textContent = (od.xona ? od.xona + "-xona · " : "") + (od.daraja || "");
      unv.replaceChildren();
      // Taxtada faqat bitta unvon (joy tor); hammasi profil va yutuqlar varag'ida.
      const un = od.unvonlar || [];
      if (un.length) qosh(unv, el("span", "unvon-chip", un[0]), un.length > 1 ? el("span", "unvon-yana", "+" + (un.length - 1)) : null);
      unv.hidden = !(od.unvonlar && od.unvonlar.length);
    }
    odamniOrnat(odam);
    korinishniOrnat(odam.korinish);

    return { el: r, korinishniOrnat: korinishniOrnat, ichi: ichi };
  }

  U.sahna = {
    TEMALAR: TEMALAR, SLOTLAR: SLOTLAR, EGASI: EGASI, E: E, B: B,
    xonaNomi: xonaNomi, tema: tema, xonaSVG: xonaSVG, fonSVG: fonSVG, girlandaSVG: girlandaSVG,
    qutiSVG: qutiSVG, yasa: yasa, dumaloqBosh: dumaloqBosh,
  };
})();
