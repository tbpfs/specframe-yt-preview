#!/usr/bin/env python3
"""Zero-dependency icon generator & strict-allowlist Chrome Web Store ZIP packager.

Generates:
- icons/icon{16,32,48,128}.png (128x128 strictly enforces official 16px transparent border!)
- store-assets/store-icon-128x128.png
- dist/specframe-yt-preview-v<version>.zip (strict allowlist for Chrome Web Store upload)

Preserves authentic live-captured 24-bit RGB PNG screenshots and promo tiles in store-assets/
so CI and rebuilds NEVER overwrite real Chrome Web Store listing assets with placeholders.
"""

from __future__ import annotations

import argparse
import json
import struct
import zipfile
import zlib
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT_DIR / "icons"
STORE_DIR = ROOT_DIR / "store-assets"
DIST_DIR = ROOT_DIR / "dist"


def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def encode_rgba_png(width: int, height: int, rgba: bytearray) -> bytes:
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    stride = width * 4
    raw = bytearray(height * (stride + 1))
    for y in range(height):
        raw[y * (stride + 1)] = 0
        raw[y * (stride + 1) + 1 : (y + 1) * (stride + 1)] = rgba[y * stride : (y + 1) * stride]
    idat = zlib.compress(bytes(raw), level=9)
    return sig + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b"")


def fill_rect(buf: bytearray, w: int, h: int, x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int, int]) -> None:
    r, g, b, a = color
    cx0, cy0 = max(0, x0), max(0, y0)
    cx1, cy1 = min(w, x1), min(h, y1)
    for y in range(cy0, cy1):
        row = y * w * 4
        for x in range(cx0, cx1):
            p = row + x * 4
            buf[p] = r
            buf[p + 1] = g
            buf[p + 2] = b
            buf[p + 3] = a


