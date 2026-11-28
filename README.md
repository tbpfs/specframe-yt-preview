# SpecFrame — YouTube Thumbnail Live A/B Preview (Chrome Extension MV3)

Preview unreleased YouTube thumbnails **Variant A vs Variant B** live inside your real YouTube Home Feed, Search Results, and Watch Sidebar — **100% locally in Chrome with zero cloud uploads and zero host-permission warnings**.

Companion browser extension for [SpecFrame Studio](https://frame.ai-purplemaple.com/tools/youtube-thumbnail-tester/).

## Key Features

- **Live YouTube Injection (2025–2026 DOM Ready)**: Supports both modern Lit `yt-lockup-view-model` cards and legacy Polymer `ytd-rich-item-renderer` / `ytd-video-renderer` / `ytd-compact-video-renderer` cards while automatically skipping Shorts shelves and ads.
- **1-Click Variant A ↔ B Swap & Slot Shuffle**: Test how your thumbnail competes against real trending videos at slot `#1`..`#12` (or random slot) in both Dark Mode and Light Mode.
- **Bottom-Right 16%×14% Timestamp Danger Overlay**: Instantly verify that YouTube's duration pill never covers faces, numbers, or hook text.
- **CJK / Emoji-Aware Title Width Meter**: Warns before YouTube truncates titles on Home (`68 cols`) or Sidebar (`48 cols`).
- **Clean 1-Click Restore**: Non-destructively restores original YouTube DOM elements on demand or on SPA navigation (`yt-navigate-finish`).
- **Zero-Warning Privacy Architecture**: Manifest V3 using only `activeTab`, `scripting`, and `storage` (`chrome.storage.local`). Zero `host_permissions`, zero remote code, zero telemetry.
- **Trilingual UI**: English, 日本語, 繁體中文.

## Load Unpacked Locally (Test in 10 Seconds)

1. Run `python scripts/build_assets_and_zip.py` (already pre-built in `dist/`).
2. Open `chrome://extensions/` in Chrome.
3. Turn on **Developer mode** (top right) and click **Load unpacked**.
4. Select this `specframe-yt-extension` directory.
5. Open `https://www.youtube.com/`, click the **SpecFrame YT Live A/B** icon, pick Thumbnail A/B, and click **Apply Live on YouTube**.

## Run Automated Tests

```bash
python scripts/build_assets_and_zip.py
node --test tests/test_core.mjs
python -W error -m unittest discover -s tests -v
```

## License

Released under the [MIT License](LICENSE).
