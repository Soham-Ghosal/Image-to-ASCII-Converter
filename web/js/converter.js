/*!
 * ASCII ART - conversion engine.
 * Pure functions (no DOM), mirrors the Python package in src/img2ascii.
 * Works as a browser global (window.AsciiConverter) and as a CommonJS module (for tests).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AsciiConverter = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** Character ramps, ordered from lightest "ink" (space) to heaviest. */
  const CHARSETS = Object.freeze({
    // Classic
    simple: " .:-=+*#%@",
    detailed: Array.from(
      "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. "
    ).reverse().join(""),
    blocks: " ░▒▓█",
    braille: " ⡀⡄⡆⡇⣇⣧⣷⣿",
    dots: " .·•oO0@",
    slashes: " .:/|\\X#",
    minimal: " .:;+xX$",
    binary: " #",
    // Alphabets & digits (ordered by approximate monospace ink density)
    uppercase: " .ILTJCFSVYZKXPUAEOHDGRNBQMW",
    lowercase: " .ilrtcvxzsunoekhypdbqgmw",
    numbers: " .1723549608",
    binary01: " 01",
    hex: " .173254960ACFDEB8",
    katakana: " ･ｰｦｧｨｩｪｫｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ",
    morse: " .·:-=═",
    // Creative
    boxdraw: " ·─│┌┐└┘├┤┬┴┼╬█",
    stars: " .·:+*✦✧★",
  });

  const CHARSET_GROUPS = Object.freeze({
    classic: ["simple", "detailed", "blocks", "braille", "dots", "slashes", "minimal", "binary"],
    alphabets: ["uppercase", "lowercase", "numbers", "binary01", "hex", "katakana", "morse"],
    creative: ["boxdraw", "stars"],
  });

  const DEFAULTS = Object.freeze({
    charset: "simple",
    word: "",
    edges: false,
    invert: false,
    color: false,
    duotone: null, // [hexDark, hexLight] when active
    dither: false,
    brightness: 1,
    contrast: 1,
    saturation: 1,
  });

  function parseHex(hexStr, fallback) {
    const fb = fallback || [255, 255, 255];
    if (typeof hexStr !== "string") return fb;
    const clean = hexStr.trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16),
      ];
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    }
    return fb;
  }

  function getCharset(nameOrChars) {
    if (Object.prototype.hasOwnProperty.call(CHARSETS, nameOrChars)) return CHARSETS[nameOrChars];
    if (typeof nameOrChars !== "string" || Array.from(nameOrChars).length < 2) {
      throw new Error("A custom charset needs at least 2 characters.");
    }
    return nameOrChars;
  }

  /** Output grid size for a source image. charAspect = cell width / cell height. */
  function gridSize(srcWidth, srcHeight, columns, charAspect) {
    if (!(srcWidth > 0 && srcHeight > 0)) throw new Error("Source dimensions must be > 0.");
    if (!(charAspect > 0)) throw new Error("charAspect must be > 0.");
    const width = Math.max(1, Math.round(columns));
    const height = Math.max(1, Math.round(width * (srcHeight / srcWidth) * charAspect));
    return { width, height };
  }

  /** ITU-R 601-2 luma, same weights as Pillow's "L" mode. */
  function luma(r, g, b) {
    return (r * 299 + g * 587 + b * 114) / 1000;
  }

  /** Directional Sobel edge-detection character ramp (sketch / outline mode). */
  const EDGE_RAMP = [" ", "-", "/", "|", "\\", "."];

  function computeEdgeIndices(gray, alpha, width, height) {
    const indices = new Uint16Array(width * height);
    const get = (x, y) => {
      const cx = x < 0 ? 0 : x >= width ? width - 1 : x;
      const cy = y < 0 ? 0 : y >= height ? height - 1 : y;
      return gray[cy * width + cx];
    };
    const threshold = 42;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (alpha[i] <= 0) {
          indices[i] = 0;
          continue;
        }
        const tl = get(x - 1, y - 1), tc = get(x, y - 1), tr = get(x + 1, y - 1);
        const ml = get(x - 1, y),                         mr = get(x + 1, y);
        const bl = get(x - 1, y + 1), bc = get(x, y + 1), br = get(x + 1, y + 1);
        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.hypot(gx, gy) * alpha[i];
        if (mag < threshold) {
          indices[i] = mag > threshold * 0.62 ? 5 : 0;
          continue;
        }
        // Edge tangent is perpendicular to gradient vector (gx, gy).
        let deg = (Math.atan2(gy, gx) * 180) / Math.PI;
        if (deg < 0) deg += 180;
        if (deg < 22.5 || deg >= 157.5) indices[i] = 3;      // vertical edge '|'
        else if (deg < 67.5) indices[i] = 2;                 // diagonal '/'
        else if (deg < 112.5) indices[i] = 1;                // horizontal '-'
        else indices[i] = 4;                                 // diagonal '\'
      }
    }
    return indices;
  }

  /**
   * Convert an RGBA pixel buffer (already resized to the output grid) into ASCII.
   * Transparent pixels map cleanly to the lightest ramp char regardless of invert/brightness/contrast.
   * @param {Uint8ClampedArray|Uint8Array|number[]} rgba  length = width * height * 4
   */
  function convert(rgba, width, height, options) {
    if (!(width >= 1 && height >= 1)) throw new Error("width and height must be >= 1.");
    const o = Object.assign({}, DEFAULTS, options || {});
    const wordChars = typeof o.word === "string" && o.word.trim().length > 0
      ? Array.from(o.word.endsWith(" ") ? o.word : o.word + " ")
      : null;
    const isWordMode = !o.edges && Boolean(wordChars);

    const baseRamp = o.edges ? EDGE_RAMP : Array.from(getCharset(o.charset));
    const count = width * height;
    if (!rgba || rgba.length < count * 4) throw new Error("Pixel buffer is smaller than width * height * 4.");

    // 1. Brightness (Pillow: blend with black == multiply). Preserve alpha separately.
    const rgb = new Uint8ClampedArray(count * 3);
    const alpha = new Float32Array(count);
    let alphaSum = 0;
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const k = i * 4;
      const a = rgba[k + 3] / 255;
      alpha[i] = a;
      alphaSum += a;
      rgb[j] = rgba[k] * o.brightness;
      rgb[j + 1] = rgba[k + 1] * o.brightness;
      rgb[j + 2] = rgba[k + 2] * o.brightness;
    }

    // 2. Contrast (blend with flat gray at the alpha-weighted mean luma).
    if (o.contrast !== 1 && alphaSum > 0) {
      let sum = 0;
      for (let i = 0, j = 0; i < count; i++, j += 3) {
        if (alpha[i] > 0) sum += luma(rgb[j], rgb[j + 1], rgb[j + 2]) * alpha[i];
      }
      const mean = Math.round(sum / alphaSum);
      for (let j = 0; j < rgb.length; j++) rgb[j] = mean + (rgb[j] - mean) * o.contrast;
    }

    // 3. Optional saturation boost/desaturation (only affects true RGB color output).
    if (o.color && o.saturation !== 1) {
      for (let j = 0; j < rgb.length; j += 3) {
        const y = luma(rgb[j], rgb[j + 1], rgb[j + 2]);
        rgb[j] = y + (rgb[j] - y) * o.saturation;
        rgb[j + 1] = y + (rgb[j + 1] - y) * o.saturation;
        rgb[j + 2] = y + (rgb[j + 2] - y) * o.saturation;
      }
    }

    // 4. Grayscale (+ invert, scaled by alpha so transparent pixels always stay blank).
    const gray = new Float32Array(count);
    const rawLuma = new Float32Array(count);
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const a = alpha[i];
      if (a <= 0) {
        gray[i] = 0;
        rawLuma[i] = 0;
        continue;
      }
      const v = luma(rgb[j], rgb[j + 1], rgb[j + 2]);
      rawLuma[i] = v;
      gray[i] = (o.invert ? 255 - v : v) * a;
    }

    // 5. Map pixels -> ramp & indices.
    let ramp = baseRamp;
    let indices;
    if (o.edges) {
      indices = computeEdgeIndices(gray, alpha, width, height);
    } else if (isWordMode) {
      // Typography mask: index 0 is blank space; indices 1..m are the repeating phrase characters.
      ramp = [" ", ...wordChars];
      const m = wordChars.length;
      indices = new Uint16Array(count);
      const cutoff = 28;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = y * width + x;
          if (alpha[i] <= 0 || gray[i] < cutoff) {
            indices[i] = 0;
          } else {
            const chIdx = (x + y * 3) % m;
            indices[i] = wordChars[chIdx] === " " ? 0 : chIdx + 1;
          }
        }
      }
    } else {
      const n = ramp.length;
      indices = new Uint16Array(count);
      const step = 256 / n;
      if (o.dither) {
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const i = y * width + x;
            if (alpha[i] <= 0) {
              indices[i] = 0;
              continue;
            }
            const v = Math.min(255, Math.max(0, gray[i]));
            const idx = Math.min(n - 1, Math.floor(v / step));
            indices[i] = idx;
            const err = v - (idx + 0.5) * step;
            if (x + 1 < width && alpha[i + 1] > 0) gray[i + 1] += (err * 7) / 16;
            if (y + 1 < height) {
              if (x > 0 && alpha[i + width - 1] > 0) gray[i + width - 1] += (err * 3) / 16;
              if (alpha[i + width] > 0) gray[i + width] += (err * 5) / 16;
              if (x + 1 < width && alpha[i + width + 1] > 0) gray[i + width + 1] += err / 16;
            }
          }
        }
      } else {
        for (let i = 0; i < count; i++) {
          indices[i] = alpha[i] <= 0 ? 0 : Math.min(n - 1, Math.floor(Math.max(0, gray[i]) / step));
        }
      }
    }

    // 6. Optional per-cell colors (true RGB or duotone interpolation by brightness).
    let colors = null;
    if (o.color) {
      colors = rgb;
    } else if (Array.isArray(o.duotone) && o.duotone.length === 2) {
      const cA = parseHex(o.duotone[0], [124, 58, 237]);
      const cB = parseHex(o.duotone[1], [34, 211, 238]);
      colors = new Uint8ClampedArray(count * 3);
      for (let i = 0, j = 0; i < count; i++, j += 3) {
        const t = Math.min(1, Math.max(0, (o.invert ? 255 - rawLuma[i] : rawLuma[i]) / 255));
        colors[j] = cA[0] + (cB[0] - cA[0]) * t;
        colors[j + 1] = cA[1] + (cB[1] - cA[1]) * t;
        colors[j + 2] = cA[2] + (cB[2] - cA[2]) * t;
      }
    }

    // 7. Build text rows.
    const rows = new Array(height);
    for (let y = 0; y < height; y++) {
      let line = "";
      const base = y * width;
      for (let x = 0; x < width; x++) line += ramp[indices[base + x]];
      rows[y] = line;
    }

    return { width, height, ramp, indices, rows, colors, sourceRgb: rgb };
  }

  return { CHARSETS, CHARSET_GROUPS, DEFAULTS, parseHex, getCharset, gridSize, luma, convert };
});
