// Run with: node test/test.js
const assert = require('node:assert');
const path = require('node:path');
const rules = require(path.join(__dirname, '../extension/rules.json'));
const manifest = require(path.join(__dirname, '../extension/manifest.json'));
const { noAiUrl, toggleFor, isGoogleHome, isAiModeLabel, isAiModeLink, GOOGLE_HOSTS, BRAVE_HOST } = require(path.join(__dirname, '../extension/noai.js'));

// Minimal simulation of Chrome's declarativeNetRequest for these rules:
// the highest-priority matching rule wins; at equal priority allow beats redirect.
function dnr(url) {
  const host = new URL(url).hostname;
  const matching = rules
    .filter((r) => {
      const d = r.condition.requestDomains;
      if (d && !d.some((x) => host === x || host.endsWith('.' + x))) return false;
      return new RegExp(r.condition.regexFilter, 'i').test(url);
    })
    .sort((a, b) => b.priority - a.priority || (a.action.type === 'allow' ? -1 : 1));
  const rule = matching[0];
  if (!rule || rule.action.type === 'allow') return null;
  const sub = rule.action.redirect.regexSubstitution.replace(/\\(\d)/g, '$$$1');
  return url.replace(new RegExp(rule.condition.regexFilter, 'i'), sub);
}

const KEEP = 'keep AI'; // marker: expect withai=1 and no "-ai"

