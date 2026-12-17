"""Character ramps, ordered from lightest "ink" (space) to heaviest."""

CHARSETS: dict[str, str] = {
    # Classic
    "simple": " .:-=+*#%@",
    # Classic 70-level ramp (Paul Bourke), reversed so it goes light -> heavy.
    "detailed": (
        "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. "
    )[::-1],
    "blocks": " ░▒▓█",
    "braille": " ⡀⡄⡆⡇⣇⣧⣷⣿",
    "dots": " .·•oO0@",
    "slashes": " .:/|\\X#",
    "minimal": " .:;+xX$",
    "binary": " #",
    # Alphabets & digits (ordered by approximate monospace ink density)
    "uppercase": " .ILTJCFSVYZKXPUAEOHDGRNBQMW",
    "lowercase": " .ilrtcvxzsunoekhypdbqgmw",
    "numbers": " .1723549608",
    "binary01": " 01",
    "hex": " .173254960ACFDEB8",
    "katakana": " ･ｰｦｧｨｩｪｫｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ",
    "morse": " .·:-=═",
    # Creative
    "boxdraw": " ·─│┌┐└┘├┤┬┴┼╬█",
    "stars": " .·:+*✦✧★",
}

DEFAULT_CHARSET = "simple"


def get_charset(name_or_chars: str) -> str:
    """Return a named charset, or treat the argument as a custom ramp."""
    if name_or_chars in CHARSETS:
        return CHARSETS[name_or_chars]
    if len(name_or_chars) < 2:
        raise ValueError("A custom charset needs at least 2 characters.")
    return name_or_chars
