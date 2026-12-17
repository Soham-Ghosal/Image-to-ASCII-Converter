/*!
 * ASCII ART - built-in procedural sample gallery & text-to-image banner generator.
 */
(function (root, factory) {
  root.AsciiSamples = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function makeRng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makePlanet() {
    const W = 800, H = 600;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const rnd = makeRng(7);

    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0b1026");
    sky.addColorStop(1, "#1d0b33");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    const glow = (x, y, r, color) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg;
      g.fillRect(0, 0, W, H);
    };
    glow(650, 110, 320, "rgba(34,211,238,0.28)");
    glow(130, 520, 340, "rgba(139,92,246,0.35)");

    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.65})`;
      g.beginPath();
      g.arc(rnd() * W, rnd() * H, 0.4 + rnd() * 1.8, 0, Math.PI * 2);
      g.fill();
    }

    const cx = 400, cy = 310, R = 165;
    const ring = (front) => {
      g.save();
      g.translate(cx, cy);
      g.rotate(-0.32);
      g.beginPath();
      if (front) g.rect(-420, 0, 840, 240);
      else g.rect(-420, -240, 840, 240);
      g.clip();
      const colors = ["rgba(255,220,160,0.85)", "rgba(240,165,110,0.65)", "rgba(210,120,170,0.55)", "rgba(255,230,190,0.7)", "rgba(180,110,200,0.45)"];
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.ellipse(0, 0, 245 + k * 13, 56 + k * 3.2, 0, 0, Math.PI * 2);
        g.strokeStyle = colors[k];
        g.lineWidth = 9;
        g.stroke();
      }
      g.restore();
    };

    ring(false);
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.clip();
    const body = g.createRadialGradient(cx - 60, cy - 70, 10, cx, cy, R * 1.25);
    body.addColorStop(0, "#ffe2a0");
    body.addColorStop(0.35, "#f59e5b");
    body.addColorStop(0.7, "#9d3b7a");
    body.addColorStop(1, "#24092e");
    g.fillStyle = body;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    for (let i = 0; i < 16; i++) {
      const y = cy - R + i * ((R * 2) / 16);
      g.beginPath();
      g.moveTo(cx - R, y);
      for (let x = cx - R; x <= cx + R; x += 8) g.lineTo(x, y + Math.sin(x * 0.03 + i * 1.7) * 7);
      for (let x = cx + R; x >= cx - R; x -= 8) g.lineTo(x, y + 9 + Math.sin(x * 0.025 + i) * 6);
      g.closePath();
      g.fillStyle = i % 2 ? "rgba(255,240,220,0.10)" : "rgba(70,10,60,0.16)";
      g.fill();
    }
    const shade = g.createRadialGradient(cx - 70, cy - 80, R * 0.2, cx - 20, cy - 20, R * 1.15);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.7)");
    g.fillStyle = shade;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.restore();
    ring(true);
    return c;
  }

  function makePrism() {
    const W = 800, H = 600;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    g.fillStyle = "#06070d";
    g.fillRect(0, 0, W, H);

    g.save();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 14;
    g.shadowColor = "#ffffff";
    g.shadowBlur = 18;
    g.beginPath();
    g.moveTo(0, 390);
    g.lineTo(340, 290);
    g.stroke();
    g.restore();

    const bands = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#06b6d4", "#6366f1", "#a855f7"];
    bands.forEach((col, i) => {
      g.save();
      g.fillStyle = col;
      g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(450, 278 + i * 6);
      g.lineTo(800, 175 + i * 44);
      g.lineTo(800, 218 + i * 44);
      g.lineTo(445, 286 + i * 6);
      g.closePath();
      g.fill();
      g.restore();
    });

    g.save();
    const tri = new Path2D();
    tri.moveTo(400, 105);
    tri.lineTo(590, 445);
    tri.lineTo(210, 445);
    tri.closePath();
    const fill = g.createLinearGradient(250, 140, 550, 450);
    fill.addColorStop(0, "rgba(255,255,255,0.22)");
    fill.addColorStop(0.5, "rgba(139,92,246,0.16)");
    fill.addColorStop(1, "rgba(34,211,238,0.22)");
    g.fillStyle = fill;
    g.fill(tri);
    g.lineWidth = 8;
    g.strokeStyle = "#e0f2fe";
    g.shadowColor = "#22d3ee";
    g.shadowBlur = 24;
    g.stroke(tri);
    g.restore();
    return c;
  }

  function makeSunset() {
    const W = 800, H = 600;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    const sky = g.createLinearGradient(0, 0, 0, 390);
    sky.addColorStop(0, "#120726");
    sky.addColorStop(0.45, "#6d1b63");
    sky.addColorStop(0.82, "#f97316");
    sky.addColorStop(1, "#fde047");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, 390);

    const sunGrad = g.createLinearGradient(0, 110, 0, 370);
    sunGrad.addColorStop(0, "#fef08a");
    sunGrad.addColorStop(0.55, "#fb923c");
    sunGrad.addColorStop(1, "#ec4899");
    g.save();
    g.beginPath();
    g.arc(400, 265, 130, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = sunGrad;
    g.fillRect(260, 130, 280, 270);
    g.fillStyle = "#5b1557";
    for (let k = 0; k < 6; k++) g.fillRect(260, 275 + k * 19, 280, 3 + k * 1.6);
    g.restore();

    const drawRidge = (pts, color) => {
      g.beginPath();
      g.moveTo(0, 390);
      for (const [x, y] of pts) g.lineTo(x, y);
      g.lineTo(W, 390);
      g.closePath();
      g.fillStyle = color;
      g.fill();
    };
    drawRidge([[0, 340], [120, 250], [230, 315], [340, 270], [470, 310], [600, 235], [730, 300], [800, 270]], "#2c0d45");
    drawRidge([[0, 375], [90, 305], [190, 350], [305, 310], [420, 365], [560, 290], [690, 355], [800, 325]], "#140624");

    const water = g.createLinearGradient(0, 390, 0, H);
    water.addColorStop(0, "#1c0933");
    water.addColorStop(1, "#070412");
    g.fillStyle = water;
    g.fillRect(0, 390, W, H - 390);
    for (let y = 398; y < H; y += 11) {
      const t = (y - 390) / (H - 390);
      const rw = (1 - t * 0.65) * 230;
      g.fillStyle = `rgba(253, 186, 116, ${0.7 - t * 0.5})`;
      g.fillRect(400 - rw / 2, y, rw, 5);
    }
    return c;
  }

  function makeWave() {
    const W = 800, H = 600;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    // Deep indigo sky + crimson-gold rising sun
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0c1938");
    bg.addColorStop(0.65, "#163a6e");
    bg.addColorStop(1, "#091529");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const sun = g.createRadialGradient(570, 200, 10, 570, 200, 115);
    sun.addColorStop(0, "#fef3c7");
    sun.addColorStop(0.65, "#f87171");
    sun.addColorStop(1, "#b91c1c");
    g.fillStyle = sun;
    g.beginPath();
    g.arc(570, 200, 95, 0, Math.PI * 2);
    g.fill();

    // Layered stylized ocean waves with bright foam crests
    const layers = [
      { y: 310, amp: 52, freq: 0.0085, phase: 0.4, col: "#1d4ed8", foam: "#bae6fd" },
      { y: 375, amp: 64, freq: 0.0095, phase: 1.8, col: "#0284c7", foam: "#e0f2fe" },
      { y: 445, amp: 55, freq: 0.011, phase: 3.1, col: "#0f766e", foam: "#ffffff" },
      { y: 520, amp: 38, freq: 0.013, phase: 4.6, col: "#0b2545", foam: "#7dd3fc" },
    ];
    for (const l of layers) {
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) {
        const y = l.y + Math.sin(x * l.freq + l.phase) * l.amp + Math.cos(x * l.freq * 2.1) * 14;
        g.lineTo(x, y);
      }
      g.lineTo(W, H);
      g.closePath();
      g.fillStyle = l.col;
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = l.foam;
      g.stroke();
    }

    // Curling crest highlight
    g.save();
    g.beginPath();
    g.arc(285, 305, 110, Math.PI * 0.9, Math.PI * 2.05);
    g.lineWidth = 22;
    g.lineCap = "round";
    g.strokeStyle = "#f0f9ff";
    g.shadowColor = "#38bdf8";
    g.shadowBlur = 18;
    g.stroke();
    g.restore();
    return c;
  }

  function makeCat() {
    const W = 800, H = 600;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    const bg = g.createRadialGradient(400, 300, 40, 400, 300, 420);
    bg.addColorStop(0, "#1e1b4b");
    bg.addColorStop(1, "#05060b");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Subtle halo ring behind cat
    g.strokeStyle = "rgba(34,211,238,0.45)";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(400, 315, 225, 0, Math.PI * 2);
    g.stroke();

    // Ears
    const drawEar = (flip) => {
      g.save();
      g.translate(400, 315);
      g.scale(flip, 1);
      g.beginPath();
      g.moveTo(-145, -75);
      g.lineTo(-125, -210);
      g.lineTo(-28, -142);
      g.closePath();
      g.fillStyle = "#e2e8f0";
      g.fill();
      g.beginPath();
      g.moveTo(-125, -90);
      g.lineTo(-114, -172);
      g.lineTo(-50, -130);
      g.closePath();
      g.fillStyle = "#f472b6";
      g.fill();
      g.restore();
    };
    drawEar(1);
    drawEar(-1);

    // Head
    const head = g.createRadialGradient(365, 265, 20, 400, 325, 190);
    head.addColorStop(0, "#f8fafc");
    head.addColorStop(0.65, "#cbd5e1");
    head.addColorStop(1, "#64748b");
    g.fillStyle = head;
    g.beginPath();
    g.ellipse(400, 330, 168, 152, 0, 0, Math.PI * 2);
    g.fill();

    // Glowing emerald eyes
    for (const dx of [-64, 64]) {
      g.save();
      g.fillStyle = "#22c55e";
      g.shadowColor = "#4ade80";
      g.shadowBlur = 18;
      g.beginPath();
      g.ellipse(400 + dx, 310, 34, 28, dx < 0 ? 0.14 : -0.14, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = "#090a0f";
      g.beginPath();
      g.ellipse(400 + dx, 310, 10, 22, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(400 + dx - 8, 300, 6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Nose & mouth
    g.fillStyle = "#fb7185";
    g.beginPath();
    g.moveTo(382, 362);
    g.lineTo(418, 362);
    g.lineTo(400, 384);
    g.closePath();
    g.fill();

    g.strokeStyle = "#1e293b";
    g.lineWidth = 6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(400, 384);
    g.lineTo(400, 402);
    g.moveTo(400, 402);
    g.quadraticCurveTo(378, 422, 358, 402);
    g.moveTo(400, 402);
    g.quadraticCurveTo(422, 422, 442, 402);
    g.stroke();

    // Whiskers
    g.strokeStyle = "#38bdf8";
    g.lineWidth = 5;
    for (const side of [-1, 1]) {
      for (const [y1, y2] of [[-12, -26], [4, 6], [20, 36]]) {
        g.beginPath();
        g.moveTo(400 + side * 98, 378 + y1);
        g.lineTo(400 + side * 238, 378 + y2);
        g.stroke();
      }
    }
    return c;
  }

  /**
   * Render user-typed text (letters / word / multi-line banner) onto a high-res canvas
   * so it can be turned into ASCII & alphabet art with any charset, palette, or effect.
   */
  function makeTextBanner(text, opts) {
    const o = Object.assign({ style: "bold", fill: "gradient" }, opts || {});
    const raw = (typeof text === "string" ? text : "").trim() || "ASCII ART";
    const lines = raw.split(/\r?\n/).slice(0, 4).map((l) => l.slice(0, 28));
    const W = 960;
    const H = Math.max(380, 200 + lines.length * 140);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");

    // Dark backdrop so text shapes pop cleanly in ASCII (and invert nicely in light mode).
    g.fillStyle = "#000000";
    g.fillRect(0, 0, W, H);

    const fontMap = {
      bold: '900 %spx "Inter", Impact, "Arial Black", sans-serif',
      serif: '700 %spx Georgia, "Times New Roman", serif',
      mono: '700 %spx "JetBrains Mono", Consolas, monospace',
      outline: '900 %spx "Inter", Impact, "Arial Black", sans-serif',
    };
    const tpl = fontMap[o.style] || fontMap.bold;

    // Auto-fit font size so the longest line fills ~86% of canvas width.
    const maxW = W * 0.86;
    const maxH = (H * 0.78) / lines.length;
    let fs = Math.min(260, Math.floor(maxH * 0.92));
    while (fs > 28) {
      g.font = tpl.replace("%s", fs);
      const widest = Math.max(...lines.map((l) => g.measureText(l).width));
      if (widest <= maxW) break;
      fs -= 6;
    }

    g.font = tpl.replace("%s", fs);
    g.textAlign = "center";
    g.textBaseline = "middle";

    const lineGap = fs * 1.08;
    const startY = H / 2 - ((lines.length - 1) * lineGap) / 2;

    if (o.style === "outline") {
      g.lineWidth = Math.max(4, fs * 0.055);
      g.strokeStyle = "#ffffff";
      lines.forEach((line, i) => g.strokeText(line, W / 2, startY + i * lineGap));
      return c;
    }

    let paint = "#ffffff";
    if (o.fill === "gradient") {
      const grad = g.createLinearGradient(80, 0, W - 80, H);
      grad.addColorStop(0, "#a78bfa");
      grad.addColorStop(0.5, "#38bdf8");
      grad.addColorStop(1, "#34d399");
      paint = grad;
    } else if (o.fill === "fire") {
      const grad = g.createLinearGradient(0, startY - fs / 2, 0, H - 40);
      grad.addColorStop(0, "#fef08a");
      grad.addColorStop(0.5, "#fb923c");
      grad.addColorStop(1, "#ec4899");
      paint = grad;
    } else if (o.fill === "rainbow") {
      const grad = g.createLinearGradient(80, 0, W - 80, 0);
      grad.addColorStop(0, "#f43f5e");
      grad.addColorStop(0.25, "#f59e0b");
      grad.addColorStop(0.5, "#22c55e");
      grad.addColorStop(0.75, "#38bdf8");
      grad.addColorStop(1, "#a855f7");
      paint = grad;
    }

    // Subtle 3D bevel/shadow so ASCII gradients capture depth on every letter.
    g.shadowColor = "rgba(255,255,255,0.45)";
    g.shadowBlur = Math.max(6, fs * 0.08);
    g.fillStyle = paint;
    lines.forEach((line, i) => g.fillText(line, W / 2, startY + i * lineGap));
    return c;
  }

  const CATALOG = Object.freeze({
    planet: { fn: makePlanet, name: "sample-planet", label: "Sample · Ringed Planet" },
    prism: { fn: makePrism, name: "sample-prism", label: "Sample · Neon Prism" },
    sunset: { fn: makeSunset, name: "sample-sunset", label: "Sample · Mountain Sunset" },
    wave: { fn: makeWave, name: "sample-wave", label: "Sample · Ocean Wave" },
    cat: { fn: makeCat, name: "sample-cat", label: "Sample · Neon Cat" },
  });

  function makeSample(kind) {
    const item = CATALOG[kind] || CATALOG.planet;
    return { canvas: item.fn(), name: item.name, label: item.label };
  }

  return { CATALOG, makeSample, makeTextBanner };
});
