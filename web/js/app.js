/*!
 * ASCII.CORE - Principal Frontend Studio Controller.
 * Orchestrates the Reference Samples gallery, gliding motion indicators,
 * race-condition guards, debounced scrubbing, unified revert history,
 * power-user shortcuts, and frosted error-recovery toasts.
 * Zero changes to converter.js, render.js, or samples.js engines.
 */
(function () {
  "use strict";

  const { CHARSETS, convert, gridSize } = window.AsciiConverter;
  const Render = window.AsciiRender;
  const Samples = window.AsciiSamples;
  const Gallery = window.AsciiGallery;

  // ------------------------------------------------------------------ config
  const STORAGE_KEY = "ascii-art:settings:v3";
  const UI_PREFS_KEY = "ascii-core:ui-prefs:v1";
  const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB safety guardrail
  const SLIDER_DEBOUNCE_MS = 130;

  const VALID_CHARSETS = new Set([...Object.keys(CHARSETS), "word", "custom"]);
  const VALID_PALETTES = new Set(["mono", "color", "custom", "duotone", "matrix", "amber", "neon", "sunset", "cyber"]);
  const VALID_FONTS = new Set(Object.keys(Render.FONTS));
  const VALID_FILTERS = new Set(Gallery.FILTERS.map((f) => f.id));
  const BG_PRESETS = { dark: "#060708", light: "#ffffff" };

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
      charset: "braille", edges: false, palette: "duotone", duoA: "#0C3342", duoB: "#2DD4F7",
      bg: "custom", bgColor: "#060708", invert: false, dither: true, bold: false, glow: true,
      scanlines: false, font: "jetbrains", brightness: 1.05, contrast: 1.2,
    },
    blueprint: {
      charset: "simple", edges: true, palette: "custom", inkColor: "#2DD4F7",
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
    inkColor: "#2DD4F7",
    duoA: "#0C3342",
    duoB: "#2DD4F7",
    invert: false,
    dither: false,
    width: 120,
    brightness: 1,
    contrast: 1,
    saturation: 1,
    aspect: null,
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
  let uiPrefs = loadUiPrefs();
  let activeCat = CHARSET_TO_CAT[settings.charset] || "classic";
  let activeFilter = uiPrefs.filter;
  let sourceTab = "image";
  let bannerStyle = "bold";
  let bannerFill = "gradient";
  let source = null; // { image, width, height, name, url, meta, presetId }
  let activePresetId = "";
  let activeStylePreset = "";
  let lastExportKind = "txt";
  let pixelCache = null;
  let lastResult = null;
  let charRatio = 0.6;

  // Render & Race-Condition Guards
  let renderQueued = false;
  let debounceTimer = 0;
  let activeLoadId = 0;
  let renderRequestId = 0;
  let currentFetchAbort = null;
  let processingClearTimer = 0;
  let statusResetTimer = 0;
  let scanTimer = 0;

  // Interactive View & History State
  let stopIntro = null;
  let comparing = false;
  let peeking = false;
  let splitPct = 50;
  let lastHoveredHex = "";
  let historyStack = []; // { settings, source, activePresetId, sourceTab }
  let lastHistoryAt = 0;

  // Webcam state
  let camStream = null;
  let camRaf = 0;
  let camCanvas = null;
  let camCtx = null;

  // ------------------------------------------------------------------ elements
  const $ = (id) => document.getElementById(id);
  const el = {
    srAnnouncer: $("sr-announcer"),
    studioGrid: $("studio-grid"),
    outputPanel: $("output-panel"),
    engineStatus: $("engine-status"),
    engineStatusText: $("engine-status-text"),
    processingBadge: $("processing-badge"),
    inspectorToggleBtn: $("inspector-toggle-btn"),
    inspectorRail: $("inspector-rail"),
    drawerBackdrop: $("drawer-backdrop"),
    drawerCloseBtn: $("drawer-close-btn"),
    mobileViewNav: $("mobile-view-nav"),
    sourceTabs: $("source-tabs"),
    paneImage: $("pane-image"),
    paneText: $("pane-text"),
    sampleBar: $("sample-bar"),
    sampleCount: $("sample-count"),
    sampleFilters: $("sample-filters"),
    sampleGallery: $("sample-gallery"),
    galleryToggleBtn: $("gallery-toggle-btn"),
    camControls: $("cam-controls"),
    uploadReplaceBtn: $("upload-replace-btn"),
    uploadReplaceLabel: $("upload-replace-label"),
    rotateBtn: $("rotate-btn"),
    flipBtn: $("flip-btn"),
    clearSourceBtn: $("clear-source-btn"),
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
    heroCols: $("hero-cols"),
    heroRes: $("hero-res"),
    dims: $("dims"),
    timing: $("timing"),
    timingSep: $("timing-sep"),
    telemetryMode: $("telemetry-mode"),
    snapBtn: $("snap-btn"),
    peekBtn: $("peek-btn"),
    compareBtn: $("compare-btn"),
    copyBtn: $("copy-btn"),
    copyLabel: $("copy-label"),
    txtBtn: $("txt-btn"),
    htmlBtn: $("html-btn"),
    pngBtn: $("png-btn"),
    mobileExportSheet: $("mobile-export-sheet"),
    mCopyBtn: $("m-copy-btn"),
    mExportBtn: $("m-export-btn"),
    mConvertBtn: $("m-convert-btn"),
    mTxtBtn: $("m-txt-btn"),
    mHtmlBtn: $("m-html-btn"),
    mPngBtn: $("m-png-btn"),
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
    quickInvertBtn: $("quick-invert-btn"),
    quickScanlinesBtn: $("quick-scanlines-btn"),
    fullscreenBtn: $("fullscreen-btn"),
    shortcutsBtn: $("shortcuts-btn"),
    shortcutsModal: $("shortcuts-modal"),
    shortcutsClose: $("shortcuts-close"),
    dropOverlay: $("drop-overlay"),
    toastStack: $("toast-stack"),
  };

  // ------------------------------------------------------------------ helpers
  const round2 = (n) => Math.round(n * 100) / 100;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const num = (v, fallback, lo, hi) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback);
  const pickHex = (v, fb) => Render.sanitizeHex(v, fb);
  const rgbToHex = (r, g, b) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  const isTabletViewport = () => window.innerWidth >= 768 && window.innerWidth <= 1023;
  const isMobileViewport = () => window.innerWidth < 768;

  function announce(msg) {
    if (!el.srAnnouncer || !msg) return;
    el.srAnnouncer.textContent = "";
    requestAnimationFrame(() => { el.srAnnouncer.textContent = msg; });
  }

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
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (_) {}
  }

  function loadUiPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(UI_PREFS_KEY) || "{}");
      return {
        filter: VALID_FILTERS.has(raw.filter) ? raw.filter : "all",
        galleryCollapsed: Boolean(raw.galleryCollapsed),
        inspectorCollapsed: Boolean(raw.inspectorCollapsed),
      };
    } catch (_) {
      return { filter: "all", galleryCollapsed: false, inspectorCollapsed: false };
    }
  }

  function saveUiPrefs() {
    try { localStorage.setItem(UI_PREFS_KEY, JSON.stringify(uiPrefs)); } catch (_) {}
  }

  // ------------------------------------------------------------------ gliding indicators
  function syncGlide(container, instant) {
    if (!container) return;
    const pill = container.querySelector(".glide-pill");
    const active = container.querySelector('[aria-selected="true"], [aria-checked="true"]');
    if (!pill || !active || active.offsetWidth === 0) return;

    if (instant) container.classList.add("glide-instant");
    const x = active.offsetLeft;
    const w = active.offsetWidth;
    pill.style.setProperty("--gx", x + "px");
    pill.style.setProperty("--gw", String(w));
    container.classList.add("glide-ready");
    if (instant) {
      void pill.offsetWidth;
      container.classList.remove("glide-instant");
    }
  }

  function syncAllGlides(instant) {
    syncGlide(el.sourceTabs, instant);
    syncGlide(el.sampleFilters, instant);
    syncGlide(el.mobileViewNav, instant);
    syncGlide(el.charsetTabs, instant);
    syncGlide(el.bgGroup, instant);
  }

  // ------------------------------------------------------------------ status & processing FX
  function setEngineStatus(state, label, autoResetMs) {
    if (!el.engineStatus) return;
    el.engineStatus.dataset.state = state;
    el.engineStatusText.textContent = label || state.toUpperCase();
    clearTimeout(statusResetTimer);
    if (autoResetMs > 0) {
      statusResetTimer = setTimeout(() => {
        const fallback = camStream ? "live" : "ready";
        el.engineStatus.dataset.state = fallback;
        el.engineStatusText.textContent = fallback === "live" ? "LIVE" : "READY";
      }, autoResetMs);
    }
  }

  function setProcessing(active) {
    if (!el.outputPanel) return;
    clearTimeout(processingClearTimer);
    if (active) {
      el.outputPanel.classList.add("is-processing");
      if (el.processingBadge) el.processingBadge.hidden = false;
      setEngineStatus("processing", "PROCESSING");
    } else {
      el.outputPanel.classList.remove("is-processing");
      if (el.processingBadge) el.processingBadge.hidden = true;
      if (!camStream) setEngineStatus("ready", "READY");
    }
  }

  function triggerScanLaser() {
    if (!el.dropzone || camStream) return;
    el.dropzone.classList.remove("is-scanning");
    void el.dropzone.offsetWidth;
    el.dropzone.classList.add("is-scanning");
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => el.dropzone.classList.remove("is-scanning"), 680);
  }

  // ------------------------------------------------------------------ frosted toast stack (max 3)
  function dismissToast(node) {
    if (!node || node.classList.contains("is-leaving")) return;
    node.classList.add("is-leaving");
    setTimeout(() => node.remove(), 210);
  }

  function toast(message, optsOrIsError) {
    if (!el.toastStack) return;
    const opts = typeof optsOrIsError === "boolean"
      ? { type: optsOrIsError ? "error" : "info" }
      : (optsOrIsError || {});
    const type = opts.type || "info";
    const duration = opts.duration || (type === "error" ? 5000 : 2500);

    // Keep max 3 visible
    const existing = el.toastStack.querySelectorAll(".toast-item:not(.is-leaving)");
    if (existing.length >= 3) dismissToast(existing[0]);

    const item = document.createElement("div");
    item.className = "toast-item" + (type === "error" ? " is-error" : type === "gold" ? " is-gold" : "");
    item.setAttribute("role", type === "error" ? "alert" : "status");

    const msgSpan = document.createElement("span");
    msgSpan.className = "toast-msg";
    msgSpan.textContent = message;
    item.appendChild(msgSpan);

    const actions = document.createElement("div");
    actions.className = "toast-actions";

    if (opts.actionLabel && typeof opts.onAction === "function") {
      const actBtn = document.createElement("button");
      actBtn.type = "button";
      actBtn.className = "toast-action-btn";
      actBtn.textContent = opts.actionLabel;
      actBtn.addEventListener("click", () => {
        dismissToast(item);
        opts.onAction();
      });
      actions.appendChild(actBtn);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close";
    closeBtn.setAttribute("aria-label", "Dismiss notification");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", () => dismissToast(item));
    actions.appendChild(closeBtn);
    item.appendChild(actions);

    // Touch swipe-right dismiss
    let touchStartX = 0;
    item.addEventListener("touchstart", (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
    item.addEventListener("touchend", (e) => {
      if (e.changedTouches[0].clientX - touchStartX > 48) dismissToast(item);
    }, { passive: true });

    el.toastStack.appendChild(item);
    if (type === "error") setEngineStatus("error", "ERROR", 2800);

    const timer = setTimeout(() => dismissToast(item), duration);
    item.addEventListener("pointerenter", () => clearTimeout(timer), { once: true });
  }

  // ------------------------------------------------------------------ unified revert history
  function isUrlInHistory(url) {
    if (!url) return false;
    return historyStack.some((h) => h.source && h.source.url === url);
  }

  function pushHistory(coalesce) {
    const now = performance.now();
    if (coalesce && now - lastHistoryAt < 550 && historyStack.length > 0) return;
    lastHistoryAt = now;
    historyStack.push({
      settings: Object.assign({}, settings),
      source,
      activePresetId: (source && source.presetId) || "",
      sourceTab,
    });
    if (historyStack.length > 30) {
      const evicted = historyStack.shift();
      if (
        evicted && evicted.source && evicted.source.url &&
        evicted.source.url.startsWith("blob:") &&
        (!source || source.url !== evicted.source.url) &&
        !isUrlInHistory(evicted.source.url)
      ) {
        URL.revokeObjectURL(evicted.source.url);
      }
    }
  }

  function revertHistory() {
    if (!historyStack.length) return;
    const prev = historyStack.pop();
    const fontChanged = prev.settings.font !== settings.font || prev.settings.bold !== settings.bold;
    const sourceChanged = prev.source !== source;

    settings = prev.settings;
    if (CHARSET_TO_CAT[settings.charset]) activeCat = CHARSET_TO_CAT[settings.charset];
    activeStylePreset = "";
    if (fontChanged) {
      charRatio = measureCharRatio();
      pixelCache = null;
    }

    if (sourceChanged) {
      stopCamera(true);
      source = prev.source;
      activePresetId = prev.activePresetId || "";
      sourceTab = prev.sourceTab || "image";
      pixelCache = null;
      syncSourceTabs();
      syncGalleryActiveState();
      if (source) {
        applySourceToPreview(source, true);
        enableOutputUI(false);
        syncCompareLayer();
      } else {
        lastResult = null;
        resetToEmptyUI();
      }
    }

    saveSettings();
    syncUI();
    if (source) scheduleRender({ immediate: true });
    toast("Reverted to previous state", { type: "gold" });
    announce("Reverted to previous state");
  }

  // ------------------------------------------------------------------ settings & render pipeline
  function update(patch, opts) {
    const o = opts || {};
    if (!o.skipUndo) pushHistory(o.coalesce);
    const prevFont = settings.font;
    const prevBold = settings.bold;
    Object.assign(settings, patch);
    if (!o.keepPreset) activeStylePreset = "";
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
            scheduleRender({ immediate: true });
          }
        }).catch(() => {});
      }
    }
    saveSettings();
    syncUI();
    scheduleRender({ debounce: Boolean(o.debounce) });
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
    return Render.isLightHex(resolvedBgHex()) ? "#11161a" : "#eff3f5";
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

  // ------------------------------------------------------------------ mobile & tablet navigation
  function setMobileExportSheet(open) {
    if (!el.mobileExportSheet || !el.mExportBtn) return;
    el.mobileExportSheet.hidden = !open;
    el.mExportBtn.setAttribute("aria-expanded", String(open));
  }

  function setMobileView(view) {
    if (!el.studioGrid || !el.mobileViewNav) return;
    setMobileExportSheet(false);
    el.studioGrid.dataset.mobileView = view;
    for (const btn of el.mobileViewNav.querySelectorAll("button")) {
      btn.setAttribute("aria-selected", String(btn.dataset.mobileView === view));
    }
    syncGlide(el.mobileViewNav);
    if (view === "output") {
      requestAnimationFrame(() => fitOutput());
    } else if (view === "source") {
      requestAnimationFrame(() => {
        syncGlide(el.sourceTabs, true);
        syncGlide(el.sampleFilters, true);
      });
    } else if (view === "controls") {
      requestAnimationFrame(() => {
        syncGlide(el.charsetTabs, true);
        syncGlide(el.bgGroup, true);
      });
    }
  }

  function setTabletDrawer(open) {
    if (!el.inspectorRail || !el.drawerBackdrop) return;
    el.inspectorRail.classList.toggle("is-drawer-open", open);
    el.drawerBackdrop.hidden = !open;
    el.inspectorToggleBtn.setAttribute("aria-expanded", String(open));
    if (open) {
      requestAnimationFrame(() => {
        syncGlide(el.charsetTabs, true);
        syncGlide(el.bgGroup, true);
      });
    }
  }

  // ------------------------------------------------------------------ Reference Samples Gallery
  function renderGallery() {
    if (!el.sampleGallery) return;
    const items = Gallery.filterItems(activeFilter);
    el.sampleCount.textContent = `${items.length} ${items.length === 1 ? "PRESET" : "PRESETS"}`;
    el.sampleGallery.innerHTML = "";

    const frag = document.createDocumentFragment();
    for (const item of items) {
      const isActive = item.id === activePresetId;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ref-card is-loading" + (isActive ? " is-active" : "");
      card.setAttribute("role", "listitem");
      card.dataset.presetId = item.id;
      card.setAttribute("aria-pressed", String(isActive));
      card.setAttribute("aria-label", `Use reference sample ${item.title} (${item.tag}, key ${item.hotkey})`);

      const img = document.createElement("img");
      img.className = "ref-card-img";
      img.alt = item.alt;
      img.loading = "lazy";
      img.decoding = "async";
      img.crossOrigin = "anonymous";
      img.src = item.url;

      const clearLoading = () => card.classList.remove("is-loading");
      img.addEventListener("load", clearLoading, { once: true });
      img.addEventListener("error", () => {
        // Fallback to procedural canvas thumbnail (never broken image)
        img.src = Gallery.makeFallbackDataUrl(item.id);
        clearLoading();
      }, { once: true });
      if (img.complete && img.naturalWidth > 0) clearLoading();

      card.appendChild(img);

      // Corner crosshair ticks (shown when active)
      card.insertAdjacentHTML("beforeend", `
        <span class="ref-tick rt-tl" aria-hidden="true"></span>
        <span class="ref-tick rt-tr" aria-hidden="true"></span>
        <span class="ref-tick rt-bl" aria-hidden="true"></span>
        <span class="ref-tick rt-br" aria-hidden="true"></span>
        <span class="ref-active-bar" aria-hidden="true">
          <span class="ref-active-tag">ACTIVE</span>
          <span class="ref-check-badge">
            <svg viewBox="0 0 24 24"><path d="m5 13 4 4L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
        </span>
        <span class="ref-card-vignette" aria-hidden="true">
          <span class="ref-use-label">USE SAMPLE</span>
        </span>
        <span class="ref-card-caption">
          <span class="ref-card-title">${Render.escapeHTML(item.title)}</span>
          <span class="ref-card-key" title="Press ${item.hotkey}">${item.hotkey}</span>
        </span>
      `);

      frag.appendChild(card);
    }
    el.sampleGallery.appendChild(frag);
  }

  function syncGalleryActiveState() {
    if (!el.sampleGallery) return;
    for (const card of el.sampleGallery.querySelectorAll(".ref-card")) {
      const active = card.dataset.presetId === activePresetId;
      card.classList.toggle("is-active", active);
      card.setAttribute("aria-pressed", String(active));
    }
  }

  function setSampleFilter(filterId, instant) {
    activeFilter = VALID_FILTERS.has(filterId) ? filterId : "all";
    uiPrefs.filter = activeFilter;
    saveUiPrefs();
    if (el.sampleFilters) {
      for (const btn of el.sampleFilters.querySelectorAll("[data-filter]")) {
        btn.setAttribute("aria-selected", String(btn.dataset.filter === activeFilter));
      }
      syncGlide(el.sampleFilters, instant);
    }
    renderGallery();
  }

  function setGalleryCollapsed(collapsed) {
    uiPrefs.galleryCollapsed = Boolean(collapsed);
    saveUiPrefs();
    if (el.sampleBar) el.sampleBar.classList.toggle("is-collapsed", uiPrefs.galleryCollapsed);
    if (el.galleryToggleBtn) el.galleryToggleBtn.setAttribute("aria-expanded", String(!uiPrefs.galleryCollapsed));
    if (!uiPrefs.galleryCollapsed) {
      requestAnimationFrame(() => syncGlide(el.sampleFilters, true));
    }
  }

  // ------------------------------------------------------------------ UI sync
  function syncSourceTabs(instant) {
    for (const btn of el.sourceTabs.querySelectorAll("button")) {
      btn.setAttribute("aria-selected", String(btn.dataset.srcTab === sourceTab));
    }
    syncGlide(el.sourceTabs, instant);
    const isText = sourceTab === "text";
    const isCam = sourceTab === "camera";
    el.paneImage.hidden = isText;
    el.paneText.hidden = !isText;
    el.sampleBar.hidden = isCam;
    el.camControls.hidden = !isCam;
  }

  function syncUI(instant) {
    for (const tab of el.charsetTabs.querySelectorAll("button")) {
      tab.setAttribute("aria-selected", String(tab.dataset.cat === activeCat));
    }
    syncGlide(el.charsetTabs, instant);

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
      ? "Order lightest to heaviest (min 2 chars)."
      : "Add at least 2 characters (using Simple meanwhile).";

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
    syncGlide(el.bgGroup, instant);

    el.edges.checked = settings.edges;
    el.invert.checked = settings.invert;
    el.dither.checked = settings.dither;
    el.transparent.checked = settings.transparentBg;
    el.bold.checked = settings.bold;
    el.glow.checked = settings.glow;
    el.scanlines.checked = settings.scanlines;
    el.fit.checked = settings.fit;
    el.font.value = settings.font;

    if (el.quickInvertBtn) el.quickInvertBtn.setAttribute("aria-pressed", String(settings.invert));
    if (el.quickScanlinesBtn) el.quickScanlinesBtn.setAttribute("aria-pressed", String(settings.scanlines));

    el.width.value = settings.width;
    el.brightness.value = settings.brightness;
    el.contrast.value = settings.contrast;
    el.saturation.value = settings.saturation;
    el.aspect.value = effectiveAspect();
    if (!settings.fit) {
      el.zoom.value = settings.zoom;
      $("val-zoom").textContent = settings.zoom + "PX";
    } else if (!lastResult) {
      el.zoom.value = settings.zoom;
      $("val-zoom").textContent = "AUTO · FIT";
    }

    $("val-width").textContent = settings.width + " COLS";
    $("val-brightness").textContent = Math.round(settings.brightness * 100) + "%";
    $("val-contrast").textContent = Math.round(settings.contrast * 100) + "%";
    $("val-saturation").textContent = Math.round(settings.saturation * 100) + "%";
    $("val-aspect").textContent = effectiveAspect().toFixed(2) + (settings.aspect == null ? " AUTO" : "");

    if (el.heroCols) el.heroCols.textContent = String(settings.width);
    if (el.telemetryMode) {
      const modeLabel = settings.edges ? "SKETCH" : settings.charset.toUpperCase();
      el.telemetryMode.textContent = `${modeLabel} · ${settings.palette.toUpperCase()}`;
    }

    for (const r of [el.width, el.brightness, el.contrast, el.saturation, el.aspect, el.zoom]) setFill(r);

    el.stage.style.setProperty("--stage-bg", bgHex);
    el.stage.style.setProperty("--stage-fg", resolvedFgHex());
    el.stage.style.setProperty("--stage-ink", settings.inkColor);
    el.stage.dataset.tone = isLight ? "light" : "dark";
    el.stage.dataset.palette = settings.palette;
    el.stage.dataset.glow = String(settings.glow);
    el.scanlinesOverlay.hidden = !settings.scanlines;
    el.output.style.fontFamily = Render.fontStack(settings.font);
    el.output.classList.toggle("is-bold", settings.bold);

    for (const chip of el.presetsBar.querySelectorAll("[data-preset]")) {
      chip.classList.toggle("is-active", chip.dataset.preset === activeStylePreset);
    }
    el.undoBtn.disabled = historyStack.length === 0;
  }

  function syncCompareLayer() {
    const show = Boolean(source) && !camStream && (comparing || peeking);
    el.compareBtn.setAttribute("aria-pressed", String(comparing && !camStream && Boolean(source)));
    if (el.peekBtn) el.peekBtn.classList.toggle("is-active", peeking && !camStream && Boolean(source));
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

  function setPeeking(on) {
    const next = Boolean(on) && Boolean(source) && !camStream;
    if (next === peeking) return;
    peeking = next;
    syncCompareLayer();
  }

  function setSplit(pct) {
    splitPct = clamp(pct, 0, 100);
    if (!peeking) el.compareLayer.style.setProperty("--split", splitPct.toFixed(1) + "%");
    el.compareDivider.setAttribute("aria-valuenow", String(Math.round(splitPct)));
  }

  // ------------------------------------------------------------------ pixels & conversion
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
    pushHistory(false);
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
    setSource(c, c.width, c.height, source.name, url, meta, { skipHistory: true, presetId: activePresetId });
  }

  function scheduleRender(opts) {
    if (camStream) return;
    const o = opts || {};
    clearTimeout(debounceTimer);
    if (o.debounce) {
      if (source) setProcessing(true);
      debounceTimer = setTimeout(() => {
        runRenderFrame();
      }, SLIDER_DEBOUNCE_MS);
      return;
    }
    runRenderFrame();
  }

  function runRenderFrame() {
    if (renderQueued) return;
    renderQueued = true;
    const myRenderId = ++renderRequestId;
    requestAnimationFrame(() => {
      renderQueued = false;
      if (myRenderId !== renderRequestId) return;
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
    el.dims.textContent = `${cols} × ${rows}`;
    if (el.heroCols) el.heroCols.textContent = String(cols);
    if (el.heroRes) el.heroRes.textContent = `${rows} ROWS · ${(cols * rows).toLocaleString()} GLYPHS`;
    el.timing.hidden = false;
    if (el.timingSep) el.timingSep.hidden = false;
    el.timing.innerHTML = `<span class="tele-key">RENDER</span> <span class="tele-val">${(cols * rows).toLocaleString()} CHARS · ${ms} MS</span>`;
  }

  function render() {
    if (!source) return;
    const { width: cols, height: rows } = gridSize(source.width, source.height, settings.width, effectiveAspect());
    const pixels = sampleSource(cols, rows);
    renderPixels(pixels, cols, rows);
    setProcessing(false);
  }

  function fitOutput() {
    if (!lastResult) return;
    let fs;
    if (settings.fit) {
      const pad = 40;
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
      $("val-zoom").textContent = fs.toFixed(1) + "PX · FIT";
    } else {
      fs = settings.zoom;
      el.output.style.fontSize = fs + "px";
      $("val-zoom").textContent = fs + "PX";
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

  // ------------------------------------------------------------------ source loading & states
  function setExportButtonsDisabled(disabled) {
    for (const b of [el.copyBtn, el.txtBtn, el.htmlBtn, el.pngBtn, el.mCopyBtn, el.mExportBtn, el.mTxtBtn, el.mHtmlBtn, el.mPngBtn]) {
      if (b) b.disabled = disabled;
    }
    if (disabled) setMobileExportSheet(false);
  }

  function enableOutputUI(isLive) {
    el.empty.hidden = true;
    el.artWrap.hidden = false;
    el.zoomDock.hidden = false;
    if (stopIntro) { stopIntro(); stopIntro = null; }
    setExportButtonsDisabled(false);
    el.compareBtn.disabled = isLive;
    if (el.peekBtn) el.peekBtn.disabled = isLive;
    el.rotateBtn.disabled = isLive;
    el.flipBtn.disabled = isLive;
    if (el.clearSourceBtn) el.clearSourceBtn.disabled = false;
    if (el.uploadReplaceLabel) el.uploadReplaceLabel.textContent = "REPLACE";
    el.snapBtn.hidden = !isLive;
    el.liveBadge.hidden = !isLive;
  }

  function applySourceToPreview(srcObj, animate) {
    el.thumb.src = srcObj.url;
    el.thumb.hidden = false;
    el.camVideo.hidden = true;
    el.dropzone.classList.add("has-image");
    el.fileMeta.textContent = srcObj.meta;
    el.fileMeta.title = srcObj.meta;
    if (animate) {
      el.thumb.classList.remove("is-entering");
      void el.thumb.offsetWidth;
      el.thumb.classList.add("is-entering");
    }
  }

  function resetToEmptyUI() {
    el.thumb.hidden = true;
    el.thumb.removeAttribute("src");
    el.camVideo.hidden = true;
    el.dropzone.classList.remove("has-image", "is-scanning");
    el.fileMeta.textContent = "AWAITING INPUT · DROP, PASTE OR PICK SAMPLE";
    el.fileMeta.title = "";
    el.artWrap.hidden = true;
    el.zoomDock.hidden = true;
    el.inspectorChip.hidden = true;
    el.empty.hidden = false;
    el.dims.textContent = "NO INPUT";
    el.timing.hidden = true;
    if (el.timingSep) el.timingSep.hidden = true;
    if (el.heroCols) el.heroCols.textContent = String(settings.width);
    if (el.heroRes) el.heroRes.textContent = "STANDBY";
    if (el.uploadReplaceLabel) el.uploadReplaceLabel.textContent = "UPLOAD";
    setExportButtonsDisabled(true);
    for (const b of [el.compareBtn, el.peekBtn, el.rotateBtn, el.flipBtn, el.clearSourceBtn]) {
      if (b) b.disabled = true;
    }
    setComparing(false);
    setPeeking(false);
    setProcessing(false);
    if (!stopIntro) stopIntro = startIntro();
  }

  function clearSource() {
    if (currentFetchAbort) { currentFetchAbort.abort(); currentFetchAbort = null; }
    activeLoadId++;
    stopCamera(true);
    if (source) pushHistory(false);
    source = null;
    activePresetId = "";
    pixelCache = null;
    lastResult = null;
    syncGalleryActiveState();
    resetToEmptyUI();
    syncUI();
    toast("Source cleared", { type: "info" });
    announce("Source cleared");
  }

  function setSource(image, width, height, name, url, meta, opts) {
    const o = opts || {};
    stopCamera(true);
    if (!o.skipHistory && source) pushHistory(false);
    if (source && source.url && source.url.startsWith("blob:") && !isUrlInHistory(source.url)) {
      URL.revokeObjectURL(source.url);
    }

    activePresetId = o.presetId || "";
    source = { image, width, height, name, url, meta, presetId: activePresetId };
    pixelCache = null;

    applySourceToPreview(source, !o.quiet);
    syncGalleryActiveState();
    enableOutputUI(false);
    syncCompareLayer();
    el.undoBtn.disabled = historyStack.length === 0;

    if (!o.quiet) {
      triggerScanLaser();
      el.output.classList.remove("is-fresh");
      void el.output.offsetWidth;
      el.output.classList.add("is-fresh");
    }

    render();
    announce(`Conversion complete for ${name}`);
    if (isMobileViewport() && !o.stayOnSource) {
      setMobileView("output");
    }
  }

  async function loadFile(file, opts) {
    const o = opts || {};
    if (!file) return;

    if (file.type && !file.type.startsWith("image/")) {
      toast("Unsupported file type. Choose PNG, JPG, WebP, GIF, or SVG.", {
        type: "error",
        actionLabel: "TRY SAMPLE",
        onAction: () => loadPreset(Gallery.ITEMS[0].id),
      });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast(`Image is too large (${formatBytes(file.size)}). Max supported size is 25 MB.`, {
        type: "error",
        actionLabel: "TRY SAMPLE",
        onAction: () => loadPreset(Gallery.ITEMS[0].id),
      });
      return;
    }

    const myLoadId = o.loadId || ++activeLoadId;
    if (!o.fromPreset && currentFetchAbort) {
      currentFetchAbort.abort();
      currentFetchAbort = null;
    }

    setProcessing(true);
    announce("Processing image");

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    try {
      await img.decode();
    } catch (_) {
      URL.revokeObjectURL(url);
      if (myLoadId === activeLoadId) {
        setProcessing(false);
        toast("Couldn't decode that image. Try a standard PNG, JPG, or WebP.", {
          type: "error",
          actionLabel: "TRY SAMPLE",
          onAction: () => loadPreset(Gallery.ITEMS[0].id),
        });
      }
      return;
    }

    // Stale-response protection: discard if a newer image/preset was requested meanwhile
    if (myLoadId !== activeLoadId) {
      URL.revokeObjectURL(url);
      return;
    }

    const w = img.naturalWidth || 512;
    const h = img.naturalHeight || 512;
    sourceTab = "image";
    syncSourceTabs();

    const displayLabel = o.displayTitle || file.name || "Pasted image";
    const metaParts = [displayLabel, `${w}×${h}`];
    if (file.size) metaParts.push(formatBytes(file.size));

    setSource(img, w, h, file.name || "pasted-image", url, metaParts.join(" · "), {
      presetId: o.presetId || "",
    });
  }

  /**
   * Load one of the 6 curated Reference Samples through the exact same client upload flow
   * with AbortController + monotonic loadId race-condition protection.
   */
  async function loadPreset(presetId) {
    const preset = Gallery.getById(presetId) || Gallery.ITEMS[0];
    if (!preset) return;

    if (currentFetchAbort) currentFetchAbort.abort();
    const controller = new AbortController();
    currentFetchAbort = controller;
    const myLoadId = ++activeLoadId;

    // Immediate tactile highlight on clicked card
    activePresetId = preset.id;
    syncGalleryActiveState();
    setProcessing(true);
    triggerScanLaser();
    announce(`Loading sample ${preset.title}`);

    try {
      const file = await Gallery.loadPresetAsFile(preset, controller.signal);
      if (myLoadId !== activeLoadId) return; // Superseded by a newer click
      currentFetchAbort = null;
      await loadFile(file, {
        fromPreset: true,
        loadId: myLoadId,
        presetId: preset.id,
        displayTitle: preset.title,
      });
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (myLoadId !== activeLoadId) return;
      setProcessing(false);
      toast(`Could not load "${preset.title}".`, {
        type: "error",
        actionLabel: "RETRY",
        onAction: () => loadPreset(preset.id),
      });
    }
  }

  function renderTextBanner(quiet) {
    activePresetId = "";
    syncGalleryActiveState();
    const text = el.bannerText.value;
    const canvas = Samples.makeTextBanner(text, { style: bannerStyle, fill: bannerFill });
    const label = `Text · ${(text.trim() || "ASCII ART").replace(/\s+/g, " ").slice(0, 20)} · ${canvas.width}×${canvas.height}`;
    setSource(canvas, canvas.width, canvas.height, "text-banner", canvas.toDataURL("image/png"), label, {
      quiet,
      stayOnSource: true,
      skipHistory: quiet,
    });
  }

  // ------------------------------------------------------------------ style presets
  function applyStylePreset(name) {
    const p = PRESETS[name];
    if (!p) return;
    activeStylePreset = name;
    update(p, { keepPreset: true });
    if (!source && !camStream) loadPreset(Gallery.ITEMS[0].id);
  }

  function surpriseMe() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const charsets = ["simple", "detailed", "blocks", "braille", "dots", "slashes", "uppercase", "lowercase", "numbers", "binary01", "hex", "katakana", "boxdraw", "stars", "word"];
    const palettes = ["color", "duotone", "matrix", "amber", "neon", "sunset", "cyber", "custom"];
    const duos = [["#0C3342", "#2DD4F7"], ["#2a2417", "#D8BF8E"], ["#4c1d95", "#22d3ee"], ["#7f1d1d", "#fde047"], ["#064e3b", "#6ee7b7"], ["#1e3a8a", "#fb7185"]];
    const inks = ["#2DD4F7", "#D8BF8E", "#EFF3F5", "#fbbf24", "#fb7185", "#a78bfa"];
    const darkBgs = ["#060708", "#071a33", "#02140b", "#15071c", "#140d04"];

    const charset = pick(charsets);
    const palette = pick(palettes);
    const duo = pick(duos);
    const light = Math.random() < 0.14;
    const edges = Math.random() < 0.15;

    activeStylePreset = "";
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
    if (!source && !camStream) loadPreset(Gallery.ITEMS[0].id);
    toast("New style applied · Ctrl+Z to revert", { type: "gold" });
  }

  // ------------------------------------------------------------------ webcam
  async function toggleCamera() {
    if (camStream) { stopCamera(false); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast("Camera capture is not supported in this browser.", {
        type: "error",
        actionLabel: "TRY SAMPLE",
        onAction: () => loadPreset(Gallery.ITEMS[0].id),
      });
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 } }, audio: false });
    } catch (_) {
      toast("Camera access was denied or no camera was detected.", {
        type: "error",
        actionLabel: "TRY SAMPLE",
        onAction: () => {
          sourceTab = "image";
          syncSourceTabs();
          loadPreset(Gallery.ITEMS[0].id);
        },
      });
      return;
    }
    setComparing(false);
    setPeeking(false);
    el.camVideo.srcObject = camStream;
    await el.camVideo.play();
    el.thumb.hidden = true;
    el.camVideo.hidden = false;
    el.dropzone.classList.add("has-image");
    el.fileMeta.textContent = el.camVideo.videoWidth
      ? `LIVE CAMERA · ${el.camVideo.videoWidth}×${el.camVideo.videoHeight}`
      : "LIVE CAMERA FEED";
    el.camBtn.classList.add("is-live");
    el.camBtnLabel.textContent = "STOP CAMERA";
    setEngineStatus("live", "LIVE");
    enableOutputUI(true);
    if (isMobileViewport()) setMobileView("output");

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
    el.camBtnLabel.textContent = "START LIVE CAMERA";
    el.liveBadge.hidden = true;
    el.snapBtn.hidden = true;
    setEngineStatus("ready", "READY");
    if (!replacingSource) {
      if (source) {
        applySourceToPreview(source, false);
        el.compareBtn.disabled = false;
        if (el.peekBtn) el.peekBtn.disabled = false;
        el.rotateBtn.disabled = false;
        el.flipBtn.disabled = false;
        render();
      } else {
        resetToEmptyUI();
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
    toast("Captured camera frame", { type: "info" });
  }

  // ------------------------------------------------------------------ intro animation
  function startIntro() {
    const ramp = CHARSETS.detailed;
    const n = ramp.length;
    const W = 56, H = 28;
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

  // ------------------------------------------------------------------ smart copy & export feedback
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

  function flashExportBtn(btn, originalLabel) {
    if (!btn) return;
    btn.classList.add("is-exported");
    btn.textContent = "✓";
    setTimeout(() => {
      btn.classList.remove("is-exported");
      btn.textContent = originalLabel;
    }, 1100);
  }

  async function copyText() {
    if (!lastResult) return;
    if (!(await writeClipboard(Render.toText(lastResult)))) {
      toast("Clipboard access blocked. Export as .TXT instead.", {
        type: "error",
        actionLabel: "EXPORT .TXT",
        onAction: downloadTxt,
      });
      return;
    }
    el.copyBtn.classList.add("is-copied");
    el.copyBtn.querySelector(".icon-copy").hidden = true;
    el.copyBtn.querySelector(".icon-check").hidden = false;
    el.copyLabel.textContent = "COPIED";
    if (el.mCopyBtn) {
      el.mCopyBtn.classList.add("is-copied");
      el.mCopyBtn.textContent = "COPIED";
    }
    clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => {
      el.copyBtn.classList.remove("is-copied");
      el.copyBtn.querySelector(".icon-copy").hidden = false;
      el.copyBtn.querySelector(".icon-check").hidden = true;
      el.copyLabel.textContent = "COPY ASCII";
      if (el.mCopyBtn) {
        el.mCopyBtn.classList.remove("is-copied");
        el.mCopyBtn.textContent = "COPY";
      }
    }, 1800);
    toast(`Copied ${lastResult.width}×${lastResult.height} ASCII`, { type: "info" });
    announce("Copied ASCII");
  }

  function downloadTxt() {
    if (!lastResult) return;
    lastExportKind = "txt";
    setMobileExportSheet(false);
    download(new Blob([Render.toText(lastResult) + "\n"], { type: "text/plain;charset=utf-8" }), baseName() + ".txt");
    flashExportBtn(el.txtBtn, ".TXT");
    toast("Exported " + baseName() + ".txt", { type: "gold" });
    announce("Exported TXT file");
  }

  function downloadHtml() {
    if (!lastResult) return;
    lastExportKind = "html";
    setMobileExportSheet(false);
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
    flashExportBtn(el.htmlBtn, ".HTML");
    toast("Exported " + baseName() + ".html", { type: "gold" });
    announce("Exported HTML file");
  }

  function downloadPng() {
    if (!lastResult) return;
    lastExportKind = "png";
    setMobileExportSheet(false);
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
      if (!blob) {
        toast("Couldn't generate the PNG export.", { type: "error", actionLabel: "RETRY", onAction: downloadPng });
        return;
      }
      download(blob, baseName() + ".png");
      flashExportBtn(el.pngBtn, ".PNG");
      toast("Exported " + baseName() + ".png", { type: "gold" });
      announce("Exported PNG file");
    }, "image/png");
  }

  function triggerPrimaryExport() {
    if (!lastResult) return;
    if (lastExportKind === "png") downloadPng();
    else if (lastExportKind === "html") downloadHtml();
    else downloadTxt();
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
        update(Object.assign({ [key]: hex }, extra ? extra(hex) : null), { coalesce: true, debounce: true });
      } else {
        inputEl.classList.add("is-invalid");
      }
    });
  }

  function openTextTab() {
    sourceTab = "text";
    syncSourceTabs();
    if (isMobileViewport()) setMobileView("source");
    if (!source) {
      update({ palette: "color", width: 110, contrast: 1.1 }, { skipUndo: true });
    }
    renderTextBanner(false);
    el.bannerText.focus();
  }

  function bindEvents() {
    // Reference Samples Gallery Filters, Collapse & Card Selection
    if (el.sampleFilters) {
      el.sampleFilters.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-filter]");
        if (btn) setSampleFilter(btn.dataset.filter);
      });
    }
    if (el.galleryToggleBtn) {
      el.galleryToggleBtn.addEventListener("click", () => setGalleryCollapsed(!uiPrefs.galleryCollapsed));
    }
    if (el.sampleGallery) {
      el.sampleGallery.addEventListener("click", (e) => {
        const card = e.target.closest(".ref-card");
        if (card) loadPreset(card.dataset.presetId);
      });
    }

    // Mobile segmented view switcher
    if (el.mobileViewNav) {
      el.mobileViewNav.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-mobile-view]");
        if (btn) setMobileView(btn.dataset.mobileView);
      });
    }

    // Desktop inspector collapse & Tablet slide-over drawer
    if (el.inspectorToggleBtn) {
      el.inspectorToggleBtn.addEventListener("click", () => {
        if (isTabletViewport()) {
          setTabletDrawer(!el.inspectorRail.classList.contains("is-drawer-open"));
        } else {
          const collapsed = el.studioGrid.classList.toggle("is-inspector-collapsed");
          uiPrefs.inspectorCollapsed = collapsed;
          saveUiPrefs();
          el.inspectorToggleBtn.setAttribute("aria-expanded", String(!collapsed));
          setTimeout(() => {
            fitOutput();
            syncAllGlides(true);
          }, 290);
        }
      });
    }
    if (el.drawerCloseBtn) el.drawerCloseBtn.addEventListener("click", () => setTabletDrawer(false));
    if (el.drawerBackdrop) el.drawerBackdrop.addEventListener("click", () => setTabletDrawer(false));

    window.addEventListener("resize", () => {
      if (!isTabletViewport() && el.inspectorRail.classList.contains("is-drawer-open")) {
        setTabletDrawer(false);
      }
      syncAllGlides(true);
    });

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

    // File input / dropzone / transforms / clear
    el.fileInput.addEventListener("change", () => {
      loadFile(el.fileInput.files[0]);
      el.fileInput.value = "";
    });
    el.dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.fileInput.click(); }
    });
    if (el.uploadReplaceBtn) el.uploadReplaceBtn.addEventListener("click", () => el.fileInput.click());
    if (el.clearSourceBtn) el.clearSourceBtn.addEventListener("click", clearSource);
    el.chooseBtn.addEventListener("click", () => el.fileInput.click());
    el.sampleBtn2.addEventListener("click", () => loadPreset(Gallery.ITEMS[0].id));
    el.textBtn2.addEventListener("click", openTextTab);
    el.camBtn2.addEventListener("click", () => {
      sourceTab = "camera";
      syncSourceTabs();
      toggleCamera();
    });
    el.rotateBtn.addEventListener("click", () => transformSource("rotate"));
    el.flipBtn.addEventListener("click", () => transformSource("flip"));

    // Text banner controls
    el.bannerText.addEventListener("input", () => renderTextBanner(true));
    bindRadioGroup(el.bannerStyleGroup, ".glass-pill", (btn) => {
      bannerStyle = btn.dataset.bstyle;
      for (const b of el.bannerStyleGroup.querySelectorAll(".glass-pill")) b.setAttribute("aria-checked", String(b === btn));
      renderTextBanner(true);
    });
    bindRadioGroup(el.bannerFillGroup, ".glass-pill", (btn) => {
      bannerFill = btn.dataset.bfill;
      for (const b of el.bannerFillGroup.querySelectorAll(".glass-pill")) b.setAttribute("aria-checked", String(b === btn));
      renderTextBanner(true);
    });

    // Webcam
    el.camBtn.addEventListener("click", toggleCamera);
    el.snapBtn.addEventListener("click", snapCamera);
    window.addEventListener("pagehide", () => stopCamera(true));

    // Full-window drag & drop HUD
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

    // Clipboard paste-to-convert
    window.addEventListener("paste", (e) => {
      if (isTypingTarget(e.target)) return;
      const item = Array.from((e.clipboardData && e.clipboardData.items) || []).find((i) => i.type.startsWith("image/"));
      if (item) {
        e.preventDefault();
        toast("Image pasted from clipboard", { type: "info" });
        loadFile(item.getAsFile());
      }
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
    el.wordInput.addEventListener("input", () => update({ word: el.wordInput.value }, { coalesce: true, debounce: true }));
    for (const pill of document.querySelectorAll("[data-word]")) {
      pill.addEventListener("click", () => update({ word: pill.dataset.word }));
    }
    el.customChars.addEventListener("input", () => update({ custom: el.customChars.value }, { coalesce: true, debounce: true }));
    el.reverseCustomBtn.addEventListener("click", () => {
      update({ custom: Array.from(settings.custom || "").reverse().join("") });
    });

    // Palettes & color pickers
    bindRadioGroup(el.paletteGroup, ".pal-btn", (btn) => update({ palette: btn.dataset.palette }));
    el.inkColor.addEventListener("input", () => update({ inkColor: el.inkColor.value }, { coalesce: true, debounce: true }));
    bindHexInput(el.inkHex, "inkColor");
    for (const s of document.querySelectorAll("[data-ink]")) {
      s.addEventListener("click", () => update({ inkColor: s.dataset.ink }));
    }
    el.duoA.addEventListener("input", () => update({ duoA: el.duoA.value }, { coalesce: true, debounce: true }));
    el.duoB.addEventListener("input", () => update({ duoB: el.duoB.value }, { coalesce: true, debounce: true }));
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
      update({ bgColor: el.bgColor.value, invert: Render.isLightHex(el.bgColor.value) }, { coalesce: true, debounce: true });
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

    if (el.quickInvertBtn) el.quickInvertBtn.addEventListener("click", () => update({ invert: !settings.invert }));
    if (el.quickScanlinesBtn) el.quickScanlinesBtn.addEventListener("click", () => update({ scanlines: !settings.scanlines }));

    // Sliders: 60fps instant readout + smooth 130ms debounced conversion
    el.width.addEventListener("input", () => update({ width: parseInt(el.width.value, 10) }, { coalesce: true, debounce: true }));
    el.brightness.addEventListener("input", () => update({ brightness: parseFloat(el.brightness.value) }, { coalesce: true, debounce: true }));
    el.contrast.addEventListener("input", () => update({ contrast: parseFloat(el.contrast.value) }, { coalesce: true, debounce: true }));
    el.saturation.addEventListener("input", () => update({ saturation: parseFloat(el.saturation.value) }, { coalesce: true, debounce: true }));
    el.aspect.addEventListener("input", () => update({ aspect: parseFloat(el.aspect.value) }, { coalesce: true, debounce: true }));
    el.zoom.addEventListener("input", () => {
      settings.fit = false;
      settings.zoom = parseFloat(el.zoom.value);
      saveSettings();
      syncUI();
      fitOutput();
    });

    bindResettable(el.width, "val-width", { width: DEFAULTS.width });
    bindResettable(el.brightness, "val-brightness", { brightness: DEFAULTS.brightness });
    bindResettable(el.contrast, "val-contrast", { contrast: DEFAULTS.contrast });
    bindResettable(el.saturation, "val-saturation", { saturation: DEFAULTS.saturation });
    bindResettable(el.aspect, "val-aspect", { aspect: null });

    // Revert & Reset
    el.undoBtn.addEventListener("click", revertHistory);
    el.resetBtn.addEventListener("click", () => {
      pushHistory(false);
      settings = Object.assign({}, DEFAULTS);
      activeCat = "classic";
      activeStylePreset = "";
      charRatio = measureCharRatio();
      pixelCache = null;
      saveSettings();
      syncUI();
      scheduleRender({ immediate: true });
      toast("Parameters reset", { type: "gold" });
    });

    // Style Presets & Surprise
    el.shuffleBtn.addEventListener("click", surpriseMe);
    el.presetsBar.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-preset]");
      if (chip) applyStylePreset(chip.dataset.preset);
    });

    // Hold-to-Compare / PEEK button
    if (el.peekBtn) {
      const startPeek = (e) => {
        if (el.peekBtn.disabled) return;
        e.preventDefault();
        setPeeking(true);
      };
      const endPeek = () => setPeeking(false);
      el.peekBtn.addEventListener("pointerdown", startPeek);
      el.peekBtn.addEventListener("pointerup", endPeek);
      el.peekBtn.addEventListener("pointerleave", endPeek);
      el.peekBtn.addEventListener("pointercancel", endPeek);
      el.peekBtn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPeeking(true); }
      });
      el.peekBtn.addEventListener("keyup", endPeek);
    }

    // Split Compare curtain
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

    // Stage interactive hover cell inspector
    el.output.addEventListener("pointermove", (e) => {
      if (!lastResult || comparing || peeking || panning) {
        el.inspectorChip.hidden = true;
        return;
      }
      const rect = el.output.getBoundingClientRect();
      const pad = 20;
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
      if (await writeClipboard(lastHoveredHex.toUpperCase())) toast("Copied hex " + lastHoveredHex.toUpperCase(), { type: "info" });
    });

    // Stage Ctrl+Wheel zoom & drag pan
    el.stage.addEventListener("wheel", (e) => {
      if (!e.ctrlKey || !lastResult) return;
      e.preventDefault();
      stepZoom(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });

    let panning = false, panX = 0, panY = 0, startSL = 0, startST = 0;
    el.stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      if (e.button !== 0 || comparing || peeking || !el.stage.classList.contains("is-pannable")) return;
      if (e.target.closest("button, a, input")) return;
      panning = true;
      panX = e.clientX; panY = e.clientY;
      startSL = el.stage.scrollLeft; startST = el.stage.scrollTop;
      el.stage.classList.add("is-panning");
      try { el.stage.setPointerCapture(e.pointerId); } catch (_) {}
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

    // Power-user keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!el.shortcutsModal.hidden) { setModal(false); return; }
        if (el.mobileExportSheet && !el.mobileExportSheet.hidden) { setMobileExportSheet(false); return; }
        if (el.inspectorRail && el.inspectorRail.classList.contains("is-drawer-open")) { setTabletDrawer(false); return; }
        if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
      }

      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();

      if (mod && k === "z" && !isTypingTarget(e.target)) {
        e.preventDefault();
        revertHistory();
        return;
      }
      if (mod && k === "s" && !isTypingTarget(e.target)) {
        e.preventDefault();
        if (lastResult) triggerPrimaryExport();
        return;
      }
      if (isTypingTarget(e.target) || mod || e.altKey) return;

      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setModal(el.shortcutsModal.hidden);
        return;
      }
      if (e.code === "Space" && source && !camStream) {
        e.preventDefault();
        setPeeking(true);
        return;
      }
      // 1-6: instant Reference Sample loading
      if (/^[1-6]$/.test(e.key)) {
        const preset = Gallery.getByHotkey(e.key);
        if (preset) {
          e.preventDefault();
          loadPreset(preset.id);
        }
        return;
      }
      if (k === "c" && lastResult) { e.preventDefault(); copyText(); }
      else if (k === "s" && lastResult) { e.preventDefault(); triggerPrimaryExport(); }
      else if (k === "v" && source && !camStream) setComparing(!comparing);
      else if (k === "f" && lastResult) el.fullscreenBtn.click();
      else if (k === "r" && lastResult) { update({ fit: true }, { skipUndo: true }); toast("Zoom fit to canvas", { type: "info" }); }
      else if (k === "i") update({ invert: !settings.invert });
      else if (k === "x") surpriseMe();
      else if (k === "+" || k === "=") stepZoom(1.5);
      else if (k === "-") stepZoom(-1.5);
      else if (k === "0" && lastResult) update({ fit: true }, { skipUndo: true });
    });

    const stopPeek = () => setPeeking(false);
    window.addEventListener("keyup", (e) => { if (e.code === "Space") stopPeek(); });
    window.addEventListener("blur", stopPeek);

    // Export (Desktop + Mobile Popover & Sticky Action Bar)
    el.copyBtn.addEventListener("click", copyText);
    el.txtBtn.addEventListener("click", downloadTxt);
    el.htmlBtn.addEventListener("click", downloadHtml);
    el.pngBtn.addEventListener("click", downloadPng);

    if (el.mCopyBtn) el.mCopyBtn.addEventListener("click", copyText);
    if (el.mTxtBtn) el.mTxtBtn.addEventListener("click", downloadTxt);
    if (el.mHtmlBtn) el.mHtmlBtn.addEventListener("click", downloadHtml);
    if (el.mPngBtn) el.mPngBtn.addEventListener("click", downloadPng);

    if (el.mExportBtn) {
      el.mExportBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        setMobileExportSheet(el.mobileExportSheet.hidden);
      });
    }
    document.addEventListener("click", (e) => {
      if (
        el.mobileExportSheet &&
        !el.mobileExportSheet.hidden &&
        !el.mobileExportSheet.contains(e.target) &&
        e.target !== el.mExportBtn
      ) {
        setMobileExportSheet(false);
      }
    });

    if (el.mConvertBtn) {
      el.mConvertBtn.addEventListener("click", () => {
        setMobileExportSheet(false);
        if (!source && !camStream) {
          setMobileView("source");
          toast("Select a reference sample or upload an image", { type: "info" });
          return;
        }
        triggerScanLaser();
        setMobileView("output");
        scheduleRender({ immediate: true });
        toast("Matrix refreshed", { type: "info" });
      });
    }

    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        fitOutput();
        syncAllGlides(true);
      }).observe(el.stage);
    } else {
      window.addEventListener("resize", fitOutput);
    }
  }

  // ------------------------------------------------------------------ init
  function init() {
    charRatio = measureCharRatio();

    // Restore persisted desktop inspector collapse preference
    if (uiPrefs.inspectorCollapsed && !isTabletViewport() && !isMobileViewport()) {
      el.studioGrid.classList.add("is-inspector-collapsed");
      el.inspectorToggleBtn.setAttribute("aria-expanded", "false");
    } else if (isTabletViewport() && el.inspectorToggleBtn) {
      el.inspectorToggleBtn.setAttribute("aria-expanded", "false");
    }

    setGalleryCollapsed(uiPrefs.galleryCollapsed);
    setSampleFilter(activeFilter, true);
    syncSourceTabs(true);
    syncUI(true);
    bindEvents();
    setEngineStatus("ready", "READY");
    stopIntro = startIntro();

    requestAnimationFrame(() => syncAllGlides(true));

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        syncAllGlides(true);
        const r = measureCharRatio();
        if (Math.abs(r - charRatio) > 0.005) {
          charRatio = r;
          pixelCache = null;
          syncUI(true);
          scheduleRender({ immediate: true });
        }
      });
    }
  }

  init();
})();
