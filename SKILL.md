---
name: specframe-yt-preview
description: Preview unreleased YouTube thumbnails (Variant A vs B) locally inside real YouTube Home, Search, and Watch Sidebar feeds using a zero-upload Manifest V3 Chrome extension, with 2025-2026 yt-lockup-view-model DOM support, 16%x14% bottom-right duration danger guides, and CJK/Emoji title truncation checks.
---

# SpecFrame YouTube Thumbnail Live A/B Preview Skill (`specframe-yt-preview`)

Use this skill when building, auditing, or troubleshooting YouTube thumbnail preview tooling, Chrome Web Store Manifest V3 extensions with minimal permissions (`activeTab` + `scripting` + `storage`, zero `host_permissions`), or pre-publish YouTube thumbnail/title CTR checks.

## When to Activate

- Testing unreleased YouTube thumbnails (`1280×720`, 16:9) against real YouTube Dark/Light feeds before publishing.
- Checking YouTube bottom-right duration pill occlusion (`16% × 14%` corner zone) and CJK/Emoji visual width title truncation (`<= 60` ideal, `68` Home fold, `48` Sidebar fold).
- Building or updating Chrome Manifest V3 extensions that inject non-destructively into modern YouTube `yt-lockup-view-model` Lit cards and legacy `ytd-rich-item-renderer` Polymer cards without breaking SPA navigation (`yt-navigate-start` restore).

## Key Architecture & Files

- **Manifest V3 (`manifest.json`)**: Minimal permissions (`activeTab`, `scripting`, `storage`), `minimum_chrome_version: "102"`, zero `host_permissions`, trilingual `_locales` (`en`, `ja`, `zh_TW`).
- **Pure Core Logic (`src/core.js`)**: Strict `https://www.youtube.com/` URL guard, MIME allowlist (blocks SVG), `MM:SS` / `H:MM:SS` / `LIVE` badge normalizer, CJK/Emoji visual width calculator, and payload sanitizer.
- **Non-Destructive YouTube Injector (`src/content.js`)**: Preserves original child DOM subtrees on `#metadata-line` / `yt-content-metadata-view-model`, skips ads and Shorts shelves, restores cleanly before SPA card recycling on `yt-navigate-start`.
- **Popup UI (`src/popup.html`, `src/popup.js`, `src/popup.css`)**: Supports Drag & Drop, Clipboard Paste (`Ctrl/Cmd+V`), and a macOS/Linux-safe Pop-out Picker window (`?picker=1`) so OS file dialogs never close the popup.
- **Browser Companion Workbench (Zero Upload + A/B Share Card PNG Export)**: [SpecFrame YouTube Thumbnail Tester](https://frame.ai-purplemaple.com/tools/youtube-thumbnail-tester/)

## Build & Verify Locally

```bash
python3 scripts/build_assets_and_zip.py
node --test tests/test_core.mjs
python3 -W error -m unittest discover -s tests -v
```

## Privacy & Security Guardrails

1. **Zero Cloud Uploads**: All thumbnail scaling and injection run strictly inside Chrome memory / `chrome.storage.local`.
2. **Zero Remote Code / Zero `innerHTML`**: All scripts are locally bundled; DOM text replacement uses `textContent` and non-destructive element hiding only.
3. **Zero Host Permission Warnings**: Uses on-demand `activeTab` + `scripting` strictly on `https://www.youtube.com/`.
