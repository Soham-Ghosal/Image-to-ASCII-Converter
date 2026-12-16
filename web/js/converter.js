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
    simple: " .:-=+*#%@",
    detailed: Array.from(
      "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. "
    ).reverse().join(""),
    blocks: " ░▒▓█",
    braille: " ⡀⡄⡆⡇⣇⣧⣷⣿",
    binary: " #",
  });

  const DEFAULTS = Object.freeze({
    charset: "simple",
    invert: false,
    color: false,
    dither: false,
    brightness: 1,
    contrast: 1,
    saturation: 1,
  });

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

  /**
   * Convert an RGBA pixel buffer (already resized to the output grid) into ASCII.
   * Transparent pixels map cleanly to the lightest ramp char regardless of invert/brightness/contrast.
   * @param {Uint8ClampedArray|Uint8Array|number[]} rgba  length = width * height * 4
   * @returns {{width:number,height:number,ramp:string[],indices:Uint16Array,rows:string[],colors:Uint8ClampedArray|null}}
   */
  function convert(rgba, width, height, options) {
    if (!(width >= 1 && height >= 1)) throw new Error("width and height must be >= 1.");
    const o = Object.assign({}, DEFAULTS, options || {});
    const ramp = Array.from(getCharset(o.charset));
    const n = ramp.length;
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

    // 3. Optional saturation boost/desaturation (only affects RGB color output).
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
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const a = alpha[i];
      if (a <= 0) {
        gray[i] = 0;
        continue;
      }
      const v = luma(rgb[j], rgb[j + 1], rgb[j + 2]);
      gray[i] = (o.invert ? 255 - v : v) * a;
    }

    // 5. Map brightness -> ramp index (optionally Floyd-Steinberg dithered).
    const indices = new Uint16Array(count);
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

    // 6. Build text rows.
    const rows = new Array(height);
    for (let y = 0; y < height; y++) {
      let line = "";
      const base = y * width;
      for (let x = 0; x < width; x++) line += ramp[indices[base + x]];
      rows[y] = line;
    }

    return { width, height, ramp, indices, rows, colors: o.color ? rgb : null };
  }

  return { CHARSETS, DEFAULTS, getCharset, gridSize, luma, convert };
});
