/**
 * SpecFrame — YouTube Live Thumbnail A/B Injector (Manifest V3, On-Demand via activeTab + scripting).
 * Supports 2025-2026 Lit `yt-lockup-view-model` AND legacy Polymer cards.
 * Strictly zero network requests, DOM textContent only, non-destructive subtree restore, yt-navigate-start cleanup.
 */

(() => {
  const GLOBAL_KEY = "__SPECFRAME_YT_LIVE_PREVIEW__";
  const MAX_DATAURL_CHARS = 900_000;

  const CARD_SELECTORS = [
    "ytd-rich-item-renderer",
    "ytd-video-renderer",
    "ytd-compact-video-renderer",
    "ytd-grid-video-renderer",
    "yt-lockup-view-model",
  ].join(",");

  const PARENT_CARD_WRAPPERS = [
    "ytd-rich-item-renderer",
    "ytd-video-renderer",
    "ytd-compact-video-renderer",
    "ytd-grid-video-renderer",
  ].join(",");

  const SKIP_ANCESTORS = [
    "ytd-ad-slot-renderer",
    "ad-slot-renderer",
    "ytd-in-feed-ad-layout-renderer",
    "ytd-display-ad-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "ytd-reel-shelf-renderer",
    "ytd-rich-shelf-renderer[is-shorts]",
    "ytm-shorts-lockup-view-model",
    "ytm-shorts-lockup-view-model-v2",
  ].join(",");

  function findThumbnailImg(card) {
    return (
      card.querySelector("a.ytLockupViewModelContentImage img.ytCoreImageHost") ||
      card.querySelector("a.yt-lockup-view-model__content-image img.yt-core-image") ||
      card.querySelector("ytd-thumbnail img.yt-core-image") ||
      card.querySelector("yt-thumbnail-view-model img") ||
      card.querySelector("a#thumbnail img") ||
      card.querySelector("img.ytCoreImageHost") ||
      card.querySelector("img.yt-core-image")
    );
  }

  function isVisibleCard(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest(SKIP_ANCESTORS)) return false;
    if (el.tagName.toLowerCase() === "yt-lockup-view-model" && el.parentElement?.closest(PARENT_CARD_WRAPPERS)) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 65) return false;
    const img = findThumbnailImg(el);
    if (!img) return false;
    const ir = img.getBoundingClientRect();
    if (ir.width < 100 || ir.height < 55) return false;
    const aspect = ir.width / ir.height;
    return aspect > 1.25 && aspect < 2.2;
  }

  function findThumbContainer(card, img) {
    return (
      img?.closest("yt-thumbnail-view-model") ||
      img?.closest("a.ytLockupViewModelContentImage") ||
      img?.closest("a.yt-lockup-view-model__content-image") ||
      img?.closest("ytd-thumbnail") ||
      img?.closest("a#thumbnail") ||
      img?.parentElement ||
      card
    );
  }

  function findTitleEl(card) {
    return (
      card.querySelector("a#video-title-link yt-formatted-string#video-title") ||
      card.querySelector("a#video-title yt-formatted-string") ||
      card.querySelector("a#video-title") ||
      card.querySelector("span#video-title") ||
      card.querySelector("a.ytLockupMetadataViewModelTitle span") ||
      card.querySelector("a.ytLockupMetadataViewModelTitle") ||
      card.querySelector(".yt-lockup-metadata-view-model-wiz__title span") ||
      card.querySelector(".yt-lockup-metadata-view-model__title span") ||
      card.querySelector("h3 a span") ||
      card.querySelector("h3 a")
    );
  }

  const METADATA_ROW_SELECTOR = [
    ".ytContentMetadataViewModelMetadataRow",
    ".yt-content-metadata-view-model-wiz__metadata-row",
    ".yt-content-metadata-view-model__metadata-row",
  ].join(", ");

  function findChannelEl(card) {
    const legacyCandidates = card.querySelectorAll(
      "ytd-channel-name.long-byline yt-formatted-string#text a, ytd-channel-name.long-byline yt-formatted-string#text, ytd-channel-name yt-formatted-string#text a, ytd-channel-name yt-formatted-string#text"
    );
    for (const el of legacyCandidates) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
    if (legacyCandidates.length > 0) return legacyCandidates[0];

    const rows = card.querySelectorAll(METADATA_ROW_SELECTOR);
    if (rows.length >= 2) {
      return rows[0].querySelector(".ytContentMetadataViewModelMetadataText, span") || rows[0];
    }
    if (rows.length === 1) {
      const row = rows[0];
      // On channel /videos grid, the single row starts with a play/views icon and shows views + time (no channel name).
      if (row.querySelector(".ytContentMetadataViewModelLeadingIcon")) {
        return null;
      }
      return row.querySelector(".ytContentMetadataViewModelMetadataText, span");
    }
    return null;
  }

  function findMetaEl(card) {
    const rows = card.querySelectorAll(METADATA_ROW_SELECTOR);
    if (rows.length >= 2) {
      return rows[1];
    }
    if (rows.length === 1) {
      const row = rows[0];
      if (row.querySelector(".ytContentMetadataViewModelLeadingIcon")) {
        return row;
      }
      // Single-row search lockup: channel · views · date — replace trailing text spans if present
      const parts = row.querySelectorAll(".ytContentMetadataViewModelMetadataText");
      if (parts.length >= 2) {
        return parts[parts.length - 1];
      }
    }
    return card.querySelector("#metadata-line");
  }

  function findDurationEl(card) {
    return (
      card.querySelector(".ytThumbnailBottomOverlayViewModelBadge .ytBadgeShapeText") ||
      card.querySelector("badge-shape.ytBadgeShapeThumbnailDefault .ytBadgeShapeText") ||
      card.querySelector("badge-shape.ytBadgeShapeThumbnailLive .ytBadgeShapeText") ||
      card.querySelector("yt-thumbnail-badge-view-model .ytBadgeShapeText") ||
      card.querySelector("ytd-thumbnail-overlay-time-status-renderer .ytBadgeShapeText") ||
      card.querySelector("ytd-thumbnail-overlay-time-status-renderer #text") ||
      card.querySelector("badge-shape .badge-shape-wiz__text") ||
      card.querySelector(".yt-badge-shape__text") ||
      card.querySelector("yt-thumbnail-badge-view-model .badge-shape-wiz__text")
    );
  }

  function collectCandidateCards() {
    const raw = Array.from(document.querySelectorAll(CARD_SELECTORS));
    return raw.filter(isVisibleCard);
  }

  /**
   * Non-destructively replace display text on an element that may contain child spans/components.
   */
  function applySafeTextReplacement(el, newText) {
    if (!el || !newText) return null;
    if (el.childElementCount > 0) {
      const hiddenChildren = [];
      for (const child of Array.from(el.children)) {
        hiddenChildren.push({ node: child, origDisplay: child.style.display });
        child.style.display = "none";
      }
      const span = document.createElement("span");
      span.setAttribute("data-specframe-overlay", "meta-text");
      span.textContent = newText;
      el.appendChild(span);
      return { mode: "subtree", el, hiddenChildren, injectedNode: span };
    }
    const origText = el.textContent;
    el.textContent = newText;
    return { mode: "text", el, origText };
  }

  function restoreSafeTextReplacement(rec) {
    if (!rec || !rec.el || !rec.el.isConnected) return;
    if (rec.mode === "subtree") {
      if (rec.injectedNode && rec.injectedNode.isConnected) {
        rec.injectedNode.remove();
      }
      for (const item of rec.hiddenChildren) {
        if (item.node && item.node.isConnected) {
          item.node.style.display = item.origDisplay;
        }
      }
    } else if (rec.mode === "text") {
      rec.el.textContent = rec.origText;
    }
  }

  function createEngine() {
    let activeBackup = null;

    function removeOverlays(scope) {
      if (!scope) return;
      scope.querySelectorAll("[data-specframe-overlay]").forEach((node) => node.remove());
    }

    function restore() {
      if (!activeBackup) return { ok: true, restored: false };
      const b = activeBackup;
      try {
        if (b.img && b.img.isConnected) {
          if (b.origSrcAttr !== null) b.img.setAttribute("src", b.origSrcAttr);
          else b.img.removeAttribute("src");
          if (b.origSrcset !== null) b.img.setAttribute("srcset", b.origSrcset);
          else b.img.removeAttribute("srcset");
          b.img.style.objectFit = b.origObjectFit;
          b.img.style.visibility = b.origVisibility;
        }
        if (b.thumbContainer) {
          removeOverlays(b.thumbContainer);
          if (b.origContainerPos !== null) {
            b.thumbContainer.style.position = b.origContainerPos;
          }
        }
        restoreSafeTextReplacement(b.titleRec);
        restoreSafeTextReplacement(b.channelRec);
        restoreSafeTextReplacement(b.metaRec);
        if (b.durRec) {
          restoreSafeTextReplacement(b.durRec);
          if (b.durEl && b.durEl.isConnected) {
            b.durEl.style.backgroundColor = b.origDurBg;
            b.durEl.style.color = b.origDurColor;
          }
        }
        if (b.card && b.card.isConnected) {
          b.card.style.outline = b.origCardOutline;
          b.card.style.outlineOffset = b.origCardOutlineOffset;
          b.card.removeAttribute("data-specframe-active");
        }
      } finally {
        activeBackup = null;
      }
      return { ok: true, restored: true };
    }

    function applyPreview(payload) {
      const safe = payload && typeof payload === "object" ? payload : {};
      let resolvedVariant = safe.variant === "B" ? "B" : "A";
      let imgUrl = resolvedVariant === "B" ? safe.thumbB : safe.thumbA;
      if (!imgUrl) {
        if (safe.thumbA) {
          imgUrl = safe.thumbA;
          resolvedVariant = "A";
        } else if (safe.thumbB) {
          imgUrl = safe.thumbB;
          resolvedVariant = "B";
        }
      }
      if (
        typeof imgUrl !== "string" ||
        imgUrl.length > MAX_DATAURL_CHARS ||
        !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(imgUrl)
      ) {
        return { ok: false, error: "NO_IMAGE", totalSlots: collectCandidateCards().length };
      }

      restore();

      const cards = collectCandidateCards();
      if (!cards.length) {
        return { ok: false, error: "NO_CARDS_FOUND", totalSlots: 0 };
      }

      const slotIdx = Math.max(0, Math.min(cards.length - 1, (Math.floor(Number(safe.slot)) || 1) - 1));
      const card = cards[slotIdx];
      const img = findThumbnailImg(card);
      if (!img) {
        return { ok: false, error: "NO_THUMBNAIL_IMG", totalSlots: cards.length };
      }

      const thumbContainer = findThumbContainer(card, img);
      const titleEl = findTitleEl(card);
      const channelEl = findChannelEl(card);
      const metaEl = findMetaEl(card);
      const durEl = findDurationEl(card);

      const backup = {
        card,
        img,
        thumbContainer,
        origSrcAttr: img.getAttribute("src"),
        origSrcset: img.getAttribute("srcset"),
        origObjectFit: img.style.objectFit,
        origVisibility: img.style.visibility,
        origContainerPos: thumbContainer ? thumbContainer.style.position : null,
        titleRec: null,
        channelRec: null,
        metaRec: null,
        durRec: null,
        durEl,
        origDurBg: durEl ? durEl.style.backgroundColor : "",
        origDurColor: durEl ? durEl.style.color : "",
        origCardOutline: card.style.outline,
        origCardOutlineOffset: card.style.outlineOffset,
      };

      // 1. Replace Thumbnail
      img.removeAttribute("srcset");
      img.setAttribute("src", imgUrl);
      img.style.objectFit = "cover";
      img.style.visibility = "visible";

      // 2. Replace Text Metadata non-destructively (preserving child subtrees on restore)
      if (titleEl && safe.title) {
        backup.titleRec = applySafeTextReplacement(titleEl, String(safe.title).slice(0, 140));
      }
      if (channelEl && safe.channel) {
        backup.channelRec = applySafeTextReplacement(channelEl, String(safe.channel).slice(0, 60));
      }
      if (metaEl && safe.meta) {
        backup.metaRec = applySafeTextReplacement(metaEl, String(safe.meta).slice(0, 60));
      }
      if (durEl && safe.duration) {
        backup.durRec = applySafeTextReplacement(durEl, String(safe.duration).slice(0, 12));
        if (safe.isLive) {
          durEl.style.backgroundColor = "#b91c1c";
          durEl.style.color = "#ffffff";
        }
      }

      activeBackup = backup;

      // 3. Inject WCAG-AA Variant pill + optional 16%x14% bottom-right duration danger box
      if (thumbContainer) {
        const computed = window.getComputedStyle(thumbContainer);
        if (computed.position === "static") {
          thumbContainer.style.position = "relative";
        }
        removeOverlays(thumbContainer);

        const pill = document.createElement("div");
        pill.setAttribute("data-specframe-overlay", "pill");
        pill.textContent = `SpecFrame · Variant ${resolvedVariant}`;
        Object.assign(pill.style, {
          position: "absolute",
          top: "8px",
          left: "8px",
          zIndex: "2147483000",
          padding: "3px 8px",
          borderRadius: "6px",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: "11px",
          fontWeight: "700",
          letterSpacing: "0.02em",
          color: "#ffffff",
          background: resolvedVariant === "B" ? "#0f766e" : "#c2410c",
          boxShadow: "0 2px 6px rgba(0,0,0,0.45)",
          pointerEvents: "none",
        });
        thumbContainer.appendChild(pill);

        if (safe.showDangerBox) {
          const danger = document.createElement("div");
          danger.setAttribute("data-specframe-overlay", "danger");
          Object.assign(danger.style, {
            position: "absolute",
            right: "2%",
            bottom: "3%",
            width: "16%",
            height: "14%",
            zIndex: "2147482999",
            background: "rgba(194, 65, 12, 0.36)",
            border: "2px dashed #fb923c",
            borderRadius: "4px",
            boxSizing: "border-box",
            pointerEvents: "none",
          });
          thumbContainer.appendChild(danger);
        }
      }

      card.style.outline = resolvedVariant === "B" ? "2px solid #14b8a6" : "2px solid #f97316";
      card.style.outlineOffset = "4px";
      card.setAttribute("data-specframe-active", "1");
      card.scrollIntoView({ behavior: "smooth", block: "nearest" });

      return {
        ok: true,
        appliedSlot: slotIdx + 1,
        totalSlots: cards.length,
        variant: resolvedVariant,
      };
    }

    function getStatus() {
      return {
        ok: true,
        active: Boolean(activeBackup),
        totalSlots: collectCandidateCards().length,
      };
    }

    // Restore BEFORE YouTube recycles cards during SPA navigation
    document.addEventListener("yt-navigate-start", () => {
      restore();
    });
    // Sweep any orphaned overlay elements after SPA finishes
    document.addEventListener("yt-navigate-finish", () => {
      if (activeBackup) {
        activeBackup = null;
      }
      removeOverlays(document);
    });

    return { applyPreview, restore, getStatus };
  }

  if (!window[GLOBAL_KEY]) {
    window[GLOBAL_KEY] = createEngine();
  }
})();
