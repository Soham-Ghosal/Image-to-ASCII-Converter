# ASCII ART — Image to ASCII Converter

Turn any image (PNG, JPG, GIF, WebP, BMP, SVG) or live webcam feed into crisp ASCII art — both as a **free, zero-backend Web App** and as a **Python CLI / library**.

**Live Web App:** https://soham-ghosal.github.io/Image-to-ASCII-Converter/

---

## Web App (`web/`)

Everything runs **100% locally in your browser** — your images never leave your device, and hosting is completely free on GitHub Pages, Netlify, Vercel, or Cloudflare Pages.

### Features
- **Multiple input methods:** drag & drop anywhere, click to browse, paste from clipboard (`Ctrl+V`), **5 built-in samples** (*Planet*, *Prism*, *Sunset*, *Wave*, *Cat*), **Text Art Banner Creator** (type any word/name/letter in Bold, Serif, Mono, or Outline), and **Live Webcam** mode with frame snapshot — plus **Rotate 90°** and **Flip** controls.
- **17+ ASCII, Alphabet & Creative Variants** (organized into *Classic*, *Alphabets*, and *Creative* tabs):
  - *Classic:* `Simple`, `Detailed` (70-level), `Blocks`, `Braille`, `Dots`, `Hatch`, `Minimal`, `Solid`
  - *Alphabets:* `ABC Upper`, `abc Lower`, `Numbers`, `Binary 01`, `Hex 0–F`, `Katakana`
  - *Creative:* `Box Draw`, `Stars`, `Morse`, **Word Fill** (repeat your own name/phrase across the image, shaded by brightness), **Custom Ramp** (with one-click reverse), plus **Sketch / Outline** (directional Sobel edge detection).
- **Rich Color & Background Controls:** `Mono`, `Original` (true RGB + Saturation), **Custom Ink Color** (picker, hex input & swatches), **Duotone** (shadow + highlight color pickers, swap & presets), `Matrix`, `Amber`, `Neon`, `Sunset`, and `Cyber`. Choose `Dark`, `Light`, or **Custom** canvas background color, plus **Transparent PNG** export.
- **Typography & FX:** 5 monospace fonts (*JetBrains Mono*, *Space Mono*, *IBM Plex Mono*, *Courier Prime*, *VT323*), **Bold ink**, **Phosphor glow**, and **CRT scanlines** (all preserved in HTML and PNG exports).
- **Interactive Stage & Magic Presets:** 10 one-click style presets + **Surprise me** randomizer with **Undo** (`Ctrl+Z`), draggable **Before / After Compare** curtain (and hold `Space` to peek original), `Ctrl+Scroll` zoom, click-and-drag pan, floating zoom & fullscreen dock, live hover cell inspector (click to copy hex), and `?` keyboard shortcuts modal.
- **Exports:** One-click **Copy** (with checkmark confirmation), plus download as **`.txt`**, standalone **`.html`**, or crisp **`.png`** (with optional transparent background).

### Run the Web App locally
Open `web/index.html` directly, or serve it with Python:

```powershell
python -m http.server 8000 --directory web
# then open http://localhost:8000
```

### Free Deployment
- **GitHub Pages (automatic):** Every push to `main` runs tests and deploys `web/` via [.github/workflows/deploy.yml](.github/workflows/deploy.yml).
- **Netlify / Vercel / Cloudflare Pages:** Connect this repo; `netlify.toml` and `vercel.json` are preconfigured to publish `web/` with no build step needed.

---

## Python CLI & Library (`src/img2ascii/`)

Convert images from the terminal to plain text, 24-bit ANSI truecolor, or standalone HTML.

### Setup (Windows / PowerShell)

```powershell
.\setup_env.ps1                 # creates .venv and installs everything
.\.venv\Scripts\Activate.ps1    # activate the environment
```

### CLI Usage

```powershell
img2ascii photo.jpg                                          # fit to terminal width
img2ascii photo.jpg -w 120 -c detailed                       # wider, 70-level charset
img2ascii photo.jpg --color                                  # truecolor ANSI output
img2ascii photo.jpg -c blocks --color -o output\photo.html   # colored HTML page
img2ascii photo.jpg -c braille -o output\photo.txt           # braille ramp
img2ascii logo.png -i -o output\logo.txt                     # inverted (for light backgrounds)
python -m img2ascii photo.jpg                                # module invocation
```

| Option | Description |
|---|---|
| `-w, --width` | Output width in characters (default: terminal width, max 200) |
| `-c, --charset` | `simple`, `detailed`, `blocks`, `braille`, `binary`, or a custom light → heavy string |
| `-i, --invert` | Invert brightness (for light backgrounds / printing) |
| `--color` | ANSI colors in terminal, colored spans in HTML |
| `--brightness`, `--contrast` | Enhancement factors (1.0 = unchanged) |
| `--aspect` | Character width/height correction (default 0.5) |
| `-o, --output` | Write to a file; `.html` produces a web page |

### Python Library

```python
from img2ascii import convert
from img2ascii.render import to_html

art = convert("photo.jpg", width=80, charset="detailed", color=True)
print(art.text)
open("photo.html", "w", encoding="utf-8").write(to_html(art))
```

---

## Project Layout

```
web/
  index.html          ASCII ART web app
  css/styles.css      Dark/light studio styling
  js/converter.js     Pure-JS image -> ASCII, alphabet, word & edge engine
  js/render.js        Preview, HTML & PNG renderers (custom colors, FX, fonts)
  js/samples.js       Procedural sample gallery & text banner generator
  js/app.js           Interactive studio controller, presets, compare & webcam
  assets/favicon.svg  App icon
src/img2ascii/        Python package & CLI
tests/                Python (pytest) + JS (node --test) suites
.github/workflows/    CI tests + automatic GitHub Pages deploy
```

## Development & Tests

```powershell
pytest                             # Python tests
ruff check .                       # Python lint
node --test tests/js/converter.test.js   # Web engine tests
```
