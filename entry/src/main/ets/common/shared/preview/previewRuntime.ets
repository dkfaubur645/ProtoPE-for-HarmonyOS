/** 构建注入 HTML 的预览运行时脚本（Phase 4a/4b，对齐 spec §12.2） */
export function buildPreviewRuntimeScript(pagePath: string): string {
  const safePath: string = pagePath.replace(/\\/g, '/');
  return `(function(){
  var PAGE_PATH = ${JSON.stringify(safePath)};
  var native = window.protopeNative;
  var DEBUG_PREVIEW = false;

  function debugLog(label, detail) {
    if (!DEBUG_PREVIEW) return;
    try { console.log('[ProtoPE Preview]', label, detail || ''); } catch (err) {}
  }

  function isExternal(raw) {
    return /^https?:/i.test(raw) || raw.indexOf('//') === 0 || raw.indexOf('mailto:') === 0 || raw.indexOf('tel:') === 0;
  }

  function isHtmlHref(href) {
    var raw = String(href || '').trim();
    if (!raw || raw.indexOf('#') === 0 || raw.indexOf('javascript:') === 0 || isExternal(raw)) return false;
    var pathPart = raw.split('#')[0].split('?')[0];
    return /\.html$/i.test(pathPart);
  }

  function isHashOnlyNavigation(url) {
    var raw = String(url || '').trim();
    return raw.indexOf('#') === 0;
  }

  function pageHref(href) {
    if (!isHtmlHref(href)) return null;
    var raw = String(href).trim();
    var pathPart = raw.split('#')[0].split('?')[0];
    var query = '';
    var hash = '';
    var qIdx = raw.indexOf('?');
    var hIdx = raw.indexOf('#');
    if (qIdx >= 0 && (hIdx < 0 || qIdx < hIdx)) {
      query = raw.substring(qIdx, hIdx >= 0 ? hIdx : raw.length);
    }
    if (hIdx >= 0) {
      hash = raw.substring(hIdx);
    }
    var baseDir = PAGE_PATH.replace(/[^/]+$/, '');
    var stack = baseDir.split('/').filter(Boolean);
    var parts = pathPart.split('/');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === '' || p === '.') continue;
      if (p === '..') { stack.pop(); continue; }
      stack.push(p);
    }
    return stack.join('/') + query + hash;
  }

  function navigateTo(href) {
    var target = pageHref(href);
    if (!target) return false;
    debugLog('navigateTo', target);
    if (native && native.navigate) {
      native.navigate(target);
      return true;
    }
    return false;
  }

  function getPageNavigationTarget(node) {
    if (!node || !node.getAttribute) return '';
    var attrs = ['href', 'data-href', 'data-url'];
    for (var i = 0; i < attrs.length; i++) {
      var value = node.getAttribute(attrs[i]);
      if (value && isHtmlHref(value)) return value;
    }
    return '';
  }

  function extractInlineNavigation(code) {
    if (!code) return '';
    var text = String(code);
    var patterns = [
      /(?:window\.)?location\.href\s*=\s*['\"]([^'\"]+)['\"]/i,
      /(?:window\.)?location\.assign\(\s*['\"]([^'\"]+)['\"]\s*\)/i,
      /(?:window\.)?location\.replace\(\s*['\"]([^'\"]+)['\"]\s*\)/i,
      /window\.open\(\s*['\"]([^'\"]+)['\"](?:\s*,[^)]*)?\)/i,
      /(?:showPage|showScreen|showView|navigateTo|goToPage|switchPage|openPage)\(\s*['\"]([^'\"]+)['\"]\s*\)/i
    ];
    for (var i = 0; i < patterns.length; i++) {
      var matched = text.match(patterns[i]);
      if (matched && matched[1]) return matched[1];
    }
    return '';
  }

  function handlePageNavigation(rawHref, e) {
    if (!rawHref || !isHtmlHref(rawHref)) {
      return false;
    }
    e.preventDefault();
    e.stopPropagation();
    if (navigateTo(rawHref)) {
      return true;
    }
    debugLog('navigate failed', rawHref);
    return true;
  }

  function findClickNavigationTarget(node) {
    var current = node;
    while (current && current !== document.documentElement) {
      if (current.tagName === 'A') {
        var href = current.getAttribute('href') || '';
        if (href.length > 0 && !isExternal(href)) {
          return href;
        }
      }
      var attrs = ['data-href', 'data-url', 'data-target'];
      for (var i = 0; i < attrs.length; i++) {
        var value = current.getAttribute(attrs[i]) || '';
        if (value.length > 0 && isHtmlHref(value)) {
          return value;
        }
      }
      var onclick = current.getAttribute('onclick') || '';
      var inlineTarget = extractInlineNavigation(onclick);
      if (inlineTarget.length > 0) {
        return inlineTarget;
      }
      current = current.parentElement;
    }
    return '';
  }

  document.addEventListener('click', function(e) {
    if (e.defaultPrevented) {
      return;
    }
    var target = findClickNavigationTarget(e.target);
    if (target.length > 0 && isHtmlHref(target)) {
      handlePageNavigation(target, e);
      return;
    }
    var node = e.target;
    while (node && node !== document.body) {
      if (node.tagName === 'A') {
        var rawHref = node.getAttribute('href') || '';
        if (isExternal(rawHref)) {
          e.preventDefault();
          return;
        }
      }
      node = node.parentElement;
    }
  }, true);

  if (DEBUG_PREVIEW) {
    document.addEventListener('click', function(e) {
      debugLog('click', e.target && e.target.tagName);
    }, true);
    window.addEventListener('hashchange', function() {
      debugLog('hashchange', window.location.hash);
    });
    window.addEventListener('scroll', function() {
      debugLog('scroll', window.scrollY);
    }, true);
  }

  try {
    var originalOpen = window.open;
    window.open = function(url, target, features) {
      if (navigateTo(url)) return null;
      if (originalOpen) return originalOpen.call(window, url, target, features);
      return null;
    };
  } catch (err) {}

  try {
    var loc = window.location;
    var hrefDesc = Object.getOwnPropertyDescriptor(loc, 'href') ||
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(loc), 'href');
    if (hrefDesc && hrefDesc.set) {
      var origSet = hrefDesc.set;
      Object.defineProperty(loc, 'href', {
        configurable: true,
        get: hrefDesc.get ? hrefDesc.get.bind(loc) : function() { return loc.toString(); },
        set: function(v) {
          debugLog('location.href', v);
          if (navigateTo(v)) return;
          if (isHashOnlyNavigation(v)) {
            try { history.replaceState(null, '', v); return; } catch (hashErr) {}
          }
          origSet.call(loc, v);
        }
      });
    }
    var origAssign = loc.assign ? loc.assign.bind(loc) : null;
    if (origAssign) {
      loc.assign = function(url) {
        if (navigateTo(url)) return;
        if (isHashOnlyNavigation(url)) {
          try { history.replaceState(null, '', url); return; } catch (hashErr) {}
        }
        origAssign(url);
      };
    }
    var origReplace = loc.replace ? loc.replace.bind(loc) : null;
    if (origReplace) {
      loc.replace = function(url) {
        if (navigateTo(url)) return;
        if (isHashOnlyNavigation(url)) {
          try { history.replaceState(null, '', url); return; } catch (hashErr) {}
        }
        origReplace(url);
      };
    }
    if (loc.reload) {
      loc.reload = function() {
        debugLog('blocked reload', PAGE_PATH);
      };
    }
  } catch (err) {}

  function notifyReady() {
    if (native && native.onPageReady) {
      native.onPageReady(PAGE_PATH);
    }
  }

  try {
    var storageKey = '__protope_preview__';
    var raw = sessionStorage.getItem(storageKey);
    var bag = raw ? JSON.parse(raw) : {};
    if (!bag[PAGE_PATH]) bag[PAGE_PATH] = {};
    var pageStore = bag[PAGE_PATH];
    var lsProxy = {
      getItem: function(k) { return pageStore[k] || null; },
      setItem: function(k, v) { pageStore[k] = String(v); sessionStorage.setItem(storageKey, JSON.stringify(bag)); },
      removeItem: function(k) { delete pageStore[k]; sessionStorage.setItem(storageKey, JSON.stringify(bag)); },
      clear: function() { pageStore = {}; bag[PAGE_PATH] = pageStore; sessionStorage.setItem(storageKey, JSON.stringify(bag)); }
    };
    try { Object.defineProperty(window, 'localStorage', { value: lsProxy, configurable: true }); } catch (err) {}
  } catch (err) {}

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notifyReady);
  } else {
    notifyReady();
  }
})();`;
}

/** CSP meta，限制外联与脚本来源 */
export function buildPreviewCspMeta(): string {
  return '<meta http-equiv="Content-Security-Policy" content="default-src \'self\' \'unsafe-inline\' data: blob: https://unpkg.com; script-src \'self\' \'unsafe-inline\' https://unpkg.com; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'none\'; frame-src \'none\';">';
}
