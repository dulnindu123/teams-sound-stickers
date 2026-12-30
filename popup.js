// Popup script for managing & importing unlimited stickers + sounds

const nameInput = document.getElementById("stk-name");
const packInput = document.getElementById("stk-pack");
const urlInput = document.getElementById("stk-url");
const fileInput = document.getElementById("stk-file");
const soundSelect = document.getElementById("stk-sound");
const soundFileInput = document.getElementById("stk-sound-file");
const pasteBtn = document.getElementById("paste-btn");
const testSoundBtn = document.getElementById("test-sound-btn");
const addBtn = document.getElementById("add-btn");
const statusEl = document.getElementById("status");
const listEl = document.getElementById("custom-list");
const countEl = document.getElementById("count");

let pastedImageDataUrl = null;

// Populate sound presets
window.TeamsStickerSoundEngine.PRESETS.forEach((p) => {
  const opt = document.createElement("option");
  opt.value = p.id;
  opt.textContent = p.label;
  soundSelect.appendChild(opt);
});

testSoundBtn.addEventListener("click", () => {
  window.TeamsStickerSoundEngine.playPreset(soundSelect.value, 0.85);
});

pasteBtn.addEventListener("click", async () => {
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const imgType = item.types.find((t) => t.startsWith("image/"));
      if (imgType) {
        const blob = await item.getType(imgType);
        pastedImageDataUrl = await readFileAsDataUrl(blob);
        setStatus("Sticker pasted from clipboard! Click + Add Sticker.");
        return;
      }
    }
    setStatus("No image found in clipboard. Copy a sticker first.", true);
  } catch (err) {
    setStatus("Clipboard read failed—try Ctrl+V inside this popup.", true);
  }
});

// Support Ctrl+V image paste directly in popup
document.addEventListener("paste", (e) => {
  const items = e.clipboardData?.items || [];
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const file = item.getAsFile();
      readFileAsDataUrl(file).then((dataUrl) => {
        pastedImageDataUrl = dataUrl;
        setStatus("Image pasted from clipboard! Click + Add Sticker.");
      });
      break;
    }
  }
});

addBtn.addEventListener("click", async () => {
  setStatus("Adding sticker...");
  try {
    let imageDataUrl = pastedImageDataUrl;

    if (!imageDataUrl && fileInput.files[0]) {
      imageDataUrl = await readFileAsDataUrl(fileInput.files[0]);
    } else if (!imageDataUrl && urlInput.value.trim()) {
      const res = await chrome.runtime.sendMessage({
        type: "FETCH_URL_AS_DATA_URL",
        url: urlInput.value.trim()
      });
      if (!res?.ok) throw new Error(res?.error || "Failed to fetch URL");
      imageDataUrl = res.dataUrl;
    }

    if (!imageDataUrl) {
      throw new Error("Please provide an image URL, upload a file, or Ctrl+V paste an image.");
    }

    let customSoundDataUrl = null;
    if (soundFileInput.files[0]) {
      customSoundDataUrl = await readFileAsDataUrl(soundFileInput.files[0]);
    }

    const sticker = {
      id: "stk_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      name: nameInput.value.trim() || "Custom Sticker",
      pack: packInput.value.trim() || "Custom",
      tags: [nameInput.value.trim().toLowerCase(), packInput.value.trim().toLowerCase()],
      imageDataUrl,
      soundPreset: soundSelect.value,
      customSoundDataUrl,
      createdAt: Date.now()
    };

    const { customStickers = [] } = await chrome.storage.local.get("customStickers");
    customStickers.unshift(sticker);
    await chrome.storage.local.set({ customStickers });

    // Reset inputs
    nameInput.value = "";
    urlInput.value = "";
    fileInput.value = "";
    soundFileInput.value = "";
    pastedImageDataUrl = null;

    setStatus("Sticker added! Open Teams and click 🎭.");
    await renderList();
  } catch (err) {
    setStatus(err.message, true);
  }
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function setStatus(msg, isError = false) {
  statusEl.style.color = isError ? "#f87171" : "#4ade80";
  statusEl.textContent = msg;
}

async function renderList() {
  const { customStickers = [] } = await chrome.storage.local.get("customStickers");
  countEl.textContent = customStickers.length;
  listEl.innerHTML = "";

  customStickers.forEach((stk) => {
    const item = document.createElement("div");
    item.className = "item";

    const left = document.createElement("div");
    left.className = "item-left";

    const img = document.createElement("img");
    img.src = stk.imageDataUrl;

    const name = document.createElement("span");
    name.className = "item-name";
    name.textContent = `${stk.name} (${stk.pack})`;

    left.appendChild(img);
    left.appendChild(name);

    const del = document.createElement("button");
    del.className = "del-btn";
    del.textContent = "Delete";
    del.addEventListener("click", async () => {
      const updated = customStickers.filter((s) => s.id !== stk.id);
      await chrome.storage.local.set({ customStickers: updated });
      await renderList();
    });

    item.appendChild(left);
    item.appendChild(del);
    listEl.appendChild(item);
  });
}

renderList();
