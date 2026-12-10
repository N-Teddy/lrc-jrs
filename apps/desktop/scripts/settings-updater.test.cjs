const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(relativePath, mocks, globals = {}) {
  const filename = path.join(__dirname, '../src', relativePath);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require: (name) => {
      if (!(name in mocks)) throw new Error(`Unexpected dependency: ${name}`);
      return mocks[name];
    },
    console: { warn() {} },
    ...globals,
  });
  return exports;
}

test('preferences recover from corrupt storage and reject invalid values', () => {
  let stored = '{broken';
  let fail = false;
  const preferences = load(
    'features/settings/preferences.ts',
    { react: {} },
    {
      localStorage: {
        getItem: () => stored,
        setItem: (_, value) => {
          if (fail) throw new Error('Full');
          stored = value;
        },
      },
    },
  );
  assert.equal(preferences.getDesktopPreferences().startupPage, 'dashboard');
  assert.equal(preferences.getDesktopPreferences().theme, 'system');
  assert.equal(
    preferences.parsePreferences('{"theme":"invalid"}').theme,
    'system',
  );
  preferences.updateDesktopPreferences({ theme: 'dark' });
  assert.equal(JSON.parse(stored).theme, 'dark');
  assert.equal(
    preferences.parsePreferences(
      '{"startupPage":"access","automaticUpdates":"false"}',
    ).automaticUpdates,
    true,
  );
  assert.equal(
    preferences.parsePreferences('{"startupPage":"access"}').startupPage,
    'dashboard',
  );
  preferences.updateDesktopPreferences({
    startupPage: 'members',
    desktopNotifications: false,
  });
  assert.equal(JSON.parse(stored).startupPage, 'members');
  assert.equal(preferences.getDesktopPreferences().desktopNotifications, false);
  fail = true;
  assert.throws(() =>
    preferences.updateDesktopPreferences({ startupPage: 'activities' }),
  );
  assert.equal(preferences.getDesktopPreferences().startupPage, 'members');
});

test('system theme follows device changes while explicit themes stay fixed', () => {
  let cleanup;
  const listeners = new Set();
  const media = {
    matches: false,
    addEventListener: (_, listener) => listeners.add(listener),
    removeEventListener: (_, listener) => listeners.delete(listener),
  };
  const root = { dataset: {}, style: {} };
  const theme = load(
    'features/settings/theme.ts',
    {
      react: {
        useLayoutEffect: (effect) => {
          cleanup = effect();
        },
      },
    },
    {
      window: { matchMedia: () => media },
      document: { documentElement: root },
    },
  );
  theme.useDesktopTheme('system');
  assert.equal(root.dataset.theme, 'light');
  media.matches = true;
  for (const listener of listeners) listener();
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(root.style.colorScheme, 'dark');
  cleanup();
  assert.equal(listeners.size, 0);
  theme.useDesktopTheme('light');
  assert.equal(root.dataset.theme, 'light');
  assert.equal(listeners.size, 0);
  theme.applyDesktopTheme('dark');
  assert.equal(root.dataset.theme, 'dark');
});

function updaterHarness(check, native = true) {
  const states = [];
  let cursor = 0;
  const notices = [];
  const react = {
    useState: (initial) => {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [
        states[index],
        (value) => {
          states[index] =
            typeof value === 'function' ? value(states[index]) : value;
        },
      ];
    },
    useRef: (value) => {
      const index = cursor++;
      if (!(index in states)) states[index] = { current: value };
      return states[index];
    },
    useEffect() {},
    useCallback: (callback) => callback,
  };
  const module = load(
    'features/updater/use-app-updater.ts',
    {
      react,
      '@jrs/client-core': {
        i18n: { t: (key) => key },
        toast: { info: (message) => notices.push(message) },
        ErrorService: {},
      },
      '../settings/preferences': {
        useDesktopPreferences: () => ({ automaticUpdates: true }),
      },
      '../../../package.json': { version: '0.0.4' },
      '@tauri-apps/plugin-updater': { check },
    },
    { window: native ? { __TAURI_INTERNALS__: {} } : {}, Date },
  );
  return {
    render: () => {
      cursor = 0;
      return module.useAppUpdater();
    },
    notices,
  };
}

test('failed checks remain errors and can be retried without claiming up to date', async () => {
  let calls = 0;
  const harness = updaterHarness(async (options) => {
    assert.equal(options.timeout, 15000);
    if (++calls === 1) throw new Error('404');
    return null;
  });
  await harness.render().checkForUpdates(true);
  assert.equal(harness.render().error, 'common:settings.updateMissing');
  assert.equal(harness.notices.length, 0);
  await harness.render().checkForUpdates(true);
  assert.equal(harness.render().error, null);
  assert.equal(harness.notices.length, 1);
});

test('concurrent checks share one request and detect available updates', async () => {
  let resolve;
  let calls = 0;
  const harness = updaterHarness(() => {
    calls++;
    return new Promise((done) => {
      resolve = done;
    });
  });
  const first = harness.render().checkForUpdates(true);
  await harness.render().checkForUpdates(true);
  assert.equal(calls, 1);
  resolve({ version: '0.0.5' });
  await first;
  assert.equal(harness.render().hasUpdate, true);
  assert.equal(harness.render().isChecking, false);
});

test('browser preview explains update availability without calling native APIs', async () => {
  const harness = updaterHarness(() => {
    throw new Error('Must not call');
  }, false);
  await harness.render().checkForUpdates(true);
  assert.equal(harness.render().error, 'common:settings.updateUnavailable');
});
