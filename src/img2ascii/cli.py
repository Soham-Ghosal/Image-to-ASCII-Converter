"""Command-line interface: `img2ascii IMAGE [options]`."""

from __future__ import annotations

import argparse
import contextlib
import os
import shutil
import sys
from pathlib import Path

from . import __version__
from .charsets import CHARSETS, DEFAULT_CHARSET
from .converter import DEFAULT_CHAR_ASPECT, convert
from .render import to_ansi, to_html, to_text


def _enable_windows_ansi() -> None:
    """Turn on VT escape processing in legacy Windows consoles (no-op elsewhere)."""
    if os.name != "nt":
        return
    # Best effort: if it fails, colors just won't render in very old consoles.
    with contextlib.suppress(OSError, AttributeError):
        import ctypes

        kernel32 = ctypes.windll.kernel32
        handle = kernel32.GetStdHandle(-11)  # STD_OUTPUT_HANDLE
        mode = ctypes.c_uint32()
        if kernel32.GetConsoleMode(handle, ctypes.byref(mode)):
            kernel32.SetConsoleMode(handle, mode.value | 0x0004)  # ENABLE_VIRTUAL_TERMINAL_PROCESSING


def _default_width() -> int:
    cols = shutil.get_terminal_size(fallback=(100, 40)).columns
    return max(20, min(cols - 1, 200))


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="img2ascii",
        description="Convert an image to ASCII art.",
    )
    p.add_argument("image", type=Path, help="path to the input image (png, jpg, gif, bmp, webp, ...)")
    p.add_argument("-w", "--width", type=int, default=None,
                   help="output width in characters (default: fit terminal, max 200)")
    p.add_argument("-c", "--charset", default=DEFAULT_CHARSET,
                   help=f"named charset ({', '.join(CHARSETS)}) or a custom string "
                        f"ordered light->heavy (default: {DEFAULT_CHARSET})")
    p.add_argument("-i", "--invert", action="store_true",
                   help="invert brightness (use for light backgrounds)")
    p.add_argument("--color", action="store_true", help="colorize output (ANSI in terminal, spans in HTML)")
    p.add_argument("--brightness", type=float, default=1.0, help="brightness factor (default 1.0)")
    p.add_argument("--contrast", type=float, default=1.0, help="contrast factor (default 1.0)")
    p.add_argument("--aspect", type=float, default=DEFAULT_CHAR_ASPECT,
                   help=f"character width/height ratio correction (default {DEFAULT_CHAR_ASPECT})")
    p.add_argument("-o", "--output", type=Path, default=None,
                   help="write to file instead of stdout; .html/.htm produces an HTML page")
    p.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)

    if not args.image.is_file():
        print(f"error: image not found: {args.image}", file=sys.stderr)
        return 2

    try:
        art = convert(
            args.image,
            width=args.width if args.width is not None else _default_width(),
            charset=args.charset,
            invert=args.invert,
            color=args.color,
            brightness=args.brightness,
            contrast=args.contrast,
            char_aspect=args.aspect,
        )
    except (ValueError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        if args.output.suffix.lower() in (".html", ".htm"):
            content = to_html(art, title=args.image.name)
        else:
            content = to_ansi(art) if args.color else to_text(art)
        args.output.write_text(content + "\n", encoding="utf-8")
        print(f"Saved {art.width}x{art.height} ASCII art to {args.output}", file=sys.stderr)
        return 0

    # Make sure Unicode charsets (e.g. blocks) print on Windows consoles.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if args.color:
        _enable_windows_ansi()
        print(to_ansi(art))
    else:
        print(to_text(art))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
