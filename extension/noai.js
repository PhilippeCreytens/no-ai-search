// Shared logic, used by content.js and the tests. rules.json does the same
// thing for Chrome's network-level redirects; test/test.js checks they agree.
(function (root) {
  // Keep in sync with manifest.json and the requestDomains in rules.json.
  const GOOGLE_HOSTS = [
    'www.google.com', 'www.google.be', 'www.google.nl', 'www.google.fr',
    'www.google.de', 'www.google.lu', 'www.google.co.uk', 'www.google.ie',
    'www.google.es', 'www.google.it', 'www.google.ch', 'www.google.at',
    'www.google.ca', 'www.google.com.au',
  ];

  // Brave Search shows its AI summary unless the URL says summary=0, so on
  // Brave every search gets summary=0 instead of "-ai".
  const BRAVE_HOST = 'search.brave.com';
  const SUMMARY_PARAM = 'summary';

  // Marks "keep AI answers for this one search". The search engines ignore it.
  const KEEP_PARAM = 'withai';

  // The query already mentions "ai" as a word: either it's a search about AI
  // (excluding it would hide the results you want) or it already has "-ai".
  // "ai" right after an apostrophe is French ("j'ai", "n'ai"), not AI.
  const HAS_AI_WORD = /(^|[^a-z0-9'’])ai([^a-z0-9]|$)/i;
  const MINUS_AI = /(^|\s)-ai(?=\s|$)/gi;
  // Typing "+ai" anywhere in a search means "keep AI answers this time".
  const PLUS_AI = /(^|\s)\+ai(?=\s|$)/gi;
  // Same tokens, matched in a raw (still percent-encoded) query.
  const RAW_MINUS_AI = /(^|\+|%20)(?:-|%2d)ai(?=\+|%20|$)/gi;
  const RAW_PLUS_AI = /(^|\+|%20)%2bai(?=\+|%20|$)/gi;
  // DuckDuckGo !bangs ("!w cats") and "\" (first result) send the query to
  // another site, so leave those untouched.
  const DDG_SHORTCUT = /(^|\s)![a-z0-9]|^\s*\\/i;

  const tidy = (q) => q.replace(/\s+/g, ' ').trim();
  const rawTidy = (raw) => raw.replace(/(?:\+|%20){2,}/gi, '+').replace(/^(?:\+|%20)+|(?:\+|%20)+$/gi, '');
  const encodeQ = (q) => encodeURIComponent(q).replace(/%20/g, '+');
  const paramName = (part) => part.split('=')[0];

  // Returns the parts of a search results page URL, otherwise null.
  // The query string is edited as raw text, like the Chrome rules do, so the
  // other parameters keep their exact bytes.
  function parseSearch(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:') return null;
    const { hostname: host, pathname: path } = url;
    const isSearch =
      GOOGLE_HOSTS.includes(host) || host === 'www.bing.com' ? path === '/search'
      : host === BRAVE_HOST ? path === '/search' && url.search !== ''
      : host === 'duckduckgo.com' ? path === '/'
      : false;
    if (!isSearch) return null;

    const parts = url.search.slice(1).split('&');
    const qi = parts.findIndex((p) => paramName(p) === 'q');
    const raw = qi < 0 ? '' : parts[qi].slice(2);
    let q;
    let utf8 = true;
    try {
      q = decodeURIComponent(raw.replace(/\+/g, ' '));
    } catch {
      // Not UTF-8 (e.g. ie=ISO-8859-1). Decide on a lenient decoding, but
      // edit the raw bytes so they reach the search engine unchanged.
      q = new URLSearchParams('q=' + raw).get('q');
      utf8 = false;
    }
    const keep = new URLSearchParams(url.search).get(KEEP_PARAM) === '1';
    const brave = host === BRAVE_HOST;
    const noSummary = parts.includes(SUMMARY_PARAM + '=0');
    return { url, parts, qi, raw, q, utf8, keep, brave, noSummary };
  }

  // The URL with a new raw q value, and with or without withai=1.
  function rebuild(s, rawQ, keep) {
    const parts = s.parts
      .map((p, i) => (i === s.qi ? 'q=' + rawQ : p))
      .filter((p) => p && paramName(p) !== KEEP_PARAM);
    if (keep) parts.push(KEEP_PARAM + '=1');
    const url = new URL(s.url.href);
    url.search = parts.join('&');
    return url.href;
  }

  // Brave: the URL with summary=<value>, replacing any summary parameter in
  // place (like the rules do), or appended when there is none; without
  // withai=1 when the summary is turned off.
  function withSummary(s, value) {
    const parts = s.parts.filter((p) => p && (value !== '0' || paramName(p) !== KEEP_PARAM));
    const set = SUMMARY_PARAM + '=' + value;
    const hasSummary = parts.some((p) => paramName(p) === SUMMARY_PARAM);
    const next = hasSummary ? parts.map((p) => (paramName(p) === SUMMARY_PARAM ? set : p)) : [...parts, set];
    if (value !== '0' && !s.keep) next.push(KEEP_PARAM + '=1');
    const url = new URL(s.url.href);
    url.search = next.join('&');
    return url.href;
  }

  const withMinusAi = (s) => (s.utf8 ? encodeQ(tidy(s.q) + ' -ai') : s.raw + '+-ai');

  // Where the browser should go instead of this URL, or null to stay.
  function noAiUrl(href) {
    const s = parseSearch(href);
    if (!s) return null;
    const { q } = s;

    if (q.match(PLUS_AI)) {
      const rawQ = s.utf8 ? encodeQ(tidy(q.replace(PLUS_AI, ' '))) : rawTidy(s.raw.replace(RAW_PLUS_AI, '$1'));
      return rebuild(s, rawQ, true);
    }
    if (s.keep) return null;
    if (s.brave) return s.noSummary ? null : withSummary(s, '0');
    if (!q.trim() || HAS_AI_WORD.test(q)) return null;
    if (s.url.hostname === 'duckduckgo.com' && DDG_SHORTCUT.test(q)) return null;

    return rebuild(s, withMinusAi(s), false);
  }

  // For the on-page button: is AI currently hidden on this search, and which
  // URL flips it? Returns null when there's no button to show.
  function toggleFor(href) {
    const s = parseSearch(href);
    if (!s || !s.q.trim()) return null;
    if (s.brave) {
      return s.noSummary
        ? { aiHidden: true, href: withSummary(s, '1') }
        : { aiHidden: false, href: withSummary(s, '0') };
    }
    const aiHidden = !!s.q.match(MINUS_AI);
    if (!aiHidden) return { aiHidden, href: rebuild(s, withMinusAi(s), false) };
    const rawQ = s.utf8 ? encodeQ(tidy(s.q.replace(MINUS_AI, ' '))) : rawTidy(s.raw.replace(RAW_MINUS_AI, '$1'));
    return { aiHidden, href: rebuild(s, rawQ, true) };
  }

  // The Google home page, where google-home.js hides the "AI Mode" button.
  function isGoogleHome(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return false;
    }
    return url.protocol === 'https:' && GOOGLE_HOSTS.includes(url.hostname) &&
      (url.pathname === '/' || url.pathname === '/webhp');
  }

  // The "AI Mode" label in the languages of the Google sites above. Only the
  // English one has been checked on the live page.
  const AI_MODE_LABELS = ['ai mode', 'ai-modus', 'ki-modus', 'mode ia', 'modo ia', 'modalità ai'];
  const isAiModeLabel = (text) =>
    AI_MODE_LABELS.includes(text.replace(/[‐‑]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase());

  // A link to AI Mode (/search?udm=50), whatever its label says.
  const isAiModeLink = (href) => /[?&]udm=50(?:[&#]|$)/.test(href);

  const api = { noAiUrl, toggleFor, isGoogleHome, isAiModeLabel, isAiModeLink, GOOGLE_HOSTS, BRAVE_HOST };
  root.NoAI = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
