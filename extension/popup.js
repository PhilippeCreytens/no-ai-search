const api = globalThis.browser ?? globalThis.chrome;

// Each switch is a storage.local setting with the same name as its checkbox.
// enabled: the search rewrite (and the Google "AI Mode" button).
// hideGemini: the Gemini buttons in Gmail and the other Workspace apps.
const DEFAULTS = { enabled: true, hideGemini: true };

api.storage.local.get(DEFAULTS).then((settings) => {
  for (const [key, value] of Object.entries(settings)) document.getElementById(key).checked = value;
});

for (const key of Object.keys(DEFAULTS)) {
  const box = document.getElementById(key);
  box.addEventListener('change', () => {
    api.storage.local.set({ [key]: box.checked });
  });
}