const cases = [
  // [input, expected query after rewrite (or null for "leave alone"), KEEP?]
  ['https://www.google.com/search?q=best+pizza&oq=best+pizza&sourceid=chrome&ie=UTF-8', 'best pizza -ai'],
  ['https://www.google.be/search?hl=nl&q=weer+gent', 'weer gent -ai'],
  ['https://www.google.co.uk/search?q=tea', 'tea -ai'],
  ['https://www.google.com/search?q=caf%C3%A9+paris', 'café paris -ai'],
  ['https://www.google.com/search?q=a%26b&hl=en', 'a&b -ai'],
  ['https://www.google.com/search?q=x#frag', 'x -ai'],
  ['https://www.bing.com/search?q=hello+world&form=QBLH', 'hello world -ai'],
  ['https://duckduckgo.com/?q=privacy&t=h_&ia=web', 'privacy -ai'],
  ['https://duckduckgo.com/?t=h_&q=privacy', 'privacy -ai'],
  // Already excluded -> untouched
  ['https://www.google.com/search?q=best+pizza+-ai', null],
  ['https://www.google.com/search?q=best%20pizza%20-ai&hl=en', null],
  ['https://www.google.com/search?q=-ai+best+pizza', null],
  ['https://www.google.com/search?q=best+-AI+pizza', null],
  ['https://www.bing.com/search?q=hello+-ai', null],
  ['https://duckduckgo.com/?q=privacy+-ai&ia=web', null],
  // Not a search, or empty query -> untouched
  ['https://www.google.com/', null],
  ['https://www.google.com/search?q=', null],
  ['https://www.google.com/maps?q=brussels', null],
  ['https://www.google.com/complete/search?q=pizza', null],
  ['https://duckduckgo.com/', null],
  ['https://duckduckgo.com/ac/?q=pizza', null],
  ['https://www.google.com/search?oq=pizza', null],
  ['https://example.com/search?q=pizza', null],
  // "-air" is not "-ai"
  ['https://www.google.com/search?q=flights+-airline', 'flights -airline -ai'],
  ['https://www.google.com/search?q=%2Dai+pizza', null],
  // Searches about AI are left alone (excluding "ai" would hide the results)
  ['https://www.google.com/search?q=what+is+ai', null],
  ['https://www.google.com/search?q=AI+news', null],
  ['https://www.bing.com/search?q=AI%20art', null],
  ['https://www.google.com/search?q=%22ai%22+ethics', null],
  ['https://www.google.com/search?q=is+it+ai%3F', null],
  ['https://duckduckgo.com/?q=ai&ia=web', null],
  // ...but words that merely contain "ai" are not
  ['https://www.google.com/search?q=openai+news', 'openai news -ai'],
  ['https://www.google.com/search?q=thai+food', 'thai food -ai'],
  ['https://www.google.com/search?q=said+maid', 'said maid -ai'],
  ['https://www.google.com/search?q=aim+high', 'aim high -ai'],
  // Whitespace-only queries
  ['https://www.google.com/search?q=+', null],
  ['https://www.google.com/search?q=%20%20&hl=en', null],
  // DuckDuckGo !bangs and "\" shortcuts go to other sites -> untouched
  ['https://duckduckgo.com/?q=!w+cats', null],
  ['https://duckduckgo.com/?q=cats+!w', null],
  ['https://duckduckgo.com/?q=%21w+cats&t=h_', null],
  ['https://duckduckgo.com/?q=%5Ccats', null],
  ['https://duckduckgo.com/?q=hello!+world', 'hello! world -ai'],
  // "!" means nothing special on Google
  ['https://www.google.com/search?q=!w+cats', '!w cats -ai'],
  // Look-alike hosts
  ['https://www.google.evil.com/search?q=pizza', null],
  ['https://www.google.com.evil.com/search?q=pizza', null],
  // "+ai" anywhere = keep AI answers for this search; the "+ai" is removed
  ['https://www.google.com/search?q=best+pizza+%2Bai&hl=en', 'best pizza', KEEP],
  ['https://www.google.com/search?q=%2Bai+best+pizza', 'best pizza', KEEP],
  ['https://www.google.com/search?q=best+%2BAI+pizza', 'best pizza', KEEP],
  ['https://www.google.be/search?q=weer%20%2Bai', 'weer', KEEP],
  ['https://www.bing.com/search?q=hello+%2Bai&form=QBLH', 'hello', KEEP],
  ['https://duckduckgo.com/?q=privacy+%2Bai&t=h_', 'privacy', KEEP],
  ['https://www.google.com/search?q=%2Bair+fryer', '+air fryer -ai'],
  // Already marked to keep AI -> untouched
  ['https://www.google.com/search?q=best+pizza&withai=1', null],
  ['https://duckduckgo.com/?q=privacy&withai=1&t=h_', null],
  // French "j'ai" is not "AI"
  ['https://www.google.fr/search?q=j%27ai+faim', "j'ai faim -ai"],
  ['https://www.google.be/search?q=je+l%E2%80%99ai+vu', 'je l’ai vu -ai'],
  ['https://www.google.fr/search?q=qu%27ai-je+fait', "qu'ai-je fait -ai"],
  // ...but "ai" next to other punctuation the address bar leaves as is, is
  ['https://www.google.com/search?q=(ai)+news', null],
  ['https://duckduckgo.com/?q=what+is+ai!', null],
  ['https://www.bing.com/search?q=ai,+ml', null],
  ['https://www.google.com/search?q=ai%27s+future', null],
  // "+ai" only on search pages
  ['https://www.google.com/?q=pizza+%2Bai', null],
  ['https://www.bing.com/?q=pizza+%2Bai', null],
];

let n = 0;
for (const [input, expected, keep] of cases) {
  for (const [name, fn] of [['rules', dnr], ['content script', noAiUrl]]) {
    const out = fn(input);
    if (expected === null) {
      assert.strictEqual(out, null, `${name}: should not touch ${input}, got ${out}`);
    } else {
      assert.ok(out, `${name}: should rewrite ${input}`);
      const after = new URL(out).searchParams;
      assert.strictEqual(after.get('q').trim(), expected, `${name}: ${input} -> ${out}`);
      assert.strictEqual(after.get('withai'), keep ? '1' : null, `${name}: withai in ${out}`);
      assert.strictEqual(fn(out), null, `${name}: rewritten URL must not be rewritten again: ${out}`);
      // Other parameters survive.
      for (const [k, v] of new URL(input).searchParams) {
        if (k !== 'q') assert.strictEqual(after.get(k), v, `${name}: lost ${k} in ${out}`);
      }
    }
    n++;
  }
}

