/** Synchronous navigation guard — must run before any page script. */
export const PREVIEW_PAGE_SYNC_SCRIPT = `<script data-protope-page-sync>
(function () {
  if (window.__protopePageSync) return;
  window.__protopePageSync = true;

  function sync() {
    var name = window.location.pathname.replace(/^\\/+/, '') || 'index.html';
    window.parent.postMessage(
      {
        type: 'protope-preview-page',
        href: name + window.location.search + window.location.hash
      },
      '*'
    );
  }

  window.addEventListener('load', sync);
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    sync();
  }
})();
</script>`

/** Synchronous navigation guard — must run before any page script (srcDoc fallback). */
export const PREVIEW_NAVIGATION_GUARD_SCRIPT = `<script data-protope-nav-guard>
(function () {
  if (window.__protopeNavGuard) return;
  window.__protopeNavGuard = true;

  function pageHref(href) {
    var t = String(href || '').trim();
    if (!t || t === '#') return null;
    if (/^javascript:/i.test(t)) return null;
    if (t.charAt(0) === '#' && t.length > 1) return null;

    var relName = t.split('?')[0].split('/').pop() || '';
    if (!/^https?:/i.test(t) && t.indexOf('//') !== 0 && /\\.html?$/i.test(relName)) {
      return t;
    }

    try {
      var u = new URL(t, document.baseURI || 'http://preview.local/');
      var pathOnly = u.pathname.replace(/^\\/+/, '');
      var f = pathOnly.split('/').pop() || '';
      if (/\\.html?$/i.test(f)) return (pathOnly || 'index.html') + u.search + u.hash;
    } catch (e) {}

    return null;
  }

  function go(href) {
    var target = pageHref(href);
    if (!target) return false;
    window.parent.postMessage({ type: 'protope-preview-navigate', href: target }, '*');
    return true;
  }

  function applyLocation(url) {
    var s = String(url || '');
    if (go(s)) return;
    try {
      nativeHrefSet.call(window.location, s);
    } catch (e) {
      if (pageHref(s)) go(s);
    }
  }

  var nativeHrefSet = null;
  var nativeHrefGet = null;

  try {
    var lp = window.Location && window.Location.prototype;
    var desc = lp && Object.getOwnPropertyDescriptor(lp, 'href');
    if (desc && desc.set && desc.get) {
      nativeHrefSet = desc.set;
      nativeHrefGet = desc.get;
      Object.defineProperty(window.location, 'href', {
        configurable: true,
        enumerable: true,
        get: function () { return nativeHrefGet.call(window.location); },
        set: function (u) { applyLocation(u); }
      });
    }
  } catch (e1) {}

  try {
    var nativeAssign = window.location.assign.bind(window.location);
    window.location.assign = function (u) {
      var s = String(u || '');
      if (go(s)) return;
      try { return nativeAssign(s); } catch (e) { if (pageHref(s)) go(s); }
    };
  } catch (e2) {}

  try {
    var nativeReplace = window.location.replace.bind(window.location);
    window.location.replace = function (u) {
      var s = String(u || '');
      if (go(s)) return;
      try { return nativeReplace(s); } catch (e) { if (pageHref(s)) go(s); }
    };
  } catch (e3) {}

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href') || '';
    if (!pageHref(href)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    go(href);
  }, true);

  document.addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    var form = e.target;
    if (!form || !form.getAttribute) return;
    var action = (form.getAttribute('action') || '').trim();
    if (!action || !pageHref(action)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    go(action);
  }, true);

  if (window.__protopeAutoNavigate) {
    var autoTarget = String(window.__protopeAutoNavigate || '');
    window.__protopeAutoNavigate = null;
    go(autoTarget);
  }
})();
</script>`

