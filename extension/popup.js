const api = globalThis.browser ?? globalThis.chrome;
const box = document.getElementById('enabled');

api.storage.local.get({ enabled: true }).then(({ enabled }) => {
  box.checked = enabled;
});

box.addEventListener('change', () => {
  api.storage.local.set({ enabled: box.checked });
});