// The on-page Show/Hide button flips between the two versions of a search,
// and neither version gets rewritten again by the rules or the content script.
for (const [input, expected, keep] of cases) {
  if (expected === null || keep) continue;
  const hidden = noAiUrl(input);
  const show = toggleFor(hidden);
  assert.strictEqual(show.aiHidden, true, `button on ${hidden} should offer Show`);
  const shown = new URL(show.href).searchParams;
  assert.strictEqual(shown.get('q'), expected.replace(/ -ai$/, ''), `Show from ${hidden}`);
  assert.strictEqual(shown.get('withai'), '1');
  assert.strictEqual(dnr(show.href), null, `rules must leave ${show.href} alone`);
  assert.strictEqual(noAiUrl(show.href), null, `content script must leave ${show.href} alone`);

  const hide = toggleFor(show.href);
  assert.strictEqual(hide.aiHidden, false, `button on ${show.href} should offer Hide`);
  const hid = new URL(hide.href).searchParams;
  assert.strictEqual(hid.get('q'), expected, `Hide from ${show.href}`);
  assert.strictEqual(hid.get('withai'), null);
  assert.strictEqual(dnr(hide.href), null);
  assert.strictEqual(noAiUrl(hide.href), null);
  n += 2;
}
// Bytes that aren't UTF-8, and odd encodings in other parameters, reach the
// search engine unchanged (both versions only append to the raw query).
for (const [input, want] of [
  ['https://www.google.com/search?q=caf%E9&ie=ISO-8859-1', 'q=caf%E9+-ai&ie=ISO-8859-1'],
  ['https://www.google.com/search?q=pizza&a=%zz&b=x%2By', 'q=pizza+-ai&a=%zz&b=x%2By'],
]) {
  for (const [name, fn] of [['rules', dnr], ['content script', noAiUrl]]) {
    assert.strictEqual(new URL(fn(input)).search, '?' + want, `${name}: ${input}`);
    assert.strictEqual(fn(fn(input)), null, `${name}: ${input} rewritten twice`);
    n++;
  }
  const show = toggleFor(noAiUrl(input));
  assert.strictEqual(new URL(show.href).search, '?' + want.replace('+-ai', '') + '&withai=1', `Show from ${input}`);
  n++;
}

