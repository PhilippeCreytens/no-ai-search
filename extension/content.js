// Runs on search results pages.
// 1. Fallback redirect. In Chrome the declarativeNetRequest rules already
//    rewrote the URL before the request was sent, so nothing happens here. In
//    Safari (where the rules are left off) this is what does the work.
// 2. Adds a small "AI hidden · Show" / "AI shown · Hide" button that re-runs
//    the same search with AI answers on or off, for this search only.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const { noAiUrl, toggleFor } = globalThis.NoAI;

  const CSS = `
    .pill {
      position: fixed;
      right: 16px;
      bottom: calc(16px + env(safe-area-inset-bottom, 0px));
      z-index: 2147483647;
      display: flex;
      align-items: center;
      border-radius: 999px;
      background: rgba(32, 33, 36, 0.92);
      color: #fff;
      font: 500 13px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
      overflow: hidden;
    }
    .pill[hidden] { display: none; }
    button {
      all: unset;
      cursor: pointer;
      padding: 9px 12px;
    }
    button:hover { background: rgba(255, 255, 255, 0.12); }
    button:focus-visible { outline: 2px solid #8ab4f8; outline-offset: -2px; }
    .flip b { color: #8ab4f8; font-weight: 600; }
    .close { padding: 9px 10px 9px 4px; opacity: 0.6; }
    .close:hover { opacity: 1; }`;

  api.storage.local.get({ enabled: true }).then(({ enabled }) => {
    if (!enabled) return;

    const next = noAiUrl(location.href);
    if (next) {
      location.replace(next);
      return;
    }

    if (document.body) addButton();
    else document.addEventListener('DOMContentLoaded', addButton, { once: true });
  });

  function el(tag, props) {
    return Object.assign(document.createElement(tag), props);
  }

  function addButton() {
    const host = el('div', { id: 'no-ai-search-toggle' });
    const root = host.attachShadow({ mode: 'closed' });
    const pill = el('div', { className: 'pill' });
    const flip = el('button', { className: 'flip', type: 'button' });
    const close = el('button', { className: 'close', type: 'button', textContent: '✕', title: 'Hide this button' });
    close.setAttribute('aria-label', 'Hide this button');
    pill.append(flip, close);
    root.append(el('style', { textContent: CSS }), pill);

    // Search pages can change their address without reloading, so the button
    // follows the current address rather than the one the page loaded with.
    let shownFor = null;
    const render = () => {
      if (location.href === shownFor) return;
      shownFor = location.href;
      const toggle = toggleFor(location.href);
      pill.hidden = !toggle;
      if (!toggle) return;
      flip.replaceChildren(
        toggle.aiHidden ? 'AI hidden · ' : 'AI shown · ',
        el('b', { textContent: toggle.aiHidden ? 'Show' : 'Hide' }),
      );
      const brave = location.hostname === 'search.brave.com';
      flip.title = toggle.aiHidden
        ? 'Run this search again with AI answers'
        : brave ? 'Run this search again without the AI summary' : 'Run this search again with “-ai”';
    };
    render();
    const timer = setInterval(render, 1000);

    flip.addEventListener('click', () => {
      const toggle = toggleFor(location.href);
      if (toggle) location.assign(toggle.href);
    });
    close.addEventListener('click', () => {
      clearInterval(timer);
      host.remove();
    });

    document.documentElement.appendChild(host);
  }
})();
