/*!
 * ASCII ART - renderers: preview HTML, plain text, standalone HTML page, PNG canvas.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AsciiRender = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MONO_STACK = '"JetBrains Mono", ui-monospace, Consolas, "Cascadia Mono", Menlo, "Courier New", monospace';

  const PALETTES = Object.freeze({
    mono: { dark: "#e8e9ee", light: "#16181d" },
    matrix: { dark: "#34d399", light: "#047857", glow: "0 0 8px rgba(52, 211, 153, 0.35)" },
    amber: { dark: "#fbbf24", light: "#b45309", glow: "0 0 8px rgba(251, 191, 36, 0.35)" },
    neon: {
      dark: ["#a78bfa", "#22d3ee"],
      light: ["#7c3aed", "#0891b2"],
    },
  });

  function escapeChar(c) {
    if (c === "&") return "&amp;";
    if (c === "<") return "&lt;";
    if (c === ">") return "&gt;";
    return c;
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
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

  function paletteCSS(palette, mode, fallbackFg) {
    const p = PALETTES[palette];
    if (!p) return `color: ${fallbackFg};`;
    const isLight = mode === "light";
    if (Array.isArray(p.dark)) {
      const [c1, c2] = isLight ? p.light : p.dark;
      return `background: linear-gradient(135deg, ${c1}, ${c2}); -webkit-background-clip: text; background-clip: text; color: transparent;`;
    }
    const fg = isLight ? p.light : p.dark;
    const glow = !isLight && p.glow ? ` text-shadow: ${p.glow};` : "";
    return `color: ${fg};${glow}`;
  }

  function toHTMLDocument(result, opts) {
    const o = Object.assign(
      { title: "ASCII Art", bg: "#0b0d12", fg: "#e8e9ee", fontSize: 10, palette: "mono", mode: "dark" },
      opts || {}
    );
    const body = result.colors ? toColorMarkup(result, 0) : escapeHTML(toText(result));
    const preExtra = result.colors ? "" : "\n    " + paletteCSS(o.palette, o.mode, o.fg);
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHTML(o.title)}</title>
<style>
  html, body { margin: 0; min-height: 100%; background: ${o.bg}; color: ${o.fg}; }
  body { display: flex; min-height: 100vh; }
  pre {
    margin: auto; padding: 24px;
    font: ${o.fontSize}px/1 ${MONO_STACK};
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

  /** Draw the art onto a <canvas> (browser only). */
  function toCanvas(result, opts) {
    const o = Object.assign(
      {
        fontFamily: MONO_STACK,
        fontSize: 14,
        charRatio: 0.6,
        bg: "#0b0d12",
        fg: "#e8e9ee",
        padding: 24,
        palette: "mono",
        mode: "dark",
      },
      opts || {}
    );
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
    ctx.fillStyle = o.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.font = `${fs}px ${o.fontFamily}`;
    ctx.textBaseline = "top";

    const isLight = o.mode === "light";
    const pal = PALETTES[o.palette];
    let defaultFill = o.fg;
    if (!result.colors && pal) {
      if (Array.isArray(pal.dark)) {
        const [c1, c2] = isLight ? pal.light : pal.dark;
        const grad = ctx.createLinearGradient(pad, pad, w - pad, h - pad);
        grad.addColorStop(0, c1);
        grad.addColorStop(1, c2);
        defaultFill = grad;
      } else {
        defaultFill = isLight ? pal.light : pal.dark;
        if (!isLight && pal.glow) {
          ctx.shadowColor = defaultFill;
          ctx.shadowBlur = Math.max(2, fs * 0.45);
        }
      }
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
            lastStyle = style;
          }
        }
        ctx.fillText(ch, pad + x * cw, pad + y * fs);
      }
    }
    return canvas;
  }

  return { MONO_STACK, PALETTES, escapeHTML, toText, toColorMarkup, renderPreview, toHTMLDocument, toCanvas };
});
