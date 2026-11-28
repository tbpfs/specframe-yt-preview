/**
 * SpecFrame YouTube Live Preview — Pure Zero-Dependency Core Logic.
 * Shared between popup.js and Node.js unit tests.
 */

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MAX_STORAGE_DATAURL_CHARS = 900_000;
export const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
export const ALLOWED_YOUTUBE_HOSTS = new Set(["www.youtube.com"]);

export function isSupportedYouTubeUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function isAllowedImageMime(mimeType) {
  if (!mimeType) return true; // Some OS drag/file events omit MIME; canvas decode validates binary
  return ALLOWED_IMAGE_MIMES.has(String(mimeType).toLowerCase());
}

export function normalizeDurationBadge(raw) {
  const cleaned = String(raw || "").trim().toUpperCase();
  if (!cleaned) return { valid: true, display: "12:34", isLive: false };
  if (cleaned === "LIVE") return { valid: true, display: "LIVE", isLive: true };
  const parts = cleaned.split(":");
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d{1,2}$/.test(p))) {
    return { valid: false, display: "12:34", isLive: false };
  }
  const nums = parts.map((p) => Number(p));
  if (nums.length === 2) {
    const [m, s] = nums;
    if (s > 59) return { valid: false, display: "12:34", isLive: false };
    return { valid: true, display: `${m}:${String(s).padStart(2, "0")}`, isLive: false };
  }
  const [h, m, s] = nums;
  if (m > 59 || s > 59) return { valid: false, display: "12:34", isLive: false };
  if (h === 0) {
    return { valid: true, display: `${m}:${String(s).padStart(2, "0")}`, isLive: false };
  }
  return {
    valid: true,
    display: `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
    isLive: false,
  };
}

/**
 * Compute visual column width (CJK / emoji count as ~1.8 cols) and YouTube Home/Sidebar fold risk.
 */
export function analyzeYouTubeTitle(rawTitle) {
  const text = String(rawTitle || "").trim();
  const chars = Array.from(text);
  let cols = 0;
  for (const ch of chars) {
    const cp = ch.codePointAt(0) || 0;
    const isWide =
      (cp >= 0x1100 && cp <= 0x11ff) ||
      (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7af) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe30 && cp <= 0xfe6f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      cp >= 0x1f300;
    cols += isWide ? 1.8 : 1;
  }
  const totalCols = Math.round(cols);
  return {
    totalCols,
    idealLimit: 60,
    homeLimit: 68,
    sidebarLimit: 48,
    homeTruncated: totalCols > 68,
    sidebarTruncated: totalCols > 48,
  };
}

export function clampSlotIndex(rawSlot, maxAvailable) {
  const max = Math.max(1, Number(maxAvailable) || 1);
  const parsed = Math.floor(Number(rawSlot));
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, max);
}

export function pickNextRandomSlot(currentSlot, maxAvailable, randFn = Math.random) {
  const max = Math.max(1, Math.min(12, Number(maxAvailable) || 1));
  if (max <= 1) return 1;
  let candidate = 1 + Math.floor(randFn() * max);
  if (candidate === currentSlot) {
    candidate = (candidate % max) + 1;
  }
  return candidate;
}

export function isSafeImageDataUrl(u) {
  return (
    typeof u === "string" &&
    u.length <= MAX_STORAGE_DATAURL_CHARS &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u)
  );
}

export function sanitizePreviewPayload(raw) {
  const safe = raw && typeof raw === "object" ? raw : {};
  const thumbA = isSafeImageDataUrl(safe.thumbA) ? safe.thumbA : "";
  const thumbB = isSafeImageDataUrl(safe.thumbB) ? safe.thumbB : "";
  let variant = safe.variant === "B" ? "B" : "A";
  if (variant === "B" && !thumbB && thumbA) {
    variant = "A";
  } else if (variant === "A" && !thumbA && thumbB) {
    variant = "B";
  }
  const dur = normalizeDurationBadge(safe.duration || "12:34");

  return {
    variant,
    thumbA,
    thumbB,
    title: String(safe.title || "").trim().slice(0, 140),
    channel: String(safe.channel || "").trim().slice(0, 60),
    meta: String(safe.meta || "").trim().slice(0, 60),
    duration: dur.display,
    isLive: dur.isLive,
    slot: clampSlotIndex(safe.slot ?? 1, 24),
    showDangerBox: Boolean(safe.showDangerBox),
  };
}