/** Injected into preview iframe — intercepts navigation to keep preview stable. */
export const PREVIEW_RUNTIME_SCRIPT = `<script data-protope-preview-runtime>
(function () {
  if (window.__protopePreviewRuntime) return;
  window.__protopePreviewRuntime = true;

  var hoveredEl = null;
  var isHttpPreview = /^https?:/i.test(window.location.protocol);

  function post(type, payload) {
    window.parent.postMessage(Object.assign({ type: type }, payload || {}), '*');
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') {
      return window.CSS.escape(value);
    }
    return String(value).replace(/[^a-zA-Z0-9_-]/g, '\\\\$&');
  }

  function buildSelector(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return '#' + cssEscape(el.id);

    var parts = [];
    var current = el;
    while (current && current.nodeType === 1 && current.tagName !== 'HTML') {
      var part = current.tagName.toLowerCase();
      if (current.classList && current.classList.length) {
        part += '.' + Array.from(current.classList).slice(0, 2).map(cssEscape).join('.');
      }

      var parent = current.parentElement;
      if (parent) {
        var siblings = Array.from(parent.children).filter(function (child) {
          return child.tagName === current.tagName;
        });
        if (siblings.length > 1) {
          part += ':nth-of-type(' + (siblings.indexOf(current) + 1) + ')';
        }
      }

      parts.unshift(part);
      current = parent;
      if (parts.length >= 5) break;
    }

    return parts.join(' > ');
  }

  function buildLabel(el) {
    var tag = el.tagName.toLowerCase();
    var text = (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 24);
    if (text) return '<' + tag + '> ' + text;
    if (el.id) return '<' + tag + '#' + el.id + '>';
    return '<' + tag + '>';
  }

  function clearHover() {
    if (!hoveredEl) return;
    hoveredEl.style.outline = '';
    hoveredEl.style.outlineOffset = '';
    hoveredEl = null;
  }

  function isInspectable(el) {
    return el && el.nodeType === 1 && el !== document.documentElement && el !== document.body;
  }

  function isModalContainer(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el === document.body || el === document.documentElement) return false;
    var role = el.getAttribute('role');
    if (role === 'dialog' || role === 'alertdialog') return true;
    if (el.getAttribute('aria-modal') === 'true') return true;
    if (el.hasAttribute('data-modal') || el.hasAttribute('data-dialog')) return true;
    var cls = typeof el.className === 'string' ? el.className : '';
    if (/\\b(modal|dialog|popup|overlay|drawer|lightbox|popover)\\b/i.test(cls)) return true;
    return false;
  }

  function findModalContainer(el) {
    var current = el;
    while (current && current !== document.body) {
      if (isModalContainer(current)) return current;
      current = current.parentElement;
    }
    return null;
  }

  function inferOpenTrigger(modalEl) {
    if (!modalEl || !modalEl.id) return '';
    var modalId = modalEl.id;
    var escapedId = cssEscape(modalId);
    var selectors = [
      '[aria-controls="' + modalId + '"]',
      '[data-bs-target="#' + escapedId + '"]',
      '[data-target="#' + escapedId + '"]',
      '[href="#' + escapedId + '"]'
    ];
    for (var i = 0; i < selectors.length; i++) {
      try {
        var btn = document.querySelector(selectors[i]);
        if (btn) return buildSelector(btn);
      } catch (e) {}
    }
    return '';
  }

  function modalContextForElement(el) {
    if (!isInspectable(el)) return { modalContainerSelector: '', openTriggerSelector: '' };
    var modalEl = findModalContainer(el);
    if (!modalEl) return { modalContainerSelector: '', openTriggerSelector: '' };
    return {
      modalContainerSelector: buildSelector(modalEl),
      openTriggerSelector: inferOpenTrigger(modalEl)
    };
  }

  function isElementVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) return false;
    try {
      var style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
        return false;
      }
    } catch (e) {}
    return true;
  }

  function collectModalCandidates() {
    var seen = [];
    var selectors = [
      '[role="dialog"]',
      '[role="alertdialog"]',
      '[aria-modal="true"]',
      '[data-modal]',
      '[data-dialog]',
      '.modal',
      '.dialog',
      '.popup',
      '.drawer',
      '.overlay',
      '.lightbox'
    ];
    for (var s = 0; s < selectors.length; s++) {
      try {
        var nodes = document.querySelectorAll(selectors[s]);
        for (var i = 0; i < nodes.length; i++) {
          var node = nodes[i];
          if (isModalContainer(node) && seen.indexOf(node) === -1) seen.push(node);
        }
      } catch (e) {}
    }
    return seen;
  }

  function findTopVisibleModalSelector() {
    var candidates = collectModalCandidates();
    var best = null;
    var bestScore = -1;
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (!isElementVisible(el)) continue;
      var score = 0;
      try {
        var z = parseInt(window.getComputedStyle(el).zIndex, 10);
        if (!isNaN(z)) score = z;
      } catch (e) {}
      var rect = el.getBoundingClientRect();
      score += (rect.width * rect.height) / 10000;
      if (score >= bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best ? buildSelector(best) : null;
  }

  function isViewPanel(el) {
    if (!el || el.nodeType !== 1 || el === document.body || el === document.documentElement) return false;
    var role = el.getAttribute('role');
    if (role === 'tabpanel' || role === 'region') return true;
    if (el.hasAttribute('data-view') || el.hasAttribute('data-module') || el.hasAttribute('data-page') || el.hasAttribute('data-section')) {
      return true;
    }
    var id = el.id || '';
    if (/^(view|page|module|section|panel)-/i.test(id)) return true;
    var cls = typeof el.className === 'string' ? el.className : '';
    if (/\\b(view|page-view|module|section-panel|content-panel|main-content|route-view|tab-pane|page-content|dashboard-panel)\\b/i.test(cls)) {
      return true;
    }
    return false;
  }

  function findViewPanelContainer(el) {
    var current = el;
    while (current && current !== document.body) {
      if (isViewPanel(current) && isElementVisible(current)) return current;
      current = current.parentElement;
    }
    return null;
  }

  function collectViewPanelCandidates() {
    var seen = [];
    var selectors = [
      '[role="tabpanel"]',
      '[data-view]',
      '[data-module]',
      '[data-page]',
      '[data-section]',
      '.tab-pane',
      '.page-view',
      '.module-content',
      '.content-panel',
      '.dashboard-panel',
      '.main-content > section',
      '.main-content > div'
    ];
    for (var s = 0; s < selectors.length; s++) {
      try {
        var nodes = document.querySelectorAll(selectors[s]);
        for (var i = 0; i < nodes.length; i++) {
          var node = nodes[i];
          if (isViewPanel(node) && seen.indexOf(node) === -1) seen.push(node);
        }
      } catch (e) {}
    }
    return seen;
  }

  function findTopVisibleViewPanel() {
    var candidates = collectViewPanelCandidates();
    var best = null;
    var bestScore = -1;
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (!isElementVisible(el)) continue;
      var rect = el.getBoundingClientRect();
      var score = rect.width * rect.height;
      if (score >= bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  function resolveViewContextKey(fromElement) {
    var hash = window.location.hash;
    if (hash && hash.length > 1) return 'hash:' + hash;

    try {
      var activeNav = document.querySelector(
        '[aria-current="page"], [aria-current="true"], .sidebar .active, .side-menu .active, nav .active, .menu-item.active, .nav-item.active, .nav-link.active'
      );
      if (activeNav) {
        var link = activeNav.closest('a') || (activeNav.tagName === 'A' ? activeNav : null) || activeNav.querySelector('a');
        var navTarget = link && (link.getAttribute('href') || link.getAttribute('data-route') || link.getAttribute('data-view'));
        if (!navTarget && activeNav.getAttribute) {
          navTarget =
            activeNav.getAttribute('data-route') ||
            activeNav.getAttribute('data-view') ||
            activeNav.getAttribute('data-module');
        }
        if (navTarget && navTarget !== '#' && !/^javascript:/i.test(navTarget)) {
          return 'nav:' + navTarget;
        }
        var text = (activeNav.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 48);
        if (text) return 'nav:' + text;
      }
    } catch (e) {}

    if (fromElement) {
      var panelFromEl = findViewPanelContainer(fromElement);
      if (panelFromEl) return 'panel:' + buildSelector(panelFromEl);
    }

    var visiblePanel = findTopVisibleViewPanel();
    if (visiblePanel) return 'panel:' + buildSelector(visiblePanel);

    return null;
  }

  function syncPreviewContext() {
    post('protope-preview-context', {
      modalContainerSelector: findTopVisibleModalSelector(),
      viewContextKey: resolveViewContextKey(null)
    });
  }

  var suppressAutoContextSync = true;

  function schedulePreviewContextSync() {
    if (suppressAutoContextSync) return;
    syncPreviewContext();
    setTimeout(syncPreviewContext, 200);
    setTimeout(syncPreviewContext, 500);
  }

  function revealModalForRestore(containerSelector) {
    if (!containerSelector) return false;
    var modal;
    try {
      modal = document.querySelector(containerSelector);
    } catch (e) {
      return false;
    }
    if (!modal) return false;
    var hideClasses = ['hidden', 'invisible', 'd-none', 'hide', 'modal-hide', 'is-hidden', 'closed', 'collapse'];
    for (var i = 0; i < hideClasses.length; i++) {
      modal.classList.remove(hideClasses[i]);
    }
    modal.removeAttribute('hidden');
    modal.setAttribute('aria-hidden', 'false');
    try {
      if (window.getComputedStyle(modal).display === 'none') {
        modal.style.display = /\\bmodal\\b/i.test(modal.className || '') ? 'flex' : 'block';
      }
    } catch (e) {
      modal.style.display = 'block';
    }
    return true;
  }

  function activateViewContextForRestore(key) {
    if (!key) return Promise.resolve();
    if (key.indexOf('hash:') === 0) {
      var nextHash = key.slice(5);
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
      return new Promise(function (resolve) { setTimeout(resolve, 280); });
    }
    if (key.indexOf('nav:') === 0) {
      var target = key.slice(4);
      try {
        var links = document.querySelectorAll('a[href], [data-route], [data-view], [data-module], .nav-link, .menu-item, .sidebar a');
        for (var i = 0; i < links.length; i++) {
          var node = links[i];
          var href = node.getAttribute('href') || '';
          var route = node.getAttribute('data-route') || node.getAttribute('data-view') || node.getAttribute('data-module') || '';
          var text = (node.textContent || '').trim().replace(/\\s+/g, ' ');
          if (href === target || route === target || text === target || (href && href.indexOf(target) >= 0)) {
            node.click();
            return new Promise(function (resolve) { setTimeout(resolve, 380); });
          }
        }
      } catch (e) {}
      return Promise.resolve();
    }
    if (key.indexOf('panel:') === 0) {
      var panelSel = key.slice(6);
      try {
        var panel = document.querySelector(panelSel);
        if (panel) {
          var hideClasses = ['hidden', 'invisible', 'd-none', 'hide', 'collapse', 'is-hidden', 'closed'];
          for (var j = 0; j < hideClasses.length; j++) {
            panel.classList.remove(hideClasses[j]);
          }
          panel.removeAttribute('hidden');
          panel.setAttribute('aria-hidden', 'false');
          try {
            if (window.getComputedStyle(panel).display === 'none') {
              panel.style.display = 'block';
            }
          } catch (e2) {
            panel.style.display = 'block';
          }
          if (panel.id) {
            var tab = document.querySelector('[aria-controls="' + cssEscape(panel.id) + '"], [href="#' + cssEscape(panel.id) + '"]');
            if (tab) tab.click();
          }
          return new Promise(function (resolve) { setTimeout(resolve, 280); });
        }
      } catch (e3) {}
    }
    return Promise.resolve();
  }

  function restorePreviewContext(payload) {
    var viewKey = payload && payload.viewContextKey ? String(payload.viewContextKey) : '';
    var modalSelector = payload && payload.modalContainerSelector ? String(payload.modalContainerSelector) : '';
    suppressAutoContextSync = true;
    return activateViewContextForRestore(viewKey)
      .then(function () {
        if (modalSelector) revealModalForRestore(modalSelector);
        return new Promise(function (resolve) { setTimeout(resolve, modalSelector ? 220 : 80); });
      })
      .then(function () {
        post('protope-preview-context', {
          modalContainerSelector: modalSelector || findTopVisibleModalSelector(),
          viewContextKey: viewKey || resolveViewContextKey(null)
        });
        suppressAutoContextSync = false;
      })
      .catch(function () {
        suppressAutoContextSync = false;
        syncPreviewContext();
      });
  }

  window.setTimeout(function () {
    if (suppressAutoContextSync) {
      suppressAutoContextSync = false;
      syncPreviewContext();
    }
  }, 2500);

  document.addEventListener('click', function () {
    schedulePreviewContextSync();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setTimeout(syncPreviewContext, 100);
  }, true);

  window.addEventListener('hashchange', schedulePreviewContextSync);

  function isInPageHash(href) {
    var trimmed = String(href || '').trim();
    return trimmed.charAt(0) === '#' && trimmed.length > 1;
  }

  function isPrototypeHtmlPath(pathname) {
    var last = String(pathname || '').split('/').pop() || '';
    return /\.html?$/i.test(last);
  }

  function isLocalDevHost(hostname) {
    return /^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/i.test(hostname);
  }

  /** Collapse same-origin dev-server .html URLs to a relative preview path. */
  function toPreviewRelativeHref(href) {
    var trimmed = String(href || '').trim();
    if (!trimmed) return trimmed;
    try {
      var url = new URL(trimmed, window.location.href);
      if (isLocalDevHost(url.hostname) && isPrototypeHtmlPath(url.pathname)) {
        var pathOnly = url.pathname.replace(/^\\/+/, '') || 'index.html';
        return pathOnly + url.search + url.hash;
      }
    } catch (e) {}
    return trimmed;
  }

  function isParentAppNavigation(href) {
    var trimmed = String(href || '').trim();
    if (!trimmed || trimmed === '#' || trimmed === '/' || trimmed === './' || trimmed === '../') {
      return true;
    }
    if (/^(blob:|file:|about:)/i.test(trimmed)) return true;
    if (/^https?:/i.test(trimmed) || trimmed.indexOf('//') === 0) {
      try {
        var url = new URL(trimmed, window.location.href);
        if (isLocalDevHost(url.hostname)) {
          if (isPrototypeHtmlPath(url.pathname)) return false;
          return true;
        }
      } catch (e) {}
      return false;
    }
    return false;
  }

  /** True when href should load another preview page (not in-page anchors or SPA placeholders). */
  function shouldPreviewNavigate(href) {
    var trimmed = String(href == null ? '' : href).trim();
    if (!trimmed || trimmed === '#') return false;
    if (isInPageHash(trimmed)) return false;
    if (/^javascript:/i.test(trimmed)) return false;
    if (isParentAppNavigation(trimmed)) return false;
    return true;
  }

  function interceptNavigation(href) {
    var trimmed = toPreviewRelativeHref(href);
    if (!shouldPreviewNavigate(trimmed)) return false;
    if (/^https?:/i.test(trimmed) || trimmed.indexOf('//') === 0) {
      post('protope-preview-external', { href: trimmed });
      return true;
    }
    if (isHttpPreview) return false;
    post('protope-preview-navigate', { href: trimmed });
    return true;
  }

  try {
    var originalOpen = window.open;
    if (typeof originalOpen === 'function') {
      window.open = function (url, target, features) {
        var href = String(url || '');
        if (href && interceptNavigation(href)) return null;
        return originalOpen.call(window, href, target, features);
      };
    }
  } catch (e) {}

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0) return;
    var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href') || '';
    if (!interceptNavigation(href)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  }, true);

  document.addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    var form = e.target;
    if (!form || !form.getAttribute) return;
    var action = form.getAttribute('action') || '';
    if (!interceptNavigation(action)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  }, true);

  window.addEventListener('message', function (e) {
    var data = e.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'protope-set-preview-mode' && data.mode) {
      window.__protopePreviewMode = data.mode;
      if (data.mode !== 'create') clearHover();
    }
    if (data.type === 'protope-set-select-element' && typeof data.enabled === 'boolean') {
      window.__protopeSelectElement = data.enabled;
      if (!data.enabled) clearHover();
    }
    if (data.type === 'protope-sync-preview-context') {
      schedulePreviewContextSync();
    }
    if (data.type === 'protope-restore-preview-context') {
      restorePreviewContext(data);
    }
  });

  document.addEventListener(
    'click',
    function (e) {
      if (e.button !== 0) return;
      var mode = window.__protopePreviewMode || 'create';
      if (mode !== 'create') return;
      if (!window.__protopeSelectElement) return;
      var el = e.target;
      if (!isInspectable(el)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      clearHover();

      var outerHtml = el.outerHTML || '';
      if (outerHtml.length > 12000) {
        outerHtml = outerHtml.slice(0, 12000) + '\\n<!-- truncated -->';
      }
      var modalCtx = modalContextForElement(el);
      var viewContextKey = modalCtx.modalContainerSelector ? null : resolveViewContextKey(el);

      post('protope-preview-element-select', {
        selector: buildSelector(el),
        tagName: el.tagName.toLowerCase(),
        label: buildLabel(el),
        outerHtml: outerHtml,
        clientX: e.clientX,
        clientY: e.clientY,
        modalContainerSelector: modalCtx.modalContainerSelector || undefined,
        openTriggerSelector: modalCtx.openTriggerSelector || undefined,
        viewContextKey: viewContextKey || undefined
      });
    },
    true
  );

  document.addEventListener(
    'mouseover',
    function (e) {
      var mode = window.__protopePreviewMode || 'create';
      if (mode !== 'create') return;
      if (!window.__protopeSelectElement) return;
      var el = e.target;
      if (!isInspectable(el)) return;
      if (hoveredEl === el) return;
      clearHover();
      hoveredEl = el;
      el.style.outline = '2px solid rgba(99, 102, 241, 0.95)';
      el.style.outlineOffset = '2px';
    },
    true
  );

  // Forward ctrl/meta + wheel to parent so canvas-mode zoom works even when
  // the cursor sits over an iframe (parent capture listener never fires for
  // events that happen inside another browsing context).
  window.addEventListener(
    'wheel',
    function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      try {
        var frame = window.frameElement;
        if (!frame) return;
        e.preventDefault();
        var rect = frame.getBoundingClientRect();
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            {
              type: 'protope-canvas-wheel-zoom',
              deltaY: e.deltaY,
              parentClientX: rect.left + e.clientX,
              parentClientY: rect.top + e.clientY
            },
            '*'
          );
        }
      } catch (err) {
        // cross-origin or detached frame — ignore
      }
    },
    { passive: false, capture: true }
  );

  document.addEventListener(
    'mouseout',
    function (e) {
      if (!hoveredEl) return;
      if (e.relatedTarget && hoveredEl.contains(e.relatedTarget)) return;
      clearHover();
    },
    true
  );

  document.addEventListener(
    'mousedown',
    function (e) {
      if (e.button !== 0) return;
      var mode = window.__protopePreviewMode || 'create';
      if (mode === 'preview') return;
      post('protope-preview-blank-click', {});
    },
    true
  );

  document.addEventListener(
    'contextmenu',
    function (e) {
      var mode = window.__protopePreviewMode || 'create';
      var el = e.target;

      if (mode === 'preview') return;

      if (mode === 'requirements') {
        e.preventDefault();
        e.stopPropagation();
        clearHover();

        var target = isInspectable(el) ? el : document.body;
        var isPage = target === document.body;
        var outerHtml = target.outerHTML || '';
        if (outerHtml.length > 12000) {
          outerHtml = outerHtml.slice(0, 12000) + '\\n<!-- truncated -->';
        }
        var modalCtx = isPage ? { modalContainerSelector: '', openTriggerSelector: '' } : modalContextForElement(target);
        var viewContextKey = modalCtx.modalContainerSelector ? null : resolveViewContextKey(isPage ? null : target);

        post('protope-preview-element-menu', {
          selector: isPage ? 'body' : buildSelector(target),
          tagName: isPage ? 'page' : target.tagName.toLowerCase(),
          label: isPage ? '页面' : buildLabel(target),
          outerHtml: outerHtml,
          clientX: e.clientX,
          clientY: e.clientY,
          modalContainerSelector: modalCtx.modalContainerSelector || undefined,
          openTriggerSelector: modalCtx.openTriggerSelector || undefined,
          viewContextKey: viewContextKey || undefined
        });
        return;
      }

      if (!isInspectable(el)) return;

      e.preventDefault();
      e.stopPropagation();
      clearHover();

      var outerHtml = el.outerHTML || '';
      if (outerHtml.length > 12000) {
        outerHtml = outerHtml.slice(0, 12000) + '\\n<!-- truncated -->';
      }
      var modalCtx = modalContextForElement(el);
      var viewContextKey = modalCtx.modalContainerSelector ? null : resolveViewContextKey(el);

      post('protope-preview-element-menu', {
        selector: buildSelector(el),
        tagName: el.tagName.toLowerCase(),
        label: buildLabel(el),
        outerHtml: outerHtml,
        clientX: e.clientX,
        clientY: e.clientY,
        modalContainerSelector: modalCtx.modalContainerSelector || undefined,
        openTriggerSelector: modalCtx.openTriggerSelector || undefined,
        viewContextKey: viewContextKey || undefined
      });
    },
    true
  );
})();
</script>`

