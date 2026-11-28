import {
  MAX_STORAGE_DATAURL_CHARS,
  MAX_UPLOAD_BYTES,
  analyzeYouTubeTitle,
  clampSlotIndex,
  isAllowedImageMime,
  isSafeImageDataUrl,
  isSupportedYouTubeUrl,
  normalizeDurationBadge,
  pickNextRandomSlot,
  sanitizePreviewPayload,
} from "./core.js";

const SETTINGS_KEY = "specframe_yt_settings_v1";
const IMAGES_KEY = "specframe_yt_images_v1";
const IS_POPOUT = new URLSearchParams(window.location.search).get("picker") === "1";

const I18N = {
  en: {
    htmlLang: "en",
    localBadge: "100% LOCAL · 0 BYTES UPLOADED",
    popoutBtn: "Pop-out",
    popoutTitle: "Open persistent file-picker window (macOS/Linux safe)",
    pickerModeMsg: "Pop-out Picker Window — pick Thumbnail A/B here safely, then return to your YouTube tab and click Apply.",
    notYtMsg: "Open https://www.youtube.com/ (Home, Search, or Video) to inject your live preview.",
    openYtBtn: "Open youtube.com",
    uploadBtn: "Upload",
    dropA: "Drop / Paste / Click A",
    dropB: "Drop / Paste / Click B",
    pasteHint: "Tip: Drag images here or press Ctrl/Cmd+V to paste without closing the popup.",
    showA: "Show Variant A",
    showB: "Show Variant B",
    titleLabel: "Video Title",
    channelLabel: "Channel",
    durationLabel: "Duration",
    metaLabel: "Views & Time",
    slotLabel: "Feed Slot #",
    shuffleBtn: "Shuffle",
    shuffleTitle: "Pick a different feed slot",
    dangerLabel: "Show bottom-right 16%×14% timestamp danger box",
    applyBtn: "Apply Live on YouTube",
    restoreBtn: "Restore Feed",
    linkWeb: "Export A/B Share Card & Full Thumbnail Workbench →",
    ready: "Ready — drag, paste (Ctrl/Cmd+V), or upload Thumbnail A/B.",
    needImage: "Please upload at least Thumbnail A first.",
    needB: "Upload Thumbnail B first to preview Variant B.",
    notYtErr: "Switch to a https://www.youtube.com/ tab first.",
    fileErr: "Choose a PNG, JPG, or WebP image under 15 MB.",
    tooLargeErr: "Compressed image still exceeds browser local storage limit — try a smaller resolution.",
    durErr: "Duration format: MM:SS, H:MM:SS, or LIVE.",
    injectErr: "Could not access this YouTube tab (try refreshing the page and reopening the popup).",
    noThumbErr: "Selected card has no replaceable thumbnail image — try another slot.",
    applied: (v, slot, total) => `Live Variant ${v} injected into slot #${slot} of ${total}.`,
    noCards: "No 16:9 video cards detected yet — scroll slightly on YouTube and retry.",
    restored: "Restored original YouTube feed card.",
    loadedImg: (slot) => `Thumbnail ${slot} saved locally (0 bytes uploaded).`,
  },
  "zh-tw": {
    htmlLang: "zh-Hant",
    localBadge: "100% 本地運算・零上傳",
    popoutBtn: "獨立選圖",
    popoutTitle: "開啟不自動關閉的獨立選圖視窗（macOS／Linux 推薦）",
    pickerModeMsg: "獨立選圖視窗：在此安全挑選縮圖 A/B 並自動本地暫存，再回到 YouTube 分頁點「套用」即可。",
    notYtMsg: "請先開啟 https://www.youtube.com/（首頁、搜尋或影片頁），即可即時替換預覽。",
    openYtBtn: "開啟 youtube.com",
    uploadBtn: "選擇圖片",
    dropA: "拖曳／貼上／選圖 A",
    dropB: "拖曳／貼上／選圖 B",
    pasteHint: "小技巧：直接拖曳圖片或按 Ctrl/Cmd+V 貼上，完全不會關閉彈窗。",
    showA: "預覽方案 A",
    showB: "預覽方案 B",
    titleLabel: "影片標題",
    channelLabel: "頻道名稱",
    durationLabel: "片長標籤",
    metaLabel: "觀看與時間",
    slotLabel: "替換位置 #",
    shuffleBtn: "隨機",
    shuffleTitle: "隨機切換其他影片位置",
    dangerLabel: "顯示右下角 16%×14% 時間標籤遮擋警戒框",
    applyBtn: "套用到真實 YouTube",
    restoreBtn: "還原真實首頁",
    linkWeb: "前往網頁版匯出 A/B 比較分享卡與完整工作台 →",
    ready: "就緒 — 拖曳、貼上 (Ctrl/Cmd+V) 或選取縮圖 A/B 即可實機預覽。",
    needImage: "請先上傳至少一張縮圖 A。",
    needB: "請先上傳縮圖 B 才能切換預覽方案 B。",
    notYtErr: "請先切到 https://www.youtube.com/ 分頁再套用。",
    fileErr: "請選擇 15 MB 以下的 PNG、JPG 或 WebP 圖片。",
    tooLargeErr: "圖片壓縮後仍超過瀏覽器暫存上限，請縮小尺寸後重試。",
    durErr: "片長格式請輸入 MM:SS、H:MM:SS 或 LIVE。",
    injectErr: "無法存取目前 YouTube 分頁（請重新整理頁面並重開彈窗再試）。",
    noThumbErr: "該位置卡片找不到可替換縮圖，請改選其他格數。",
    applied: (v, slot, total) => `已將方案 ${v} 即時套用至第 #${slot} 格（共偵測 ${total} 格）。`,
    noCards: "尚未偵測到 16:9 影片卡片，請稍微捲動 YouTube 後重試。",
    restored: "已完整還原原始 YouTube 畫面。",
    loadedImg: (slot) => `已於本地暫存縮圖 ${slot}（零上傳）。`,
  },
  ja: {
    htmlLang: "ja",
    localBadge: "100% ローカル処理・送信ゼロ",
    popoutBtn: "別窓選択",
    popoutTitle: "閉じない独立ウィンドウで画像選択（macOS/Linux推奨）",
    pickerModeMsg: "独立選択ウィンドウ：ここでサムネA/Bをローカル保存し、YouTubeタブに戻って反映できます。",
    notYtMsg: "https://www.youtube.com/（ホーム・検索・動画ページ）を開いた状態で反映できます。",
    openYtBtn: "youtube.com を開く",
    uploadBtn: "選択",
    dropA: "ドロップ／貼付／選択 A",
    dropB: "ドロップ／貼付／選択 B",
    pasteHint: "ヒント：画像ドロップや Ctrl/Cmd+V 貼り付けならポップアップが閉じません。",
    showA: "案 A を表示",
    showB: "案 B を表示",
    titleLabel: "動画タイトル",
    channelLabel: "チャンネル名",
    durationLabel: "再生時間",
    metaLabel: "再生回数・公開日",
    slotLabel: "表示枠 #",
    shuffleBtn: "ランダム",
    shuffleTitle: "別の表示枠をランダム選択",
    dangerLabel: "右下 16%×14% 再生時間バッジ警戒枠を表示",
    applyBtn: "YouTube実画面に反映",
    restoreBtn: "元に戻す",
    linkWeb: "Web版でA/B比較カードPNGを書き出す →",
    ready: "準備完了 — サムネA/Bをドロップ・貼付・選択して実画面に反映。",
    needImage: "先にサムネイルAを選択してください。",
    needB: "案Bを表示するには先にサムネイルBを選択してください。",
    notYtErr: "https://www.youtube.com/ のタブを開いてから実行してください。",
    fileErr: "15MB以下の PNG / JPG / WebP 画像を選択してください。",
    tooLargeErr: "圧縮後もローカル保存上限を超えています。解像度を下げてください。",
    durErr: "時間は MM:SS・H:MM:SS または LIVE 形式で入力してください。",
    injectErr: "現在のYouTubeタブへアクセスできません（ページを再読み込みして再試行してください）。",
    noThumbErr: "選択枠に置換可能なサムネイルが見つかりません。別の枠をお試しください。",
    applied: (v, slot, total) => `案 ${v} を #${slot} 枠（全${total}枠）へ反映しました。`,
    noCards: "16:9動画カードが見つかりません。少しスクロールして再試行してください。",
    restored: "元のYouTube表示に戻しました。",
    loadedImg: (slot) => `サムネイル ${slot} をローカル保存しました。`,
  },
};

