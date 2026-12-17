// Unit tests for the browser engine.  Run with:  node --test tests/js/converter.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const web = path.join(__dirname, "..", "..", "web", "js");
const { CHARSETS, convert, gridSize, getCharset, parseHex } = require(path.join(web, "converter.js"));
const { toText, toColorMarkup, toHTMLDocument, isLightHex } = require(path.join(web, "render.js"));

function solid(w, h, [r, g, b, a = 255]) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) px.set([r, g, b, a], i * 4);
  return px;
}
const uniq = (result) => new Set(result.rows.join(""));

test("grid size corrects for character aspect and rejects invalid args", () => {
  assert.deepEqual(gridSize(200, 100, 50, 0.5), { width: 50, height: 13 });
  assert.deepEqual(gridSize(10, 1000, 4, 0.5), { width: 4, height: 200 });
  assert.throws(() => gridSize(0, 100, 50, 0.5));
  assert.throws(() => gridSize(100, 100, 50, 0));
});

test("black maps to the lightest char, white to the heaviest", () => {
  const ramp = CHARSETS.simple;
  assert.deepEqual([...uniq(convert(solid(8, 4, [0, 0, 0]), 8, 4))], [ramp[0]]);
  assert.deepEqual([...uniq(convert(solid(8, 4, [255, 255, 255]), 8, 4))], [ramp.at(-1)]);
});

test("invert flips the mapping", () => {
  const r = convert(solid(8, 4, [255, 255, 255]), 8, 4, { invert: true });
  assert.deepEqual([...uniq(r)], [" "]);
});

test("transparent pixels always map to blank, even when inverted or dithered", () => {
  assert.deepEqual([...uniq(convert(solid(6, 4, [255, 0, 0, 0]), 6, 4))], [" "]);
  assert.deepEqual([...uniq(convert(solid(6, 4, [255, 0, 0, 0]), 6, 4, { invert: true }))], [" "]);
  assert.deepEqual([...uniq(convert(solid(6, 4, [255, 0, 0, 0]), 6, 4, { invert: true, dither: true, brightness: 2 }))], [" "]);
});

test("a full gradient uses every character in the ramp", () => {
  const w = 256, px = new Uint8ClampedArray(w * 4);
  for (let x = 0; x < w; x++) px.set([x, x, x, 255], x * 4);
  const r = convert(px, w, 1);
  assert.equal(uniq(r).size, CHARSETS.simple.length);
});

test("every named charset is ordered light -> heavy and starts with a space", () => {
  for (const [name, chars] of Object.entries(CHARSETS)) {
    assert.equal(chars[0], " ", name);
    assert.ok(chars.length >= 2, name);
  }
  assert.equal(CHARSETS.detailed.at(-1), "$");
  assert.ok(CHARSETS.braille.length >= 8);
});

test("custom charsets work; too-short ones throw", () => {
  const r = convert(solid(3, 3, [255, 255, 255]), 3, 3, { charset: "ab" });
  assert.deepEqual([...uniq(r)], ["b"]);
  assert.throws(() => getCharset("x"));
});

test("brightness 0 blanks the image, contrast keeps a flat image flat", () => {
  assert.deepEqual([...uniq(convert(solid(4, 4, [200, 200, 200]), 4, 4, { brightness: 0 }))], [" "]);
  const flat = convert(solid(4, 4, [128, 128, 128]), 4, 4, { contrast: 3 });
  assert.equal(uniq(flat).size, 1);
});

test("saturation 0 turns colored pixels grayscale in RGB output", () => {
  const r = convert(solid(2, 1, [255, 0, 0]), 2, 1, { color: true, saturation: 0 });
  assert.equal(r.colors[0], r.colors[1]);
  assert.equal(r.colors[1], r.colors[2]);
});

test("dithering only emits ramp chars and preserves average tone", () => {
  const r = convert(solid(64, 64, [128, 128, 128]), 64, 64, { charset: "binary", dither: true });
  const chars = r.rows.join("");
  assert.ok([...new Set(chars)].every((c) => CHARSETS.binary.includes(c)));
  const ratio = [...chars].filter((c) => c === "#").length / chars.length;
  assert.ok(Math.abs(ratio - 0.5) < 0.05, `ratio ${ratio}`);
});

