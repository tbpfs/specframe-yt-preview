import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeYouTubeTitle,
  clampSlotIndex,
  isAllowedImageMime,
  isSupportedYouTubeUrl,
  normalizeDurationBadge,
  pickNextRandomSlot,
  sanitizePreviewPayload,
} from "../src/core.js";

test("isSupportedYouTubeUrl strictly allows HTTPS www.youtube.com and rejects m.youtube.com & spoofed hosts", () => {
  assert.equal(isSupportedYouTubeUrl("https://www.youtube.com/"), true);
  assert.equal(isSupportedYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), true);
  assert.equal(isSupportedYouTubeUrl("https://m.youtube.com/"), false);
  assert.equal(isSupportedYouTubeUrl("http://www.youtube.com/"), false);
  assert.equal(isSupportedYouTubeUrl("https://evil-youtube.com/"), false);
  assert.equal(isSupportedYouTubeUrl("https://www.youtube.com.evil.org/"), false);
  assert.equal(isSupportedYouTubeUrl("chrome://extensions/"), false);
  assert.equal(isSupportedYouTubeUrl("javascript:alert(1)"), false);
});

test("isAllowedImageMime permits PNG/JPEG/WebP and strictly blocks SVG/HTML", () => {
  assert.equal(isAllowedImageMime("image/png"), true);
  assert.equal(isAllowedImageMime("image/jpeg"), true);
  assert.equal(isAllowedImageMime("image/webp"), true);
  assert.equal(isAllowedImageMime(""), true);
  assert.equal(isAllowedImageMime("image/svg+xml"), false);
  assert.equal(isAllowedImageMime("text/html"), false);
});

test("normalizeDurationBadge validates MM:SS, H:MM:SS, LIVE, and rejects invalid durations", () => {
  assert.deepEqual(normalizeDurationBadge("12:34"), { valid: true, display: "12:34", isLive: false });
  assert.deepEqual(normalizeDurationBadge("00:05:09"), { valid: true, display: "5:09", isLive: false });
  assert.deepEqual(normalizeDurationBadge("1:02:05"), { valid: true, display: "1:02:05", isLive: false });
  assert.deepEqual(normalizeDurationBadge("live"), { valid: true, display: "LIVE", isLive: true });
  assert.equal(normalizeDurationBadge("12:60").valid, false);
  assert.equal(normalizeDurationBadge("abc").valid, false);
});

test("analyzeYouTubeTitle weights CJK & Emoji as wide columns and flags Home/Sidebar truncation", () => {
  const shortEn = analyzeYouTubeTitle("My Indie Game Devlog #1");
  assert.equal(shortEn.homeTruncated, false);
  assert.equal(shortEn.sidebarTruncated, false);

  const longZh = analyzeYouTubeTitle("我用完全零上傳的本地工具實測了十八款創作者必備網頁功能居然比雲端快十倍而且免費開源");
  assert.equal(longZh.homeTruncated, true);
  assert.equal(longZh.sidebarTruncated, true);
});

test("clampSlotIndex and pickNextRandomSlot stay strictly within bounds and avoid repeating current slot", () => {
  assert.equal(clampSlotIndex(0, 10), 1);
  assert.equal(clampSlotIndex(99, 8), 8);
  assert.equal(clampSlotIndex("abc", 8), 1);

  const next = pickNextRandomSlot(3, 6, () => 0.35);
  assert.notEqual(next, 3);
  assert.ok(next >= 1 && next <= 6);
});

test("sanitizePreviewPayload blocks SVG data URLs, clamps lengths, and prevents mislabeling missing Variant B", () => {
  const clean = sanitizePreviewPayload({
    variant: "B",
    thumbA: "data:image/svg+xml;base64,PHN2Zz4=",
    thumbB: "data:image/png;base64,iVBORw0KGgo=",
    title: "A".repeat(200),
    channel: "B".repeat(100),
    duration: "08:15",
    slot: 5,
    showDangerBox: true,
  });
  assert.equal(clean.variant, "B");
  assert.equal(clean.thumbA, "");
  assert.equal(clean.thumbB, "data:image/png;base64,iVBORw0KGgo=");
  assert.equal(clean.title.length, 140);
  assert.equal(clean.channel.length, 60);
  assert.equal(clean.duration, "8:15");

  // If variant=B requested while only thumbA exists, fall back honestly to variant="A"
  const fallback = sanitizePreviewPayload({
    variant: "B",
    thumbA: "data:image/png;base64,iVBORw0KGgo=",
    thumbB: "",
  });
  assert.equal(fallback.variant, "A");
});
