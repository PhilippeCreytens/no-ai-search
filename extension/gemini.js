// Runs in Gmail, Docs/Sheets/Slides, Drive, Calendar, Meet, Chat and Keep,
// and hides the Gemini buttons there. Google's class names, ids and jsaction
// codes are obfuscated and change with every release, so this keys only on
// what Google has to keep stable:
//  - the accessible name: a button whose aria-label, tooltip or title mentions
//    "Gemini" ("Try Gemini", "Ask Gemini"). It is a brand name, so it reads
//    the same in every language;
//  - the Gemini spark icon (its SVG path), which also marks Gemini buttons
//    whose label doesn't name it ("Help me write", "Summarize this email").
// A stylesheet hides those buttons the moment they appear, with no flash.
// A scan then also hides the wrapper around each button (glow ring, tooltip,
// layout boxes), up to 3 levels up, as long as it holds nothing else.
// Follows the popup's "Hide Gemini" switch (storage.local.hideGemini, on by
// default), not the search switch.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;

  const CONTROLS = ['button', '[role="button"]', '[role="tab"]', '[role="menuitem"]', '[role="switch"]'];
  const NAMED = CONTROLS.flatMap((c) =>
    ['aria-label', 'data-tooltip', 'title'].map((attr) => `${c}[${attr}*="Gemini" i]`)).join(', ');
  // Start of the spark icon's path. Add another one here if Google draws it
  // differently somewhere.
  const SPARK_PATHS = ['M480-80q-6,0-11-4t-7-10q-17-67-51-126'];
  const SPARK = CONTROLS.flatMap((c) => SPARK_PATHS.map((d) => `${c}:has(path[d^="${d}"])`)).join(', ');

  const MARK = 'data-no-ai-search-hidden';
  // Separate rules: a browser without :has() drops only the spark rule.
  const style = document.createElement('style');
  style.textContent = [NAMED, SPARK, `[${MARK}]`].map((s) => `${s} { display: none !important; }`).join('\n');

  const INTERACTIVE = [
    'button', 'a[href]', 'input', 'textarea', 'select', '[contenteditable]:not([contenteditable="false"])',
    ...['button', 'link', 'tab', 'menuitem', 'switch', 'checkbox', 'textbox', 'combobox', 'searchbox']
      .map((r) => `[role="${r}"]`),
  ].join(', ');

  const geminiControls = () => {
    const found = [...document.querySelectorAll(NAMED)];
    try {
      found.push(...document.querySelectorAll(SPARK));
    } catch {} // no :has() support
    return found;
  };

  // Does el hold nothing but this button: no other control, and no text
  // except the button's own and its tooltip's?
  function holdsOnly(el, control) {
    for (const other of el.querySelectorAll(INTERACTIVE)) {
      if (!control.contains(other) && !other.contains(control)) return false;
    }
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode());) {
      if (!node.data.trim() || control.contains(node)) continue;
      if (!node.parentElement.closest('[role="tooltip"]')) return false;
    }
    return true;
  }

  function scan() {
    timer = null;
    for (const control of geminiControls()) {
      let el = control.parentElement;
      for (let level = 1; level <= 3 && el && el !== document.body; level++, el = el.parentElement) {
        if (!holdsOnly(el, control)) break;
        if (!el.hasAttribute(MARK)) el.setAttribute(MARK, '');
      }
    }
  }

  // Gmail and Docs change their pages all the time, so scans are spaced out.
  // The buttons themselves are already hidden by the stylesheet meanwhile.
  let timer = null;
  const queueScan = () => {
    timer ??= setTimeout(scan, 200);
  };
  let observer = null;

  function start() {
    if (observer) return;
    document.documentElement.appendChild(style);
    observer = new MutationObserver(queueScan);
    observer.observe(document.documentElement, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label', 'data-tooltip', 'title'],
    });
    queueScan();
  }

  function stop() {
    if (!observer) return;
    observer.disconnect();
    observer = null;
    clearTimeout(timer);
    timer = null;
    style.remove();
    for (const el of document.querySelectorAll(`[${MARK}]`)) el.removeAttribute(MARK);
  }

  // Start right away so nothing flashes while the setting loads.
  start();
  api.storage.local.get({ hideGemini: true }).then(({ hideGemini }) => {
    if (!hideGemini) stop();
  });
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !('hideGemini' in changes)) return;
    if (changes.hideGemini.newValue === false) stop();
    else start();
  });
})();
