"""Core image -> ASCII conversion."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

from .charsets import DEFAULT_CHARSET, get_charset

# Terminal cells are roughly twice as tall as they are wide.
DEFAULT_CHAR_ASPECT = 0.5


@dataclass
class AsciiArt:
    """Result of a conversion: one string per row, plus optional per-cell RGB colors."""

    rows: list[str]
    colors: np.ndarray | None = None  # shape (height, width, 3), dtype uint8

    @property
    def width(self) -> int:
        return len(self.rows[0]) if self.rows else 0

    @property
    def height(self) -> int:
        return len(self.rows)

    @property
    def text(self) -> str:
        return "\n".join(self.rows)

    def __str__(self) -> str:
        return self.text


def load_image(
    source: str | Path | BinaryIO | Image.Image,
    background: tuple[int, int, int] = (0, 0, 0),
) -> Image.Image:
    """Open an image, honour EXIF rotation and flatten transparency onto background."""
    if isinstance(source, Image.Image):
        img = ImageOps.exif_transpose(source)
    else:
        with Image.open(source) as opened:
            img = ImageOps.exif_transpose(opened)
            img.load()

    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        rgba = img.convert("RGBA")
        bg = Image.new("RGBA", rgba.size, (*background, 255))
        img = Image.alpha_composite(bg, rgba)

    return img.convert("RGB")


def convert(
    source: str | Path | BinaryIO | Image.Image,
    width: int = 100,
    charset: str = DEFAULT_CHARSET,
    invert: bool = False,
    color: bool = False,
    brightness: float = 1.0,
    contrast: float = 1.0,
    char_aspect: float = DEFAULT_CHAR_ASPECT,
) -> AsciiArt:
    """Convert an image into ASCII art.

    Bright pixels map to heavy characters (looks right on a dark background).
    Use ``invert=True`` for light backgrounds (e.g. printing on paper).
    """
    if width < 1:
        raise ValueError("width must be >= 1")
    if char_aspect <= 0:
        raise ValueError("char_aspect must be > 0")

    ramp = get_charset(charset)
    bg = (255, 255, 255) if invert else (0, 0, 0)
    img = load_image(source, background=bg)

    if brightness != 1.0:
        img = ImageEnhance.Brightness(img).enhance(brightness)
    if contrast != 1.0:
        img = ImageEnhance.Contrast(img).enhance(contrast)

    src_w, src_h = img.size
    height = max(1, round(width * (src_h / src_w) * char_aspect))
    small = img.resize((width, height), Image.Resampling.LANCZOS)

    gray = np.asarray(small.convert("L"), dtype=np.uint16)
    if invert:
        gray = 255 - gray

    # Map 0..255 evenly onto ramp indices 0..n-1.
    n = len(ramp)
    indices = (gray * n) // 256
    lut = np.array(list(ramp))
    rows = ["".join(row) for row in lut[indices]]

    colors = np.asarray(small, dtype=np.uint8).copy() if color else None
    return AsciiArt(rows=rows, colors=colors)
