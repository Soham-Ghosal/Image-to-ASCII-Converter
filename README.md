# IMG to ASCII

Convert images (PNG, JPG, GIF, BMP, WebP, …) into ASCII art: plain text, 24-bit ANSI color for the terminal, or a standalone HTML page.

## Tech stack

| Part | Choice | Why |
|---|---|---|
| Language | **Python 3.10+** | Best image-processing ecosystem; quick to iterate |
| Image I/O | **Pillow** | Loads every common format, handles EXIF rotation / transparency |
| Pixel math | **NumPy** | Vectorised brightness → character mapping |
| Tests / lint | **pytest**, **ruff** | Dev only |

## Setup (Windows / PowerShell)

```powershell
.\setup_env.ps1                 # creates .venv and installs everything
.\.venv\Scripts\Activate.ps1    # activate the environment
```

Manual alternative: `python -m venv .venv` then `.\.venv\Scripts\python -m pip install -e ".[dev]"`.

## Usage

```powershell
img2ascii photo.jpg                          # fit to terminal width
img2ascii photo.jpg -w 120 -c detailed       # wider, 70-level charset
img2ascii photo.jpg --color                  # truecolor ANSI output
img2ascii photo.jpg -c blocks --color -o output\photo.html   # colored HTML page
img2ascii logo.png -i -o output\logo.txt     # inverted (for light backgrounds)
python -m img2ascii photo.jpg                # same thing without the script entry point
```

| Option | Description |
|---|---|
| `-w, --width` | Output width in characters (default: terminal width, max 200) |
| `-c, --charset` | `simple`, `detailed`, `blocks`, `binary`, or a custom string ordered light → heavy |
| `-i, --invert` | Invert brightness (for light backgrounds / printing) |
| `--color` | ANSI colors in terminal, colored spans in HTML |
| `--brightness`, `--contrast` | Enhancement factors (1.0 = unchanged) |
| `--aspect` | Character width/height correction (default 0.5) |
| `-o, --output` | Write to a file; `.html` produces a web page |

## Library use

```python
from img2ascii import convert
from img2ascii.render import to_html

art = convert("photo.jpg", width=80, charset="detailed", color=True)
print(art.text)
open("photo.html", "w", encoding="utf-8").write(to_html(art))
```

## Project layout

```
src/img2ascii/
  charsets.py   character ramps
  converter.py  image loading + conversion (core)
  render.py     text / ANSI / HTML output
  cli.py        command-line interface
tests/          pytest suite
```

## Development

```powershell
pytest          # run tests
ruff check .    # lint
```
