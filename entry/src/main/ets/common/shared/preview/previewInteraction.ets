/** 预览交互脚本：元素选取、需求高亮与标记（Phase 9，对齐 spec §13.2） */
export function buildPreviewInteractionScript(pagePath: string): string {
  const safePath: string = pagePath.replace(/\\/g, '/');
  return `(function(){
  if (window.__protopeInteractionRuntime) return;
  window.__protopeInteractionRuntime = true;

  var PAGE_PATH = ${JSON.stringify(safePath)};
  var native = window.protopeNative;
  var hoveredEl = null;
  var config = {
    mode: 'create',
    selectElement: false,
    markersVisible: false,
    markers: [],
    highlight: null
  };

  function notifyNative(method, payload) {
    if (!native || typeof native[method] !== 'function') return;
    try {
      native[method](JSON.stringify(payload || {}));
    } catch (err) {}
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
        var siblings = Array.from(parent.children).filter(function(child) {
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
    if (!el || el.nodeType !== 1) return '元素';
    if (el === document.body) return '页面';
    var tag = el.tagName.toLowerCase();
    var text = (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 24);
    if (text) return '<' + tag + '> ' + text;
    if (el.id) return '<' + tag + '#' + el.id + '>';
    return '<' + tag + '>';
  }

  function isInspectable(el) {
    return el && el.nodeType === 1 && el !== document.documentElement;
  }

  function isModalContainer(el) {
    if (!el || el.nodeType !== 1 || el === document.body) return false;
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

  function modalContextForElement(el) {
    if (!isInspectable(el) || el === document.body) {
      return { modalContainerSelector: '', openTriggerSelector: '' };
    }
    var modalEl = findModalContainer(el);
    if (!modalEl) return { modalContainerSelector: '', openTriggerSelector: '' };
    return { modalContainerSelector: buildSelector(modalEl), openTriggerSelector: '' };
  }

  function resolveViewContextKey(fromElement) {
    var hash = window.location.hash;
    if (hash && hash.length > 1) return 'hash:' + hash;
    return null;
  }

  function clearHover() {
    if (!hoveredEl) return;
    hoveredEl.style.outline = '';
    hoveredEl.style.outlineOffset = '';
    hoveredEl = null;
  }

  function buildElementPayload(el) {
    var isPage = el === document.body;
    var modalCtx = isPage ? { modalContainerSelector: '', openTriggerSelector: '' } : modalContextForElement(el);
    var viewContextKey = modalCtx.modalContainerSelector ? null : resolveViewContextKey(isPage ? null : el);
    return {
      selector: isPage ? 'body' : buildSelector(el),
      tagName: isPage ? 'page' : el.tagName.toLowerCase(),
      label: isPage ? '页面' : buildLabel(el),
      modalContainerSelector: modalCtx.modalContainerSelector || undefined,
      openTriggerSelector: modalCtx.openTriggerSelector || undefined,
      viewContextKey: viewContextKey || undefined
    };
  }

  function postPreviewContext() {
    notifyNative('onPreviewContext', {
      pagePath: PAGE_PATH,
      modalContainerSelector: findTopVisibleModalSelector(),
      viewContextKey: resolveViewContextKey(null)
    });
  }

  function findTopVisibleModalSelector() {
    var selectors = ['[role="dialog"]', '[aria-modal="true"]', '[data-modal]', '.modal', '.dialog', '.popup'];
    for (var s = 0; s < selectors.length; s++) {
      try {
        var nodes = document.querySelectorAll(selectors[s]);
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (!el || !el.getBoundingClientRect) continue;
          var rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) return buildSelector(el);
        }
      } catch (e) {}
    }
    return null;
  }

  var highlightBox = null;
  var highlightLabel = null;
  var highlightedEl = null;
  var activeHighlightKey = '';
  var markerLayers = [];
  var markerData = [];

  function buildHighlightKey(payload) {
    if (!payload) return '';
    return String(payload.requestId || 0) + '|' + (payload.selector || '') + '|' + (payload.name || '');
  }

  function clearRequirementHighlight() {
    if (highlightBox && highlightBox.parentNode) highlightBox.parentNode.removeChild(highlightBox);
    if (highlightLabel && highlightLabel.parentNode) highlightLabel.parentNode.removeChild(highlightLabel);
    highlightBox = null;
    highlightLabel = null;
    highlightedEl = null;
    activeHighlightKey = '';
  }

  function clearMarkers() {
    for (var i = 0; i < markerLayers.length; i++) {
      if (markerLayers[i].parentNode) markerLayers[i].parentNode.removeChild(markerLayers[i]);
    }
    markerLayers = [];
    markerData = [];
  }

  function resolveTarget(payload) {
    if (!payload) return null;
    if (payload.selector === 'body' || payload.targetType === 'page') return document.body;
    try { return document.querySelector(payload.selector); } catch (e) { return null; }
  }

  function positionHighlight(el, name) {
    if (!el || !highlightBox || !highlightLabel) return;
    var rect = el.getBoundingClientRect();
    highlightBox.style.top = rect.top + 'px';
    highlightBox.style.left = rect.left + 'px';
    highlightBox.style.width = Math.max(rect.width, 2) + 'px';
    highlightBox.style.height = Math.max(rect.height, 2) + 'px';
    highlightLabel.textContent = name || '需求';
    var labelHeight = highlightLabel.offsetHeight || 22;
    var labelTop = rect.top - labelHeight;
    if (labelTop < 0) labelTop = rect.top;
    highlightLabel.style.left = rect.left + 'px';
    highlightLabel.style.top = labelTop + 'px';
  }

  function highlightRequirement(payload) {
    var key = buildHighlightKey(payload);
    var el = resolveTarget(payload);
    if (!el) {
      clearRequirementHighlight();
      return;
    }
    if (key.length > 0 && key === activeHighlightKey && highlightedEl === el && highlightBox && highlightLabel) {
      positionHighlight(el, payload.name);
      return;
    }
    clearRequirementHighlight();
    activeHighlightKey = key;
    highlightedEl = el;
    highlightBox = document.createElement('div');
    highlightBox.style.cssText = 'position:fixed;pointer-events:none;z-index:999990;box-sizing:border-box;border:2px solid rgba(0,0,0,0.88);background:rgba(0,0,0,0.08);';
    highlightLabel = document.createElement('div');
    highlightLabel.style.cssText = 'position:fixed;pointer-events:none;z-index:999991;padding:2px 8px;font:11px/1.4 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,0.88);max-width:min(220px,90vw);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    document.body.appendChild(highlightBox);
    document.body.appendChild(highlightLabel);
    positionHighlight(el, payload.name);
  }

  function renderMarkers(markers) {
    clearMarkers();
    if (!config.markersVisible) return;
    (markers || []).forEach(function(item) {
      var el = resolveTarget(item);
      if (!el) return;
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;pointer-events:none;z-index:999988;box-sizing:border-box;border:2px solid rgba(245,158,11,0.92);background:rgba(245,158,11,0.12);';
      var label = document.createElement('div');
      label.textContent = item.name || '需求';
      label.style.cssText = 'position:fixed;pointer-events:none;z-index:999989;padding:1px 7px;font:11px/1.4 system-ui,sans-serif;color:#fff;background:rgba(245,158,11,0.94);max-width:min(200px,88vw);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      document.body.appendChild(box);
      document.body.appendChild(label);
      markerLayers.push(box, label);
      markerData.push({ el: el, box: box, label: label, name: item.name });
    });
    repositionMarkers();
  }

  var markerRepositionPending = false;
  var scrollListenersBound = false;

  function bindScrollListeners() {
    if (scrollListenersBound) return;
    scrollListenersBound = true;
    window.addEventListener('scroll', scheduleRepositionMarkers, true);
    window.addEventListener('resize', scheduleRepositionMarkers);
  }

  function unbindScrollListeners() {
    if (!scrollListenersBound) return;
    scrollListenersBound = false;
    window.removeEventListener('scroll', scheduleRepositionMarkers, true);
    window.removeEventListener('resize', scheduleRepositionMarkers);
  }

  function syncScrollListeners() {
    if (config.markersVisible || config.highlight) {
      bindScrollListeners();
      return;
    }
    unbindScrollListeners();
  }

  function scheduleRepositionMarkers() {
    if (markerRepositionPending) return;
    markerRepositionPending = true;
    requestAnimationFrame(function() {
      markerRepositionPending = false;
      repositionMarkers();
    });
  }

  function repositionMarkers() {
    markerData.forEach(function(entry) {
      if (!entry.el || !entry.box || !entry.label) return;
      var rect = entry.el.getBoundingClientRect();
      entry.box.style.top = rect.top + 'px';
      entry.box.style.left = rect.left + 'px';
      entry.box.style.width = Math.max(rect.width, 2) + 'px';
      entry.box.style.height = Math.max(rect.height, 2) + 'px';
      entry.label.textContent = entry.name || '需求';
      var labelHeight = entry.label.offsetHeight || 20;
      var labelTop = rect.top - labelHeight;
      if (labelTop < 0) labelTop = rect.top;
      entry.label.style.left = rect.left + 'px';
      entry.label.style.top = labelTop + 'px';
    });
    if (highlightedEl && highlightBox && highlightLabel) {
      positionHighlight(highlightedEl, highlightLabel.textContent);
    }
  }

  window.__protopeApplyPreviewConfig = function(next) {
    config.mode = next.mode || 'create';
    config.selectElement = !!next.selectElement;
    config.markersVisible = !!next.markersVisible;
    config.markers = next.markers || [];
    config.highlight = next.highlight || null;
    if (!config.selectElement) clearHover();
    if (config.highlight) highlightRequirement(config.highlight);
    else clearRequirementHighlight();
    if (config.markersVisible) renderMarkers(config.markers);
    else clearMarkers();
    syncScrollListeners();
  };

  document.addEventListener('click', function(e) {
    if (e.button !== 0) return;
    if (config.mode === 'requirements' && config.selectElement) {
      var target = isInspectable(e.target) ? e.target : document.body;
      e.preventDefault();
      e.stopPropagation();
      clearHover();
      notifyNative('onElementSelected', buildElementPayload(target));
      return;
    }
    if (config.mode === 'create' && config.selectElement && isInspectable(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      clearHover();
      notifyNative('onElementSelected', buildElementPayload(e.target));
      return;
    }
    if (config.mode === 'requirements' || config.markersVisible || config.highlight) {
      setTimeout(postPreviewContext, 40);
    }
  }, false);

  document.addEventListener('contextmenu', function(e) {
    if (config.mode !== 'requirements') return;
    e.preventDefault();
    e.stopPropagation();
    clearHover();
    var target = isInspectable(e.target) ? e.target : document.body;
    notifyNative('onElementMenu', buildElementPayload(target));
  }, true);

  document.addEventListener('mouseover', function(e) {
    if (!config.selectElement) return;
    if (config.mode !== 'create' && config.mode !== 'requirements') return;
    var el = e.target;
    if (!isInspectable(el)) return;
    if (hoveredEl === el) return;
    clearHover();
    hoveredEl = el;
    hoveredEl.style.outline = '2px solid rgba(0, 0, 0, 0.88)';
    hoveredEl.style.outlineOffset = '2px';
  }, true);

  document.addEventListener('mouseout', function(e) {
    if (!hoveredEl) return;
    if (e.relatedTarget && hoveredEl.contains(e.relatedTarget)) return;
    clearHover();
  }, true);

  syncScrollListeners();
})();`;
}