export const PREVIEW_REQUIREMENT_HIGHLIGHT_SCRIPT = `<script data-protope-requirement-highlight>
(function () {
  var highlightBox = null;
  var highlightLabel = null;
  var highlightedEl = null;
  var repositionHandler = null;

  function clearRequirementHighlight() {
    if (repositionHandler) {
      window.removeEventListener('scroll', repositionHandler, true);
      window.removeEventListener('resize', repositionHandler);
      repositionHandler = null;
    }
    if (highlightBox && highlightBox.parentNode) {
      highlightBox.parentNode.removeChild(highlightBox);
    }
    if (highlightLabel && highlightLabel.parentNode) {
      highlightLabel.parentNode.removeChild(highlightLabel);
    }
    highlightBox = null;
    highlightLabel = null;
    highlightedEl = null;
  }

  function resolveTarget(payload) {
    if (payload.selector === 'body' || payload.targetType === 'page') {
      return document.body;
    }
    try {
      return document.querySelector(payload.selector);
    } catch (e) {
      return null;
    }
  }

  function isVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) return false;
    try {
      var style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    } catch (e) {}
    return true;
  }

  function revealModal(containerSelector) {
    if (!containerSelector) return false;
    var modal;
    try {
      modal = document.querySelector(containerSelector);
    } catch (e) {
      return false;
    }
    if (!modal) return false;

    var hideClasses = ['hidden', 'invisible', 'd-none', 'hide', 'modal-hide', 'is-hidden', 'closed', 'collapse'];
    for (var i = 0; i < hideClasses.length; i++) {
      modal.classList.remove(hideClasses[i]);
    }

    modal.removeAttribute('hidden');
    modal.setAttribute('aria-hidden', 'false');

    try {
      if (window.getComputedStyle(modal).display === 'none') {
        modal.style.display = /\\bmodal\\b/i.test(modal.className || '') ? 'flex' : 'block';
      }
    } catch (e) {
      modal.style.display = 'block';
    }

    var backdrop = document.querySelector('.modal-backdrop, .overlay-backdrop, [data-modal-backdrop]');
    if (backdrop) {
      backdrop.classList.remove('hidden', 'd-none', 'hide');
      backdrop.removeAttribute('hidden');
      try {
        if (window.getComputedStyle(backdrop).display === 'none') {
          backdrop.style.display = 'block';
        }
      } catch (e2) {}
    }

    return true;
  }

  function clickOpenTrigger(selector) {
    if (!selector) return Promise.resolve(false);
    try {
      var btn = document.querySelector(selector);
      if (!btn) return Promise.resolve(false);
      btn.click();
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(true); }, 350);
      });
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function revealViewPanel(panel) {
    if (!panel) return false;
    var hideClasses = ['hidden', 'invisible', 'd-none', 'hide', 'collapse', 'is-hidden', 'closed'];
    for (var i = 0; i < hideClasses.length; i++) {
      panel.classList.remove(hideClasses[i]);
    }
    panel.removeAttribute('hidden');
    panel.setAttribute('aria-hidden', 'false');
    try {
      if (window.getComputedStyle(panel).display === 'none') {
        panel.style.display = 'block';
      }
    } catch (e) {
      panel.style.display = 'block';
    }
    if (panel.id) {
      try {
        var tab = document.querySelector('[aria-controls="' + cssEscape(panel.id) + '"], [href="#' + cssEscape(panel.id) + '"]');
        if (tab) tab.click();
      } catch (e2) {}
    }
    return true;
  }

  function activateViewContext(key) {
    if (!key) return Promise.resolve();
    if (key.indexOf('hash:') === 0) {
      var nextHash = key.slice(5);
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
      return new Promise(function (resolve) { setTimeout(resolve, 250); });
    }
    if (key.indexOf('nav:') === 0) {
      var target = key.slice(4);
      try {
        var links = document.querySelectorAll('a[href], [data-route], [data-view], [data-module], .nav-link, .menu-item, .sidebar a');
        for (var i = 0; i < links.length; i++) {
          var node = links[i];
          var href = node.getAttribute('href') || '';
          var route = node.getAttribute('data-route') || node.getAttribute('data-view') || node.getAttribute('data-module') || '';
          var text = (node.textContent || '').trim().replace(/\\s+/g, ' ');
          if (href === target || route === target || text === target || (href && href.indexOf(target) >= 0)) {
            node.click();
            return new Promise(function (resolve) { setTimeout(resolve, 350); });
          }
        }
      } catch (e) {}
      return Promise.resolve();
    }
    if (key.indexOf('panel:') === 0) {
      var panelSel = key.slice(6);
      try {
        var panel = document.querySelector(panelSel);
        if (panel) {
          revealViewPanel(panel);
          return new Promise(function (resolve) { setTimeout(resolve, 250); });
        }
      } catch (e) {}
    }
    return Promise.resolve();
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') {
      return window.CSS.escape(value);
    }
    return String(value).replace(/[^a-zA-Z0-9_-]/g, '\\\\$&');
  }

  function postHighlightFailed(payload, reason) {
    try {
      window.parent.postMessage({
        type: 'protope-highlight-failed',
        reason: reason,
        selector: payload.selector,
        modalContainerSelector: payload.modalContainerSelector,
        requestId: payload.requestId
      }, '*');
    } catch (e) {}
  }

  function repositionHighlight() {
    if (!highlightBox || !highlightLabel || !highlightedEl) return;
    var rect = highlightedEl.getBoundingClientRect();
    var width = Math.max(rect.width, 2);
    var height = Math.max(rect.height, 2);

    highlightBox.style.top = rect.top + 'px';
    highlightBox.style.left = rect.left + 'px';
    highlightBox.style.width = width + 'px';
    highlightBox.style.height = height + 'px';

    highlightLabel.textContent = highlightLabel.getAttribute('data-label') || '';
    var labelHeight = highlightLabel.offsetHeight || 22;
    var labelTop = rect.top - labelHeight;
    var attachInside = labelTop < 0;
    if (attachInside) labelTop = rect.top;

    highlightLabel.style.left = rect.left + 'px';
    highlightLabel.style.top = labelTop + 'px';
    highlightLabel.style.borderRadius = attachInside ? '4px 0 4px 0' : '4px 4px 0 0';
  }

  function drawHighlight(el, payload) {
    highlightedEl = el;
    try {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    } catch (e) {}

    highlightBox = document.createElement('div');
    highlightBox.setAttribute('data-protope-highlight-box', 'true');
    highlightBox.style.cssText =
      'position:fixed;box-sizing:border-box;pointer-events:none;z-index:999998;' +
      'border:2px solid rgba(16,185,129,0.95);background:rgba(16,185,129,0.08);';

    highlightLabel = document.createElement('div');
    highlightLabel.setAttribute('data-protope-highlight-label', 'true');
    highlightLabel.setAttribute('data-label', payload.name || '需求');
    highlightLabel.textContent = payload.name || '需求';
    highlightLabel.style.cssText =
      'position:fixed;pointer-events:none;z-index:999999;max-width:min(240px,90vw);' +
      'padding:2px 8px;font:12px/1.4 system-ui,-apple-system,sans-serif;color:#fff;' +
      'background:rgba(16,185,129,0.95);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    document.body.appendChild(highlightBox);
    document.body.appendChild(highlightLabel);

    repositionHandler = repositionHighlight;
    window.addEventListener('scroll', repositionHandler, true);
    window.addEventListener('resize', repositionHandler);
    setTimeout(repositionHighlight, 0);
    setTimeout(repositionHighlight, 200);
    setTimeout(repositionHighlight, 500);
  }

  function attemptHighlight(payload, attempt) {
    attempt = attempt || 0;
    var maxAttempts =
      payload.modalContainerSelector || payload.openTriggerSelector || payload.viewContextKey ? 14 : 10;

    if (payload.modalContainerSelector) {
      revealModal(payload.modalContainerSelector);
    }

    var el = resolveTarget(payload);
    if (el && !isVisible(el) && payload.modalContainerSelector) {
      revealModal(payload.modalContainerSelector);
      el = resolveTarget(payload);
    }

    if (el && isVisible(el)) {
      drawHighlight(el, payload);
      return;
    }

    if (attempt < maxAttempts) {
      var delay = 120 + attempt * 120;
      setTimeout(function () {
        attemptHighlight(payload, attempt + 1);
      }, delay);
      return;
    }

    postHighlightFailed(payload, el ? 'not-visible' : 'not-found');
  }

  function highlightRequirement(payload) {
    clearRequirementHighlight();

    var runHighlight = function () {
      var hasModal = Boolean(payload.modalContainerSelector || payload.openTriggerSelector);
      if (!hasModal) {
        attemptHighlight(payload, 0);
        return;
      }

      Promise.resolve()
        .then(function () {
          if (payload.openTriggerSelector) {
            return clickOpenTrigger(payload.openTriggerSelector);
          }
          return false;
        })
        .then(function () {
          if (payload.modalContainerSelector) {
            revealModal(payload.modalContainerSelector);
          }
          var initialDelay = payload.openTriggerSelector ? 250 : 120;
          setTimeout(function () {
            attemptHighlight(payload, 0);
          }, initialDelay);
        });
    };

    if (payload.viewContextKey) {
      activateViewContext(payload.viewContextKey).then(runHighlight);
      return;
    }

    runHighlight();
  }

  window.addEventListener('message', function (e) {
    var data = e.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'protope-highlight-requirement') {
      highlightRequirement(data);
    }
    if (data.type === 'protope-clear-requirement-highlight') {
      clearRequirementHighlight();
    }
  });
})();
</script>`