function detectDefaultLang() {
  const nav = (navigator.language || "en").toLowerCase();
  if (nav.startsWith("zh")) return "zh-tw";
  if (nav.startsWith("ja")) return "ja";
  return "en";
}

const DEFAULTS = {
  lang: detectDefaultLang(),
  variant: "A",
  thumbA: "",
  thumbB: "",
  title: "I Tested 18 Local Creator Tools (Zero Cloud Uploads!)",
  channel: "Purple Maple Lab",
  meta: "148K views · 2 days ago",
  duration: "12:34",
  slot: 1,
  showDangerBox: true,
  totalSlots: 8,
};

const state = { ...DEFAULTS };

const els = {
  langSelect: document.getElementById("ui-lang"),
  popoutBtn: document.getElementById("btn-popout"),
  pickerBanner: document.getElementById("picker-mode-banner"),
  notYtBanner: document.getElementById("not-yt-banner"),
  dropA: document.getElementById("drop-a"),
  dropB: document.getElementById("drop-b"),
  fileA: document.getElementById("file-a"),
  fileB: document.getElementById("file-b"),
  pickA: document.getElementById("btn-pick-a"),
  pickB: document.getElementById("btn-pick-b"),
  previewA: document.getElementById("preview-a"),
  previewB: document.getElementById("preview-b"),
  placeholderA: document.getElementById("placeholder-a"),
  placeholderB: document.getElementById("placeholder-b"),
  variantBtns: document.querySelectorAll("[data-variant]"),
  titleInput: document.getElementById("input-title"),
  titleMeter: document.getElementById("title-meter"),
  channelInput: document.getElementById("input-channel"),
  durationInput: document.getElementById("input-duration"),
  metaInput: document.getElementById("input-meta"),
  slotInput: document.getElementById("input-slot"),
  shuffleBtn: document.getElementById("btn-shuffle"),
  dangerCheck: document.getElementById("chk-danger"),
  applyBtn: document.getElementById("btn-apply"),
  restoreBtn: document.getElementById("btn-restore"),
  statusBar: document.getElementById("status-bar"),
};

