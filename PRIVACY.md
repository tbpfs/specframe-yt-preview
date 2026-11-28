# Privacy Policy — SpecFrame YouTube Thumbnail Live A/B Preview

**Effective Date:** November 25, 2026  
**Publisher:** Purple Maple (`tbpfs`) · `commission@ai-purplemaple.com`

## 1. Zero Data Collection & Zero Cloud Uploads

SpecFrame — YouTube Thumbnail Live A/B Preview operates **100% locally inside your Chrome browser**:

- **We do NOT collect, log, sell, or transmit any personal data, browsing history, YouTube watch history, video titles, or thumbnail images.**
- All selected thumbnail images (Variant A / Variant B) are processed solely in browser memory (`<canvas>`) and optionally cached in your browser's local `chrome.storage.local` so your draft stays intact if you close and reopen the popup.
- No remote analytics scripts, tracking pixels, cookies, or third-party servers are contacted by the extension.

## 2. Minimal Permissions Explanation

The extension requests only three minimal Manifest V3 permissions and **zero** persistent host permissions (`<all_urls>` is never requested):

- `activeTab`: Allows the extension to inspect the active tab URL only after you explicitly click the extension icon, verifying you are on `https://www.youtube.com/*`.
- `scripting`: Injects the bundled local preview script on demand onto the active YouTube tab so you can preview your unreleased thumbnail directly inside your live feed and restore it cleanly.
- `storage`: Saves your draft title, channel label, duration, language preference, and compressed local preview image solely on your own device (`chrome.storage.local`).

## 3. Contact

If you have any privacy questions, contact: `commission@ai-purplemaple.com`.
