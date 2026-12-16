"""Render AsciiArt as plain text, ANSI-colored text, or HTML."""

from __future__ import annotations

import html

from .converter import AsciiArt

ANSI_RESET = "\x1b[0m"


def to_text(art: AsciiArt) -> str:
    return art.text


def to_ansi(art: AsciiArt) -> str:
    """24-bit ("truecolor") ANSI escape output. Falls back to plain text without colors."""
    if art.colors is None:
        return art.text

    lines: list[str] = []
    for y, row in enumerate(art.rows):
        parts: list[str] = []
        last = None
        for x, ch in enumerate(row):
            rgb = tuple(int(v) for v in art.colors[y, x])
            if rgb != last:
                parts.append(f"\x1b[38;2;{rgb[0]};{rgb[1]};{rgb[2]}m")
                last = rgb
            parts.append(ch)
        parts.append(ANSI_RESET)
        lines.append("".join(parts))
    return "\n".join(lines)


def to_html(art: AsciiArt, title: str = "ASCII Art", font_size: int = 8) -> str:
    """Standalone HTML page with a <pre> block (colored spans if colors are available)."""
    if art.colors is None:
        body = html.escape(art.text)
    else:
        lines: list[str] = []
        for y, row in enumerate(art.rows):
            spans = []
            for x, ch in enumerate(row):
                r, g, b = (int(v) for v in art.colors[y, x])
                spans.append(f'<span style="color:#{r:02x}{g:02x}{b:02x}">{html.escape(ch)}</span>')
            lines.append("".join(spans))
        body = "\n".join(lines)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{html.escape(title)}</title>
<style>
  body {{ background: #000; color: #ddd; margin: 0; padding: 1rem; }}
  pre  {{ font-family: Consolas, "Courier New", monospace; font-size: {font_size}px;
          line-height: 1.0; letter-spacing: 0; }}
</style>
</head>
<body>
<pre>{body}</pre>
</body>
</html>
"""