// Brave Search: every search gets summary=0 (no "-ai"), searches about AI too.
// [input, expected search string after rewrite, or null for "leave alone"]
const B = 'https://search.brave.com/search';
const braveCases = [
  [`${B}?q=best+pizza&source=web`, '?q=best+pizza&source=web&summary=0'],
  [`${B}?q=what+is+ai`, '?q=what+is+ai&summary=0'],
  [`${B}?q=caf%E9&a=%zz`, '?q=caf%E9&a=%zz&summary=0'],
  [`${B}?q=x#frag`, '?q=x&summary=0'],
  [`${B}?q=`, '?q=&summary=0'],
  [`${B}?source=web`, '?source=web&summary=0'],
  // A summary value other than 0 is replaced where it stands.
  [`${B}?q=pizza&summary=1&source=web`, '?q=pizza&summary=0&source=web'],
  [`${B}?summary=&q=pizza`, '?summary=0&q=pizza'],
  // Already off, or AI kept for this search -> untouched
  [`${B}?q=pizza&summary=0`, null],
  [`${B}?summary=0&q=pizza&source=web`, null],
  [`${B}?q=pizza&summary=1&withai=1`, null],
  [`${B}?q=pizza&withai=1`, null],
  // Not a Brave search page
  ['https://search.brave.com/', null],
  ['https://search.brave.com/images?q=pizza', null],
  [`${B}`, null],
  ['https://search.brave.com.evil.com/search?q=pizza', null],
  ['https://brave.com/search?q=pizza', null],
  ['http://search.brave.com/search?q=pizza', null],
];
for (const [input, want] of braveCases) {
  for (const [name, fn] of [['rules', dnr], ['content script', noAiUrl]]) {
    const out = fn(input);
    if (want === null) {
      assert.strictEqual(out, null, `${name}: should not touch ${input}, got ${out}`);
    } else {
      assert.ok(out, `${name}: should rewrite ${input}`);
      const url = new URL(out);
      assert.strictEqual(url.search, want, `${name}: ${input} -> ${out}`);
      assert.strictEqual(url.hash, new URL(input).hash, `${name}: lost the fragment of ${input}`);
      assert.strictEqual(fn(out), null, `${name}: rewritten URL must not be rewritten again: ${out}`);
    }
    n++;
  }
}
// "+ai" = keep the AI summary this time (the rules and the content script put
// withai=1 in different places, as on the other engines).
for (const fn of [dnr, noAiUrl]) {
  const out = fn(`${B}?q=best+pizza+%2Bai&source=web`);
  const p = new URL(out).searchParams;
  assert.deepStrictEqual([p.get('q'), p.get('source'), p.get('withai'), p.get('summary')], ['best pizza', 'web', '1', null], out);
  assert.strictEqual(fn(out), null, `${out} rewritten twice`);
  n++;
}
// The Brave button flips summary=0 (AI hidden) and summary=1&withai=1 (AI shown).
for (const input of [`${B}?q=pizza&source=web`, `${B}?q=pizza&summary=1&source=web`, `${B}?q=what+is+ai`]) {
  const hidden = noAiUrl(input);
  const show = toggleFor(hidden);
  assert.strictEqual(show.aiHidden, true, `button on ${hidden} should offer Show`);
  const shown = new URL(show.href).searchParams;
  assert.strictEqual(shown.get('summary'), '1', `Show from ${hidden}`);
  assert.strictEqual(shown.get('withai'), '1', `Show from ${hidden}`);
  assert.strictEqual(shown.get('q'), new URL(input).searchParams.get('q'), `Show from ${hidden}`);
  assert.strictEqual(dnr(show.href), null, `rules must leave ${show.href} alone`);
  assert.strictEqual(noAiUrl(show.href), null, `content script must leave ${show.href} alone`);

  const hide = toggleFor(show.href);
  assert.strictEqual(hide.aiHidden, false, `button on ${show.href} should offer Hide`);
  assert.strictEqual(hide.href, hidden, `Hide from ${show.href}`);
  assert.strictEqual(dnr(hide.href), null);
  assert.strictEqual(noAiUrl(hide.href), null);
  n += 2;
}
assert.strictEqual(toggleFor(`${B}?q=+&summary=0`), null, 'no button on blank Brave searches');

assert.strictEqual(toggleFor('https://www.google.com/maps?q=x'), null, 'no button off search pages');
assert.strictEqual(toggleFor('https://www.google.com/search?q=+'), null, 'no button on blank searches');

