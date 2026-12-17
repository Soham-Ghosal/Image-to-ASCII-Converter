import numpy as np
import pytest
from PIL import Image

from img2ascii import CHARSETS, convert
from img2ascii.cli import main
from img2ascii.render import to_ansi, to_html


def solid(color, size=(40, 40), mode="RGB"):
    return Image.new(mode, size, color)


def test_output_dimensions_respect_aspect():
    art = convert(solid((128, 128, 128), size=(200, 100)), width=50)
    assert art.width == 50
    assert art.height == 12  # 50 * (100/200) * 0.5 = 12.5 -> 12 (banker's rounding)
    assert all(len(r) == 50 for r in art.rows)


def test_black_is_lightest_white_is_heaviest():
    ramp = CHARSETS["simple"]
    assert set(convert(solid((0, 0, 0)), width=10).text.replace("\n", "")) == {ramp[0]}
    assert set(convert(solid((255, 255, 255)), width=10).text.replace("\n", "")) == {ramp[-1]}


def test_invert():
    ramp = CHARSETS["simple"]
    art = convert(solid((255, 255, 255)), width=10, invert=True)
    assert set(art.text.replace("\n", "")) == {ramp[0]}


def test_gradient_uses_whole_ramp():
    gradient = np.tile(np.arange(256, dtype=np.uint8), (64, 1))
    img = Image.fromarray(gradient)  # 2-D uint8 -> mode "L"
    art = convert(img, width=256, char_aspect=1.0)
    assert set(art.rows[0]) == set(CHARSETS["simple"])


def test_custom_charset_and_invalid():
    art = convert(solid((255, 255, 255)), width=5, charset="ab")
    assert set(art.text.replace("\n", "")) == {"b"}
    with pytest.raises(ValueError):
        convert(solid((0, 0, 0)), width=5, charset="x")


def test_transparent_pixels_become_blank():
    art = convert(solid((255, 0, 0, 0), mode="RGBA"), width=10)
    assert set(art.text.replace("\n", "")) == {" "}
    art_inv = convert(solid((255, 0, 0, 0), mode="RGBA"), width=10, invert=True)
    assert set(art_inv.text.replace("\n", "")) == {" "}


def test_cli_zero_width_rejected(tmp_path):
    img_path = tmp_path / "in.png"
    solid((255, 255, 255)).save(img_path)
    assert main([str(img_path), "-w", "0"]) == 1


def test_color_output():
    art = convert(solid((10, 20, 30)), width=4, color=True)
    assert art.colors.shape == (art.height, 4, 3)
    assert "\x1b[38;2;10;20;30m" in to_ansi(art)
    page = to_html(art)
    assert "#0a141e" in page and page.startswith("<!DOCTYPE html>")


def test_html_escapes_characters():
    art = convert(solid((255, 255, 255)), width=3, charset=" <")
    assert "&lt;" in to_html(art)


def test_cli_writes_file(tmp_path):
    img_path = tmp_path / "in.png"
    solid((255, 255, 255)).save(img_path)
    out = tmp_path / "out.txt"
    assert main([str(img_path), "-w", "8", "-o", str(out)]) == 0
    assert out.read_text(encoding="utf-8").strip().startswith("@" * 8)


def test_cli_missing_file(tmp_path):
    assert main([str(tmp_path / "nope.png")]) == 2


def test_all_named_charsets_start_with_space():
    for name, ramp in CHARSETS.items():
        assert len(ramp) >= 2, name
        assert ramp[0] == " ", name
    assert "uppercase" in CHARSETS and "katakana" in CHARSETS and "binary01" in CHARSETS
