"""Generates placeholder app icons (dumbbell) as PNG without image libraries."""
import struct
import sys
import zlib
from pathlib import Path

OUT = Path(sys.argv[1])
BLUE = (0x25, 0x63, 0xEB, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)

# Dumbbell on a 1024 canvas: (x0, y0, x1, y1)
SHAPES = [
    (312, 482, 712, 542),  # bar
    (262, 352, 322, 672),  # inner plates
    (702, 352, 762, 672),
    (202, 412, 262, 612),  # outer plates
    (762, 412, 822, 612),
]


def png(path: Path, size: int, bg, fg, scale: float = 1.0) -> None:
    k = size / 1024
    c = 512 * k
    rects = [
        tuple(round(c + (v * k - c) * scale) for v in r) for r in SHAPES
    ]
    rows = []
    for y in range(size):
        row = bytearray(b"\x00")  # filter: none
        for x in range(size):
            inside = any(x0 <= x < x1 and y0 <= y < y1 for x0, y0, x1, y1 in rects)
            row += bytes(fg if inside else bg)
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)  # 8-bit RGBA
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", raw) + chunk(b"IEND", b""))
    print(path, size)


png(OUT / "icon.png", 1024, BLUE, WHITE)
png(OUT / "android-icon-background.png", 1024, BLUE, BLUE)
png(OUT / "android-icon-foreground.png", 1024, CLEAR, WHITE, scale=0.8)  # adaptive safe zone
png(OUT / "android-icon-monochrome.png", 1024, CLEAR, WHITE, scale=0.8)
png(OUT / "splash-icon.png", 512, CLEAR, WHITE)
png(OUT / "favicon.png", 48, BLUE, WHITE)
