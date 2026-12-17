/*!
 * ASCII ART - renderers: preview HTML, plain text, standalone HTML page, PNG canvas.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AsciiRender = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const FONTS = Object.freeze({
    jetbrains: {
      label: "JetBrains Mono",
      stack: '"JetBrains Mono", ui-monospace, Consolas, "Cascadia Mono", Menlo, "Courier New", monospace',
    },
    space: {
      label: "Space Mono",
      stack: '"Space Mono", ui-monospace, Consolas, Menlo, "Courier New", monospace',
    },
    plex: {
      label: "IBM Plex Mono",
      stack: '"IBM Plex Mono", ui-monospace, Consolas, Menlo, "Courier New", monospace',
    },
    courier: {
      label: "Courier Prime",
      stack: '"Courier Prime", "Courier New", Courier, monospace',
    },
    vt323: {
      label: "VT323 Retro",
      stack: '"VT323", "JetBrains Mono", Consolas, monospace',
    },
  });

  const MONO_STACK = FONTS.jetbrains.stack;

  const PALETTES = Object.freeze({
    mono: { dark: "#e8e9ee", light: "#16181d" },
    matrix: { dark: "#34d399", light: "#047857", glow: "rgba(52, 211, 153, 0.5)" },
    amber: { dark: "#fbbf24", light: "#b45309", glow: "rgba(251, 191, 36, 0.5)" },
    neon: {
      dark: ["#a78bfa", "#22d3ee"],
      light: ["#7c3aed", "#0891b2"],
      glow: "rgba(34, 211, 238, 0.35)",
    },
    sunset: {
      dark: ["#fb7185", "#fbbf24"],
      light: ["#e11d48", "#d97706"],
      glow: "rgba(251, 113, 133, 0.4)",
    },
    cyber: {
      dark: ["#f472b6", "#38bdf8"],
      light: ["#db2777", "#0284c7"],
      glow: "rgba(244, 114, 182, 0.4)",
    },
  });

  function fontStack(fontKey) {
    return (FONTS[fontKey] || FONTS.jetbrains).stack;
  }

  function escapeChar(c) {
    if (c === "&") return "&amp;";
    if (c === "<") return "&lt;";
    if (c === ">") return "&gt;";
    return c;
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function sanitizeHex(value, fallback) {
    if (typeof value === "string" && /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(value.trim())) {
      return value.trim();
    }
    return fallback;
  }

  function isLightHex(hexStr) {
    const clean = sanitizeHex(hexStr, "#0b0d12").slice(1);
    const full = clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150;
  }

  function hex(key) {
    return "#" + (0x1000000 | key).toString(16).slice(1);
  }

  function toText(result) {
    return result.rows.join("\n");
  }

  /**
   * Colored markup: one <span> per run of equal (or near-equal, when quantizeBits > 0) color.
   * Spaces join any run because spaces have no visible ink.
   */
  function toColorMarkup(result, quantizeBits) {
    const { width, height, ramp, indices, colors } = result;
    const mask = quantizeBits ? (~((1 << quantizeBits) - 1) & 0xff) : 0xff;
    const lines = new Array(height);
    for (let y = 0; y < height; y++) {
      let line = "";
      let run = "";
      let last = -1;
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const ch = ramp[indices[i]];
        if (ch !== " ") {
          const j = i * 3;
          const r = colors[j] & mask;
          const g = colors[j + 1] & mask;
          const b = colors[j + 2] & mask;
          const key = (r << 16) | (g << 8) | b;
          if (key !== last) {
            if (run) line += last < 0 ? run : '<span style="color:' + hex(last) + '">' + run + "</span>";
            run = "";
            last = key;
          }
        }
        run += escapeChar(ch);
      }
      if (run) line += last < 0 ? run : '<span style="color:' + hex(last) + '">' + run + "</span>";
      lines[y] = line;
    }
    return lines.join("\n");
  }

  function renderPreview(pre, result) {
    if (result.colors) {
      // Gently quantize by 2 bits only for huge grids (>18k cells) so interactive sliders stay 60fps.
      const q = result.width * result.height > 18000 ? 2 : 0;
      pre.innerHTML = toColorMarkup(result, q);
    } else {
      pre.textContent = toText(result);
    }
  }

  function paletteCSS(palette, isLight, inkColor, fallbackFg, glow) {
    if (palette === "custom") {
      const c = sanitizeHex(inkColor, fallbackFg);
      const glowRule = glow ? ` text-shadow: 0 0 8px ${c}88;` : "";
      return `color: ${c};${glowRule}`;
    }
    const p = PALETTES[palette];
    if (!p) return `color: ${fallbackFg};`;
    if (Array.isArray(p.dark)) {
      const [c1, c2] = isLight ? p.light : p.dark;
      const filterRule = glow ? ` filter: drop-shadow(0 0 6px ${p.glow || c2});` : "";
      return `background: linear-gradient(135deg, ${c1}, ${c2}); -webkit-background-clip: text; background-clip: text; color: transparent;${filterRule}`;
    }
    const fg = isLight ? p.light : p.dark;
    const glowRule = glow ? ` text-shadow: 0 0 9px ${p.glow || fg};` : "";
    return `color: ${fg};${glowRule}`;
  }

  function toHTMLDocument(result, opts) {
    const o = Object.assign(
      {
        title: "ASCII Art",
        bg: "#0b0d12",
        fg: "#e8e9ee",
        inkColor: "#38bdf8",
        fontSize: 10,
        fontKey: "jetbrains",
        bold: false,
        palette: "mono",
        glow: false,
        scanlines: false,
      },
      opts || {}
    );
    const bg = sanitizeHex(o.bg, "#0b0d12");
    const isLight = isLightHex(bg);
    const stack = fontStack(o.fontKey);
    const weight = o.bold ? "700" : "400";
    const body = result.colors ? toColorMarkup(result, 0) : escapeHTML(toText(result));
    const preExtra = result.colors
      ? (o.glow ? "\n    text-shadow: 0 0 6px currentColor;" : "")
      : "\n    " + paletteCSS(o.palette, isLight, o.inkColor, o.fg, o.glow);
    const scanCSS = o.scanlines
      ? `\n  body::after { content: ""; position: fixed; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 1px, transparent 1px 3px); }`
      : "";

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHTML(o.title)}</title>
<style>
  html, body { margin: 0; min-height: 100%; background: ${bg}; color: ${o.fg}; }
  body { display: flex; min-height: 100vh; }${scanCSS}
  pre {
    margin: auto; padding: 24px;
    font: ${weight} ${o.fontSize}px/1 ${stack};
    font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0;
    letter-spacing: 0; white-space: pre;${preExtra}
  }
