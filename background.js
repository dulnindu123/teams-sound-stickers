// Background Service Worker for Teams Sound Stickers
// Handles context-menu imports from WhatsApp Web / any website, and CORS-free URL fetching.

const CONTEXT_MENU_ID = "save-as-teams-sticker";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: CONTEXT_MENU_ID,
    title: "Save as Teams Sound Sticker",
    contexts: ["image"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === CONTEXT_MENU_ID && info.srcUrl) {
    try {
      const dataUrl = await fetchAsDataUrl(info.srcUrl);
      const sticker = {
        id: "stk_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        name: guessNameFromUrl(info.srcUrl),
        pack: "Imported",
        tags: ["imported", "web"],
        imageDataUrl: dataUrl,
        soundPreset: "pop",
        customSoundDataUrl: null,
        favorite: false,
        createdAt: Date.now()
      };

      const { customStickers = [] } = await chrome.storage.local.get("customStickers");
      customStickers.unshift(sticker);
      await chrome.storage.local.set({ customStickers });

      // Notify user via badge
      chrome.action.setBadgeText({ text: "+1" });
      chrome.action.setBadgeBackgroundColor({ color: "#6264A7" });
      setTimeout(() => chrome.action.setBadgeText({ text: "" }), 2500);
    } catch (err) {
      console.error("Failed to save sticker from context menu:", err);
    }
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "FETCH_URL_AS_DATA_URL") {
    fetchAsDataUrl(message.url)
      .then((dataUrl) => sendResponse({ ok: true, dataUrl }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true; // keep channel open for async response
  }
});

async function fetchAsDataUrl(url) {
  if (url.startsWith("data:")) return url;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read blob as DataURL"));
    reader.readAsDataURL(blob);
  });
}

function guessNameFromUrl(url) {
  try {
    const pathname = new URL(url).pathname;
    const base = pathname.split("/").pop() || "Sticker";
    return base.replace(/\.[^.]+$/, "").slice(0, 24) || "Sticker";
  } catch {
    return "Web Sticker";
  }
}