export const PREVIEW_CHART_BOOTSTRAP_SCRIPT = `<script data-protope-chart-bootstrap>
(function () {
  if (window.__protopeChartBootstrap) return;
  window.__protopeChartBootstrap = true;

  function refreshCharts() {
    try {
      window.dispatchEvent(new Event('resize'));
    } catch (e) {}

    try {
      if (typeof window.Chart !== 'undefined' && typeof window.Chart.getChart === 'function') {
        document.querySelectorAll('canvas').forEach(function (canvas) {
          var inst = window.Chart.getChart(canvas);
          if (inst) inst.resize();
        });
      }
    } catch (e) {}

    try {
      if (typeof window.echarts !== 'undefined') {
        document.querySelectorAll('[_echarts_instance_]').forEach(function (el) {
          var inst = window.echarts.getInstanceByDom(el);
          if (inst) inst.resize();
        });
      }
    } catch (e) {}

    try {
      if (typeof window.chart !== 'undefined' && typeof window.chart.resize === 'function') {
        window.chart.resize();
      }
    } catch (e) {}

    try {
      if (typeof window.G2 !== 'undefined' && typeof window.G2.registerTheme === 'function') {
        document.querySelectorAll('canvas').forEach(function (canvas) {
          var chart = canvas.__g2Instance__;
          if (chart && typeof chart.changeSize === 'function') {
            chart.changeSize(canvas.clientWidth, canvas.clientHeight);
          }
        });
      }
    } catch (e) {}
  }

  function scheduleRefresh() {
    refreshCharts();
    setTimeout(refreshCharts, 150);
    setTimeout(refreshCharts, 600);
  }

  window.addEventListener('load', scheduleRefresh);

  if (typeof ResizeObserver !== 'undefined' && document.documentElement) {
    new ResizeObserver(function () {
      refreshCharts();
    }).observe(document.documentElement);
  }
})();
</script>`

