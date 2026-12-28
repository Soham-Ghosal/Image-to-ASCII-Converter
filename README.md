<div align="center">

```text
 █████╗ ███████╗ ██████╗██╗██╗     ██████╗ ██████╗ ██████╗ ███████╗
██╔══██╗██╔════╝██╔════╝██║██║    ██╔════╝██╔═══██╗██╔══██╗██╔════╝
███████║███████╗██║     ██║██║    ██║     ██║   ██║██████╔╝█████╗  
██╔══██║╚════██║██║     ██║██║    ██║     ██║   ██║██╔══██╗██╔══╝  
██║  ██║███████║╚██████╗██║██║ ██╗╚██████╗╚██████╔╝██║  ██║███████╗
╚═╝  ╚═╝╚══════╝ ╚═════╝╚═╝╚═╝ ╚═╝ ╚═════╝ ╚═════╝ ╚═╝  ╚═╝╚══════╝
```

### Architectural Image, Typography & Camera ASCII Studio

*Split-screen luxury web studio + Python 3.10+ CLI & library — 100% local, zero backend required.*

<p>
  <a href="https://soham-ghosal.github.io/Image-to-ASCII-Converter/">
    <img src="https://img.shields.io/badge/LIVE_STUDIO-GITHUB_PAGES-1FA4CE?style=flat-square&labelColor=060708" alt="Live Studio on GitHub Pages" />
  </a>
  <img src="https://img.shields.io/badge/FRONTEND-HTML5_%C2%B7_CSS3_%C2%B7_JS-2DD4F7?style=flat-square&labelColor=060708" alt="Frontend Vanilla HTML5 CSS3 JS" />
  <img src="https://img.shields.io/badge/PYTHON_CLI-3.10%2B_%C2%B7_PILLOW_%C2%B7_NUMPY-CBB282?style=flat-square&labelColor=060708" alt="Python 3.10+ Pillow NumPy" />
  <img src="https://img.shields.io/badge/PRIVACY-100%25_LOCAL_ENGINE-2DD4F7?style=flat-square&labelColor=060708" alt="100% Local Processing" />
  <img src="https://img.shields.io/badge/DEPLOY-PAGES_%C2%B7_VERCEL_%C2%B7_NETLIFY-CBB282?style=flat-square&labelColor=060708" alt="Deploy GitHub Pages Vercel Netlify" />
</p>

