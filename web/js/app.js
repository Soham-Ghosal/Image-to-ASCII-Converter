/*!
 * ASCII ART - interactive studio controller.
 */
(function () {
  "use strict";

  const { CHARSETS, convert, gridSize } = window.AsciiConverter;
  const Render = window.AsciiRender;
  const Samples = window.AsciiSamples;

  // ------------------------------------------------------------------ config
  const STORAGE_KEY = "ascii-art:settings:v3";
  const VALID_CHARSETS = new Set([...Object.keys(CHARSETS), "word", "custom"]);
  const VALID_PALETTES = new Set(["mono", "color", "custom", "duotone", "matrix", "amber", "neon", "sunset", "cyber"]);
  const VALID_FONTS = new Set(Object.keys(Render.FONTS));
  const SAMPLE_ORDER = ["planet", "prism", "sunset", "wave", "cat"];
  const BG_PRESETS = { dark: "#0b0d12", light: "#ffffff" };

  const CHARSET_TO_CAT = {
    simple: "classic", detailed: "classic", blocks: "classic", braille: "classic",
    dots: "classic", slashes: "classic", minimal: "classic", binary: "classic",
    uppercase: "alphabets", lowercase: "alphabets", numbers: "alphabets",
    binary01: "alphabets", hex: "alphabets", katakana: "alphabets",
    boxdraw: "creative", stars: "creative", morse: "creative", word: "creative",
  };

  const PRESETS = {
    classic: {
      charset: "simple", edges: false, palette: "mono", bg: "dark",
      invert: false, dither: false, bold: false, glow: false, scanlines: false, font: "jetbrains",
      brightness: 1, contrast: 1,
    },
    colorpop: {
      charset: "detailed", edges: false, palette: "color", bg: "dark",
      invert: false, dither: false, bold: false, glow: false, scanlines: false, font: "jetbrains",
      saturation: 1.45, brightness: 1.05, contrast: 1.15,
    },
    matrix: {
      charset: "katakana", edges: false, palette: "matrix", bg: "custom", bgColor: "#02140b",
      invert: false, dither: false, bold: true, glow: true, scanlines: true, font: "jetbrains",
      brightness: 1.1, contrast: 1.25,
    },
    cyberpunk: {
      charset: "braille", edges: false, palette: "duotone", duoA: "#4c1d95", duoB: "#22d3ee",
      bg: "custom", bgColor: "#080614", invert: false, dither: true, bold: false, glow: true,
      scanlines: false, font: "jetbrains", brightness: 1.05, contrast: 1.2,
    },
    blueprint: {
      charset: "simple", edges: true, palette: "custom", inkColor: "#7dd3fc",
      bg: "custom", bgColor: "#071a33", invert: false, dither: false, bold: true, glow: true,
      scanlines: false, font: "plex", brightness: 1, contrast: 1.35,
    },
    crt: {
      charset: "blocks", edges: false, palette: "amber", bg: "custom", bgColor: "#140d04",
      invert: false, dither: true, bold: false, glow: true, scanlines: true, font: "vt323",
      brightness: 1.05, contrast: 1.15,
    },
    alphabet: {
      charset: "uppercase", edges: false, palette: "neon", bg: "dark",
      invert: false, dither: false, bold: true, glow: false, scanlines: false, font: "space",
      brightness: 1, contrast: 1.15,
    },
    binary: {
      charset: "binary01", edges: false, palette: "cyber", bg: "custom", bgColor: "#050914",
      invert: false, dither: true, bold: true, glow: true, scanlines: false, font: "jetbrains",
      brightness: 1, contrast: 1.25,
    },
    newspaper: {
      charset: "detailed", edges: false, palette: "mono", bg: "custom", bgColor: "#faf6ee",
      invert: true, dither: true, bold: false, glow: false, scanlines: false, font: "courier",
      brightness: 1, contrast: 1.25,
    },
    wordpop: {
      charset: "word", word: "ASCII", edges: false, palette: "sunset", bg: "dark",
      invert: false, dither: false, bold: true, glow: false, scanlines: false, font: "jetbrains",
      brightness: 1.05, contrast: 1.2,
    },
  };

  const DEFAULTS = Object.freeze({
    charset: "simple",
    word: "ASCII",
    custom: " .oO@",
    edges: false,
    palette: "mono",
    inkColor: "#38bdf8",
    duoA: "#4c1d95",
    duoB: "#22d3ee",
    invert: false,
    dither: false,
    width: 120,
    brightness: 1,
    contrast: 1,
    saturation: 1,
    aspect: null, // null = auto (match active preview font)
    bg: "dark",
    bgColor: "#071a33",
    transparentBg: false,
    font: "jetbrains",
    bold: false,
    glow: false,
    scanlines: false,
    fit: true,
    zoom: 8,
  });

  // ------------------------------------------------------------------ state
  let settings = loadSettings();
  let activeCat = CHARSET_TO_CAT[settings.charset] || "classic";
  let sourceTab = "image";
  let bannerStyle = "bold";
  let bannerFill = "gradient";
  let source = null; // { image, width, height, name, url, meta }
  let pixelCache = null;
  let lastResult = null;
  let charRatio = 0.6;
  let renderQueued = false;
  let stopIntro = null;
  let comparing = false;
  let peeking = false;
  let splitPct = 50;
  let activePreset = "";
  let sampleIdx = 0;
  let lastHoveredHex = "";
  let undoStack = [];
  let lastUndoAt = 0;

  // Webcam state
  let camStream = null;
  let camRaf = 0;
  let camCanvas = null;
  let camCtx = null;

  // ------------------------------------------------------------------ elements
  const $ = (id) => document.getElementById(id);
  const el = {
    sourceTabs: $("source-tabs"),
    paneImage: $("pane-image"),
    paneText: $("pane-text"),
    sampleBar: $("sample-bar"),
    camControls: $("cam-controls"),
    rotateBtn: $("rotate-btn"),
    flipBtn: $("flip-btn"),
    fileInput: $("file-input"),
    dropzone: $("dropzone"),
    thumb: $("thumb"),
    camVideo: $("cam-video"),
    camBtn: $("cam-btn"),
    camBtn2: $("cam-btn-2"),
    camBtnLabel: $("cam-btn-label"),
    fileMeta: $("file-meta"),
    sampleBtn2: $("sample-btn-2"),
    textBtn2: $("text-btn-2"),
    chooseBtn: $("choose-btn"),
    bannerText: $("banner-text"),
    bannerStyleGroup: $("banner-style-group"),
    bannerFillGroup: $("banner-fill-group"),
    charsetTabs: $("charset-tabs"),
    charsetGroup: $("charset-group"),
    wordWrap: $("word-wrap"),
    wordInput: $("word-input"),
    customWrap: $("custom-wrap"),
    customChars: $("custom-chars"),
    reverseCustomBtn: $("reverse-custom-btn"),
    customHint: $("custom-hint"),
    edges: $("opt-edges"),
    invert: $("opt-invert"),
    dither: $("opt-dither"),
    paletteGroup: $("palette-group"),
    palCustomDot: $("pal-custom-dot"),
    palDuoDot: $("pal-duo-dot"),
    customInkPanel: $("custom-ink-panel"),
    inkColor: $("ink-color"),
    inkHex: $("ink-hex"),
    duotonePanel: $("duotone-panel"),
    duoA: $("duo-a"),
    duoB: $("duo-b"),
    swapDuoBtn: $("swap-duo-btn"),
    satField: $("sat-field"),
    saturation: $("opt-saturation"),
    bgGroup: $("bg-group"),
    bgCustomSwatch: $("bg-custom-swatch"),
    customBgPanel: $("custom-bg-panel"),
    bgColor: $("bg-color"),
    bgHex: $("bg-hex"),
    transparent: $("opt-transparent"),
    width: $("opt-width"),
    brightness: $("opt-brightness"),
    contrast: $("opt-contrast"),
    aspect: $("opt-aspect"),
    font: $("opt-font"),
    bold: $("opt-bold"),
    glow: $("opt-glow"),
    scanlines: $("opt-scanlines"),
    fit: $("opt-fit"),
    zoom: $("opt-zoom"),
    undoBtn: $("undo-btn"),
    resetBtn: $("reset-btn"),
    presetsBar: $("presets-bar"),
    shuffleBtn: $("shuffle-btn"),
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
    stageShell: $("stage-shell"),
    stage: $("stage"),
    scanlinesOverlay: $("scanlines-overlay"),
    empty: $("empty-state"),
    introArt: $("intro-art"),
    artWrap: $("art-wrap"),
    output: $("output"),
    compareLayer: $("compare-layer"),
    compareImg: $("compare-img"),
    compareDivider: $("compare-divider"),
    inspectorChip: $("inspector-chip"),
    inspSwatch: $("insp-swatch"),
    inspText: $("insp-text"),
    zoomDock: $("zoom-dock"),
    zoomOutBtn: $("zoom-out-btn"),
    zoomFitBtn: $("zoom-fit-btn"),
    zoomInBtn: $("zoom-in-btn"),
    fullscreenBtn: $("fullscreen-btn"),
    shortcutsBtn: $("shortcuts-btn"),
    shortcutsModal: $("shortcuts-modal"),
    shortcutsClose: $("shortcuts-close"),
    dropOverlay: $("drop-overlay"),
    toast: $("toast"),
  };

  // ------------------------------------------------------------------ helpers
  const round2 = (n) => Math.round(n * 100) / 100;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const num = (v, fallback, lo, hi) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback);
  const pickHex = (v, fb) => Render.sanitizeHex(v, fb);
  const rgbToHex = (r, g, b) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (!raw || typeof raw !== "object") return Object.assign({}, DEFAULTS);
      return {
        charset: VALID_CHARSETS.has(raw.charset) ? raw.charset : DEFAULTS.charset,
        word: typeof raw.word === "string" ? raw.word.slice(0, 60) : DEFAULTS.word,
        custom: typeof raw.custom === "string" ? raw.custom : DEFAULTS.custom,
        edges: Boolean(raw.edges),
        palette: VALID_PALETTES.has(raw.palette) ? raw.palette : DEFAULTS.palette,
        inkColor: pickHex(raw.inkColor, DEFAULTS.inkColor),
        duoA: pickHex(raw.duoA, DEFAULTS.duoA),
        duoB: pickHex(raw.duoB, DEFAULTS.duoB),
        invert: Boolean(raw.invert),
        dither: Boolean(raw.dither),
        width: Math.round(num(raw.width, DEFAULTS.width, 20, 300)),
        brightness: num(raw.brightness, DEFAULTS.brightness, 0, 2),
        contrast: num(raw.contrast, DEFAULTS.contrast, 0, 3),
        saturation: num(raw.saturation, DEFAULTS.saturation, 0, 2.5),
        aspect: raw.aspect == null ? null : num(raw.aspect, 0.6, 0.3, 1),
        bg: raw.bg === "light" || raw.bg === "custom" ? raw.bg : "dark",
        bgColor: pickHex(raw.bgColor, DEFAULTS.bgColor),
        transparentBg: Boolean(raw.transparentBg),
        font: VALID_FONTS.has(raw.font) ? raw.font : DEFAULTS.font,
        bold: Boolean(raw.bold),
        glow: Boolean(raw.glow),
        scanlines: Boolean(raw.scanlines),
        fit: raw.fit === undefined ? DEFAULTS.fit : Boolean(raw.fit),
        zoom: num(raw.zoom, DEFAULTS.zoom, 2, 28),
      };
    } catch (_) {
      return Object.assign({}, DEFAULTS);
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {
      /* storage unavailable */
    }
  }

  function pushUndo(coalesce) {
    const now = performance.now();
    if (coalesce && now - lastUndoAt < 500 && undoStack.length > 0) return;
    lastUndoAt = now;
    undoStack.push(Object.assign({}, settings));
    if (undoStack.length > 35) undoStack.shift();
  }

  function update(patch, opts) {
    const o = opts || {};
    if (!o.skipUndo) pushUndo(o.coalesce);
    const prevFont = settings.font;
    const prevBold = settings.bold;
    Object.assign(settings, patch);
    if (!o.keepPreset) activePreset = "";
    if (patch.charset && CHARSET_TO_CAT[patch.charset]) activeCat = CHARSET_TO_CAT[patch.charset];
    if (settings.font !== prevFont || settings.bold !== prevBold) {
      charRatio = measureCharRatio();
      pixelCache = null;
      if (document.fonts && document.fonts.load) {
        const spec = `${settings.bold ? "700 " : ""}16px ${Render.fontStack(settings.font)}`;
        document.fonts.load(spec).then(() => {
          const r = measureCharRatio();
          if (Math.abs(r - charRatio) > 0.005) {
            charRatio = r;
            pixelCache = null;
            syncUI();
            scheduleRender();
          }
        }).catch(() => {});
      }
    }
    saveSettings();
    syncUI();
    scheduleRender();
  }

  function undo() {
    if (!undoStack.length) return;
    const prev = undoStack.pop();
    const fontChanged = prev.font !== settings.font || prev.bold !== settings.bold;
    settings = prev;
    if (CHARSET_TO_CAT[settings.charset]) activeCat = CHARSET_TO_CAT[settings.charset];
    activePreset = "";
    if (fontChanged) {
      charRatio = measureCharRatio();
      pixelCache = null;
    }
    saveSettings();
    syncUI();
    scheduleRender();
    toast("Undid last change");
  }

  function measureCharRatio() {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${settings.bold ? "700 " : ""}100px ${Render.fontStack(settings.font)}`;
    const w = ctx.measureText("M").width / 100;
    return w > 0.3 && w < 1 ? w : 0.6;
  }

  function resolvedBgHex() {
    if (settings.bg === "custom") return settings.bgColor;
    return BG_PRESETS[settings.bg] || BG_PRESETS.dark;
  }

  function resolvedFgHex() {
    return Render.isLightHex(resolvedBgHex()) ? "#16181d" : "#e8e9ee";
  }

  function effectiveAspect() {
    return settings.aspect == null ? round2(charRatio) : settings.aspect;
  }

  function customIsValid() {
    return Array.from(settings.custom || "").length >= 2;
  }

  function activeCharset() {
    if (settings.charset === "custom") return customIsValid() ? settings.custom : CHARSETS.simple;
    if (settings.charset === "word") return CHARSETS.simple;
    return CHARSETS[settings.charset] || CHARSETS.simple;
  }

  /** Compute duotone ramp for Word Fill mode so every palette shades letters smoothly by luminance. */
  function wordDuotoneForPalette() {
    const bgHex = resolvedBgHex();
    const isLight = Render.isLightHex(bgHex);
    const dim = isLight ? "#9ca3af" : "#2b3040";
    if (settings.palette === "custom") return [dim, settings.inkColor];
    if (settings.palette === "mono") return [dim, resolvedFgHex()];
    const p = Render.PALETTES[settings.palette];
    if (!p) return [dim, resolvedFgHex()];
    if (Array.isArray(p.dark)) return isLight ? p.light : p.dark;
    return [dim, isLight ? p.light : p.dark];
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
    while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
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
    toastTimer = setTimeout(() => el.toast.classList.remove("is-visible"), 2200);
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

  function isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
  }

  // ------------------------------------------------------------------ UI sync
  function syncSourceTabs() {
    for (const btn of el.sourceTabs.querySelectorAll("button")) {
      btn.setAttribute("aria-selected", String(btn.dataset.srcTab === sourceTab));
    }
    const isText = sourceTab === "text";
    const isCam = sourceTab === "camera";
    el.paneImage.hidden = isText;
    el.paneText.hidden = !isText;
    el.sampleBar.hidden = isCam;
    el.camControls.hidden = !isCam;
  }

  function syncUI() {
    // Charset tabs & chips
    for (const tab of el.charsetTabs.querySelectorAll("button")) {
      tab.setAttribute("aria-selected", String(tab.dataset.cat === activeCat));
    }
    for (const chip of el.charsetGroup.querySelectorAll(".chip")) {
      const visible = chip.dataset.cat === "all" || chip.dataset.cat === activeCat;
      chip.hidden = !visible;
      const active = chip.dataset.charset === settings.charset;
      chip.setAttribute("aria-checked", String(active));
      chip.tabIndex = active && visible ? 0 : -1;
    }

    el.wordWrap.hidden = settings.charset !== "word";
    if (el.wordInput.value !== settings.word) el.wordInput.value = settings.word;

    el.customWrap.hidden = settings.charset !== "custom";
    if (el.customChars.value !== settings.custom) el.customChars.value = settings.custom;
    const valid = customIsValid();
    el.customChars.classList.toggle("is-invalid", !valid);
    el.customHint.classList.toggle("is-error", !valid);
    el.customHint.textContent = valid
      ? "Order from lightest to heaviest. At least 2 characters."
      : "Add at least 2 characters (using Simple meanwhile).";

    // Palettes & color pickers
    for (const p of el.paletteGroup.querySelectorAll(".pal-btn")) {
      const active = p.dataset.palette === settings.palette;
      p.setAttribute("aria-checked", String(active));
      p.tabIndex = active ? 0 : -1;
    }
    el.palCustomDot.style.background = settings.inkColor;
    el.palDuoDot.style.background = `linear-gradient(135deg, ${settings.duoA}, ${settings.duoB})`;
    el.customInkPanel.hidden = settings.palette !== "custom";
    el.duotonePanel.hidden = settings.palette !== "duotone";
    el.satField.hidden = settings.palette !== "color";

    el.inkColor.value = settings.inkColor;
    if (document.activeElement !== el.inkHex) el.inkHex.value = settings.inkColor.toUpperCase();
    el.inkHex.classList.remove("is-invalid");
    el.duoA.value = settings.duoA;
    el.duoB.value = settings.duoB;

    // Background
    const bgHex = resolvedBgHex();
    const isLight = Render.isLightHex(bgHex);
    el.bgCustomSwatch.style.background = settings.bgColor;
    el.customBgPanel.hidden = settings.bg !== "custom";
    el.bgColor.value = settings.bgColor;
    if (document.activeElement !== el.bgHex) el.bgHex.value = settings.bgColor.toUpperCase();
    el.bgHex.classList.remove("is-invalid");
    for (const b of el.bgGroup.querySelectorAll("button")) {
      const active = b.dataset.bg === settings.bg;
      b.setAttribute("aria-checked", String(active));
      b.tabIndex = active ? 0 : -1;
    }

    // Toggles
    el.edges.checked = settings.edges;
    el.invert.checked = settings.invert;
    el.dither.checked = settings.dither;
    el.transparent.checked = settings.transparentBg;
    el.bold.checked = settings.bold;
    el.glow.checked = settings.glow;
    el.scanlines.checked = settings.scanlines;
    el.fit.checked = settings.fit;
    el.font.value = settings.font;

    // Sliders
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

    // Stage & typography CSS
    el.stage.style.setProperty("--stage-bg", bgHex);
    el.stage.style.setProperty("--stage-fg", resolvedFgHex());
    el.stage.style.setProperty("--stage-ink", settings.inkColor);
    el.stage.dataset.tone = isLight ? "light" : "dark";
    el.stage.dataset.palette = settings.palette;
    el.stage.dataset.glow = String(settings.glow);
    el.scanlinesOverlay.hidden = !settings.scanlines;
    el.output.style.fontFamily = Render.fontStack(settings.font);
    el.output.classList.toggle("is-bold", settings.bold);

    // Preset chips & Undo button
    for (const chip of el.presetsBar.querySelectorAll("[data-preset]")) {
      chip.classList.toggle("is-active", chip.dataset.preset === activePreset);
    }
    el.undoBtn.disabled = undoStack.length === 0;
  }

  function syncCompareLayer() {
    const show = Boolean(source) && !camStream && (comparing || peeking);
    el.compareBtn.setAttribute("aria-pressed", String(comparing && !camStream && Boolean(source)));
    el.compareLayer.hidden = !show;
    el.compareLayer.classList.toggle("is-peek", peeking);
    if (show) {
      el.compareImg.src = source.url;
      el.compareLayer.style.setProperty("--split", (peeking ? 100 : splitPct).toFixed(1) + "%");
    }
  }

  function setComparing(on) {
    comparing = Boolean(on) && Boolean(source) && !camStream;
    syncCompareLayer();
  }

  function setSplit(pct) {
    splitPct = clamp(pct, 0, 100);
    if (!peeking) el.compareLayer.style.setProperty("--split", splitPct.toFixed(1) + "%");
    el.compareDivider.setAttribute("aria-valuenow", String(Math.round(splitPct)));
  }

  // ------------------------------------------------------------------ pixels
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

  function transformSource(kind) {
    if (!source || camStream) return;
    const c = document.createElement("canvas");
    if (kind === "rotate") {
      c.width = source.height;
      c.height = source.width;
      const g = c.getContext("2d");
      g.translate(c.width / 2, c.height / 2);
      g.rotate(Math.PI / 2);
      g.drawImage(source.image, -source.width / 2, -source.height / 2);
    } else {
      c.width = source.width;
      c.height = source.height;
      const g = c.getContext("2d");
      g.translate(c.width, 0);
      g.scale(-1, 1);
      g.drawImage(source.image, 0, 0);
    }
    const url = c.toDataURL("image/png");
    const meta = `${source.name} · ${c.width}×${c.height}`;
    setSource(c, c.width, c.height, source.name, url, meta);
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
    const isWord = settings.charset === "word" && !settings.edges;
    const isColor = settings.palette === "color";
    let duotone = null;
    if (settings.palette === "duotone") duotone = [settings.duoA, settings.duoB];
    else if (isWord && !isColor) duotone = wordDuotoneForPalette();

    lastResult = convert(pixels, cols, rows, {
      charset: activeCharset(),
      word: isWord ? (settings.word.trim() || "ASCII") : "",
      edges: settings.edges,
      invert: settings.invert,
      color: isColor,
      duotone,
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
      const pad = 32;
      const availW = Math.max(40, el.stage.clientWidth - pad);
      const availH = Math.max(40, el.stage.clientHeight - pad);
      fs = Math.min(availW / (lastResult.width * charRatio), availH / lastResult.height);
      fs = clamp(Math.floor(fs * 10) / 10, 1, 44);
      el.output.style.fontSize = fs + "px";

      if (el.output.offsetWidth > el.stage.clientWidth || el.output.offsetHeight > el.stage.clientHeight) {
        const scale = Math.min(
          el.stage.clientWidth / Math.max(1, el.output.offsetWidth),
          el.stage.clientHeight / Math.max(1, el.output.offsetHeight)
        );
        fs = clamp(Math.floor(fs * scale * 9.9) / 10, 1, 44);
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
    const pannable =
      !comparing &&
      !peeking &&
      (el.stage.scrollWidth > el.stage.clientWidth + 2 || el.stage.scrollHeight > el.stage.clientHeight + 2);
    el.stage.classList.toggle("is-pannable", pannable);
  }

  function stepZoom(delta) {
    if (!lastResult) return;
    const current = settings.fit ? parseFloat(el.output.style.fontSize) || 8 : settings.zoom;
    const next = clamp(Math.round((current + delta) * 2) / 2, 2, 28);
    update({ fit: false, zoom: next }, { skipUndo: true });
  }

  // ------------------------------------------------------------------ loading
  function enableOutputUI(isLive) {
    el.empty.hidden = true;
    el.artWrap.hidden = false;
    el.zoomDock.hidden = false;
    if (stopIntro) { stopIntro(); stopIntro = null; }
    for (const b of [el.copyBtn, el.txtBtn, el.htmlBtn, el.pngBtn]) b.disabled = false;
    el.compareBtn.disabled = isLive;
    el.rotateBtn.disabled = isLive;
    el.flipBtn.disabled = isLive;
    el.snapBtn.hidden = !isLive;
    el.liveBadge.hidden = !isLive;
  }

  function setSource(image, width, height, name, url, meta, opts) {
    const o = opts || {};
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
    enableOutputUI(false);
    syncCompareLayer();

    if (!o.quiet) {
      el.output.classList.remove("is-fresh");
      void el.output.offsetWidth;
      el.output.classList.add("is-fresh");
    }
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
    sourceTab = "image";
    syncSourceTabs();
    setSource(
      img, w, h,
      file.name || "pasted-image",
      url,
      `${file.name || "Pasted image"} · ${w}×${h} · ${formatBytes(file.size)}`
    );
  }

  function loadSample(kind) {
    const idx = SAMPLE_ORDER.indexOf(kind);
    if (idx >= 0) sampleIdx = idx;
    const s = Samples.makeSample(kind);
    setSource(s.canvas, s.canvas.width, s.canvas.height, s.name, s.canvas.toDataURL("image/png"), `${s.label} · ${s.canvas.width}×${s.canvas.height}`);
  }

  function renderTextBanner(quiet) {
    const text = el.bannerText.value;
    const canvas = Samples.makeTextBanner(text, { style: bannerStyle, fill: bannerFill });
    const label = `Text · ${(text.trim() || "ASCII ART").replace(/\s+/g, " ").slice(0, 20)}`;
    setSource(canvas, canvas.width, canvas.height, "text-banner", canvas.toDataURL("image/png"), label, { quiet });
  }

  // ------------------------------------------------------------------ presets
  function applyPreset(name) {
    const p = PRESETS[name];
    if (!p) return;
    activePreset = name;
    update(p, { keepPreset: true });
    if (!source && !camStream) loadSample("planet");
  }

  function surpriseMe() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const charsets = ["simple", "detailed", "blocks", "braille", "dots", "slashes", "uppercase", "lowercase", "numbers", "binary01", "hex", "katakana", "boxdraw", "stars", "word"];
    const palettes = ["color", "duotone", "matrix", "amber", "neon", "sunset", "cyber", "custom"];
    const duos = [["#4c1d95", "#22d3ee"], ["#0c4a6e", "#67e8f9"], ["#7f1d1d", "#fde047"], ["#064e3b", "#6ee7b7"], ["#831843", "#f9a8d4"], ["#1e3a8a", "#fb7185"]];
    const inks = ["#38bdf8", "#a78bfa", "#f472b6", "#34d399", "#fbbf24", "#fb7185"];
    const darkBgs = ["#0b0d12", "#071a33", "#02140b", "#15071c", "#140d04"];

    const charset = pick(charsets);
    const palette = pick(palettes);
    const duo = pick(duos);
    const light = Math.random() < 0.14;
    const edges = Math.random() < 0.15;

    activePreset = "";
    update({
      charset,
      edges,
      palette,
      inkColor: pick(inks),
      duoA: duo[0],
      duoB: duo[1],
      bg: light ? "light" : "custom",
      bgColor: light ? "#ffffff" : pick(darkBgs),
      invert: light,
      dither: Math.random() < 0.45,
      bold: Math.random() < 0.45,
      glow: !light && Math.random() < 0.55,
      scanlines: !light && Math.random() < 0.3,
      font: pick(Object.keys(Render.FONTS)),
      brightness: 1,
      contrast: round2(1 + Math.random() * 0.35),
      saturation: 1.35,
    });
    if (!source && !camStream) loadSample(SAMPLE_ORDER[sampleIdx]);
    toast("🎲 New style applied (Ctrl+Z to undo)");
  }

  // ------------------------------------------------------------------ webcam
  async function toggleCamera() {
    if (camStream) { stopCamera(false); return; }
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
    el.camBtnLabel.textContent = "Stop camera";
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
        renderPixels(camCtx.getImageData(0, 0, cols, rows).data, cols, rows);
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
    el.camBtnLabel.textContent = "Start live camera";
    el.liveBadge.hidden = true;
    el.snapBtn.hidden = true;
    if (!replacingSource) {
      if (source) {
        el.thumb.hidden = false;
        el.fileMeta.textContent = source.meta;
        el.fileMeta.title = source.meta;
        el.compareBtn.disabled = false;
        el.rotateBtn.disabled = false;
        el.flipBtn.disabled = false;
        render();
      } else {
        el.dropzone.classList.remove("has-image");
        el.fileMeta.textContent = "PNG, JPG, GIF, WebP, BMP, SVG";
        el.artWrap.hidden = true;
        el.zoomDock.hidden = true;
        el.inspectorChip.hidden = true;
        el.empty.hidden = false;
        el.dims.textContent = "No image";
        el.timing.hidden = true;
        for (const b of [el.copyBtn, el.txtBtn, el.htmlBtn, el.pngBtn, el.compareBtn, el.rotateBtn, el.flipBtn]) b.disabled = true;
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
    sourceTab = "image";
    syncSourceTabs();
    setSource(c, c.width, c.height, "webcam-snap", c.toDataURL("image/png"), `Webcam snap · ${c.width}×${c.height}`);
    toast("Captured webcam frame");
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
          if (r2 > 1) { line += " "; continue; }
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
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      frame(0.6);
      return () => {};
    }
    let raf = 0, last = 0, t = 0;
    const loop = (ts) => {
      if (ts - last > 45) { last = ts; t += 0.035; frame(t); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }

  // ------------------------------------------------------------------ exports
  let copyFeedbackTimer = 0;
  async function writeClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }

  async function copyText() {
    if (!lastResult) return;
    if (!(await writeClipboard(Render.toText(lastResult)))) {
      toast("Copy failed. Try the TXT download instead.", true);
      return;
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
    const html = Render.toHTMLDocument(lastResult, {
      title: baseName(),
      bg: resolvedBgHex(),
      fg: resolvedFgHex(),
      inkColor: settings.inkColor,
      fontKey: settings.font,
      bold: settings.bold,
      palette: settings.palette,
      glow: settings.glow,
      scanlines: settings.scanlines,
    });
    download(new Blob([html], { type: "text/html;charset=utf-8" }), baseName() + ".html");
    toast("Downloaded " + baseName() + ".html");
  }

  function downloadPng() {
    if (!lastResult) return;
    const canvas = Render.toCanvas(lastResult, {
      fontKey: settings.font,
      fontSize: 16,
      bold: settings.bold,
      charRatio,
      bg: resolvedBgHex(),
      transparentBg: settings.transparentBg,
      fg: resolvedFgHex(),
      inkColor: settings.inkColor,
      palette: settings.palette,
      glow: settings.glow,
      scanlines: settings.scanlines,
    });
    canvas.toBlob((blob) => {
      if (!blob) { toast("Couldn't create the PNG.", true); return; }
      download(blob, baseName() + ".png");
      toast("Downloaded " + baseName() + ".png");
    }, "image/png");
  }

  // ------------------------------------------------------------------ events
  function bindRadioGroup(group, selector, onPick) {
    group.addEventListener("click", (e) => {
      const btn = e.target.closest(selector);
      if (btn && !btn.hidden) onPick(btn);
    });
    group.addEventListener("keydown", (e) => {
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      const items = Array.from(group.querySelectorAll(selector)).filter((x) => !x.hidden);
      if (!items.length) return;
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

  function bindHexInput(inputEl, key, extra) {
    inputEl.addEventListener("input", () => {
      const v = inputEl.value.trim();
      const normalized = v.startsWith("#") ? v : "#" + v;
      if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
        inputEl.classList.remove("is-invalid");
        const hex = normalized.toLowerCase();
        update(Object.assign({ [key]: hex }, extra ? extra(hex) : null), { coalesce: true });
      } else {
        inputEl.classList.add("is-invalid");
      }
    });
  }

  function openTextTab() {
    sourceTab = "text";
    syncSourceTabs();
    if (!source) {
      update({ palette: "color", width: 110, contrast: 1.1 }, { skipUndo: true });
    }
    renderTextBanner(false);
    el.bannerText.focus();
  }

  function bindEvents() {
    // Source tabs
    el.sourceTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const next = btn.dataset.srcTab;
      if (next === "text") { openTextTab(); return; }
      sourceTab = next;
      syncSourceTabs();
      if (next === "camera" && !camStream) toggleCamera();
    });

    // File input / dropzone / transforms
    el.fileInput.addEventListener("change", () => {
      loadFile(el.fileInput.files[0]);
      el.fileInput.value = "";
    });
    el.dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.fileInput.click(); }
    });
    el.chooseBtn.addEventListener("click", () => el.fileInput.click());
    el.sampleBtn2.addEventListener("click", () => loadSample("planet"));
    el.textBtn2.addEventListener("click", openTextTab);
    el.camBtn2.addEventListener("click", () => {
      sourceTab = "camera";
      syncSourceTabs();
      toggleCamera();
    });
    el.rotateBtn.addEventListener("click", () => transformSource("rotate"));
    el.flipBtn.addEventListener("click", () => transformSource("flip"));

    for (const pill of document.querySelectorAll("[data-sample]")) {
      pill.addEventListener("click", () => loadSample(pill.dataset.sample));
    }

    // Text banner controls
    el.bannerText.addEventListener("input", () => renderTextBanner(true));
    bindRadioGroup(el.bannerStyleGroup, ".pill", (btn) => {
      bannerStyle = btn.dataset.bstyle;
      for (const b of el.bannerStyleGroup.querySelectorAll(".pill")) b.setAttribute("aria-checked", String(b === btn));
      renderTextBanner(true);
    });
    bindRadioGroup(el.bannerFillGroup, ".pill", (btn) => {
      bannerFill = btn.dataset.bfill;
      for (const b of el.bannerFillGroup.querySelectorAll(".pill")) b.setAttribute("aria-checked", String(b === btn));
      renderTextBanner(true);
    });

    // Webcam
    el.camBtn.addEventListener("click", toggleCamera);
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
    window.addEventListener("dragover", (e) => { if (hasFiles(e)) e.preventDefault(); });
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

    // Clipboard paste
    window.addEventListener("paste", (e) => {
      if (isTypingTarget(e.target)) return;
      const item = Array.from((e.clipboardData && e.clipboardData.items) || []).find((i) => i.type.startsWith("image/"));
      if (item) { e.preventDefault(); loadFile(item.getAsFile()); }
    });

    // Charset tabs & chips
    el.charsetTabs.addEventListener("click", (e) => {
      const tab = e.target.closest("button");
      if (!tab) return;
      activeCat = tab.dataset.cat;
      syncUI();
    });
    bindRadioGroup(el.charsetGroup, ".chip", (chip) => {
      update({ charset: chip.dataset.charset, edges: false });
      if (chip.dataset.charset === "custom") el.customChars.focus();
      if (chip.dataset.charset === "word") el.wordInput.focus();
    });
    el.wordInput.addEventListener("input", () => update({ word: el.wordInput.value }, { coalesce: true }));
    for (const pill of document.querySelectorAll("[data-word]")) {
      pill.addEventListener("click", () => update({ word: pill.dataset.word }));
    }
    el.customChars.addEventListener("input", () => update({ custom: el.customChars.value }, { coalesce: true }));
    el.reverseCustomBtn.addEventListener("click", () => {
      update({ custom: Array.from(settings.custom || "").reverse().join("") });
    });

    // Palettes & color pickers
    bindRadioGroup(el.paletteGroup, ".pal-btn", (btn) => update({ palette: btn.dataset.palette }));
    el.inkColor.addEventListener("input", () => update({ inkColor: el.inkColor.value }, { coalesce: true }));
    bindHexInput(el.inkHex, "inkColor");
    for (const s of document.querySelectorAll("[data-ink]")) {
      s.addEventListener("click", () => update({ inkColor: s.dataset.ink }));
    }
    el.duoA.addEventListener("input", () => update({ duoA: el.duoA.value }, { coalesce: true }));
    el.duoB.addEventListener("input", () => update({ duoB: el.duoB.value }, { coalesce: true }));
    el.swapDuoBtn.addEventListener("click", () => update({ duoA: settings.duoB, duoB: settings.duoA }));
    for (const pill of document.querySelectorAll("[data-duo]")) {
      pill.addEventListener("click", () => {
        const [a, b] = pill.dataset.duo.split(",");
        update({ duoA: a, duoB: b });
      });
    }

    // Background & custom color
    bindRadioGroup(el.bgGroup, "button", (btn) => {
      const bg = btn.dataset.bg;
      if (bg === settings.bg) return;
      const nextHex = bg === "custom" ? settings.bgColor : BG_PRESETS[bg];
      update({ bg, invert: Render.isLightHex(nextHex) });
    });
    el.bgColor.addEventListener("input", () => {
      update({ bgColor: el.bgColor.value, invert: Render.isLightHex(el.bgColor.value) }, { coalesce: true });
    });
    bindHexInput(el.bgHex, "bgColor", (hex) => ({ invert: Render.isLightHex(hex) }));
    for (const s of document.querySelectorAll("[data-bgc]")) {
      s.addEventListener("click", () => {
        update({ bgColor: s.dataset.bgc, invert: Render.isLightHex(s.dataset.bgc) });
      });
    }

    // Toggles & font
    el.edges.addEventListener("change", () => update({ edges: el.edges.checked }));
    el.invert.addEventListener("change", () => update({ invert: el.invert.checked }));
    el.dither.addEventListener("change", () => update({ dither: el.dither.checked }));
    el.transparent.addEventListener("change", () => update({ transparentBg: el.transparent.checked }));
    el.font.addEventListener("change", () => update({ font: el.font.value }));
    el.bold.addEventListener("change", () => update({ bold: el.bold.checked }));
    el.glow.addEventListener("change", () => update({ glow: el.glow.checked }));
    el.scanlines.addEventListener("change", () => update({ scanlines: el.scanlines.checked }));
    el.fit.addEventListener("change", () => {
      update({ fit: el.fit.checked, zoom: el.fit.checked ? settings.zoom : parseFloat(el.zoom.value) });
    });

    // Sliders
    el.width.addEventListener("input", () => update({ width: parseInt(el.width.value, 10) }, { coalesce: true }));
    el.brightness.addEventListener("input", () => update({ brightness: parseFloat(el.brightness.value) }, { coalesce: true }));
    el.contrast.addEventListener("input", () => update({ contrast: parseFloat(el.contrast.value) }, { coalesce: true }));
    el.saturation.addEventListener("input", () => update({ saturation: parseFloat(el.saturation.value) }, { coalesce: true }));
    el.aspect.addEventListener("input", () => update({ aspect: parseFloat(el.aspect.value) }, { coalesce: true }));
    el.zoom.addEventListener("input", () => update({ fit: false, zoom: parseFloat(el.zoom.value) }, { skipUndo: true }));

    bindResettable(el.width, "val-width", { width: DEFAULTS.width });
    bindResettable(el.brightness, "val-brightness", { brightness: DEFAULTS.brightness });
    bindResettable(el.contrast, "val-contrast", { contrast: DEFAULTS.contrast });
    bindResettable(el.saturation, "val-saturation", { saturation: DEFAULTS.saturation });
    bindResettable(el.aspect, "val-aspect", { aspect: null });

    // Undo & Reset
    el.undoBtn.addEventListener("click", undo);
    el.resetBtn.addEventListener("click", () => {
      pushUndo(false);
      settings = Object.assign({}, DEFAULTS);
      activeCat = "classic";
      activePreset = "";
      charRatio = measureCharRatio();
      pixelCache = null;
      saveSettings();
      syncUI();
      scheduleRender();
      toast("Settings reset");
    });

    // Presets & Surprise
    el.shuffleBtn.addEventListener("click", surpriseMe);
    el.presetsBar.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-preset]");
      if (chip) applyPreset(chip.dataset.preset);
    });

    // Compare split curtain
    el.compareBtn.addEventListener("click", () => setComparing(!comparing));
    const updateSplitFromEvent = (e) => {
      if (peeking) return;
      const rect = el.compareLayer.getBoundingClientRect();
      if (rect.width > 0) setSplit(((e.clientX - rect.left) / rect.width) * 100);
    };
    el.compareLayer.addEventListener("pointerdown", (e) => {
      if (peeking) return;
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

    // Stage interactive hover inspector (cell coordinates, glyph, hex color)
    el.output.addEventListener("pointermove", (e) => {
      if (!lastResult || comparing || peeking || panning) {
        el.inspectorChip.hidden = true;
        return;
      }
      const rect = el.output.getBoundingClientRect();
      const pad = 16;
      const innerW = rect.width - pad * 2;
      const innerH = rect.height - pad * 2;
      const rx = (e.clientX - rect.left - pad) / innerW;
      const ry = (e.clientY - rect.top - pad) / innerH;
      if (rx < 0 || rx >= 1 || ry < 0 || ry >= 1) {
        el.inspectorChip.hidden = true;
        return;
      }
      const col = clamp(Math.floor(rx * lastResult.width), 0, lastResult.width - 1);
      const row = clamp(Math.floor(ry * lastResult.height), 0, lastResult.height - 1);
      const idx = row * lastResult.width + col;
      const ch = lastResult.ramp[lastResult.indices[idx]];
      const rgb = lastResult.colors || lastResult.sourceRgb;
      const j = idx * 3;
      const hex = rgbToHex(rgb[j], rgb[j + 1], rgb[j + 2]);
      lastHoveredHex = hex;
      el.inspSwatch.style.background = hex;
      el.inspText.textContent = `${hex.toUpperCase()} · (${col},${row}) · ${ch === " " ? "SPC" : "'" + ch + "'"}`;
      el.inspectorChip.hidden = false;
    });
    el.output.addEventListener("pointerleave", (e) => {
      if (e.relatedTarget && el.inspectorChip.contains(e.relatedTarget)) return;
      el.inspectorChip.hidden = true;
    });
    el.stageShell.addEventListener("pointerleave", () => { el.inspectorChip.hidden = true; });
    el.inspectorChip.addEventListener("click", async () => {
      if (!lastHoveredHex) return;
      if (await writeClipboard(lastHoveredHex.toUpperCase())) toast("Copied color " + lastHoveredHex.toUpperCase());
    });

    // Stage Ctrl+Wheel zoom & click-drag pan
    el.stage.addEventListener("wheel", (e) => {
      if (!e.ctrlKey || !lastResult) return;
      e.preventDefault();
      stepZoom(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });

    let panning = false, panX = 0, panY = 0, startSL = 0, startST = 0;
    el.stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || comparing || peeking || !el.stage.classList.contains("is-pannable")) return;
      if (e.target.closest("button")) return;
      panning = true;
      panX = e.clientX; panY = e.clientY;
      startSL = el.stage.scrollLeft; startST = el.stage.scrollTop;
      el.stage.classList.add("is-panning");
      el.stage.setPointerCapture(e.pointerId);
    });
    el.stage.addEventListener("pointermove", (e) => {
      if (!panning) return;
      el.stage.scrollLeft = startSL - (e.clientX - panX);
      el.stage.scrollTop = startST - (e.clientY - panY);
    });
    const endPan = () => {
      if (!panning) return;
      panning = false;
      el.stage.classList.remove("is-panning");
    };
    el.stage.addEventListener("pointerup", endPan);
    el.stage.addEventListener("pointercancel", endPan);

    // Floating zoom & fullscreen dock
    el.zoomOutBtn.addEventListener("click", () => stepZoom(-1.5));
    el.zoomInBtn.addEventListener("click", () => stepZoom(1.5));
    el.zoomFitBtn.addEventListener("click", () => update({ fit: true }, { skipUndo: true }));
    el.fullscreenBtn.addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (el.stageShell.requestFullscreen) el.stageShell.requestFullscreen().catch(() => {});
    });

    // Shortcuts modal
    const setModal = (open) => { el.shortcutsModal.hidden = !open; };
    el.shortcutsBtn.addEventListener("click", () => setModal(true));
    el.shortcutsClose.addEventListener("click", () => setModal(false));
    el.shortcutsModal.addEventListener("click", (e) => { if (e.target === el.shortcutsModal) setModal(false); });

    // Global keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.shortcutsModal.hidden) { setModal(false); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !isTypingTarget(e.target)) {
        e.preventDefault();
        undo();
        return;
      }
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "?" || (e.shiftKey && e.key === "/")) { setModal(el.shortcutsModal.hidden); return; }
      if (e.code === "Space" && source && !camStream) {
        e.preventDefault();
        if (!peeking) { peeking = true; syncCompareLayer(); }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "c" && source && !camStream) setComparing(!comparing);
      else if (k === "s") surpriseMe();
      else if (k === "i") update({ invert: !settings.invert });
      else if (k === "g") {
        sampleIdx = (sampleIdx + 1) % SAMPLE_ORDER.length;
        sourceTab = "image";
        syncSourceTabs();
        loadSample(SAMPLE_ORDER[sampleIdx]);
      } else if (k === "f" && lastResult) el.fullscreenBtn.click();
      else if (k === "+" || k === "=") stepZoom(1.5);
      else if (k === "-") stepZoom(-1.5);
      else if (k === "0" && lastResult) update({ fit: true }, { skipUndo: true });
    });
    const stopPeek = () => { if (peeking) { peeking = false; syncCompareLayer(); } };
    window.addEventListener("keyup", (e) => { if (e.code === "Space") stopPeek(); });
    window.addEventListener("blur", stopPeek);

    // Export
    el.copyBtn.addEventListener("click", copyText);
    el.txtBtn.addEventListener("click", downloadTxt);
    el.htmlBtn.addEventListener("click", downloadHtml);
    el.pngBtn.addEventListener("click", downloadPng);

    if ("ResizeObserver" in window) new ResizeObserver(() => fitOutput()).observe(el.stage);
    else window.addEventListener("resize", fitOutput);
  }

  // ------------------------------------------------------------------ init
  function init() {
    charRatio = measureCharRatio();
    syncSourceTabs();
    syncUI();
    bindEvents();
    stopIntro = startIntro();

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