export const PREVIEW_REQUIREMENT_MARKERS_SCRIPT = `<script data-protope-requirement-markers>
(function () {
  var markerLayers = [];
  var markerData = [];
  var repositionHandler = null;

  function post(type, payload) {
    window.parent.postMessage(Object.assign({ type: type }, payload || {}), '*');
  }

  function clearMarkers() {
    if (repositionHandler) {
      window.removeEventListener('scroll', repositionHandler, true);
      window.removeEventListener('resize', repositionHandler);
      repositionHandler = null;
    }
    markerLayers.forEach(function (node) {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
    markerLayers = [];
    markerData = [];
  }

  function resolveTarget(selector, targetType) {
    if (selector === 'body' || targetType === 'page') return document.body;
    try {
      return document.querySelector(selector);
    } catch (e) {
      return null;
    }
  }

  function repositionMarkers() {
    markerData.forEach(function (entry) {
      if (!entry.el || !entry.box || !entry.label) return;
      var rect = entry.el.getBoundingClientRect();
      entry.box.style.top = rect.top + 'px';
      entry.box.style.left = rect.left + 'px';
      entry.box.style.width = Math.max(rect.width, 2) + 'px';
      entry.box.style.height = Math.max(rect.height, 2) + 'px';

      entry.label.textContent = entry.name || '需求';
      var labelHeight = entry.label.offsetHeight || 20;
      var labelTop = rect.top - labelHeight;
      var inside = labelTop < 0;
      if (inside) labelTop = rect.top;
      entry.label.style.left = rect.left + 'px';
      entry.label.style.top = labelTop + 'px';
      entry.label.style.borderRadius = inside ? '3px 0 3px 0' : '3px 3px 0 0';
    });
  }

  function renderMarkers(markers) {
    clearMarkers();
    (markers || []).forEach(function (item) {
      var el = resolveTarget(item.selector, item.targetType);
      if (!el) return;

      var box = document.createElement('div');
      box.setAttribute('data-protope-req-marker-box', item.id);
      box.style.cssText =
        'position:fixed;pointer-events:none;z-index:999988;box-sizing:border-box;' +
        'border:2px solid rgba(245,158,11,0.92);background:rgba(245,158,11,0.12);';

      var label = document.createElement('div');
      label.setAttribute('data-protope-req-marker-label', item.id);
      label.textContent = item.name || '需求';
      label.style.cssText =
        'position:fixed;pointer-events:none;z-index:999989;max-width:min(200px,88vw);' +
        'padding:1px 7px;font:11px/1.4 system-ui,-apple-system,sans-serif;color:#fff;' +
        'background:rgba(245,158,11,0.94);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

      document.body.appendChild(box);
      document.body.appendChild(label);
      markerLayers.push(box, label);
      markerData.push({ id: item.id, el: el, box: box, label: label, name: item.name });
    });

    repositionHandler = repositionMarkers;
    window.addEventListener('scroll', repositionHandler, true);
    window.addEventListener('resize', repositionHandler);
    setTimeout(repositionMarkers, 0);
    setTimeout(repositionMarkers, 300);
  }

  function findRequirementAtTarget(target) {
    if (!target || target.nodeType !== 1) return null;
    var bestId = null;
    var bestArea = Infinity;
    markerData.forEach(function (entry) {
      if (!entry.el) return;
      if (entry.el === target || entry.el.contains(target)) {
        var rect = entry.el.getBoundingClientRect();
        var area = rect.width * rect.height;
        if (area < bestArea) {
          bestArea = area;
          bestId = entry.id;
        }
      }
    });
    return bestId;
  }

  document.addEventListener(
    'contextmenu',
    function (e) {
      if ((window.__protopePreviewMode || 'create') !== 'preview') return;
      var id = findRequirementAtTarget(e.target);
      if (!id) return;
      e.preventDefault();
      e.stopPropagation();
      post('protope-preview-requirement-open', {
        requirementId: id,
        clientX: e.clientX,
        clientY: e.clientY
      });
    },
    true
  );

  document.addEventListener(
    'click',
    function (e) {
      if ((window.__protopePreviewMode || 'create') !== 'preview') return;
      if (e.button !== 0) return;
      post('protope-preview-requirement-dismiss', {});
    },
    true
  );

  window.addEventListener('message', function (e) {
    var data = e.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'protope-set-requirement-markers') {
      renderMarkers(data.markers);
    }
    if (data.type === 'protope-clear-requirement-markers') {
      clearMarkers();
    }
  });
})();
</script>`

