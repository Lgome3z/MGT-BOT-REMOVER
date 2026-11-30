// popup.js
// Runs inside the small window that opens when you click the extension icon.
// It reads and saves settings (chrome.storage.sync) and shows counts for
// the Instagram tab that's open right now.

const SENSITIVITY_LEVELS = ["low", "medium", "high"];
const SENSITIVITY_NAMES = { low: "Low", medium: "Medium", high: "High" };

// Save one setting. content.js hears about the change and updates the page.
function save(key, value) {
  chrome.storage.sync.set({ [key]: value });
}

// Put the saved settings into the checkboxes and slider, and save any changes.
async function setUpSettings() {
  const settings = await chrome.storage.sync.get(MGT.DEFAULT_SETTINGS);

  for (const key of ["enabled", "hideFlagged", "profileLookups", "labelMode"]) {
    const checkbox = document.getElementById(key);
    checkbox.checked = settings[key];
    checkbox.addEventListener("change", () => save(key, checkbox.checked));
  }

  const slider = document.getElementById("sensitivity");
  const sliderName = document.getElementById("sensitivity-name");
  slider.value = SENSITIVITY_LEVELS.indexOf(settings.sensitivity);
  sliderName.textContent = SENSITIVITY_NAMES[settings.sensitivity];
  slider.addEventListener("input", () => {
    const level = SENSITIVITY_LEVELS[slider.value];
    sliderName.textContent = SENSITIVITY_NAMES[level];
    save("sensitivity", level);
  });
}

// Ask the content script in the current tab for its counts.
async function refreshStats() {
  const message = document.getElementById("stats-message");
  const numbers = document.getElementById("stats-numbers");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const stats = await chrome.tabs.sendMessage(tab.id, { type: "mgt:getStats" });
    if (!stats || !stats.onPost) throw new Error("not on a post");

    for (const key of ["scanned", "suspicious", "likely", "hidden"]) {
      document.getElementById(`stat-${key}`).textContent = stats[key];
    }
    message.hidden = true;
    numbers.hidden = false;
  } catch (err) {
    // Not an Instagram tab, or not a post page.
    message.hidden = false;
    numbers.hidden = true;
  }
}

// ---------- Labels (Phase 6) ----------

const LABELS_KEY = "mgtLabels"; // same key as content.js

async function getLabels() {
  return (await chrome.storage.local.get(LABELS_KEY))[LABELS_KEY] || {};
}

async function refreshLabelCount() {
  const items = Object.values(await getLabels());
  const bots = items.filter((item) => item.label === "bot").length;
  document.getElementById("label-count").textContent =
    `${items.length} comment${items.length === 1 ? "" : "s"} labeled (${bots} bot, ${items.length - bots} human)`;
}

// Download all labels as a JSON file. Open it with tools/evaluate.js.
async function exportLabels() {
  const items = Object.values(await getLabels());
  const file = {
    exportedAt: new Date().toISOString(),
    extensionVersion: chrome.runtime.getManifest().version,
    items,
  };
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `mgt-labels-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

// Clearing needs two clicks, so labels aren't lost by accident.
function setUpClearButton() {
  const button = document.getElementById("clear-labels");
  let armed = false;
  button.addEventListener("click", async () => {
    if (!armed) {
      armed = true;
      button.textContent = "Click again to clear";
      setTimeout(() => {
        armed = false;
        button.textContent = "Clear labels";
      }, 3000);
      return;
    }
    await chrome.storage.local.remove(LABELS_KEY);
    armed = false;
    button.textContent = "Clear labels";
  });
}

document.getElementById("export-labels").addEventListener("click", exportLabels);
setUpClearButton();
refreshLabelCount();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[LABELS_KEY]) refreshLabelCount();
});

setUpSettings();
refreshStats();
// Keep the counts fresh while the popup is open (comments load as you scroll).
setInterval(refreshStats, 1500);
