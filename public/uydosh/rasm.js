/*
 * Rasm eksporti — story (1080x1920) va kartochka (1080x1350) canvas'da chiziladi.
 *
 * Nega canvas, nega SVG-rasm emas: SVG <img> sifatida yuklanganda veb-shriftni
 * (Baloo 2) KO'RMAYDI, matn tizim shriftida chiqib xunuk bo'ladi. Shuning uchun
 * faqat shakllar (xona foni, personaj) SVG → Blob → Image → drawImage orqali,
 * BARCHA matn esa canvas fillText bilan chiziladi.
 */
(function () {
  "use strict";
  const U = window.Uy;
  const SHRIFT = '"Baloo 2", ui-rounded, system-ui, sans-serif';

  /* ------------------------------------------------------------------ */
  /* Yuklash yordamchilari                                              */
  /* ------------------------------------------------------------------ */

  /** Ildiz <svg> tegiga aniq width/height qo'yadi (Safari o'lchamsiz SVG'ni chizmaydi). */
  function tayyorla(svg, w, h) {
    return svg.replace(/<svg\b([^>]*)>/, (m, atr) => {
      const t = atr.replace(/\s(width|height)="[^"]*"/g, "");
      return '<svg width="' + w + '" height="' + h + '"' + t + ">";
    });
  }

  function svgYukla(svg, w, h) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([tayyorla(svg, w, h)], { type: "image/svg+xml" }));
      const r = new Image();
      r.onload = () => { URL.revokeObjectURL(url); resolve(r); };
      r.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Rasm chizilmadi")); };
      r.src = url;
    });
  }

  function rasmYukla(manzil) {
    return new Promise((resolve) => {
      const r = new Image();
      r.onload = () => resolve(r);
      r.onerror = () => resolve(null);
      r.src = manzil;
    });
  }

  async function shriftniKut() {
    try {
      await Promise.all([document.fonts.load('800 60px "Baloo 2"'), document.fonts.load('600 40px "Baloo 2"')]);
    } catch (_) { /* shrift yuklanmasa tizim shrifti bilan davom etamiz */ }
  }

  function viewBoxOl(svg) {
    const m = /viewBox="([\d.\s-]+)"/.exec(svg);
    const q = m ? m[1].trim().split(/\s+/).map(Number) : [0, 0, 200, 264];
    return { e: q[2], b: q[3] };
  }

  /** Personaj rasmi: to'liq tana yoki faqat bosh. Balandlik `bal` px. */
  async function personajRasmi(korinish, faqatBosh, bal) {
    const svg = window.Personaj.svg(korinish, faqatBosh ? { bosh: true } : undefined);
    const v = viewBoxOl(svg);
    const e = Math.round(bal * v.e / v.b);
    const rasm = await svgYukla(svg, e, Math.round(bal));
    return { rasm: rasm, e: e, b: bal };
  }

  /* ------------------------------------------------------------------ */
  /* Chizish yordamchilari                                              */
  /* ------------------------------------------------------------------ */

  function yaratCanvas(e, b) {
    const c = document.createElement("canvas");
    c.width = e; c.height = b;
    return c;
  }

  function yumaloqTort(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function yoz(c, matn, x, y, o) {
    o = o || {};
    c.save();
    c.font = (o.vazn || 800) + " " + (o.olcham || 48) + "px " + SHRIFT;
    c.textAlign = o.tekis || "left";
    c.textBaseline = o.chiziq || "alphabetic";
    if (o.soya) { c.shadowColor = o.soya; c.shadowBlur = o.soyaYoyi || 0; c.shadowOffsetY = o.soyaY === undefined ? 4 : o.soyaY; }
    if (o.kontur) { c.lineWidth = o.konturQ || 8; c.strokeStyle = o.kontur; c.lineJoin = "round"; c.strokeText(matn, x, y); }
    c.fillStyle = o.rang || "#fff";
    c.fillText(matn, x, y);
    c.restore();
  }

  function qatorlarga(c, matn, maxE, olcham, vazn) {
    c.save();
    c.font = (vazn || 600) + " " + olcham + "px " + SHRIFT;
    const sozlar = String(matn).split(/\s+/);
    const q = [];
    let joriy = "";
    for (const s of sozlar) {
      const t = joriy ? joriy + " " + s : s;
      if (c.measureText(t).width > maxE && joriy) { q.push(joriy); joriy = s; }
      else joriy = t;
    }
    if (joriy) q.push(joriy);
    c.restore();
    return q;
  }

  function kapsula(c, matn, x, y, o) {
    o = o || {};
    c.save();
    c.font = (o.vazn || 800) + " " + (o.olcham || 40) + "px " + SHRIFT;
    const e = c.measureText(matn).width + (o.chekka || 40);
    const b = (o.olcham || 40) * 1.5;
    const x0 = o.tekis === "center" ? x - e / 2 : o.tekis === "right" ? x - e : x;
    yumaloqTort(c, x0, y, e, b, b / 2);
    c.fillStyle = o.fon || "#ff8a3d";
    if (o.soya) { c.shadowColor = "rgba(0,0,0,.35)"; c.shadowOffsetY = 6; }
    c.fill();
    c.shadowColor = "transparent";
    if (o.chiziq) { c.lineWidth = 4; c.strokeStyle = o.chiziq; c.stroke(); }
    c.restore();
    yoz(c, matn, x0 + e / 2, y + b * 0.7, { olcham: o.olcham || 40, vazn: o.vazn || 800, rang: o.rang || "#fff", tekis: "center" });
    return { e: e, b: b };
  }

  /* ------------------------------------------------------------------ */
  /* Sahna (xona + tablo + personaj)                                    */
  /* ------------------------------------------------------------------ */

  /**
   * Sahnani (400x540 birlik) `k` masshtab bilan, `oy` px pastga surib chizadi.
   * Tepa/pastdagi bo'sh joyni chaqiruvchi o'zi to'ldiradi.
   */
  async function sahnaChiz(c, odam, tablo, k, oy) {
    const S = U.sahna;
    const nom = S.xonaNomi(odam.korinish);
    const tm = S.tema(nom);
    const soni = Math.min(tablo.length, S.SLOTLAR.length);
    const [fon, ego] = await Promise.all([
      svgYukla(S.fonSVG(nom, Math.max(soni, 3)), Math.round(400 * k), Math.round(540 * k)),
      personajRasmi(odam.korinish, false, Math.round(S.EGASI.e * k * 264 / 200)),
    ]);
    c.drawImage(fon, 0, oy, 400 * k, 540 * k);

    const boshlar = await Promise.all(tablo.slice(0, soni).map((q, i) => personajRasmi(q.korinish, true, Math.round(S.SLOTLAR[i].o * k))));
    for (let i = 0; i < soni; i++) {
      const q = tablo[i], s = S.SLOTLAR[i];
      const cx = s.x * k, cy = s.y * k + oy, r = s.o * k / 2;
      c.save();
      c.shadowColor = "rgba(0,0,0,.35)"; c.shadowOffsetY = 5 * k / 2.7;
      c.beginPath(); c.arc(cx, cy, r, 0, 6.283); c.fillStyle = "#fff7ec"; c.fill();
      c.restore();
      c.save();
      c.beginPath(); c.arc(cx, cy, r - 3 * k / 2.7, 0, 6.283); c.clip();
      c.fillStyle = tm.doira; c.fillRect(cx - r, cy - r, r * 2, r * 2);
      c.drawImage(boshlar[i].rasm, cx - r, cy - r, r * 2, r * 2);
      c.restore();
      if (i === 0) {
        c.beginPath(); c.arc(cx, cy, r, 0, 6.283); c.lineWidth = 6; c.strokeStyle = "#ffd166"; c.stroke();
        yoz(c, "👑", cx, cy - r + 6, { olcham: 60 * k / 2.7, tekis: "center" });
      }
      const ol = (i === 0 ? 30 : 24) * k / 2.7;
      kapsula(c, q.togri + "/" + q.jami, cx, cy + r - ol * 0.4, { tekis: "center", olcham: ol, fon: i === 0 ? "#ffd166" : "#ff8a3d", rang: i === 0 ? "#6a3d00" : "#fff", chiziq: "#fff7ec", chekka: ol });
      if (q.tilak) yoz(c, "💌", cx + r * 0.8, cy - r * 0.7, { olcham: 30 * k / 2.7, tekis: "center" });
    }

    // soya + personaj
    const ex = (S.EGASI.x + S.EGASI.e / 2) * k;
    c.save();
    c.fillStyle = "rgba(0,0,0,.28)";
    c.beginPath(); c.ellipse(ex, S.EGASI.past * k + oy - 2, 84 * k, 9 * k, 0, 0, 6.283); c.fill();
    c.restore();
    c.drawImage(ego.rasm, ex - ego.e / 2, S.EGASI.past * k + oy - ego.b, ego.e, ego.b);
  }

  function nomTaxtasi(c, odam, x, y) {
    const mat = odam.ism + "ning xonasi" + (odam.xona ? " · " + odam.xona + "-xona" : "");
    const q = kapsula(c, mat, x, y, { olcham: 42, fon: "rgba(42,18,56,.82)", chiziq: "#ffd166", soya: true, chekka: 56 });
    if (odam.daraja) kapsula(c, odam.daraja, x, y + q.b + 14, { olcham: 32, fon: "#ffd166", rang: "#5c3500", chekka: 40 });
  }

  /**
   * Tablo rasmi. turi: "story" (1080x1920) yoki "karta" (1080x1350, guruhga).
   */
  async function tabloRasmi(odam, tablo, turi) {
    await shriftniKut();
    const S = U.sahna;
    const k = 2.7;
    const story = turi === "story";
    const e = 1080, b = story ? 1920 : 1350;
    const c = yaratCanvas(e, b);
    const x = c.getContext("2d");
    const tm = S.tema(S.xonaNomi(odam.korinish));
    const oy = story ? 230 : 0;
    const g = x.createLinearGradient(0, 0, 0, b);
    g.addColorStop(0, tm.devor); g.addColorStop(0.7, tm.devor); g.addColorStop(1, tm.pol);
    x.fillStyle = g; x.fillRect(0, 0, e, b);
    await sahnaChiz(x, odam, tablo, k, oy);

    if (story) {
      yoz(x, "🏠 UYDOSHLAR", 540, 92, { olcham: 44, tekis: "center", rang: tm.matn, vazn: 800 });
      nomTaxtasi(x, odam, 60, 120);
      const sh = x.createLinearGradient(0, 1688, 0, 1920);
      sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.55)");
      x.fillStyle = sh; x.fillRect(0, 1650, e, 270);
      yoz(x, "Meni qanchalik taniysan? 🎯", 540, 1770, { olcham: 78, tekis: "center", rang: "#fff7ec", soya: "rgba(0,0,0,.5)", soyaY: 6 });
      yoz(x, "Uydoshlar o'yiniga kir — tabloga osil", 540, 1850, { olcham: 44, tekis: "center", rang: "#ffd166", vazn: 700 });
    } else {
      nomTaxtasi(x, odam, 36, 40);
      // Pastda joy yo'q (oyoqlar 1290 da) — taklif tepada, nom taxtasining yonida.
      kapsula(x, "🎯 Taniysanmi?", 1044, 40, { tekis: "right", olcham: 42, fon: "#ff8a3d", chekka: 48, soya: true });
    }
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* Natija kartasi (story)                                             */
  /* ------------------------------------------------------------------ */

  async function natijaRasmi(men, egasi, togri, jami, izoh) {
    await shriftniKut();
    const c = yaratCanvas(1080, 1920);
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 1920);
    g.addColorStop(0, "#2b1240"); g.addColorStop(0.6, "#5b2a6a"); g.addColorStop(1, "#c2551e");
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    fonNaqshi(x, 1080, 1920, 7);
    yoz(x, "🏠 UYDOSHLAR", 540, 150, { olcham: 52, tekis: "center", rang: "#ffd166" });
    const [o1, o2] = await Promise.all([personajRasmi(egasi.korinish, false, 620), personajRasmi(men.korinish, false, 520)]);
    x.drawImage(o1.rasm, 80, 300, o1.e, o1.b);
    x.drawImage(o2.rasm, 1000 - o2.e, 400, o2.e, o2.b);
    yoz(x, togri + "/" + jami, 540, 1180, { olcham: 300, tekis: "center", rang: "#fff7ec", soya: "rgba(0,0,0,.45)", soyaY: 12 });
    yoz(x, men.ism + " → " + egasi.ism, 540, 1290, { olcham: 66, tekis: "center", rang: "#ffd166" });
    const q = qatorlarga(x, izoh || "", 880, 54, 700).slice(0, 3);
    q.forEach((s, i) => yoz(x, s, 540, 1400 + i * 70, { olcham: 54, tekis: "center", rang: "#fff7ec", vazn: 700 }));
    kapsula(x, "Sen ham o'yna — meni qanchalik taniysan? 🎯", 540, 1700, { tekis: "center", olcham: 46, fon: "#ff8a3d", chekka: 70, soya: true });
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* Yil yakuni slaydi (story)                                          */
  /* ------------------------------------------------------------------ */

  const YIL_FONLARI = [["#2b1240", "#7a2f6a"], ["#12305a", "#2b1240"], ["#5a1f2b", "#c2551e"], ["#0f3a2f", "#2b1240"], ["#3a1a5a", "#e0663a"]];

  async function yilRasmi(slayd, men, indeks) {
    await shriftniKut();
    const c = yaratCanvas(1080, 1920);
    const x = c.getContext("2d");
    const f = YIL_FONLARI[(indeks || 0) % YIL_FONLARI.length];
    const g = x.createLinearGradient(0, 0, 0, 1920);
    g.addColorStop(0, f[0]); g.addColorStop(1, f[1]);
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    fonNaqshi(x, 1080, 1920, 3 + (indeks || 0));
    yoz(x, "🗓 UYDOSHLAR 2026", 540, 150, { olcham: 54, tekis: "center", rang: "#ffd166" });
    yoz(x, slayd.emoji || "✨", 540, 520, { olcham: 300, tekis: "center" });
    const q1 = qatorlarga(x, slayd.sarlavha || "", 900, 72, 800).slice(0, 2);
    q1.forEach((s, i) => yoz(x, s, 540, 700 + i * 84, { olcham: 72, tekis: "center", rang: "#fff7ec" }));
    if (slayd.raqam !== undefined && slayd.raqam !== null) {
      yoz(x, String(slayd.raqam), 540, 1050, { olcham: 280, tekis: "center", rang: "#ffd166", soya: "rgba(0,0,0,.4)", soyaY: 12 });
    }
    const q2 = qatorlarga(x, slayd.izoh || "", 880, 52, 600).slice(0, 4);
    q2.forEach((s, i) => yoz(x, s, 540, 1190 + i * 66, { olcham: 52, tekis: "center", rang: "#fff7ec", vazn: 600 }));
    const m = await personajRasmi(men.korinish, false, 420);
    x.drawImage(m.rasm, 540 - m.e / 2, 1380, m.e, m.b);
    yoz(x, men.ism, 540, 1860, { olcham: 54, tekis: "center", rang: "#ffd166" });
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* Tabriknoma (1080x1350), 4 dizayn                                   */
  /* ------------------------------------------------------------------ */

  const KARTA_NOMLARI = ["Qor kechasi", "Chiroqlar", "Choyxona", "Kosmos"];
  const kartaRasmlari = {};

  /** /uydosh/karta/karta-N.jpg bo'lsa ishlatiladi, yo'q bo'lsa o'z gradientimiz. */
  function kartaFoni(n) {
    if (!kartaRasmlari[n]) kartaRasmlari[n] = rasmYukla("/uydosh/karta/karta-" + n + ".jpg");
    return kartaRasmlari[n];
  }

  function fonNaqshi(x, e, b, urug) {
    let s = urug * 9301 + 49297;
    const t = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    x.save();
    for (let i = 0; i < 46; i++) {
      x.globalAlpha = 0.08 + t() * 0.14;
      x.fillStyle = i % 3 ? "#fff7ec" : "#ffd166";
      x.beginPath(); x.arc(t() * e, t() * b, 3 + t() * 9, 0, 6.283); x.fill();
    }
    x.restore();
  }

  function dizaynFoni(x, n, e, b) {
    const renglar = [
      ["#16164a", "#4a2a7a", "#8a3a8a"],
      ["#3a1450", "#a23a3a", "#e0663a"],
      ["#c2653a", "#8e3a24", "#5a1a26"],
      ["#04021a", "#1c0e4a", "#4a1a7a"],
    ][n - 1];
    const g = x.createLinearGradient(0, 0, 0, b);
    g.addColorStop(0, renglar[0]); g.addColorStop(0.55, renglar[1]); g.addColorStop(1, renglar[2]);
    x.fillStyle = g; x.fillRect(0, 0, e, b);
    fonNaqshi(x, e, b, n * 5);
    if (n === 1) {
      x.fillStyle = "#fff1c4"; x.beginPath(); x.arc(880, 330, 70, 0, 6.283); x.fill();
      x.fillStyle = "#4a2a7a"; x.beginPath(); x.arc(910, 310, 62, 0, 6.283); x.fill();
      x.fillStyle = "#f4f9ff";
      for (let i = 0; i < 8; i++) { x.beginPath(); x.ellipse(i * 160, 1340, 150, 70, 0, 0, 6.283); x.fill(); }
    } else if (n === 2) {
      const ranglar = ["#ffd166", "#ff8a3d", "#ff5a6e", "#7be0ad", "#6ec1ff"];
      x.strokeStyle = "#2a1830"; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 60); x.quadraticCurveTo(540, 260, 1080, 60); x.stroke();
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9;
        const px = t * 1080, py = 2 * (1 - t) * t * 260 + (1 - t) * (1 - t) * 60 + t * t * 60;
        x.fillStyle = ranglar[i % 5]; x.shadowColor = ranglar[i % 5]; x.shadowBlur = 40;
        x.beginPath(); x.ellipse(px, py + 26, 17, 24, 0, 0, 6.283); x.fill();
      }
      x.shadowBlur = 0;
    } else if (n === 3) {
      x.fillStyle = "#2f2a6b"; x.fillRect(0, 1180, e, 90);
      x.fillStyle = "#fff1d6";
      for (let i = -1; i < 14; i++) { x.beginPath(); x.moveTo(i * 90, 1225); x.lineTo(i * 90 + 45, 1190); x.lineTo(i * 90 + 90, 1225); x.lineTo(i * 90 + 45, 1260); x.closePath(); x.fill(); }
      x.fillStyle = "#f2c14e"; x.fillRect(0, 1180, e, 10); x.fillRect(0, 1260, e, 10);
      x.fillStyle = "rgba(122,31,43,.55)"; x.beginPath(); x.arc(900, 250, 180, 0, 6.283); x.fill();
      x.strokeStyle = "#f2c14e"; x.lineWidth = 6; x.setLineDash([16, 14]); x.beginPath(); x.arc(900, 250, 150, 0, 6.283); x.stroke(); x.setLineDash([]);
    } else {
      x.fillStyle = "#e8a65a"; x.beginPath(); x.arc(900, 300, 90, 0, 6.283); x.fill();
      x.strokeStyle = "#e8c37a"; x.lineWidth = 14; x.beginPath(); x.ellipse(900, 300, 150, 34, -0.3, 0, 6.283); x.stroke();
      x.fillStyle = "#c9503a"; x.beginPath(); x.arc(40, 1180, 190, 0, 6.283); x.fill();
    }
  }

  /**
   * @param n dizayn 1..4
   * @param o {men, kimga (ism), matn, olchov (1 — to'liq, 0.5 — ko'rinish)}
   */
  async function tabrikRasmi(n, o) {
    await shriftniKut();
    const kk = o.olchov || 1;
    const E = 1080, Bq = 1350;
    const c = yaratCanvas(Math.round(E * kk), Math.round(Bq * kk));
    const x = c.getContext("2d");
    x.scale(kk, kk);
    const foniRasm = await kartaFoni(n);
    if (foniRasm) {
      const s = Math.max(E / foniRasm.width, Bq / foniRasm.height);
      x.drawImage(foniRasm, (E - foniRasm.width * s) / 2, (Bq - foniRasm.height * s) / 2, foniRasm.width * s, foniRasm.height * s);
      x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(0, 0, E, Bq);
    } else {
      dizaynFoni(x, n, E, Bq);
    }
    yoz(x, "Yangi yil muborak!", 540, 200, { olcham: 112, tekis: "center", rang: "#ffd166", soya: "rgba(0,0,0,.5)", soyaY: 8 });
    yoz(x, "🎉  ✨  🎁  ✨  🎉", 540, 290, { olcham: 62, tekis: "center" });
    if (o.kimga) yoz(x, "Aziz " + o.kimga + "!", 540, 400, { olcham: 78, tekis: "center", rang: "#fff7ec", soya: "rgba(0,0,0,.45)", soyaY: 6 });
    const m = await personajRasmi(o.men.korinish, false, 640);
    x.save(); x.fillStyle = "rgba(0,0,0,.28)"; x.beginPath(); x.ellipse(250, 1290, 150, 22, 0, 0, 6.283); x.fill(); x.restore();
    x.drawImage(m.rasm, 250 - m.e / 2, 1296 - m.b, m.e, m.b);
    // xabar pufagi
    const matn = (o.matn || "").trim() || "Yangi yilda barcha orzularing ushalsin! Bir uyda yashaganimizdan xursandman 🏠";
    const q = qatorlarga(x, matn, 470, 44, 700).slice(0, 8);
    const bx = 500, bw = 540, by = 480, bb = 130 + q.length * 58 + 70;
    x.save();
    x.shadowColor = "rgba(0,0,0,.4)"; x.shadowOffsetY = 12; x.shadowBlur = 24;
    yumaloqTort(x, bx, by, bw, bb, 44); x.fillStyle = "#fff7ec"; x.fill();
    x.restore();
    x.fillStyle = "#fff7ec"; x.beginPath(); x.moveTo(bx + 4, by + bb - 120); x.lineTo(bx - 50, by + bb - 60); x.lineTo(bx + 4, by + bb - 40); x.closePath(); x.fill();
    q.forEach((s, i) => yoz(x, s, bx + 36, by + 92 + i * 58, { olcham: 44, vazn: 700, rang: "#2a1f2d" }));
    yoz(x, "— " + o.men.ism, bx + bw - 36, by + bb - 34, { olcham: 50, tekis: "right", rang: "#c2551e" });
    return c;
  }

  U.rasm = {
    tabloRasmi: tabloRasmi, natijaRasmi: natijaRasmi, yilRasmi: yilRasmi, tabrikRasmi: tabrikRasmi,
    KARTA_NOMLARI: KARTA_NOMLARI,
  };
})();