function t() {
  return I18N[state.lang] || I18N.en;
}

function setStatus(msg, isError = false) {
  els.statusBar.textContent = msg;
  els.statusBar.classList.toggle("is-error", isError);
}

function applyTranslations() {
  const dict = t();
  document.documentElement.lang = dict.htmlLang || "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key && typeof dict[key] === "string") {
      el.textContent = dict[key];
    }
  });
  if (els.popoutBtn) els.popoutBtn.title = dict.popoutTitle;
  if (els.shuffleBtn) els.shuffleBtn.title = dict.shuffleTitle;
}

function updateTitleMeter() {
  const info = analyzeYouTubeTitle(state.title);
  els.titleMeter.textContent = `${info.totalCols} / ${info.idealLimit}`;
  els.titleMeter.classList.toggle("is-warn", info.homeTruncated);
}

function syncThumbPreviews() {
  if (state.thumbA) {
    if (els.previewA.src !== state.thumbA) els.previewA.src = state.thumbA;
    els.previewA.hidden = false;
    els.placeholderA.hidden = true;
  } else {
    els.previewA.hidden = true;
    els.placeholderA.hidden = false;
  }
  if (state.thumbB) {
    if (els.previewB.src !== state.thumbB) els.previewB.src = state.thumbB;
    els.previewB.hidden = false;
    els.placeholderB.hidden = true;
  } else {
    els.previewB.hidden = true;
    els.placeholderB.hidden = false;
  }
}

