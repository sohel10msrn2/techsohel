/* TechSohel popunder gate: first 2 clicks on each view go to the existing
   Adsterra popunder (loaded right after this file in index.html <head>),
   the 3rd click works normally. Loaded BEFORE the popunder script so its
   click listeners can be switched off after click 2, and site handlers
   can be held back on clicks 1-2. */
(function () {
  'use strict';
  var LIMIT = 2;
  var count = 0;
  var exhausted = false;

  function isAdmin() { return location.hash.indexOf('#admin') === 0; }
  function mark() {
    try { document.documentElement.setAttribute('data-popunder-clicks', String(count)); } catch (e) {}
  }
  /* A listener/open is from the popunder chain if its stack comes from an
     external ad script (abscloud.org or a domain it loads), not from this
     site, and not from the bauval.org banner/social-bar code. */
  function fromPopunder() {
    var s = '';
    try { s = new Error().stack || ''; } catch (e) {}
    if (s.indexOf('abscloud.org') !== -1) return true;
    if (s.indexOf('2659f19d28ec7f1bcc2b2c4c2a9a891d') !== -1) return true;
    var external = /https?:\/\/(?!techsohel\.xyz|www\.techsohel\.xyz|bauval\.org|www\.bauval\.org|www\.googletagmanager\.com|fonts\.googleapis\.com)/.test(s);
    var own = s.indexOf(location.host) !== -1 || s.indexOf('popunder-gate.js') !== -1;
    return external && !own;
  }

  var gated = { click: 1, mousedown: 1, mouseup: 1, pointerdown: 1, pointerup: 1, touchstart: 1, touchend: 1 };
  var registry = [];
  var origAdd = EventTarget.prototype.addEventListener;
  var origRemove = EventTarget.prototype.removeEventListener;
  function captureOf(o) { return !!(o && (o === true || o.capture)); }

  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (listener && gated[type]) {
      var pop = fromPopunder();
      var original = listener;
      var wrapped = function (ev) {
        if (!isAdmin()) {
          if (pop) {
            /* Popunder: allowed on gated clicks 1-2 (and the mousedown/
               touchstart just before them), blocked from click 3 on. */
            if (type === 'click' ? !ev.__tsGate : count >= LIMIT) return;
          } else {
            /* Site/other handlers: held back on clicks 1-2 only. */
            if (ev.__tsGate) return;
            if (type !== 'click' && count < LIMIT && ev.__tsGate !== false) {
              /* pre-click events of clicks 1-2; click 3 has count>=LIMIT */
              if (type === 'mousedown' || type === 'pointerdown' || type === 'touchstart') return;
            }
          }
        }
        if (typeof original === 'function') return original.call(this, ev);
        if (original.handleEvent) return original.handleEvent(ev);
      };
      registry.push({ target: this, type: type, original: original, wrapped: wrapped, capture: captureOf(options) });
      return origAdd.call(this, type, wrapped, options);
    }
    return origAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    for (var i = registry.length - 1; i >= 0; i--) {
      var r = registry[i];
      if (r.target === this && r.type === type && r.original === listener && r.capture === captureOf(options)) {
        registry.splice(i, 1);
        return origRemove.call(this, type, r.wrapped, options);
      }
    }
    return origRemove.call(this, type, listener, options);
  };

  var origOpen = window.open;
  window.open = function () {
    if (exhausted && !isAdmin() && fromPopunder()) return null;
    return origOpen.apply(window, arguments);
  };

  function isOverlay(el) {
    if (!el || el.nodeType !== 1 || !el.getBoundingClientRect) return false;
    if (el.id && /sticky|bottomNav|toast|menu|modal|admin/i.test(el.id)) return false;
    var r = el.getBoundingClientRect();
    if (r.width < window.innerWidth * 0.9 || r.height < window.innerHeight * 0.9) return false;
    var pos = '';
    try { pos = getComputedStyle(el).position; } catch (e) {}
    if (pos !== 'fixed' && pos !== 'absolute') return false;
    return !(el.textContent || '').trim();
  }
  function cleanOverlay() {
    if (!exhausted || isAdmin() || !document.body) return;
    var nodes = document.querySelectorAll('body > a, body > div, body > iframe, html > a, html > div');
    for (var i = 0; i < nodes.length; i++) {
      if (isOverlay(nodes[i])) nodes[i].remove();
    }
  }

  /* Capture phase, registered before the popunder script. Clicks 1-2:
     preventDefault blocks post/menu navigation, propagation continues so
     the popunder listener still receives the click and opens the ad;
     site click handlers are held back by the wrapper above. Click 3+
     is left completely alone. */
  origAdd.call(window, 'click', function (ev) {
    if (isAdmin()) return;
    if (ev.button !== undefined && ev.button !== 0) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
    var t = ev.target;
    if (t && t.closest && t.closest('#stickyAdClose')) return;
    if (count < LIMIT) {
      count++;
      ev.__tsGate = true;
      mark();
      var a = t && t.closest ? t.closest('a') : null;
      /* If the popunder overlay anchor itself was clicked, its default
         action IS the ad, so do not preventDefault in that case. */
      if (!isOverlay(a) && !isOverlay(t)) ev.preventDefault();
      if (count >= LIMIT) {
        exhausted = true;
        setTimeout(cleanOverlay, 0);
        setTimeout(cleanOverlay, 350);
        setTimeout(cleanOverlay, 1000);
      }
    } else {
      exhausted = true;
      cleanOverlay();
      var link = t && t.closest ? t.closest('a') : null;
      if (isOverlay(link) || isOverlay(t)) {
        ev.preventDefault();
        ev.stopPropagation();
        cleanOverlay();
        var under = document.elementFromPoint(ev.clientX, ev.clientY);
        if (under && under !== t) under.click();
      }
    }
  }, true);

  /* New view (post / category / home) = first 2 clicks are ads again. */
  origAdd.call(window, 'hashchange', function () {
    count = 0;
    exhausted = false;
    mark();
  });

  function watch() {
    mark();
    if (window.MutationObserver && document.body) {
      new MutationObserver(function () { cleanOverlay(); })
        .observe(document.body, { childList: true });
    }
    setInterval(cleanOverlay, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();
