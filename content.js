// Content Script for Microsoft Teams Web
// Injects WhatsApp-style Sticker Picker, inserts stickers into Teams compose box,
// and auto-plays sounds when matching stickers appear in chat.

(() => {
  if (window.__tssInitialized) return;
  window.__tssInitialized = true;

  const BUILTIN_STICKERS = [
    createBuiltin("stk_lol", "LOL", "Reactions", ["laugh", "funny", "lol"], "😂", "#FACC15", "rimshot"),
    createBuiltin("stk_fire", "On Fire", "Reactions", ["fire", "lit", "awesome"], "🔥", "#FB923C", "airhorn"),
    createBuiltin("stk_sad", "Sadge", "Reactions", ["sad", "cry", "fail"], "😢", "#60A5FA", "sad"),
    createBuiltin("stk_clap", "GG Clap", "Office", ["clap", "gg", "bravo"], "👏", "#4ADE80", "applause"),
    createBuiltin("stk_wow", "Mind Blown", "Reactions", ["wow", "omg", "shock"], "🤯", "#C084FC", "wow"),
    createBuiltin("stk_coffee", "Need Coffee", "Office", ["coffee", "morning", "tired"], "☕", "#A78BFA", "ding"),
    createBuiltin("stk_ship", "Ship It!", "Office", ["ship", "deploy", "rocket"], "🚀", "#38BDF8", "pop"),
    createBuiltin("stk_rip", "RIP", "Memes", ["rip", "dead", "oof"], "💀", "#94A3B8", "sad"),
    createBuiltin("stk_100", "100%", "Reactions", ["100", "agree", "yes"], "💯", "#F87171", "ding")
  ];

  function createBuiltin(id, name, pack, tags, emoji, bg, soundPreset) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" rx="48" fill="${bg}" fill-opacity="0.22"/>
      <text x="128" y="138" font-size="112" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
      <text x="128" y="224" font-family="Segoe UI, sans-serif" font-weight="800" font-size="28" fill="#ffffff" stroke="#111111" stroke-width="4" paint-order="stroke" text-anchor="middle">${name}</text>
    </svg>`;
    return {
      id,
      name,
      pack,
      tags,
      imageDataUrl: "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg))),
      soundPreset,
      customSoundDataUrl: null,
      favorite: false
    };
  }

  let state = {
    stickers: [...BUILTIN_STICKERS],
    recentIds: [],
    favoriteIds: [],
    activeTab: "All",
    search: "",
    muted: false,
    volume: 0.85
  };

  async function loadState() {
    const data = await chrome.storage.local.get([
      "customStickers",
      "recentIds",
      "favoriteIds",
      "muted",
      "volume"
    ]);
    const custom = Array.isArray(data.customStickers) ? data.customStickers : [];
    state.stickers = [...custom, ...BUILTIN_STICKERS];
    state.recentIds = Array.isArray(data.recentIds) ? data.recentIds : [];
    state.favoriteIds = Array.isArray(data.favoriteIds) ? data.favoriteIds : [];
    state.muted = Boolean(data.muted);
    state.volume = typeof data.volume === "number" ? data.volume : 0.85;
  }

  function buildUI() {
    const btn = document.createElement("button");
    btn.id = "tss-floating-btn";
    btn.title = "Teams Sound Stickers";
    btn.textContent = "🎭";

    const drawer = document.createElement("div");
    drawer.id = "tss-drawer";
    drawer.innerHTML = `
      <div class="tss-header">
        <div class="tss-title">🎭 Sound Stickers</div>
        <div class="tss-controls">
          <button class="tss-icon-btn" id="tss-mute-btn" title="Toggle Sound">🔊</button>
          <button class="tss-icon-btn" id="tss-close-btn" title="Close">✕</button>
        </div>
      </div>
      <div class="tss-search-wrap">
        <input type="text" class="tss-search" id="tss-search-input" placeholder="Search stickers..." />
      </div>
      <div class="tss-tabs" id="tss-tabs"></div>
      <div class="tss-grid" id="tss-grid"></div>
      <div class="tss-footer">
        <span>Click sticker to send + play sound</span>
        <span>Right-click any web image to add</span>
      </div>
    `;

    document.body.appendChild(btn);
    document.body.appendChild(drawer);

    btn.addEventListener("click", async () => {
      await loadState();
      renderTabs();
      renderGrid();
      updateMuteIcon();
      drawer.classList.toggle("tss-open");
    });

    drawer.querySelector("#tss-close-btn").addEventListener("click", () => {
      drawer.classList.remove("tss-open");
    });

    drawer.querySelector("#tss-mute-btn").addEventListener("click", async () => {
      state.muted = !state.muted;
      await chrome.storage.local.set({ muted: state.muted });
      updateMuteIcon();
    });

    drawer.querySelector("#tss-search-input").addEventListener("input", (e) => {
      state.search = e.target.value.trim().toLowerCase();
      renderGrid();
    });
  }

  function updateMuteIcon() {
    const muteBtn = document.getElementById("tss-mute-btn");
    if (muteBtn) {
      muteBtn.textContent = state.muted ? "🔇" : "🔊";
    }
  }

  function renderTabs() {
    const tabsEl = document.getElementById("tss-tabs");
    if (!tabsEl) return;
    const packs = Array.from(new Set(state.stickers.map((s) => s.pack || "Other")));
    const tabList = ["All", "Recent", "Favorites", ...packs];

    tabsEl.innerHTML = "";
    tabList.forEach((tab) => {
      const b = document.createElement("button");
      b.className = "tss-tab" + (state.activeTab === tab ? " tss-active" : "");
      b.textContent = tab;
      b.addEventListener("click", () => {
        state.activeTab = tab;
        renderTabs();
        renderGrid();
      });
      tabsEl.appendChild(b);
    });
  }

  function renderGrid() {
    const gridEl = document.getElementById("tss-grid");
    if (!gridEl) return;

    let filtered = state.stickers.filter((s) => {
      if (state.activeTab === "Recent") {
        return state.recentIds.includes(s.id);
      }
      if (state.activeTab === "Favorites") {
        return state.favoriteIds.includes(s.id);
      }
      if (state.activeTab !== "All") {
        return (s.pack || "Other") === state.activeTab;
      }
      return true;
    });

    if (state.search) {
      filtered = filtered.filter((s) => {
        const hay = [s.name, s.pack, ...(s.tags || [])].join(" ").toLowerCase();
        return hay.includes(state.search);
      });
    }

    gridEl.innerHTML = "";
    if (filtered.length === 0) {
      gridEl.innerHTML = `<div class="tss-empty">No stickers found.<br/>Open the extension popup to import from WhatsApp, URLs, or files!</div>`;
      return;
    }

    filtered.forEach((sticker) => {
      const card = document.createElement("div");
      card.className = "tss-sticker-card";
      card.title = `${sticker.name} (${sticker.soundPreset || "custom"})`;

      const img = document.createElement("img");
      img.src = sticker.imageDataUrl;
      img.alt = sticker.name;

      const isFav = state.favoriteIds.includes(sticker.id);
      const favBtn = document.createElement("button");
      favBtn.className = "tss-fav-btn" + (isFav ? " tss-faved" : "");
      favBtn.textContent = isFav ? "★" : "☆";
      favBtn.title = "Favorite";
      favBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (state.favoriteIds.includes(sticker.id)) {
          state.favoriteIds = state.favoriteIds.filter((id) => id !== sticker.id);
        } else {
          state.favoriteIds.unshift(sticker.id);
        }
        await chrome.storage.local.set({ favoriteIds: state.favoriteIds });
        renderGrid();
      });

      const badge = document.createElement("span");
      badge.className = "tss-sticker-badge";
      badge.textContent = sticker.soundPreset !== "none" || sticker.customSoundDataUrl ? "🔊" : "";

      card.appendChild(img);
      card.appendChild(favBtn);
      card.appendChild(badge);

      card.addEventListener("click", () => handleSendSticker(sticker));
      gridEl.appendChild(card);
    });
  }

  async function handleSendSticker(sticker) {
    // 1. Play sound locally
    if (!state.muted) {
      window.TeamsStickerSoundEngine.playStickerSound(sticker, state.volume);
    }

    // 2. Track recent
    state.recentIds = [sticker.id, ...state.recentIds.filter((id) => id !== sticker.id)].slice(0, 24);
    await chrome.storage.local.set({ recentIds: state.recentIds });

    // 3. Insert into Teams compose box
    await insertImageIntoTeamsCompose(sticker);
  }

  async function insertImageIntoTeamsCompose(sticker) {
    const composeBox =
      document.querySelector('[data-tid="ckeditor"] [contenteditable="true"]') ||
      document.querySelector('[role="textbox"][contenteditable="true"]') ||
      document.querySelector('[contenteditable="true"]');

    if (!composeBox) {
      alert("Click inside a Teams chat message box first, then click a sticker!");
      return;
    }

    composeBox.focus();

    try {
      const pngBlob = await convertToPngBlob(sticker.imageDataUrl);
      const file = new File([pngBlob], `tss_${sticker.id}.png`, { type: "image/png" });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);

      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dataTransfer
      });
      composeBox.dispatchEvent(pasteEvent);

      // Also copy to clipboard as fallback
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
      }
    } catch (err) {
      console.error("Failed to insert sticker into Teams:", err);
    }
  }

  function convertToPngBlob(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 256;
        canvas.height = img.naturalHeight || 256;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Canvas toBlob failed"));
        }, "image/png");
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  // Watch incoming Teams chat messages and auto-play sound when a known sticker arrives
  const seenImages = new WeakSet();
  let observerReady = false;

  function startIncomingStickerObserver() {
    // Mark existing images as seen so old chat history doesn't play sounds on load
    document.querySelectorAll("img").forEach((img) => seenImages.add(img));
    observerReady = true;

    const observer = new MutationObserver((mutations) => {
      if (!observerReady || state.muted) return;
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          const imgs = node.tagName === "IMG" ? [node] : Array.from(node.querySelectorAll?.("img") || []);
          for (const img of imgs) {
            if (seenImages.has(img)) continue;
            seenImages.add(img);
            checkAndPlayIncomingSticker(img);
          }
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function checkAndPlayIncomingSticker(img) {
    const src = img.src || "";
    const alt = img.alt || "";
    // Ignore tiny UI icons/avatars
    if (img.width > 0 && img.width < 40) return;

    const matched = state.stickers.find(
      (s) => src.includes(`tss_${s.id}`) || alt.includes(`tss_${s.id}`) || (s.name && alt === s.name)
    );
    if (matched) {
      window.TeamsStickerSoundEngine.playStickerSound(matched, state.volume);
    }
  }

  // Listen for storage updates (e.g. user added a sticker in popup or via context menu)
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.customStickers) {
      loadState().then(() => {
        renderTabs();
        renderGrid();
      });
    }
  });

  // Initialize
  loadState().then(() => {
    buildUI();
    setTimeout(startIncomingStickerObserver, 2000);
  });
})();