function syncVariantButtons() {
  els.variantBtns.forEach((b) => {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-variant") === state.variant));
  });
}

function syncAllUiFromState() {
  els.langSelect.value = state.lang;
  els.titleInput.value = state.title;
  els.channelInput.value = state.channel;
  els.durationInput.value = state.duration;
  els.metaInput.value = state.meta;
  els.slotInput.value = String(state.slot);
  els.dangerCheck.checked = state.showDangerBox;
  syncVariantButtons();
  syncThumbPreviews();
  updateTitleMeter();
}

let settingsSaveTimer = null;
function scheduleSaveSettings() {
  if (settingsSaveTimer) clearTimeout(settingsSaveTimer);
  settingsSaveTimer = setTimeout(() => {
    settingsSaveTimer = null;
    saveSettingsNow();
  }, 220);
}

async function saveSettingsNow() {
  try {
    await chrome.storage.local.set({
      [SETTINGS_KEY]: {
        lang: state.lang,
        variant: state.variant,
        title: state.title.slice(0, 140),
        channel: state.channel.slice(0, 60),
        meta: state.meta.slice(0, 60),
        duration: state.duration.slice(0, 10),
        slot: state.slot,
        showDangerBox: state.showDangerBox,
      },
    });
  } catch {
    // Ignore storage errors
  }
}

async function saveImagesNow() {
  try {
    await chrome.storage.local.set({
      [IMAGES_KEY]: {
        thumbA: isSafeImageDataUrl(state.thumbA) ? state.thumbA : "",
        thumbB: isSafeImageDataUrl(state.thumbB) ? state.thumbB : "",
      },
    });
  } catch {
    // Ignore quota errors cleanly
  }
}

async function loadState() {
  try {
    const res = await chrome.storage.local.get([SETTINGS_KEY, IMAGES_KEY]);
    const saved = res && res[SETTINGS_KEY];
    const imgs = res && res[IMAGES_KEY];
    if (saved && typeof saved === "object") {
      if (saved.lang && I18N[saved.lang]) state.lang = saved.lang;
      const clean = sanitizePreviewPayload({
        ...saved,
        thumbA: imgs?.thumbA || "",
        thumbB: imgs?.thumbB || "",
      });
      state.variant = clean.variant;
      state.thumbA = clean.thumbA;
      state.thumbB = clean.thumbB;
      if (typeof saved.title === "string") state.title = clean.title;
      if (typeof saved.channel === "string") state.channel = clean.channel;
      if (typeof saved.meta === "string") state.meta = clean.meta;
      if (typeof saved.duration === "string" && saved.duration.trim()) state.duration = clean.duration;
      state.slot = clean.slot;
      state.showDangerBox = clean.showDangerBox;
    } else if (imgs && typeof imgs === "object") {
      if (isSafeImageDataUrl(imgs.thumbA)) state.thumbA = imgs.thumbA;
      if (isSafeImageDataUrl(imgs.thumbB)) state.thumbB = imgs.thumbB;
    }
  } catch {
    // Keep defaults
  }
}

function fileToCompactDataUrl(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1280 / Math.max(1, img.naturalWidth), 720 / Math.max(1, img.naturalHeight));
      const w = Math.max(2, Math.round(img.naturalWidth * scale));
      const h = Math.max(2, Math.round(img.naturalHeight * scale));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);

      const qualities = [0.86, 0.72, 0.56, 0.42];
      for (const q of qualities) {
        let dataUrl = c.toDataURL("image/webp", q);
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = c.toDataURL("image/jpeg", q);
        }
        if (dataUrl.length <= MAX_STORAGE_DATAURL_CHARS) {
          resolve(dataUrl);
          return;
        }
      }
      reject(new Error("TOO_LARGE_AFTER_COMPRESS"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("DECODE_ERR"));
    };
    img.src = url;
  });
}

