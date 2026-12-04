const api = globalThis.browser ?? globalThis.chrome;
const RULESET = 'noai';

const USE_RULES = !api.runtime.getURL('').startsWith('safari-web-extension:');

async function apply() {
  const { enabled } = await api.storage.local.get({ enabled: true });

  if (USE_RULES) {
    await api.declarativeNetRequest.updateEnabledRulesets(
      enabled ? { enableRulesetIds: [RULESET] } : { disableRulesetIds: [RULESET] }
    );
  }

  try {
    await api.action.setBadgeText({ text: enabled ? '' : 'off' });
    await api.action.setBadgeBackgroundColor({ color: '#6b7280' });
  } catch {}
}

api.runtime.onInstalled.addListener(apply);
api.runtime.onStartup.addListener(apply);
api.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'enabled' in changes) apply();
});
apply();