def fill_rounded_rect(
    buf: bytearray,
    w: int,
    h: int,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    radius: int,
    color: tuple[int, int, int, int],
) -> None:
    r_col, g_col, b_col, a_col = color
    rad = max(0, min(radius, (x1 - x0) // 2, (y1 - y0) // 2))
    r2 = rad * rad
    for y in range(max(0, y0), min(h, y1)):
        row = y * w * 4
        for x in range(max(0, x0), min(w, x1)):
            inside = True
            if rad > 0:
                if x < x0 + rad and y < y0 + rad:
                    dx, dy = (x0 + rad - 1) - x, (y0 + rad - 1) - y
                    inside = dx * dx + dy * dy <= r2
                elif x >= x1 - rad and y < y0 + rad:
                    dx, dy = x - (x1 - rad), (y0 + rad - 1) - y
                    inside = dx * dx + dy * dy <= r2
                elif x < x0 + rad and y >= y1 - rad:
                    dx, dy = (x0 + rad - 1) - x, y - (y1 - rad)
                    inside = dx * dx + dy * dy <= r2
                elif x >= x1 - rad and y >= y1 - rad:
                    dx, dy = x - (x1 - rad), y - (y1 - rad)
                    inside = dx * dx + dy * dy <= r2
            if inside:
                p = row + x * 4
                buf[p] = r_col
                buf[p + 1] = g_col
                buf[p + 2] = b_col
                buf[p + 3] = a_col


def stroke_rect(
    buf: bytearray,
    w: int,
    h: int,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    thickness: int,
    color: tuple[int, int, int, int],
) -> None:
    t = max(1, thickness)
    fill_rect(buf, w, h, x0, y0, x1, y0 + t, color)
    fill_rect(buf, w, h, x0, y1 - t, x1, y1, color)
    fill_rect(buf, w, h, x0, y0, x0 + t, y1, color)
    fill_rect(buf, w, h, x1 - t, y0, x1, y1, color)


def render_icon(size: int, margin_px: int) -> bytes:
    buf = bytearray(size * size * 4)  # starts fully transparent (alpha=0)
    x0, y0 = margin_px, margin_px
    x1, y1 = size - margin_px, size - margin_px
    body_w = x1 - x0
    rad = max(2, body_w // 5)

    # Obsidian darkroom card body
    fill_rounded_rect(buf, size, size, x0, y0, x1, y1, rad, (17, 22, 31, 255))

    # Split A/B accent bars (Safety Orange left + Ruler Teal right)
    pad = max(1, body_w // 8)
    mid_x = (x0 + x1) // 2
    inner_top = y0 + pad
    inner_bot = y1 - pad
    gap = max(1, body_w // 24)
    fill_rounded_rect(
        buf,
        size,
        size,
        x0 + pad,
        inner_top,
        mid_x - gap,
        inner_bot,
        max(1, rad // 2),
        (234, 88, 12, 255),
    )
    fill_rounded_rect(
        buf,
        size,
        size,
        mid_x + gap,
        inner_top,
        x1 - pad,
        inner_bot,
        max(1, rad // 2),
        (13, 148, 136, 255),
    )

    # Center white play triangle glyph
    cx = (x0 + x1) // 2
    cy = (y0 + y1) // 2
    tri_h = max(3, body_w // 3)
    tri_w = max(3, int(tri_h * 0.9))
    left_x = cx - tri_w // 2 + max(1, size // 64)
    for dy in range(-tri_h // 2, tri_h // 2 + 1):
        span = int((1.0 - abs(dy) / max(1, tri_h / 2.0)) * tri_w)
        fill_rect(buf, size, size, left_x, cy + dy, left_x + max(1, span), cy + dy + 1, (255, 255, 255, 255))

    # Bottom-right timestamp danger badge indicator
    if size >= 32:
        bw = max(4, body_w // 4)
        bh = max(3, body_w // 7)
        fill_rect(buf, size, size, x1 - pad - bw, y1 - pad - bh, x1 - pad, y1 - pad, (15, 20, 28, 255))
        stroke_rect(buf, size, size, x1 - pad - bw, y1 - pad - bh, x1 - pad, y1 - pad, max(1, size // 64), (251, 146, 60, 255))

    return encode_rgba_png(size, size, buf)


def render_promo_plate(width: int, height: int) -> bytes:
    """Render crisp darkroom YouTube A/B split promotional banner (zero external font dependency)."""
    buf = bytearray(width * height * 4)
    # Dark obsidian background with subtle top-to-bottom slate gradient
    for y in range(height):
        t = y / max(1, height - 1)
        r = int(15 + t * 8)
        g = int(20 + t * 10)
        b = int(28 + t * 14)
        row = y * width * 4
        for x in range(width):
            p = row + x * 4
            buf[p] = r
            buf[p + 1] = g
            buf[p + 2] = b
            buf[p + 3] = 255

    # Precision calibration grid lines
    step = max(24, width // 20)
    for x in range(step, width, step):
        fill_rect(buf, width, height, x, 0, x + 1, height, (34, 44, 60, 255))
    for y in range(step, height, step):
        fill_rect(buf, width, height, 0, y, width, y + 1, (34, 44, 60, 255))

    # Draw twin 16:9 A/B YouTube mockup cards
    pad_x = int(width * 0.06)
    gap = int(width * 0.04)
    card_w = (width - pad_x * 2 - gap) // 2
    thumb_h = min(int(card_w * 9 / 16), int(height * 0.62))
    top_y = (height - thumb_h - int(height * 0.14)) // 2

    cards = [
        (pad_x, (234, 88, 12, 255), (249, 115, 22, 255)),
        (pad_x + card_w + gap, (13, 148, 136, 255), (20, 184, 166, 255)),
    ]
    for cx, accent, border_col in cards:
        # Card thumbnail plate
        fill_rounded_rect(buf, width, height, cx, top_y, cx + card_w, top_y + thumb_h, 14, (23, 30, 41, 255))
        stroke_rect(buf, width, height, cx, top_y, cx + card_w, top_y + thumb_h, max(2, width // 360), border_col)

        # Bold focal accent block inside thumbnail
        inner = max(12, card_w // 12)
        fill_rounded_rect(
            buf,
            width,
            height,
            cx + inner,
            top_y + inner,
            cx + int(card_w * 0.52),
            top_y + int(thumb_h * 0.66),
            10,
            accent,
        )

        # Variant badge top-left
        badge_w = max(44, card_w // 4)
        badge_h = max(16, thumb_h // 8)
        fill_rounded_rect(buf, width, height, cx + 12, top_y + 12, cx + 12 + badge_w, top_y + 12 + badge_h, 5, accent)

        # Bottom-right 16%x14% timestamp danger box
        dw = int(card_w * 0.16)
        dh = int(thumb_h * 0.14)
        dx0 = cx + card_w - dw - int(card_w * 0.02)
        dy0 = top_y + thumb_h - dh - int(thumb_h * 0.03)
        fill_rect(buf, width, height, dx0, dy0, dx0 + dw, dy0 + dh, (80, 32, 14, 255))
        stroke_rect(buf, width, height, dx0, dy0, dx0 + dw, dy0 + dh, max(2, width // 450), (251, 146, 60, 255))

        # Mock YouTube avatar + 2 title skeleton bars below thumbnail
        meta_y = top_y + thumb_h + max(10, height // 36)
        av = max(18, height // 14)
        fill_rounded_rect(buf, width, height, cx, meta_y, cx + av, meta_y + av, av // 2, accent)
        bar_h = max(6, height // 44)
        fill_rounded_rect(buf, width, height, cx + av + 12, meta_y + 2, cx + int(card_w * 0.92), meta_y + 2 + bar_h, 3, (226, 232, 240, 255))
        fill_rounded_rect(buf, width, height, cx + av + 12, meta_y + bar_h + 10, cx + int(card_w * 0.62), meta_y + bar_h * 2 + 8, 3, (148, 163, 184, 255))

    return encode_rgba_png(width, height, buf)


def build_zip(version: str) -> Path:
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = DIST_DIR / f"specframe-yt-preview-v{version}.zip"
    allowlist = [
        "manifest.json",
        "_locales/en/messages.json",
        "_locales/ja/messages.json",
        "_locales/zh_TW/messages.json",
        "src/core.js",
        "src/content.js",
        "src/popup.html",
        "src/popup.css",
        "src/popup.js",
        "icons/icon16.png",
        "icons/icon32.png",
        "icons/icon48.png",
        "icons/icon128.png",
    ]
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel in allowlist:
            src = ROOT_DIR / rel
            if not src.is_file():
                raise FileNotFoundError(f"Missing required extension file: {rel}")
            zf.write(src, arcname=rel)
    return zip_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Build SpecFrame extension icons and CWS upload ZIP.")
    parser.add_argument(
        "--overwrite-promos",
        action="store_true",
        help="Explicitly regenerate fallback promo plates (NEVER use for real CWS submission).",
    )
    args = parser.parse_args()

    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    STORE_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Generate icons (128px strictly uses official 16px transparent padding!)
    icon_specs = [(16, 1), (32, 2), (48, 4), (128, 16)]
    for sz, margin in icon_specs:
        (ICONS_DIR / f"icon{sz}.png").write_bytes(render_icon(sz, margin))

    # 2. Keep authentic Chrome Web Store screenshots & promo tiles intact!
    if args.overwrite_promos:
        (STORE_DIR / "promo-small-440x280.png").write_bytes(render_promo_plate(440, 280))
        (STORE_DIR / "promo-marquee-1400x560.png").write_bytes(render_promo_plate(1400, 560))

    # Copy icon128 into store-assets for CWS listing & validator parity
    (STORE_DIR / "store-icon-128x128.png").write_bytes((ICONS_DIR / "icon128.png").read_bytes())

    manifest = json.loads((ROOT_DIR / "manifest.json").read_text(encoding="utf-8"))
    zip_path = build_zip(manifest["version"])
    print(f"[BUILT] Icons (16/32/48/128), Store Icon (128x128) & ZIP: {zip_path} ({zip_path.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