async function getActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs && tabs[0] ? tabs[0] : null;
  } catch {
    return null;
  }
}

async function runOnYouTube(fnName, payload = null) {
  const tab = await getActiveTab();
  if (!tab || !tab.id || !isSupportedYouTubeUrl(tab.url || "")) {
    els.notYtBanner.hidden = false;
    setStatus(t().notYtErr, true);
    return null;
  }
  els.notYtBanner.hidden = true;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["src/content.js"],
    });
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (method, arg) => {
        const api = window.__SPECFRAME_YT_LIVE_PREVIEW__;
        if (!api || typeof api[method] !== "function") {
          return { ok: false, error: "ENGINE_MISSING" };
        }
        return api[method](arg);
      },
      args: [fnName, payload],
    });
    return results && results[0] ? results[0].result : { ok: false, error: "ENGINE_MISSING" };
  } catch {
    setStatus(t().injectErr, true);
    return null;
  }
}

async function applyLivePreview() {
  if (!state.thumbA && !state.thumbB) {
    setStatus(t().needImage, true);
    return;
  }
  const dur = normalizeDurationBadge(state.duration);
  if (!dur.valid) {
    setStatus(t().durErr, true);
    return;
  }
  const payload = sanitizePreviewPayload(state);
  const res = await runOnYouTube("applyPreview", payload);
  if (!res) return;
  if (!res.ok) {
    if (res.error === "NO_CARDS_FOUND") setStatus(t().noCards, true);
    else if (res.error === "NO_THUMBNAIL_IMG") setStatus(t().noThumbErr, true);
    else if (res.error === "ENGINE_MISSING") setStatus(t().injectErr, true);
    else setStatus(t().needImage, true);
    return;
  }
  state.totalSlots = Math.max(1, res.totalSlots || 1);
  state.slot = res.appliedSlot;
  state.variant = res.variant;
  els.slotInput.value = String(state.slot);
  syncVariantButtons();
  await saveSettingsNow();
  setStatus(t().applied(res.variant, res.appliedSlot, res.totalSlots), false);
}

async function ingestImageFile(file, slotKey) {
  if (!file) return;
  if (file.size > MAX_UPLOAD_BYTES || !isAllowedImageMime(file.type)) {
    setStatus(t().fileErr, true);
    return;
  }
  let dataUrl;
  try {
    dataUrl = await fileToCompactDataUrl(file);
  } catch (err) {
    setStatus(err && err.message === "TOO_LARGE_AFTER_COMPRESS" ? t().tooLargeErr : t().fileErr, true);
    return;
  }

  if (slotKey === "A") state.thumbA = dataUrl;
  else state.thumbB = dataUrl;
  state.variant = slotKey;
  syncThumbPreviews();
  syncVariantButtons();
  await Promise.all([saveImagesNow(), saveSettingsNow()]);
  setStatus(t().loadedImg(slotKey), false);

  if (!IS_POPOUT) {
    const tab = await getActiveTab();
    if (tab && isSupportedYouTubeUrl(tab.url || "")) {
      await applyLivePreview();
    }
  }
}

// File input click handlers
els.pickA.addEventListener("click", () => els.fileA.click());
els.pickB.addEventListener("click", () => els.fileB.click());
els.fileA.addEventListener("change", () => {
  const f = els.fileA.files && els.fileA.files[0];
  els.fileA.value = "";
  ingestImageFile(f, "A");
});
els.fileB.addEventListener("change", () => {
  const f = els.fileB.files && els.fileB.files[0];
  els.fileB.value = "";
  ingestImageFile(f, "B");
});