test("color output keeps RGB and renders spans", () => {
  const r = convert(solid(2, 1, [10, 20, 30]), 2, 1, { color: true, charset: "@#" });
  assert.deepEqual([...r.colors], [10, 20, 30, 10, 20, 30]);
  assert.match(toColorMarkup(r), /<span style="color:#0a141e">/);
});

test("palette styles, custom ink, scanlines and bold are reflected in HTML export", () => {
  const r = convert(solid(3, 1, [255, 255, 255]), 3, 1);
  assert.ok(toHTMLDocument(r, { palette: "matrix", bg: "#0b0d12" }).includes("#34d399"));
  assert.ok(toHTMLDocument(r, { palette: "neon", bg: "#0b0d12" }).includes("linear-gradient"));
  assert.ok(toHTMLDocument(r, { palette: "sunset", bg: "#0b0d12" }).includes("#fb7185"));
  assert.ok(toHTMLDocument(r, { palette: "custom", inkColor: "#ff00aa", bg: "#071a33", bold: true, scanlines: true }).includes("#ff00aa"));
  assert.ok(toHTMLDocument(r, { bg: "#071a33", scanlines: true }).includes("repeating-linear-gradient"));
  assert.equal(isLightHex("#ffffff"), true);
  assert.equal(isLightHex("#071a33"), false);
});

test("alphabet and creative charsets all exist and map density", () => {
  for (const key of ["uppercase", "lowercase", "numbers", "binary01", "hex", "katakana", "morse", "boxdraw", "stars", "dots", "slashes", "minimal"]) {
    assert.ok(CHARSETS[key], key);
    assert.equal(CHARSETS[key][0], " ", key);
  }
  const r = convert(solid(4, 1, [255, 255, 255]), 4, 1, { charset: "uppercase" });
  assert.equal(r.rows[0], "WWWW");
  const bin = convert(solid(4, 1, [255, 255, 255]), 4, 1, { charset: "binary01" });
  assert.equal(bin.rows[0], "1111");
});

test("word fill mode repeats typed phrase on bright pixels and keeps dark pixels blank", () => {
  const bright = convert(solid(10, 1, [255, 255, 255]), 10, 1, { word: "HI" });
  assert.equal(bright.rows[0], "HI HI HI H");
  const dark = convert(solid(10, 1, [0, 0, 0]), 10, 1, { word: "HI" });
  assert.equal(dark.rows[0], "          ");
});

test("duotone maps shadows to first color and highlights to second color", () => {
  assert.deepEqual(parseHex("#ff0080"), [255, 0, 128]);
  const px = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
  const r = convert(px, 2, 1, { duotone: ["#102030", "#f0e0d0"] });
  assert.deepEqual([...r.colors], [16, 32, 48, 240, 224, 208]);
});

test("edge detection (sketch mode) draws vertical edges on a sharp left/right split", () => {
  const w = 8, h = 6;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = x < 4 ? 0 : 255;
      px.set([v, v, v, 255], (y * w + x) * 4);
    }
  }
  const r = convert(px, w, h, { edges: true });
  assert.ok(r.rows[2].includes("|"), `expected vertical edge in "${r.rows[2]}"`);
  assert.equal(r.rows[2][0], " ");
  assert.equal(r.rows[2][7], " ");
});

test("markup and documents escape HTML", () => {
  const r = convert(solid(3, 1, [255, 255, 255]), 3, 1, { charset: " <", color: true });
  assert.ok(toColorMarkup(r).includes("&lt;&lt;&lt;"));
  const plain = convert(solid(3, 1, [255, 255, 255]), 3, 1, { charset: " <" });
  assert.equal(toText(plain), "<<<");
  const doc = toHTMLDocument(plain, { title: "<b>x</b>" });
  assert.ok(doc.includes("&lt;&lt;&lt;") && doc.includes("&lt;b&gt;x&lt;/b&gt;"));
});