// Every domain in the content-script patterns is covered by host_permissions.
for (const m of manifest.content_scripts[0].matches) {
  const origin = m.split('/').slice(0, 3).join('/') + '/*';
  assert.ok(manifest.host_permissions.includes(origin), `missing host permission for ${m}`);
}
// The Google sites in noai.js, rules.json and the manifest are the same list.
const matches = manifest.content_scripts[0].matches;
const allHosts = [...GOOGLE_HOSTS, 'www.bing.com', 'duckduckgo.com'];
for (const host of GOOGLE_HOSTS) {
  assert.ok(matches.includes(`https://${host}/search*`), `manifest is missing ${host}`);
  assert.ok(dnr(`https://${host}/search?q=x`), `rules.json is missing ${host}`);
}
assert.ok(matches.includes(`https://${BRAVE_HOST}/search*`), `manifest is missing ${BRAVE_HOST}`);
assert.ok(manifest.host_permissions.includes(`https://${BRAVE_HOST}/*`), `host_permissions is missing ${BRAVE_HOST}`);
const manifestGoogle = matches.filter((m) => m.includes('google'));
assert.strictEqual(manifestGoogle.length, GOOGLE_HOSTS.length, 'manifest has Google sites noai.js does not know');
// Brave only shares the withai=1 and "+ai" rules: the others are about "-ai".
const BRAVE_RULES = [7, 8];
for (const r of rules) {
  if (r.condition.requestDomains) {
    const want = BRAVE_RULES.includes(r.id) ? [...allHosts, BRAVE_HOST] : allHosts;
    assert.deepStrictEqual([...r.condition.requestDomains].sort(), [...want].sort(), `rule ${r.id} domains`);
  }
}

// Google home page: the "AI Mode" button is hidden there.
for (const [href, want] of [
  ['https://www.google.com/', true],
  ['https://www.google.be/?hl=nl', true],
  ['https://www.google.com/webhp?hl=en', true],
  ['https://www.google.com.au/#frag', true],
  ['https://www.google.com/search?q=pizza', false],
  ['https://www.google.com/maps', false],
  ['http://www.google.com/', false],
  ['https://www.google.com.evil.com/', false],
  ['https://mail.google.com/', false],
  ['not a url', false],
]) {
  assert.strictEqual(isGoogleHome(href), want, `isGoogleHome(${href})`);
  n++;
}
for (const [text, want] of [
  ['AI Mode', true],
  ['  AI Mode\n', true],
  ['ai mode', true],
  ['AI-modus', true],
  ['AI‑modus', true],
  ['KI-Modus', true],
  ['Mode IA', true],
  ['Modalità AI', true],
  ['AI Mode is here', false],
  ['Try AI Mode', false],
  ['AI', false],
  ['', false],
]) {
  assert.strictEqual(isAiModeLabel(text), want, `isAiModeLabel(${JSON.stringify(text)})`);
  n++;
}
for (const [href, want] of [
  ['https://www.google.com/search?udm=50', true],
  ['https://www.google.com/search?q=x&udm=50&hl=en', true],
  ['https://www.google.com/search?udm=50#x', true],
  ['https://www.google.com/search?udm=500', false],
  ['https://www.google.com/search?xudm=50', false],
  ['https://www.google.com/search?udm=14', false],
]) {
  assert.strictEqual(isAiModeLink(href), want, `isAiModeLink(${href})`);
  n++;
}
// The home-page script runs on every Google site in GOOGLE_HOSTS.
const home = manifest.content_scripts.find((c) => c.js.includes('google-home.js'));
assert.deepStrictEqual(home.matches, GOOGLE_HOSTS.map((h) => `https://${h}/*`), 'google-home.js matches');
assert.deepStrictEqual(home.js, ['noai.js', 'google-home.js']);
for (const m of home.matches) assert.ok(manifest.host_permissions.includes(m), `missing host permission for ${m}`);

// Gemini buttons are hidden on the Workspace apps, never on Gemini itself.
const WORKSPACE_HOSTS = ['mail', 'docs', 'drive', 'calendar', 'meet', 'chat', 'keep'].map((h) => `${h}.google.com`);
const gemini = manifest.content_scripts.find((c) => c.js.includes('gemini.js'));
assert.deepStrictEqual(gemini.matches, WORKSPACE_HOSTS.map((h) => `https://${h}/*`), 'gemini.js matches');
for (const m of gemini.matches) assert.ok(manifest.host_permissions.includes(m), `missing host permission for ${m}`);
assert.ok(!JSON.stringify(manifest).includes('gemini.google.com'), 'never runs on gemini.google.com');

console.log(`All ${n} checks passed.`);
