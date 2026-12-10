// Runs on the Google sites. On the home page it hides the "AI Mode" button
// next to the search box: the button 1 to 3 levels above the <span> with that
// label (or the span itself when there is no such button), and any link to
// AI Mode (udm=50). The page builds these after loading, so it keeps watching.
// Follows the extension's on/off switch.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const { isGoogleHome, isAiModeLabel, isAiModeLink } = globalThis.NoAI;
  if (!isGoogleHome(location.href)) return;

  const MARK = 'data-no-ai-search-hidden';
  const style = Object.assign(document.createElement('style'), {
    textContent: `[${MARK}] { display: none !important; }`,
  });
  let observer = null;
  let queued = false;

  function hide(el) {
    if (!el.hasAttribute(MARK)) el.setAttribute(MARK, '');
  }

  // The button the label sits in: at most 3 levels above the span, so a
  // label that isn't in a button never takes a larger part of the page with it.
  const BUTTON = 'button, a, [role="button"], [role="link"]';
  function buttonAround(span) {
    let el = span.parentElement;
    for (let level = 1; el && level <= 3; level++, el = el.parentElement) {
      if (el.matches(BUTTON)) return el;
    }
    return null;
  }

  function scan() {
    queued = false;
    for (const span of document.getElementsByTagName('span')) {
      if (isAiModeLabel(span.textContent)) hide(buttonAround(span) ?? span);
    }
    for (const link of document.querySelectorAll('a[href*="udm=50"]')) {
      if (isAiModeLink(link.href)) hide(link);
    }
  }

  function queueScan() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(scan);
  }

  function start() {
    if (observer) return;
    document.documentElement.appendChild(style);
    observer = new MutationObserver(queueScan);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    queueScan();
  }

  function stop() {
    if (!observer) return;
    observer.disconnect();
    observer = null;
    style.remove();
    for (const el of document.querySelectorAll(`[${MARK}]`)) el.removeAttribute(MARK);
  }

  api.storage.local.get({ enabled: true }).then(({ enabled }) => {
    if (enabled) start();
  });
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !('enabled' in changes)) return;
    if (changes.enabled.newValue === false) stop();
    else start();
  });
})();