// Drag & Drop directly onto A/B slots (zero popup focus loss on macOS/Linux!)
[
  { el: els.dropA, slot: "A" },
  { el: els.dropB, slot: "B" },
].forEach(({ el, slot }) => {
  if (!el) return;
  el.addEventListener("dragover", (e) => {
    e.preventDefault();
    el.classList.add("is-dragover");
  });
  el.addEventListener("dragleave", () => el.classList.remove("is-dragover"));
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    el.classList.remove("is-dragover");
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) ingestImageFile(f, slot);
  });
});

// Clipboard Paste (Ctrl/Cmd+V) directly into active variant (zero popup focus loss!)
document.addEventListener("paste", (e) => {
  const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
  const imgItem = items.find((it) => it.kind === "file" && isAllowedImageMime(it.type));
  if (!imgItem) return;
  const f = imgItem.getAsFile();
  if (!f) return;
  e.preventDefault();
  const targetSlot = state.variant === "B" || (state.thumbA && !state.thumbB) ? "B" : "A";
  ingestImageFile(f, targetSlot);
});

// Persistent Pop-out File Picker Window (for macOS/Linux OS dialog fallback)
if (els.popoutBtn) {
  if (IS_POPOUT) {
    els.popoutBtn.hidden = true;
  } else {
    els.popoutBtn.addEventListener("click", () => {
      const url = chrome.runtime.getURL("src/popup.html?picker=1");
      if (chrome.windows && chrome.windows.create) {
        chrome.windows.create({ url, type: "popup", width: 404, height: 670 });
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    });
  }
}

els.langSelect.addEventListener("change", () => {
  state.lang = els.langSelect.value;
  applyTranslations();
  scheduleSaveSettings();
});

els.variantBtns.forEach((btn) => {
  btn.addEventListener("click", async () => {
    const nextVariant = btn.getAttribute("data-variant") === "B" ? "B" : "A";
    if (nextVariant === "B" && !state.thumbB) {
      setStatus(t().needB, true);
      return;
    }
    state.variant = nextVariant;
    syncVariantButtons();
    await saveSettingsNow();
    if (!IS_POPOUT && (state.thumbA || state.thumbB)) {
      await applyLivePreview();
    }
  });
});

els.titleInput.addEventListener("input", () => {
  state.title = els.titleInput.value;
  updateTitleMeter();
  scheduleSaveSettings();
});
els.channelInput.addEventListener("input", () => {
  state.channel = els.channelInput.value;
  scheduleSaveSettings();
});
els.durationInput.addEventListener("input", () => {
  state.duration = els.durationInput.value;
  scheduleSaveSettings();
});
els.metaInput.addEventListener("input", () => {
  state.meta = els.metaInput.value;
  scheduleSaveSettings();
});
els.slotInput.addEventListener("input", () => {
  state.slot = clampSlotIndex(els.slotInput.value, 24);
  scheduleSaveSettings();
});
els.dangerCheck.addEventListener("change", async () => {
  state.showDangerBox = els.dangerCheck.checked;
  await saveSettingsNow();
  if (!IS_POPOUT && (state.thumbA || state.thumbB)) {
    await applyLivePreview();
  }
});

els.shuffleBtn.addEventListener("click", async () => {
  state.slot = pickNextRandomSlot(state.slot, state.totalSlots);
  els.slotInput.value = String(state.slot);
  await saveSettingsNow();
  if (!IS_POPOUT && (state.thumbA || state.thumbB)) {
    await applyLivePreview();
  }
});

els.applyBtn.addEventListener("click", () => applyLivePreview());
els.restoreBtn.addEventListener("click", async () => {
  const res = await runOnYouTube("restore");
  if (res && res.ok) setStatus(t().restored, false);
});

(async function init() {
  await loadState();
  applyTranslations();
  syncAllUiFromState();
  if (IS_POPOUT) {
    els.pickerBanner.hidden = false;
    els.notYtBanner.hidden = true;
    els.applyBtn.hidden = true;
    els.restoreBtn.hidden = true;
  } else {
    const tab = await getActiveTab();
    els.notYtBanner.hidden = Boolean(tab && isSupportedYouTubeUrl(tab.url || ""));
  }
  setStatus(t().ready, false);
})();