**[Live Web App](#live-web-application)** · **[Quick Start](#4-quick-start)** · **[Controls & Shortcuts](#5-controls-shortcuts--export)** · **[Color Tokens](#6-color-tokens--security-note)**

</div>

---

## Live Web Application

> [!IMPORTANT]
> **Direct Link — Launch ASCII.CORE Instantly (Desktop, Tablet & Mobile):**
>
> ### [https://soham-ghosal.github.io/Image-to-ASCII-Converter/](https://soham-ghosal.github.io/Image-to-ASCII-Converter/)
>
> <a href="https://soham-ghosal.github.io/Image-to-ASCII-Converter/">
>   <img src="https://img.shields.io/badge/OPEN_WEB_APP-LAUNCH_ASCII.CORE_%E2%86%92-2DD4F7?style=for-the-badge&labelColor=060708" alt="Launch ASCII.CORE Web Application" />
> </a>
>
> No installation or account required — runs **100% locally in your browser** (Chrome, Safari, Firefox, Edge) with zero file uploads and instant one-tap Reference Samples.

---

## 1. Overview & Preview

**ASCII.CORE** turns photographs, typography banners, curated reference photography, or live webcam streams into razor-sharp ASCII, Unicode block, Braille, alphabet, Katakana, and Sobel edge-sketch art. It ships as two synchronized surfaces sharing the same density-mapping engine:

- **Web Studio (`web/`):** A zero-backend, browser-native split-screen dashboard with real-time Canvas 2D conversion, 19 character ramps, 9 color treatments, CRT shaders, and instant `.TXT` / `.HTML` / `.PNG` exports.
- **Python CLI & Library (`src/img2ascii/`):** A lightweight `img2ascii` command-line tool and importable Python package powered by Pillow and NumPy for plain text, 24-bit ANSI truecolor terminal output, and standalone HTML pages.

<!--
  PREVIEW SCREENSHOTS SLOT
  Drop captured Desktop (e.g., 1440x900) and Mobile (e.g., 375x812) screenshots into `docs/`
  (or `examples/`) and uncomment the table below:

  | Desktop Studio (`1440×900`) | Mobile Workspace (`375×812`) |
  | :---: | :---: |
  | ![ASCII.CORE Desktop Studio](docs/preview-desktop.png) | ![ASCII.CORE Mobile View](docs/preview-mobile.png) |
-->

---

## 2. Design & Features

### Architectural × Cyberpunk Aesthetic
- **Split-Screen Studio Chassis:** Pairs an atmospheric Santorini cerulean-to-abyssal teal Source Studio (`#1FA4CE → #0E7AA6 → #0C3342`) with subtle CAD blueprint micro-grids and corner crosshair brackets against a pitch-black obsidian ASCII Output Canvas (`#060708`) and deep carbon Parameter Inspector (`#0B0E11`).
- **Disciplined Palette:** Monumental Barlow Condensed champagne brass-gold readouts (`#CBB282` / `#D8BF8E`), crisp off-white glyphs (`#EFF3F5`), electric cyan active/copied/focus states (`#2DD4F7`), and muted crimson (`#D9535F`) reserved strictly for errors.

### Curated Reference Samples Gallery
Experience conversion in one click without searching for test images. Six local, CORS-safe `960×640` high-contrast photographs live in `web/assets/samples/` (with automatic procedural Canvas fallbacks in `web/js/gallery.js`):

| Key | Preset | Category | Subject |
| :---: | :--- | :--- | :--- |
| `1` | **Athenia Villa** | `ARCHITECTURE` | Cantilevered concrete & glass villa on coastal cliffs |
| `2` | **Neo-Tokyo Rain** | `CYBERPUNK` | Wet alley reflections with cyan & amber lighting |
| `3` | **Cybernetic Portrait** | `PORTRAITS` | Rim-lit studio profile with glass visor on obsidian |
| `4` | **Brutalist Monolith** | `GEOMETRIC` | Sharp chiaroscuro concrete geometry & stairwells |
| `5` | **Retro Hardware** | `CYBERPUNK` · `GEOMETRIC` | Macro modular synth panel with brass dials & cyan LEDs |
| `6` | **Twilight Skyline** | `ARCHITECTURE` | Dusk skyscraper grid reflected in dark water |

- Sliding category filter chips (`ALL`, `ARCHITECTURE`, `CYBERPUNK`, `PORTRAITS`, `GEOMETRIC`) with live dynamic count badge (`6 PRESETS`), shimmer skeleton placeholders during decode, `USE SAMPLE` hover vignette, and cyan crosshair active cards.

### Gliding UX & Fluid Responsiveness
- **GPU-Composited Motion:** Shared-element sliding indicators across tabs/filters (`--ease-glide` & `--ease-snap`), weighted image crossfade, `1px` top indeterminate progress rail, dimmed/preserved previous ASCII settle during processing, and sweeping cyan scan-beam on the preview image.
- **Zero-Friction Input:** Full-window frosted drag-and-drop HUD (`DROP IMAGE TO CONVERT`), global `Ctrl+V` / `Cmd+V` clipboard image paste, Rotate 90° / Flip / Clear controls, **Text Art** live typography banner synthesizer, and **Live Camera** feed with frame `SNAP`.
- **Perceived-Speed Safeguards:** `AbortController` + monotonic load/render IDs prevent stale overwrites during rapid preset clicks; `130ms` debounced slider scrubbing keeps numeric readouts moving at 60fps.
- **Compare, Revert & Recovery:** Hold `PEEK` (or `Space`) to overlay the original image over the ASCII canvas, toggle the draggable `SPLIT` compare curtain (`V`), step back across both images and parameters with unified `REVERT` (`Ctrl/Cmd+Z`), and recover from invalid/oversized files via a frosted bottom-right toast stack (`TRY SAMPLE` / `RETRY`).
- **Desktop, Tablet & Phone Ready:** `100dvh` safe-area layouts (`env(safe-area-inset-*)`) with a 3-column desktop dashboard (`>= 1024px`, ultrawide `#556B70` trim at `>= 1520px`), a 2-column tablet workspace with slide-over `CONTROLS` drawer (`768px–1023px`), and a mobile experience (`< 768px`) featuring sliding `SOURCE | OUTPUT | CONTROLS` tabs, horizontal scroll-snap Reference Samples strip, isolated stage scrolling, and a `44px+` sticky bottom bar (`COPY` / `EXPORT ▾` / `CONVERT`).

---

## 3. Tech Stack & Project Structure

| Layer | Technologies | Notes |
| :--- | :--- | :--- |
| **Web Frontend** | HTML5, Vanilla CSS3, Vanilla ES6+ JS | Zero runtime dependencies or build step |
| **Web Engine** | HTML5 Canvas 2D API | Pure-JS converter (`converter.js`) & renderers (`render.js`) |
| **Typography** | Google Fonts (`Barlow Condensed`, `Inter`, `JetBrains Mono`, `Space Mono`, `IBM Plex Mono`, `Courier Prime`, `VT323`) | Graceful system fallbacks |
| **Python Package & CLI** | Python `>= 3.10`, `Pillow >= 10.0`, `numpy >= 1.26` | Installed via `pyproject.toml` (`img2ascii` console script) |
| **Testing & Linting** | Node.js `node --test`, `pytest >= 8.0`, `ruff >= 0.5` | Executed on every push via GitHub Actions |
| **Static Hosting** | GitHub Pages, Vercel, Netlify | Preconfigured via `deploy.yml`, `vercel.json`, `netlify.toml` |

```text
Image-to-ASCII-Converter/
├── web/                              # Browser-native ASCII.CORE studio (published root)
│   ├── index.html                    # Split-screen studio markup & semantic controls
│   ├── css/
│   │   └── styles.css                # Design tokens, gliding motion & responsive layout
│   ├── js/
│   │   ├── converter.js              # Pure-JS image -> ASCII, word-fill & Sobel edge engine
│   │   ├── render.js                 # Preview DOM, TXT, standalone HTML & PNG canvas renderers
│   │   ├── samples.js                # Procedural fallback gallery & Text Art banner generator
│   │   ├── gallery.js                # 6-preset Reference Samples metadata & CORS-safe loader
│   │   └── app.js                    # Studio controller, sliding indicators, history & shortcuts
│   ├── assets/
│   │   ├── favicon.svg               # Obsidian / cerulean / gold architectural icon
│   │   └── samples/                  # 6 bundled 960×640 high-contrast reference JPEGs
│   └── .nojekyll                     # Disables Jekyll processing on GitHub Pages
├── src/img2ascii/                    # Python package & CLI
│   ├── __init__.py                   # Public exports & package version
│   ├── __main__.py                   # `python -m img2ascii` entry point
│   ├── cli.py                        # argparse CLI (`img2ascii`)
│   ├── charsets.py                   # 17 named character density ramps
│   ├── converter.py                  # Pillow + NumPy conversion pipeline
│   └── render.py                     # Plain text, 24-bit ANSI truecolor & HTML renderers
├── tests/
│   ├── js/converter.test.js          # Node built-in unit tests for browser engine (17 tests)
│   └── test_converter.py             # Pytest suite for Python package
├── examples/
│   ├── make_sample.py                # Generates example sample image
│   └── sample.png                    # Sample test PNG
├── .github/workflows/deploy.yml      # CI test runner + automatic GitHub Pages deploy
├── .env.example                      # Safe placeholder template (no real secrets)
├── .gitignore                        # Excludes .env, secrets, venv, build & OS artifacts
├── netlify.toml                      # Netlify publish config (`web`)
├── vercel.json                       # Vercel static output config (`web`)
├── pyproject.toml                    # Python packaging, dependencies & Ruff/Pytest config
├── requirements.txt                  # Core Python dependencies
├── requirements-dev.txt              # Dev/test Python dependencies
└── setup_env.ps1                     # Windows PowerShell `.venv` bootstrap script
```

---

## 4. Quick Start

### Prerequisites
- **Web Studio:** Any modern browser (optional: Python 3 or Node.js for a local HTTP server).
- **Python CLI & Tests:** Python `>= 3.10` and Node.js `>= 20` (CI uses Node 22 and Python 3.12).

### Run the Web Studio Locally
Serve `web/` over localhost so `fetch()` loads the bundled reference samples cleanly:

```bash
python3 -m http.server 8000 --directory web
# Open http://localhost:8000
```

> On Windows PowerShell, use `python -m http.server 8000 --directory web`.

### Optional Environment Setup
Neither the Web Studio nor the Python CLI requires any API keys to run. If you add local environment variables during development, copy the template file:

```bash
cp .env.example .env
```

### Install & Run the Python CLI / Library

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

**Windows (PowerShell):**
```powershell
.\setup_env.ps1
.\.venv\Scripts\Activate.ps1
```

**CLI Examples:**
```bash
img2ascii examples/sample.png                                # Fit to terminal width
img2ascii examples/sample.png -w 120 -c detailed             # 120 cols, 70-level ramp
img2ascii examples/sample.png --color                        # 24-bit ANSI truecolor output
img2ascii examples/sample.png -c blocks --color -o out.html  # Standalone colored HTML page
img2ascii examples/sample.png -c braille -i -o out.txt       # Inverted Braille for light bg
python -m img2ascii examples/sample.png                      # Run as Python module
```

**Python Library Example:**
```python
from img2ascii import convert
from img2ascii.render import to_html

art = convert("examples/sample.png", width=80, charset="detailed", color=True)
print(art.text)
with open("output.html", "w", encoding="utf-8") as fh:
    fh.write(to_html(art))
```

### Run Tests & Lint
```bash
node --test tests/js/converter.test.js   # Browser conversion & render engine tests
pytest -q                                # Python package tests
ruff check .                             # Python linter
```

---

## 5. Controls, Shortcuts & Export

### Web Studio Parameters

| Group | Parameter | Range / Options | Behavior |
| :--- | :--- | :--- | :--- |
| **Calibration** | Columns (`width`) | `20` – `300` (default `120`) | Output width in characters; double-click to reset |
| **Calibration** | Brightness | `0%` – `200%` (`0` – `2.0`) | Linear luminance multiplier |
| **Calibration** | Contrast | `0%` – `300%` (`0` – `3.0`) | Alpha-weighted mean luma contrast |
| **Calibration** | Cell Aspect | `0.30` – `1.00` (default `AUTO`) | Matches active monospace glyph ratio automatically |
| **Glyph Ramp** | Character Set | 17 built-in ramps + `Word Fill` + `Custom Ramp` | Grouped into *Classic*, *Alpha*, and *Creative* tabs |
| **Glyph Ramp** | Sketch / Invert / Dither | Toggle switches | Directional Sobel edges (`/ \| \ -`), tone inversion, Floyd-Steinberg dithering |
| **Chromatics** | Color Palette | `Mono`, `RGB` (+ Saturation `0–250%`), `Ink`, `Duo`, `Matrix`, `Amber`, `Neon`, `Sunset`, `Cyber` | Custom hex pickers, swatches, and shadow/highlight duotone swap |
| **Chromatics** | Canvas Backdrop | `Dark` (`#060708`), `Light` (`#FFFFFF`), `Custom` hex | Plus `Transparent PNG` toggle for background-free PNG export |
| **Typography & FX** | Monospace Font | `JetBrains Mono`, `Space Mono`, `IBM Plex Mono`, `Courier Prime`, `VT323` | Auto-recalibrates character aspect ratio on font load |
| **Typography & FX** | Styling & View | `Bold Ink`, `Phosphor Glow`, `CRT Scanlines`, `Fit to Canvas`, Font Size (`2–28px`) | Glow, bold, and scanlines carry into HTML & PNG exports |

### Supported Export Formats

| Surface | Format | Output Details |
| :--- | :--- | :--- |
| **Web Studio** | Clipboard (`COPY ASCII`) | Plain-text ASCII matrix with electric-cyan `COPIED` morph feedback |
| **Web Studio** | `.TXT` | UTF-8 plain text file |
| **Web Studio** | `.HTML` | Self-contained HTML document preserving palette, colors, font, glow & CRT scanlines |
| **Web Studio** | `.PNG` | Rendered Canvas PNG at `16px` glyph resolution with optional transparent background |
| **Python CLI** | `stdout` / `.txt` | Plain text or 24-bit ANSI truecolor (`--color`) |
| **Python CLI** | `.html` / `.htm` | Standalone HTML page (`-o output.html`) |

### Keyboard Shortcuts (Web Studio)

*Automatically disabled while typing inside any text input, textarea, or select.*

| Shortcut | Action |
| :--- | :--- |
| `1` – `6` | Load Reference Sample 1–6 instantly |
| `Ctrl` / `Cmd` + `V` | Paste image from clipboard |
| `C` | Copy ASCII output to clipboard |
| `S` or `Ctrl` / `Cmd` + `S` | Trigger primary export download (`.TXT` or last-used format) |
| Hold `Space` | Peek original image aligned over ASCII canvas |
| `V` | Toggle draggable Before / After split compare curtain |
| `F` | Toggle fullscreen ASCII canvas view |
| `R` / `0` | Reset zoom / Fit output to canvas |
| `+` / `-` or `Ctrl` + Scroll | Zoom ASCII preview in or out |
| `Ctrl` / `Cmd` + `Z` | Revert previous image/sample or parameter state |
| `I` | Invert light & dark tones |
| `X` | Apply a random creative style (*Surprise*) |
| `?` | Open / close Keyboard Shortcuts modal |
| `Esc` | Close modal, mobile export sheet, tablet drawer, or fullscreen |
| Double-click slider | Reset that slider to its default value |

<details>
<summary><strong>Reference: All 17 Built-In Character Ramps &amp; Python CLI Flags</strong></summary>

#### Built-In Character Ramps (`converter.js` & `src/img2ascii/charsets.py`)
- **Classic:** `simple`, `detailed` (70-level Paul Bourke ramp), `blocks`, `braille`, `dots`, `slashes` (*Hatch*), `minimal`, `binary` (*Solid*)
- **Alphabets & Digits:** `uppercase`, `lowercase`, `numbers`, `binary01`, `hex`, `katakana`, `morse`
- **Creative:** `boxdraw`, `stars` (Web Studio also adds `word` *Word Fill* and `custom` *Custom Ramp*)

#### Python CLI Options (`img2ascii --help`)
| Flag | Default | Description |
| :--- | :--- | :--- |
| `image` | *(required)* | Input image path (`png`, `jpg`, `gif`, `bmp`, `webp`, etc.) |
| `-w`, `--width` | terminal width (max `200`) | Output width in characters |
| `-c`, `--charset` | `simple` | Named charset or custom light → heavy string (min 2 chars) |
| `-i`, `--invert` | `false` | Invert brightness (recommended for light backgrounds) |
| `--color` | `false` | 24-bit ANSI color in terminal, colored `<span>` tags in HTML |
| `--brightness` | `1.0` | Brightness enhancement factor |
| `--contrast` | `1.0` | Contrast enhancement factor |
| `--aspect` | `0.5` | Character width/height correction ratio |
| `-o`, `--output` | `stdout` | Output file path (`.html`/`.htm` writes a standalone web page) |
| `--version` | — | Print `img2ascii` version |

</details>

---

## 6. Color Tokens & Security Note

All theme values are defined cleanly in `:root` at the top of [`web/css/styles.css`](web/css/styles.css) for effortless re-theming:

| Token | Hex / Value | Role |
| :--- | :--- | :--- |
| `--bg-outer-frame` | `#556B70` | Muted steel-teal outer trim on ultrawide screens (`>= 1520px`) |
| `--bg-obsidian` | `#060708` | Pitch-black matte obsidian ASCII output canvas |
| `--bg-carbon` | `#0B0E11` | Deep carbon header, telemetry bar & parameter inspector rail |
| `--bg-elevated` | `#11161A` | Elevated dark control surfaces |
| `--border-hairline` | `#222A2F` | Crisp `1px` architectural dividers & borders |
| `--source-grad-start` → `end` | `#1FA4CE` → `#0E7AA6` → `#0C3342` | Santorini cerulean-to-abyssal source studio gradient |
| `--accent-cyan` | `#2DD4F7` | Electric cyan focus rings, active borders, scan-beam & copied state |
| `--accent-gold` / `bright` | `#CBB282` / `#D8BF8E` | Champagne brass-gold headers, numeric readouts & sliders |
| `--text-primary` / `secondary` | `#EFF3F5` / `#8E9AA1` | Architectural off-white glyphs & slate micro-labels |
| `--status-error` | `#D9535F` | Muted crimson reserved solely for error/destructive states |
| `--ease-glide` / `--ease-snap` | `cubic-bezier(0.22, 1, 0.36, 1)` / `cubic-bezier(0.2, 0, 0, 1)` | GPU-composited motion curves |

### Privacy & Repository Security
- **100% Client-Side Execution:** All image decoding, canvas downsampling, ASCII conversion, and file exports happen strictly in your browser—uploaded files and camera frames never leave your device.
- **Git Hygiene:** [`.gitignore`](.gitignore) excludes `.env`, `.env.*`, `*.local`, `secrets.*`, credential JSONs, private keys/certificates (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.crt`), `.venv/`, `__pycache__/`, `node_modules/`, `.next/`, `.vercel/`, local databases (`*.db`, `*.sqlite*`), logs, and temp directories. Only [`.env.example`](.env.example) (containing safe placeholder comments) is tracked.

---

## 7. Deployment & License

### Static Hosting (Preconfigured)
The web studio in `web/` requires **no build command**:

- **GitHub Pages (Automated CI/CD):** Every push to `main` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which runs `node --test tests/js/converter.test.js`, `pytest -q`, and `ruff check .`, then publishes `web/` directly to GitHub Pages.
- **Vercel:** Preconfigured via [`vercel.json`](vercel.json) (`"outputDirectory": "web"`). Import the repository in Vercel and deploy with defaults.
- **Netlify:** Preconfigured via [`netlify.toml`](netlify.toml) (`publish = "web"`). Connect the repository in Netlify with no build command required.

### License
No `LICENSE` file is currently committed in this repository. All rights remain with the repository author unless a license file is added.

---

<div align="center">
  <sub><strong>ASCII.CORE</strong> · <a href="https://soham-ghosal.github.io/Image-to-ASCII-Converter/">Launch Web Studio</a> · <a href="#live-web-application">Direct Link</a> · <a href="#4-quick-start">Quick Start</a></sub>
</div>