</style>
</head>
<body>
<pre>${body}</pre>
</body>
</html>
`;
  }

  /** Draw the art onto a <canvas> (browser only). Supports transparent background, custom ink, gradients & CRT effects. */
  function toCanvas(result, opts) {
    const o = Object.assign(
      {
        fontKey: "jetbrains",
        fontFamily: null,
        fontSize: 14,
        bold: false,
        charRatio: 0.6,
        bg: "#0b0d12",
        transparentBg: false,
        fg: "#e8e9ee",
        inkColor: "#38bdf8",
        padding: 24,
        palette: "mono",
        glow: false,
        scanlines: false,
      },
      opts || {}
    );
    const family = o.fontFamily || fontStack(o.fontKey);
    const bg = sanitizeHex(o.bg, "#0b0d12");
    const isLight = isLightHex(bg);
    const MAX_DIM = 16000;
    const MAX_AREA = 16000000;
    let fs = o.fontSize;
    let pad = o.padding;
    let w = Math.ceil(result.width * fs * o.charRatio + pad * 2);
    let h = Math.ceil(result.height * fs + pad * 2);
    if (w > MAX_DIM || h > MAX_DIM || w * h > MAX_AREA) {
      const dimScale = Math.min(MAX_DIM / w, MAX_DIM / h);
      const areaScale = Math.sqrt(MAX_AREA / (w * h));
      const scale = Math.min(dimScale, areaScale);
      fs *= scale;
      pad *= scale;
      w = Math.max(1, Math.ceil(result.width * fs * o.charRatio + pad * 2));
      h = Math.max(1, Math.ceil(result.height * fs + pad * 2));
    }
    const cw = fs * o.charRatio;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    if (!o.transparentBg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.font = `${o.bold ? "700 " : ""}${fs}px ${family}`;
    ctx.textBaseline = "top";

    const pal = PALETTES[o.palette];
    let defaultFill = o.fg;
    if (!result.colors) {
      if (o.palette === "custom") {
        defaultFill = sanitizeHex(o.inkColor, o.fg);
        if (o.glow) {
          ctx.shadowColor = defaultFill;
          ctx.shadowBlur = Math.max(2, fs * 0.45);
        }
      } else if (pal) {
        if (Array.isArray(pal.dark)) {
          const [c1, c2] = isLight ? pal.light : pal.dark;
          const grad = ctx.createLinearGradient(pad, pad, w - pad, h - pad);
          grad.addColorStop(0, c1);
          grad.addColorStop(1, c2);
          defaultFill = grad;
          if (o.glow) {
            ctx.shadowColor = pal.glow || c2;
            ctx.shadowBlur = Math.max(2, fs * 0.45);
          }
        } else {
          defaultFill = isLight ? pal.light : pal.dark;
          if (o.glow) {
            ctx.shadowColor = pal.glow || defaultFill;
            ctx.shadowBlur = Math.max(2, fs * 0.45);
          }
        }
      }
    } else if (o.glow) {
      ctx.shadowBlur = Math.max(2, fs * 0.3);
    }
    ctx.fillStyle = defaultFill;

    const { width, height, ramp, indices, colors } = result;
    let lastStyle = defaultFill;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const ch = ramp[indices[i]];
        if (ch === " ") continue;
        if (colors) {
          const j = i * 3;
          const style = hex((colors[j] << 16) | (colors[j + 1] << 8) | colors[j + 2]);
          if (style !== lastStyle) {
            ctx.fillStyle = style;
            if (o.glow) ctx.shadowColor = style;
            lastStyle = style;
          }
        }
        ctx.fillText(ch, pad + x * cw, pad + y * fs);
      }
    }

    if (o.scanlines) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = isLight ? "rgba(0,0,0,0.06)" : "rgba(0,0,0,0.22)";
      const gap = Math.max(2, Math.round(fs * 0.25));
      for (let sy = 0; sy < h; sy += gap * 2) {
        ctx.fillRect(0, sy, w, Math.max(1, Math.round(gap * 0.7)));
      }
    }
    return canvas;
  }

  return {
    FONTS,
    MONO_STACK,
    PALETTES,
    fontStack,
    sanitizeHex,
    isLightHex,
    escapeHTML,
    toText,
    toColorMarkup,
    renderPreview,
    toHTMLDocument,
    toCanvas,
  };
});
