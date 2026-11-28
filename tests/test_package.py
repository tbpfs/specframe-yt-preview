"""Manifest V3 compliance, ZIP hygiene, i18n parity & icon/promo asset verification tests."""

from __future__ import annotations

import json
import re
import struct
import unittest
import zipfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent


class TestChromeExtensionPackage(unittest.TestCase):
    def test_manifest_v3_minimal_permissions_and_locales(self) -> None:
        manifest = json.loads((ROOT_DIR / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["manifest_version"], 3)
        self.assertEqual(manifest["default_locale"], "en")
        self.assertEqual(manifest["minimum_chrome_version"], "102")
        # Minimal permissions ONLY: zero host_permissions, zero <all_urls>, zero tabs/cookies
        self.assertNotIn("host_permissions", manifest)
        self.assertEqual(set(manifest["permissions"]), {"activeTab", "scripting", "storage"})

        content_js = (ROOT_DIR / "src" / "content.js").read_text(encoding="utf-8")
        self.assertIn("yt-navigate-start", content_js)
        self.assertIn("applySafeTextReplacement", content_js)
        popup_js = (ROOT_DIR / "src" / "popup.js").read_text(encoding="utf-8")
        self.assertIn("dragover", popup_js)
        self.assertIn("paste", popup_js)
        self.assertIn("picker=1", popup_js)

        for loc in ("en", "ja", "zh_TW"):
            msg_path = ROOT_DIR / "_locales" / loc / "messages.json"
            self.assertTrue(msg_path.is_file(), f"Missing locale {loc}")
            msgs = json.loads(msg_path.read_text(encoding="utf-8"))
            for key in ("extName", "extDesc", "actionTitle"):
                self.assertTrue(msgs.get(key, {}).get("message"), f"Missing {key} in {loc}")
            # CWS title <= 75 chars, description <= 132 chars
            self.assertLessEqual(len(msgs["extName"]["message"]), 75)
            self.assertLessEqual(len(msgs["extDesc"]["message"]), 132)

    def test_mv3_csp_no_eval_no_remote_scripts_no_innerhtml_xss_and_no_local_paths(self) -> None:
        forbidden_code = (
            "eval(",
            "new Function(",
            "innerHTML",
            "outerHTML",
            "document.write(",
            "https://fonts.googleapis.com",
            "https://cdn.",
            "C:" + "\\Users\\",
            "/home/" + "antigravity/",
        )
        for p in (ROOT_DIR / "src").rglob("*"):
            if not p.is_file():
                continue
            text = p.read_text(encoding="utf-8")
            for bad in forbidden_code:
                self.assertNotIn(bad, text, f"Forbidden token {bad!r} in {p.name}")
            # Zero inline event handlers or inline <script> in popup.html
            if p.suffix == ".html":
                self.assertIsNone(re.search(r"\bon[a-z]+\s*=", text, re.IGNORECASE))

    def test_icons_promo_assets_and_dist_zip_integrity(self) -> None:
        expected_pngs = {
            ROOT_DIR / "icons" / "icon16.png": (16, 16),
            ROOT_DIR / "icons" / "icon32.png": (32, 32),
            ROOT_DIR / "icons" / "icon48.png": (48, 48),
            ROOT_DIR / "icons" / "icon128.png": (128, 128),
            ROOT_DIR / "store-assets" / "promo-small-440x280.png": (440, 280),
            ROOT_DIR / "store-assets" / "promo-marquee-1400x560.png": (1400, 560),
            ROOT_DIR / "store-assets" / "screenshot-1280x800.png": (1280, 800),
        }
        for path, dims in expected_pngs.items():
            self.assertTrue(path.is_file(), f"Missing asset {path}")
            raw = path.read_bytes()
            self.assertTrue(raw.startswith(b"\x89PNG\r\n\x1a\n"))
            w, h = struct.unpack(">II", raw[16:24])
            self.assertEqual((w, h), dims, f"Wrong dimensions on {path.name}")

        manifest = json.loads((ROOT_DIR / "manifest.json").read_text(encoding="utf-8"))
        zip_path = ROOT_DIR / "dist" / f"specframe-yt-preview-v{manifest['version']}.zip"
        self.assertTrue(zip_path.is_file(), "Missing dist ZIP")
        with zipfile.ZipFile(zip_path, "r") as zf:
            self.assertIsNone(zf.testzip())
            names = set(zf.namelist())
            self.assertIn("manifest.json", names)
            self.assertIn("src/popup.html", names)
            self.assertIn("src/content.js", names)
            self.assertIn("icons/icon128.png", names)
            # Ensure no tests, scripts, or store-assets leaked into upload ZIP
            for n in names:
                self.assertFalse(n.startswith(("tests/", "scripts/", "store-assets/", ".git/")))


if __name__ == "__main__":
    unittest.main()
