export interface PreviewStorageState {
  session: Record<string, string>
  local: Record<string, string>
}

export const EMPTY_PREVIEW_STORAGE: PreviewStorageState = {
  session: {},
  local: {}
}

/** Inject persisted storage bootstrap before any page scripts run. */
export function injectPreviewStorageBootstrap(
  html: string,
  storage: PreviewStorageState
): string {
  const payload = JSON.stringify(storage).replace(/</g, '\\u003c')
  const script = `<script data-protope-storage-bootstrap>window.__protopeStorageBootstrap=${payload};</script>`

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${script}`)
  }

  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}<head>${script}</head>`)
  }

  return `${script}${html}`
}

/** Runs in preview iframe head — polyfills storage in sandboxed iframes. */
export const PREVIEW_STORAGE_SHIM_SCRIPT = `<script data-protope-storage-shim>
(function () {
  var bootstrap = window.__protopeStorageBootstrap || { session: {}, local: {} };

  function createStore(storeKind, initial) {
    var data = Object.assign({}, initial || {});

    function notify(op, key, value) {
      try {
        window.parent.postMessage(
          {
            type: 'protope-preview-storage',
            store: storeKind,
            op: op,
            key: key,
            value: value
          },
          '*'
        );
      } catch (e) {}
    }

    return {
      getItem: function (key) {
        key = String(key);
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      setItem: function (key, value) {
        key = String(key);
        data[key] = String(value);
        notify('set', key, String(value));
      },
      removeItem: function (key) {
        key = String(key);
        delete data[key];
        notify('remove', key);
      },
      clear: function () {
        data = {};
        notify('clear');
      },
      key: function (index) {
        var keys = Object.keys(data);
        return keys[index] != null ? keys[index] : null;
      },
      get length() {
        return Object.keys(data).length;
      }
    };
  }

  function install(name, storeKind, initial) {
    try {
      var native = window[name];
      native.setItem('__protope_probe__', '1');
      native.removeItem('__protope_probe__');
      return;
    } catch (e) {}

    try {
      Object.defineProperty(window, name, {
        value: createStore(storeKind, initial),
        configurable: true,
        writable: true
      });
    } catch (e2) {}
  }

  install('sessionStorage', 'session', bootstrap.session);
  install('localStorage', 'local', bootstrap.local);
})();
</script>`

export function isPreviewStorageMessage(data: unknown): data is {
  type: 'protope-preview-storage'
  store: 'session' | 'local'
  op: 'set' | 'remove' | 'clear'
  key?: string
  value?: string
} {
  if (!data || typeof data !== 'object') return false
  const message = data as Record<string, unknown>
  return (
    message.type === 'protope-preview-storage' &&
    (message.store === 'session' || message.store === 'local') &&
    (message.op === 'set' || message.op === 'remove' || message.op === 'clear')
  )
}

export function applyPreviewStorageMessage(
  storage: PreviewStorageState,
  message: {
    store: 'session' | 'local'
    op: 'set' | 'remove' | 'clear'
    key?: string
    value?: string
  }
): PreviewStorageState {
  const target = message.store === 'session' ? { ...storage.session } : { ...storage.local }

  if (message.op === 'clear') {
    if (message.store === 'session') return { ...storage, session: {} }
    return { ...storage, local: {} }
  }

  const key = message.key
  if (!key) return storage

  if (message.op === 'remove') {
    delete target[key]
  } else if (message.op === 'set') {
    target[key] = message.value ?? ''
  }

  if (message.store === 'session') {
    return { ...storage, session: target }
  }
  return { ...storage, local: target }
}
