/*!
 * ASCII ART - UI controller.
 */
(function () {
  "use strict";

  const { CHARSETS, convert, gridSize } = window.AsciiConverter;
  const Render = window.AsciiRender;

  // ------------------------------------------------------------------ config
  const STORAGE_KEY = "ascii-art:settings:v2";
  const VALID_CHARSETS = new Set([...Object.keys(CHARSETS), "custom"]);
  const VALID_PALETTES = new Set(["mono", "color", "matrix", "amber", "neon"]);
  const THEMES = {
    dark: { bg: "#0b0d12", fg: "#e8e9ee" },
    light: { bg: "#ffffff", fg: "#16181d" },
  };
  const DEFAULTS = Object.freeze({
    charset: "simple",
    custom: " .oO@",
    palette: "mono",
    invert: false,
    dither: false,
    width: 120,
    brightness: 1,
    contrast: 1,
    saturation: 1,
    aspect: null, // null = auto (match the preview font)
    bg: "dark",
    fit: true,
    zoom: 8,
  });

  // ------------------------------------------------------------------ state
  let settings = loadSettings();
  let source = null; // { image, width, height, name, url }
  let pixelCache = null;
  let lastResult = null;
  let charRatio = 0.6;
  let renderQueued = false;
  let stopIntro = null;
  let comparing = false;
  let splitPct = 50;

  // Webcam state
  let camStream = null;
  let camRaf = 0;
  let camCanvas = null;
  let camCtx = null;

  // ------------------------------------------------------------------ elements
  const $ = (id) => document.getElementById(id);
  const el = {
    fileInput: $("file-input"),
    dropzone: $("dropzone"),
    thumb: $("thumb"),
    camVideo: $("cam-video"),
    camBtn: $("cam-btn"),
    camBtn2: $("cam-btn-2"),
    camBtnLabel: $("cam-btn-label"),
    fileMeta: $("file-meta"),
    sampleBtn2: $("sample-btn-2"),
    chooseBtn: $("choose-btn"),
    charsetGroup: $("charset-group"),
    customWrap: $("custom-wrap"),
    customChars: $("custom-chars"),
    reverseCustomBtn: $("reverse-custom-btn"),
    customHint: $("custom-hint"),
    paletteGroup: $("palette-group"),
    invert: $("opt-invert"),
    dither: $("opt-dither"),
    width: $("opt-width"),
    brightness: $("opt-brightness"),
    contrast: $("opt-contrast"),
    satField: $("sat-field"),
    saturation: $("opt-saturation"),
    aspect: $("opt-aspect"),
    bgGroup: $("bg-group"),
    fit: $("opt-fit"),
    zoom: $("opt-zoom"),
    resetBtn: $("reset-btn"),
    liveBadge: $("live-badge"),
    dims: $("dims"),
    timing: $("timing"),
    snapBtn: $("snap-btn"),
    compareBtn: $("compare-btn"),
    copyBtn: $("copy-btn"),
    copyLabel: $("copy-label"),
    txtBtn: $("txt-btn"),
    htmlBtn: $("html-btn"),
    pngBtn: $("png-btn"),
    stage: $("stage"),
    empty: $("empty-state"),
    introArt: $("intro-art"),
    artWrap: $("art-wrap"),
    output: $("output"),
    compareLayer: $("compare-layer"),
    compareImg: $("compare-img"),
    compareDivider: $("compare-divider"),
    dropOverlay: $("drop-overlay"),
    toast: $("toast"),
  };

  // ------------------------------------------------------------------ helpers
  const round2 = (n) => Math.round(n * 100) / 100;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const num = (v, fallback, lo, hi) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback);

  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (!raw || typeof raw !== "object") return Object.assign({}, DEFAULTS);
      return {
        charset: VALID_CHARSETS.has(raw.charset) ? raw.charset : DEFAULTS.charset,
        custom: typeof raw.custom === "string" ? raw.custom : DEFAULTS.custom,
        palette: VALID_PALETTES.has(raw.palette) ? raw.palette : DEFAULTS.palette,
        invert: Boolean(raw.invert),
        dither: Boolean(raw.dither),
        width: Math.round(num(raw.width, DEFAULTS.width, 20, 300)),
        brightness: num(raw.brightness, DEFAULTS.brightness, 0, 2),
        contrast: num(raw.contrast, DEFAULTS.contrast, 0, 3),
        saturation: num(raw.saturation, DEFAULTS.saturation, 0, 2.5),
        aspect: raw.aspect == null ? null : num(raw.aspect, 0.6, 0.3, 1),
        bg: raw.bg === "light" ? "light" : "dark",
        fit: raw.fit === undefined ? DEFAULTS.fit : Boolean(raw.fit),
        zoom: num(raw.zoom, DEFAULTS.zoom, 2, 24),
      };
    } catch (_) {
      return Object.assign({}, DEFAULTS);
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {
      /* storage unavailable (private mode) - settings just won't persist */
    }
  }

  function update(patch) {
    Object.assign(settings, patch);
    saveSettings();
    syncUI();
    scheduleRender();
  }

  function measureCharRatio() {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = "100px " + Render.MONO_STACK;
    const w = ctx.measureText("M").width / 100;
    return w > 0.3 && w < 1 ? w : 0.6;
  }

  function effectiveAspect() {
    return settings.aspect == null ? round2(charRatio) : settings.aspect;
  }

  function customIsValid() {
    return Array.from(settings.custom || "").length >= 2;
  }

  function activeCharset() {
    if (settings.charset === "custom") return customIsValid() ? settings.custom : CHARSETS.simple;
    return CHARSETS[settings.charset] || CHARSETS.simple;
  }

  function setFill(range) {
    const min = parseFloat(range.min);
    const max = parseFloat(range.max);
    const pct = clamp(((parseFloat(range.value) - min) / (max - min)) * 100, 0, 100);
    range.style.setProperty("--fill", pct + "%");
  }

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return "";
    const units = ["B", "KB", "MB", "GB"];
    let i = 0;
    while (bytes >= 1024 && i < units.length - 1) {
      bytes /= 1024;
      i++;
    }
    return (i === 0 ? bytes : bytes.toFixed(1)) + " " + units[i];
  }

  function baseName() {
    const name = (source && source.name) || "ascii-art";
    return name.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-") + "-ascii";
  }

  let toastTimer = 0;
  function toast(message, isError) {
    el.toast.textContent = message;
    el.toast.classList.toggle("is-error", !!isError);
    el.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("is-visible"), 2400);
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ------------------------------------------------------------------ UI sync
  function syncUI() {
    for (const chip of el.charsetGroup.querySelectorAll(".chip")) {
      const active = chip.dataset.charset === settings.charset;
      chip.setAttribute("aria-checked", String(active));
      chip.tabIndex = active ? 0 : -1;
    }
    el.customWrap.hidden = settings.charset !== "custom";
    if (el.customChars.value !== settings.custom) el.customChars.value = settings.custom;
    const valid = customIsValid();
    el.customChars.classList.toggle("is-invalid", !valid);
    el.customHint.classList.toggle("is-error", !valid);
    el.customHint.textContent = valid
      ? "Order from lightest to heaviest. At least 2 characters."
      : "Add at least 2 characters (using Simple meanwhile).";

    for (const p of el.paletteGroup.querySelectorAll(".pal-btn")) {
      const active = p.dataset.palette === settings.palette;
      p.setAttribute("aria-checked", String(active));
      p.tabIndex = active ? 0 : -1;
    }
    el.satField.hidden = settings.palette !== "color";

    el.invert.checked = settings.invert;
    el.dither.checked = settings.dither;
    el.fit.checked = settings.fit;

    el.width.value = settings.width;
    el.brightness.value = settings.brightness;
    el.contrast.value = settings.contrast;
    el.saturation.value = settings.saturation;
    el.aspect.value = effectiveAspect();

    if (!settings.fit) {
      el.zoom.value = settings.zoom;
      $("val-zoom").textContent = settings.zoom + "px";
    } else if (!lastResult) {
      el.zoom.value = settings.zoom;
      $("val-zoom").textContent = "auto · fit";
    }

    $("val-width").textContent = settings.width + " cols";
    $("val-brightness").textContent = Math.round(settings.brightness * 100) + "%";
    $("val-contrast").textContent = Math.round(settings.contrast * 100) + "%";
    $("val-saturation").textContent = Math.round(settings.saturation * 100) + "%";
    $("val-aspect").textContent = effectiveAspect().toFixed(2) + (settings.aspect == null ? " auto" : "");

    for (const r of [el.width, el.brightness, el.contrast, el.saturation, el.aspect, el.zoom]) setFill(r);

    for (const b of el.bgGroup.querySelectorAll("button")) {
      const active = b.dataset.bg === settings.bg;
      b.setAttribute("aria-checked", String(active));
      b.tabIndex = active ? 0 : -1;
    }
    el.stage.dataset.bg = settings.bg;
    el.stage.dataset.palette = settings.palette;
  }

  function setComparing(on) {
    comparing = Boolean(on) && Boolean(source) && !camStream;
    el.compareBtn.setAttribute("aria-pressed", String(comparing));
    el.compareLayer.hidden = !comparing;
    if (comparing && source) el.compareImg.src = source.url;
  }

  function setSplit(pct) {
    splitPct = clamp(pct, 0, 100);
    el.compareLayer.style.setProperty("--split", splitPct.toFixed(1) + "%");
    el.compareDivider.setAttribute("aria-valuenow", String(Math.round(splitPct)));
  }

  // ------------------------------------------------------------------ pixels
  /** High-quality downscale (repeated halving) preserving transparency for clean dark & light modes. */
  function sampleSource(cols, rows) {
    if (pixelCache && pixelCache.source === source && pixelCache.w === cols && pixelCache.h === rows) {
      return pixelCache.data;
    }
    let cur = source.image;
    let cw = source.width;
    let ch = source.height;

    const makeCanvas = (w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      return { c, ctx };
    };

    while (cw / 2 >= cols * 2 && ch / 2 >= rows * 2) {
      const nw = Math.max(1, Math.round(cw / 2));
      const nh = Math.max(1, Math.round(ch / 2));
      const step = makeCanvas(nw, nh);
      step.ctx.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh);
      cur = step.c;
      cw = nw;
      ch = nh;
    }
    const out = makeCanvas(cols, rows);
    out.ctx.drawImage(cur, 0, 0, cw, ch, 0, 0, cols, rows);
    const data = out.ctx.getImageData(0, 0, cols, rows).data;
    pixelCache = { source, w: cols, h: rows, data };
    return data;
  }

  // ------------------------------------------------------------------ render
  function scheduleRender() {
    if (camStream || renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      render();
    });
  }

  function renderPixels(pixels, cols, rows) {
    const t0 = performance.now();
    lastResult = convert(pixels, cols, rows, {
      charset: activeCharset(),
      invert: settings.invert,
      color: settings.palette === "color",
      dither: settings.dither,
      brightness: settings.brightness,
      contrast: settings.contrast,
      saturation: settings.saturation,
    });
    Render.renderPreview(el.output, lastResult);
    fitOutput();

    const ms = Math.max(1, Math.round(performance.now() - t0));
    el.dims.textContent = cols + " × " + rows;
    el.timing.hidden = false;
    el.timing.textContent = (cols * rows).toLocaleString() + " chars · " + ms + " ms";
  }

  function render() {
    if (!source) return;
    const { width: cols, height: rows } = gridSize(source.width, source.height, settings.width, effectiveAspect());
    const pixels = sampleSource(cols, rows);
    renderPixels(pixels, cols, rows);
  }

  function fitOutput() {
    if (!lastResult) return;
    let fs;
    if (settings.fit) {
      const pad = 32; // matches .ascii padding (16px * 2)
      const availW = Math.max(40, el.stage.clientWidth - pad);
      const availH = Math.max(40, el.stage.clientHeight - pad);
      fs = Math.min(availW / (lastResult.width * charRatio), availH / lastResult.height);
      fs = clamp(Math.floor(fs * 10) / 10, 1, 40);
      el.output.style.fontSize = fs + "px";

      // Guard against subpixel font-hinting overflow so Fit never shows tiny scrollbars.
      const overW = el.output.offsetWidth - el.stage.clientWidth;
      const overH = el.output.offsetHeight - el.stage.clientHeight;
      if (overW > 0 || overH > 0) {
        const scale = Math.min(
          el.stage.clientWidth / Math.max(1, el.output.offsetWidth),
          el.stage.clientHeight / Math.max(1, el.output.offsetHeight)
        );
        fs = clamp(Math.floor(fs * scale * 9.9) / 10, 1, 40);
        el.output.style.fontSize = fs + "px";
      }

      el.zoom.value = clamp(fs, parseFloat(el.zoom.min), parseFloat(el.zoom.max));
      setFill(el.zoom);
      $("val-zoom").textContent = fs.toFixed(1) + "px · fit";
    } else {
      fs = settings.zoom;
      el.output.style.fontSize = fs + "px";
      $("val-zoom").textContent = fs + "px";
    }
  }

  // ------------------------------------------------------------------ loading
  function enableOutputUI(isLive) {
    el.empty.hidden = true;
    el.artWrap.hidden = false;
    if (stopIntro) {
      stopIntro();
      stopIntro = null;
    }
    for (const b of [el.copyBtn, el.txtBtn, el.htmlBtn, el.pngBtn]) b.disabled = false;
    el.compareBtn.disabled = isLive;
    el.snapBtn.hidden = !isLive;
    el.liveBadge.hidden = !isLive;
  }

  function setSource(image, width, height, name, url, meta) {
    stopCamera(true);
    if (source && source.url && source.url.startsWith("blob:")) URL.revokeObjectURL(source.url);
    source = { image, width, height, name, url, meta };
    pixelCache = null;

    el.thumb.src = url;
    el.thumb.hidden = false;
    el.camVideo.hidden = true;
    el.dropzone.classList.add("has-image");
    el.fileMeta.textContent = meta;
    el.fileMeta.title = meta;
    if (comparing) el.compareImg.src = url;
    enableOutputUI(false);

    el.output.classList.remove("is-fresh");
    void el.output.offsetWidth;
    el.output.classList.add("is-fresh");
    render();
  }

  async function loadFile(file) {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      toast("That isn't an image file.", true);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    try {
      await img.decode();
    } catch (_) {
      URL.revokeObjectURL(url);
      toast("Couldn't read that image. Try PNG, JPG, GIF or WebP.", true);
      return;
    }
    const w = img.naturalWidth || 512;
    const h = img.naturalHeight || 512;
    setSource(
      img,
      w,
      h,
      file.name || "pasted-image",
      url,
      `${file.name || "Pasted image"} · ${w}×${h} · ${formatBytes(file.size)}`
    );
  }

  function loadSample(kind) {
    const map = {
      planet: { fn: makePlanetSample, name: "sample-planet", label: "Sample · Ringed Planet" },
      prism: { fn: makePrismSample, name: "sample-prism", label: "Sample · Neon Prism" },
      sunset: { fn: makeSunsetSample, name: "sample-sunset", label: "Sample · Mountain Sunset" },
    };
    const item = map[kind] || map.planet;
    const canvas = item.fn();
    setSource(canvas, canvas.width, canvas.height, item.name, canvas.toDataURL("image/png"), `${item.label} · ${canvas.width}×${canvas.height}`);
  }

  // ------------------------------------------------------------------ webcam
  async function toggleCamera() {
    if (camStream) {
      stopCamera(false);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast("Camera isn't supported in this browser.", true);
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 } }, audio: false });
    } catch (_) {
      toast("Camera access was denied or no webcam was found.", true);
      return;
    }

    setComparing(false);
    el.camVideo.srcObject = camStream;
    await el.camVideo.play();
    el.thumb.hidden = true;
    el.camVideo.hidden = false;
    el.dropzone.classList.add("has-image");
    el.fileMeta.textContent = el.camVideo.videoWidth
      ? `Live camera · ${el.camVideo.videoWidth}×${el.camVideo.videoHeight}`
      : "Live camera";
    el.camBtn.classList.add("is-live");
    el.camBtnLabel.textContent = "Stop";
    enableOutputUI(true);

    camCanvas = document.createElement("canvas");
    camCtx = camCanvas.getContext("2d", { willReadFrequently: true });

    let lastFrame = 0;
    const tick = (ts) => {
      if (!camStream) return;
      if (ts - lastFrame >= 50 && el.camVideo.readyState >= 2) {
        lastFrame = ts;
        const vw = el.camVideo.videoWidth || 640;
        const vh = el.camVideo.videoHeight || 480;
        const { width: cols, height: rows } = gridSize(vw, vh, settings.width, effectiveAspect());
        if (camCanvas.width !== cols || camCanvas.height !== rows) {
          camCanvas.width = cols;
          camCanvas.height = rows;
        }
        camCtx.save();
        camCtx.translate(cols, 0);
        camCtx.scale(-1, 1);
        camCtx.drawImage(el.camVideo, 0, 0, cols, rows);
        camCtx.restore();
        const pixels = camCtx.getImageData(0, 0, cols, rows).data;
        renderPixels(pixels, cols, rows);
      }
      camRaf = requestAnimationFrame(tick);
    };
    camRaf = requestAnimationFrame(tick);
  }

  function stopCamera(replacingSource) {
    if (!camStream) return;
    cancelAnimationFrame(camRaf);
    camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
    el.camVideo.srcObject = null;
    el.camVideo.hidden = true;
    el.camBtn.classList.remove("is-live");
    el.camBtnLabel.textContent = "Camera";
    el.liveBadge.hidden = true;
    el.snapBtn.hidden = true;
    if (!replacingSource) {
      if (source) {
        el.thumb.hidden = false;
        el.fileMeta.textContent = source.meta;
        el.fileMeta.title = source.meta;
        el.compareBtn.disabled = false;
        render();
      } else {
        el.dropzone.classList.remove("has-image");
        el.fileMeta.textContent = "PNG, JPG, GIF, WebP, BMP, SVG";
        el.artWrap.hidden = true;
        el.empty.hidden = false;
        el.dims.textContent = "No image";
        el.timing.hidden = true;
        for (const b of [el.copyBtn, el.txtBtn, el.htmlBtn, el.pngBtn, el.compareBtn]) b.disabled = true;
        if (!stopIntro) stopIntro = startIntro();
      }
    }
  }

  function snapCamera() {
    if (!camStream || el.camVideo.readyState < 2) return;
    const c = document.createElement("canvas");
    c.width = el.camVideo.videoWidth || 640;
    c.height = el.camVideo.videoHeight || 480;
    const g = c.getContext("2d");
    g.translate(c.width, 0);
    g.scale(-1, 1);
    g.drawImage(el.camVideo, 0, 0, c.width, c.height);
    setSource(c, c.width, c.height, "webcam-snap", c.toDataURL("image/png"), `Webcam snap · ${c.width}×${c.height}`);
    toast("Captured webcam frame");
  }

  // ------------------------------------------------------------------ sample images
  function makeRng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makePlanetSample() {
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

  function makePrismSample() {
    const W = 800, H = 600;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    g.fillStyle = "#06070d";
    g.fillRect(0, 0, W, H);

    // Incoming white beam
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

    // Rainbow spectrum fan out the right side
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

    // Translucent glowing prism triangle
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

  function makeSunsetSample() {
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

    // Retro sun with horizontal scan cuts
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
    for (let k = 0; k < 6; k++) {
      g.fillRect(260, 275 + k * 19, 280, 3 + k * 1.6);
    }
    g.restore();

    // Distant & foreground mountains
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

    // Lake reflection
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

  // ------------------------------------------------------------------ intro animation
  function startIntro() {
    const ramp = CHARSETS.detailed;
    const n = ramp.length;
    const W = 60, H = 30;
    const L = (() => {
      const v = [-0.55, -0.5, 0.67];
      const m = Math.hypot(v[0], v[1], v[2]);
      return v.map((x) => x / m);
    })();

    const frame = (t) => {
      const lines = [];
      for (let y = 0; y < H; y++) {
        let line = "";
        const ny = (y + 0.5 - H / 2) / (H / 2);
        for (let x = 0; x < W; x++) {
          const nx = (x + 0.5 - W / 2) / (W / 2);
          const r2 = nx * nx + ny * ny;
          if (r2 > 1) {
            line += " ";
            continue;
          }
          const nz = Math.sqrt(1 - r2);
          const diffuse = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
          const lon = Math.atan2(nx, nz) + t;
          const lat = Math.asin(ny);
          const bands = 0.5 + 0.5 * Math.sin(lat * 9 + 1.6 * Math.sin(lon * 2));
          const v = 0.04 + diffuse * (0.62 + 0.38 * bands);
          line += ramp[Math.min(n - 1, Math.floor(v * n))];
        }
        lines.push(line);
      }
      el.introArt.textContent = lines.join("\n");
    };

    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      frame(0.6);
      return () => {};
    }
    let raf = 0, last = 0, t = 0;
    const loop = (ts) => {
      if (ts - last > 45) {
        last = ts;
        t += 0.035;
        frame(t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }

  // ------------------------------------------------------------------ exports
  let copyFeedbackTimer = 0;
  async function copyText() {
    if (!lastResult) return;
    const text = Render.toText(lastResult);
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) {
        toast("Copy failed. Try the TXT download instead.", true);
        return;
      }
    }
    el.copyBtn.classList.add("is-copied");
    el.copyBtn.querySelector(".icon-copy").hidden = true;
    el.copyBtn.querySelector(".icon-check").hidden = false;
    el.copyLabel.textContent = "Copied";
    clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => {
      el.copyBtn.classList.remove("is-copied");
      el.copyBtn.querySelector(".icon-copy").hidden = false;
      el.copyBtn.querySelector(".icon-check").hidden = true;
      el.copyLabel.textContent = "Copy";
    }, 1500);
    toast("Copied " + lastResult.width + "×" + lastResult.height + " ASCII art");
  }

  function downloadTxt() {
    if (!lastResult) return;
    download(new Blob([Render.toText(lastResult) + "\n"], { type: "text/plain;charset=utf-8" }), baseName() + ".txt");
    toast("Downloaded " + baseName() + ".txt");
  }

  function downloadHtml() {
    if (!lastResult) return;
    const theme = THEMES[settings.bg];
    const html = Render.toHTMLDocument(lastResult, {
      title: baseName(),
      bg: theme.bg,
      fg: theme.fg,
      palette: settings.palette,
      mode: settings.bg,
    });
    download(new Blob([html], { type: "text/html;charset=utf-8" }), baseName() + ".html");
    toast("Downloaded " + baseName() + ".html");
  }

  function downloadPng() {
    if (!lastResult) return;
    const theme = THEMES[settings.bg];
    const canvas = Render.toCanvas(lastResult, {
      fontFamily: Render.MONO_STACK,
      fontSize: 14,
      charRatio,
      bg: theme.bg,
      fg: theme.fg,
      palette: settings.palette,
      mode: settings.bg,
    });
    canvas.toBlob((blob) => {
      if (!blob) {
        toast("Couldn't create the PNG.", true);
        return;
      }
      download(blob, baseName() + ".png");
      toast("Downloaded " + baseName() + ".png");
    }, "image/png");
  }

  // ------------------------------------------------------------------ events
  function bindRadioGroup(group, selector, onPick) {
    group.addEventListener("click", (e) => {
      const btn = e.target.closest(selector);
      if (btn) onPick(btn);
    });
    group.addEventListener("keydown", (e) => {
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      const items = Array.from(group.querySelectorAll(selector));
      const i = items.indexOf(document.activeElement);
      const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
      const next = items[(i + dir + items.length) % items.length];
      next.focus();
      onPick(next);
    });
  }

  function bindResettable(slider, outputId, resetPatch) {
    const reset = () => update(resetPatch);
    slider.addEventListener("dblclick", reset);
    $(outputId).addEventListener("dblclick", reset);
  }

  function bindEvents() {
    // File input / dropzone
    el.fileInput.addEventListener("change", () => {
      loadFile(el.fileInput.files[0]);
      el.fileInput.value = "";
    });
    el.dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        el.fileInput.click();
      }
    });
    el.chooseBtn.addEventListener("click", () => el.fileInput.click());
    el.sampleBtn2.addEventListener("click", () => loadSample("planet"));
    for (const pill of document.querySelectorAll("[data-sample]")) {
      pill.addEventListener("click", () => loadSample(pill.dataset.sample));
    }

    // Webcam
    el.camBtn.addEventListener("click", toggleCamera);
    el.camBtn2.addEventListener("click", toggleCamera);
    el.snapBtn.addEventListener("click", snapCamera);
    window.addEventListener("pagehide", () => stopCamera(true));

    // Page-wide drag & drop
    let dragDepth = 0;
    const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
    window.addEventListener("dragenter", (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth++;
      el.dropOverlay.classList.add("is-active");
      el.dropzone.classList.add("is-over");
    });
    window.addEventListener("dragover", (e) => {
      if (hasFiles(e)) e.preventDefault();
    });
    window.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) {
        el.dropOverlay.classList.remove("is-active");
        el.dropzone.classList.remove("is-over");
      }
    });
    window.addEventListener("drop", (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      el.dropOverlay.classList.remove("is-active");
      el.dropzone.classList.remove("is-over");
      loadFile(e.dataTransfer.files[0]);
    });

    // Paste an image from the clipboard
    window.addEventListener("paste", (e) => {
      if (e.target === el.customChars) return;
      const item = Array.from((e.clipboardData && e.clipboardData.items) || []).find((i) => i.type.startsWith("image/"));
      if (item) {
        e.preventDefault();
        loadFile(item.getAsFile());
      }
    });

    // Charset & custom ramp
    bindRadioGroup(el.charsetGroup, ".chip", (chip) => {
      update({ charset: chip.dataset.charset });
      if (chip.dataset.charset === "custom") el.customChars.focus();
    });
    el.customChars.addEventListener("input", () => update({ custom: el.customChars.value }));
    el.reverseCustomBtn.addEventListener("click", () => {
      const reversed = Array.from(settings.custom || "").reverse().join("");
      update({ custom: reversed });
    });

    // Palette
    bindRadioGroup(el.paletteGroup, ".pal-btn", (btn) => {
      update({ palette: btn.dataset.palette });
    });

    // Toggles
    el.invert.addEventListener("change", () => update({ invert: el.invert.checked }));
    el.dither.addEventListener("change", () => update({ dither: el.dither.checked }));
    el.fit.addEventListener("change", () => {
      update({ fit: el.fit.checked, zoom: el.fit.checked ? settings.zoom : parseFloat(el.zoom.value) });
    });

    // Sliders + double-click to reset
    el.width.addEventListener("input", () => update({ width: parseInt(el.width.value, 10) }));
    el.brightness.addEventListener("input", () => update({ brightness: parseFloat(el.brightness.value) }));
    el.contrast.addEventListener("input", () => update({ contrast: parseFloat(el.contrast.value) }));
    el.saturation.addEventListener("input", () => update({ saturation: parseFloat(el.saturation.value) }));
    el.aspect.addEventListener("input", () => update({ aspect: parseFloat(el.aspect.value) }));
    el.zoom.addEventListener("input", () => update({ fit: false, zoom: parseFloat(el.zoom.value) }));

    bindResettable(el.width, "val-width", { width: DEFAULTS.width });
    bindResettable(el.brightness, "val-brightness", { brightness: DEFAULTS.brightness });
    bindResettable(el.contrast, "val-contrast", { contrast: DEFAULTS.contrast });
    bindResettable(el.saturation, "val-saturation", { saturation: DEFAULTS.saturation });
    bindResettable(el.aspect, "val-aspect", { aspect: null });

    // Background - light paper usually wants inverted brightness
    bindRadioGroup(el.bgGroup, "button", (btn) => {
      const bg = btn.dataset.bg;
      if (bg !== settings.bg) update({ bg, invert: bg === "light" });
    });

    el.resetBtn.addEventListener("click", () => {
      settings = Object.assign({}, DEFAULTS);
      saveSettings();
      syncUI();
      scheduleRender();
      toast("Settings reset");
    });

    // Compare split curtain
    el.compareBtn.addEventListener("click", () => setComparing(!comparing));
    const updateSplitFromEvent = (e) => {
      const rect = el.compareLayer.getBoundingClientRect();
      if (rect.width <= 0) return;
      setSplit(((e.clientX - rect.left) / rect.width) * 100);
    };
    el.compareLayer.addEventListener("pointerdown", (e) => {
      el.compareLayer.setPointerCapture(e.pointerId);
      updateSplitFromEvent(e);
    });
    el.compareLayer.addEventListener("pointermove", (e) => {
      if (el.compareLayer.hasPointerCapture(e.pointerId)) updateSplitFromEvent(e);
    });
    el.compareDivider.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); setSplit(splitPct - 4); }
      if (e.key === "ArrowRight") { e.preventDefault(); setSplit(splitPct + 4); }
    });

    // Export
    el.copyBtn.addEventListener("click", copyText);
    el.txtBtn.addEventListener("click", downloadTxt);
    el.htmlBtn.addEventListener("click", downloadHtml);
    el.pngBtn.addEventListener("click", downloadPng);

    // Keep the preview fitted as the layout changes
    if ("ResizeObserver" in window) new ResizeObserver(() => fitOutput()).observe(el.stage);
    else window.addEventListener("resize", fitOutput);
  }

  // ------------------------------------------------------------------ init
  function init() {
    charRatio = measureCharRatio();
    syncUI();
    bindEvents();
    stopIntro = startIntro();

    // Web fonts change glyph width; re-measure once they're ready.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const r = measureCharRatio();
        if (Math.abs(r - charRatio) > 0.005) {
          charRatio = r;
          pixelCache = null;
          syncUI();
          scheduleRender();
        }
      });
    }
  }

  init();
})();
