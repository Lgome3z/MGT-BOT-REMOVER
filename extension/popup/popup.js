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

  for (const key of ["enabled", "hideFlagged", "profileLookups"]) {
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

setUpSettings();
refreshStats();
// Keep the counts fresh while the popup is open (comments load as you scroll).
setInterval(refreshStats, 1500);
