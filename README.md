# ASCII ART — Image to ASCII Converter

Turn any image (PNG, JPG, GIF, WebP, BMP, SVG) or live webcam feed into crisp ASCII art — both as a **free, zero-backend Web App** and as a **Python CLI / library**.

**Live Web App:** https://soham-ghosal.github.io/Image-to-ASCII-Converter/

---

## Web App (`web/`)

Everything runs **100% locally in your browser** — your images never leave your device, and hosting is completely free on GitHub Pages, Netlify, Vercel, or Cloudflare Pages.

### Features
- **Multiple input methods:** drag & drop anywhere, click to browse, paste from clipboard (`Ctrl+V`), built-in sample gallery (*Planet*, *Prism*, *Sunset*), or **Live Webcam** mode with frame snapshot.
- **Character sets:** `Simple`, `Detailed` (70-level Paul Bourke ramp), `Blocks` (` ░▒▓█`), `Braille` (` ⡀⡄⡆⡇⣇⣧⣷⣿`), `Binary`, or a **Custom** ramp with one-click reverse.
- **Palettes:** `Mono`, `True Color` (original RGB + Saturation slider), `Matrix` (phosphor green), `Amber` (retro CRT), and `Neon` (violet-cyan gradient).
- **Controls:** Width (`20–300` cols), Brightness, Contrast, Character aspect ratio, Floyd-Steinberg Dithering, Invert, Dark/Light stage, Fit-to-screen, and manual Font size (double-click any slider to reset).
- **Before / After Compare:** interactive split curtain to compare the original image against the ASCII output.
- **Exports:** One-click **Copy**, plus download as **`.txt`**, standalone **`.html`**, or high-res **`.png`**.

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
  js/converter.js     Pure-JS image -> ASCII engine
  js/render.js        Preview, HTML & PNG renderers
  js/app.js           UI controller, samples, compare & webcam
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