export interface PreviewElementContext {
  selector: string
  tagName: string
  label: string
  outerHtml: string
  clientX: number
  clientY: number
  modalContainerSelector?: string
  openTriggerSelector?: string
  viewContextKey?: string
}

export interface RequirementHighlightPayload {
  selector: string
  name: string
  targetType: 'page' | 'element'
  modalContainerSelector?: string
  openTriggerSelector?: string
  viewContextKey?: string
  requestId?: number
}

export type PreviewInteractionMode = 'create' | 'requirements' | 'preview'

export function injectPreviewRuntime(
  html: string,
  mode: PreviewInteractionMode = 'create'
): string {
  if (html.includes('data-protope-preview-runtime')) {
    return html.replace(
      /window\.__protopePreviewMode\s*=\s*[^;]+;/,
      `window.__protopePreviewMode=${JSON.stringify(mode)};`
    )
  }

  const modeScript = `<script>window.__protopePreviewMode=${JSON.stringify(mode)};</script>`
  const scripts = `${modeScript}${PREVIEW_RUNTIME_SCRIPT}${PREVIEW_REQUIREMENT_HIGHLIGHT_SCRIPT}${PREVIEW_REQUIREMENT_MARKERS_SCRIPT}${PREVIEW_CHART_BOOTSTRAP_SCRIPT}`

  const withRuntime = (() => {
    if (/<head[^>]*>/i.test(html)) {
      return html.replace(/<head[^>]*>/i, (match) => `${match}${scripts}`)
    }

    if (/<\/body>/i.test(html)) {
      return html.replace(/<\/body>/i, `${scripts}</body>`)
    }

    if (/<\/html>/i.test(html)) {
      return html.replace(/<\/html>/i, `${scripts}</html>`)
    }

    return `${html}\n${scripts}`
  })()

  return withRuntime
}
