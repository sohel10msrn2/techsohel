/* TechSohel phone stability + popunder gate. Loaded in index.html
   <head> BEFORE the Adsterra popunder script.
   1) Injects layout-stability CSS immediately (no sideways slide /
      horizontal overflow / zoom jump on phones).
   2) First 2 clicks on each view go to the existing Adsterra popunder;
      the 3rd click works normally. */
(function () {
  'use strict';
  try {
    var meta = document.querySelector('meta[name="viewport"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'viewport'; document.head.appendChild(meta); }
    meta.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
  } catch (e) {}
  var css = [
    'html,body{overflow-x:hidden!important;max-width:100%!important;}',
    'html{-webkit-text-size-adjust:100%;text-size-adjust:100%;}',
    'body{width:100%!important;position:relative!important;touch-action:pan-y pinch-zoom;}',
    '*,*::before,*::after{box-sizing:border-box!important;}',
    'img,video,canvas,svg,iframe,table,pre{max-width:100%!important;}',
    'img,video{height:auto;}',
    'pre,table{display:block;overflow-x:auto;}',
    '.wrap,main,header,footer,.grid,.card,.post-card{max-width:100%!important;}',
    'input,select,textarea{font-size:16px!important;max-width:100%!important;}',
    '.ad-slot{width:100%!important;max-width:100vw!important;overflow:hidden!important;min-height:90px;}',
    '.ad-slot iframe{max-width:100%!important;}',
    '.sticky-ad{left:0!important;right:0!important;width:100%!important;max-width:100vw!important;overflow:hidden!important;}',
    '.bottom-nav{left:0!important;right:0!important;width:100%!important;max-width:100vw!important;transform:none!important;}',
    '.app-row{overflow-x:auto!important;max-width:100%!important;touch-action:pan-x pan-y;}',
    'body>iframe,body>div,body>a{max-width:100vw!important;}',
    '@media(max-width:640px){.ad-slot{min-height:50px;}}'
  ].join('\n');
  function injectCss() {
    try {
      var st = document.getElementById('ts-phone-stability');
      if (!st) { st = document.createElement('style'); st.id = 'ts-phone-stability'; st.textContent = css; }
      (document.head || document.documentElement).appendChild(st);
    } catch (e) {}
  }
  injectCss();
  document.addEventListener('DOMContentLoaded', injectCss);

  var LIMIT = 2, count = 0, exhausted = false;
  var lastAdUrl = '', adOpenedAt = 0;
  function isAdmin() { return location.hash.indexOf('#admin') === 0; }
  function mark() { try { document.documentElement.setAttribute('data-popunder-clicks', String(count)); } catch (e) {} }
  /* Popunder-chain caller = external ad script after removing THIS
     file's own stack frames. (Old code treated any stack containing
     'popunder-gate.js' as the site's own, so the popunder listener was
     held back on clicks 1-2 and released on click 3.) */
  function fromPopunder() {
    var s = '';
    try { s = new Error().stack || ''; } catch (e) {}
    s = s.split('\n').filter(function (l) { return l.indexOf('popunder-gate.js') === -1; }).join('\n');
    if (s.indexOf('abscloud.org') !== -1) return true;
    if (s.indexOf('2659f19d28ec7f1bcc2b2c4c2a9a891d') !== -1) return true;
    if (s.indexOf(location.host) !== -1) return false;
    return /https?:\/\/(?!bauval\.org|www\.bauval\.org|www\.googletagmanager\.com|fonts\.googleapis\.com)/.test(s);
  }
  var gated = { click: 1, mousedown: 1, mouseup: 1, pointerdown: 1, pointerup: 1, touchstart: 1, touchend: 1 };
  var registry = [];
  var origAdd = EventTarget.prototype.addEventListener;
  var origRemove = EventTarget.prototype.removeEventListener;
  function captureOf(o) { return !!(o && (o === true || o.capture)); }
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (listener && gated[type]) {
      var pop = fromPopunder(), original = listener;
      var wrapped = function (ev) {
        if (!isAdmin()) {
          if (pop) { if (type === 'click' ? !ev.__tsGate : count >= LIMIT) return; }
          else {
            if (ev.__tsGate) return;
            if (count < LIMIT && ev.__tsGate !== false &&
                (type === 'mousedown' || type === 'pointerdown' || type === 'touchstart')) return;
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
    for (var i = 0; i < registry.length; i++) {
      var r = registry[i];
      if (r.target === this && r.type === type && r.original === listener && r.capture === captureOf(options))
        return origRemove.call(this, type, r.wrapped, options);
    }
    return origRemove.call(this, type, listener, options);
  };
  var origOpen = window.open;
  window.open = function (url) {
    if (!isAdmin() && count >= LIMIT && fromPopunder()) return null;
    if (url && String(url).indexOf(location.host) === -1) { lastAdUrl = String(url); adOpenedAt = Date.now(); }
    return origOpen.apply(window, arguments);
  };
  var SITE = '.wrap,header,footer,main,.bottom-nav,.sticky-ad,.ad-slot';
  function inSite(el) { try { return !!(el && el.closest && el.closest(SITE)); } catch (e) { return false; } }
  function isOverlayEl(el) {
    if (!el || el.nodeType !== 1 || inSite(el)) return false;
    if (el === document.body || el === document.documentElement) return false;
    var r; try { r = el.getBoundingClientRect(); } catch (e) { return false; }
    if (r.width < innerWidth * 0.9 || r.height < innerHeight * 0.85) return false;
    var cs; try { cs = getComputedStyle(el); } catch (e) { return false; }
    if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
    if (el.tagName === 'A' && el.href && el.href.indexOf(location.host) === -1) return true;
    return (el.textContent || '').replace(/\s+/g, '').length < 40;
  }
  function overlayOf(el) {
    var n = el;
    while (n && n !== document.body) { if (isOverlayEl(n)) return n; n = n.parentElement; }
    try {
      var a = el && el.closest ? el.closest('a[href]') : null;
      if (a && !inSite(a) && a.href.indexOf(location.host) === -1 && a.href.indexOf('bauval.org') === -1) return a;
    } catch (e) {}
    return null;
  }
  function cleanOverlay() {
    if (!document.body) return;
    var nodes = document.body.querySelectorAll('body > a, body > div, body > iframe, body > div > a, body > div > div');
    for (var i = 0; i < nodes.length; i++)
      if (isOverlayEl(nodes[i]) && nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
  }
  /* Adsterra popunder usually fires only once per page (frequency cap),
     so after ad click 1 reload its script to re-arm a fresh listener /
     overlay for click 2. If it still does not fire on click 2, the
     captured ad destination from click 1 is opened instead, so click 2
     still goes to an ad tab rather than doing nothing. */
  function rearmPopunder() {
    try {
      var src = document.querySelector('script[src*="abscloud.org"]');
      if (!src) return;
      var s = document.createElement('script');
      s.src = src.src + (src.src.indexOf('?') === -1 ? '?' : '&') + 'tsr=' + Date.now();
      s.async = true;
      document.head.appendChild(s);
    } catch (e) {}
  }
  function clickUnder(x, y, skip) {
    var els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el === skip || isOverlayEl(el)) continue;
      if (el === document.body || el === document.documentElement) continue;
      var target = (el.closest && el.closest('a[href],button')) || el;
      var ev = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y });
      ev.__tsGate = false;
      target.dispatchEvent(ev);
      return;
    }
  }
  function onClickCapture(ev) {
    if (isAdmin() || ev.__tsGate !== undefined) return;
    var ov = overlayOf(ev.target);
    if (count < LIMIT) {
      ev.__tsGate = true;
      count++; mark();
      if (ov && ov.tagName === 'A' && ov.href) { lastAdUrl = ov.href; adOpenedAt = Date.now(); }
      if (!ov) {
        ev.preventDefault(); ev.stopPropagation();
        var before = adOpenedAt;
        var again = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: ev.clientX, clientY: ev.clientY });
        again.__tsGate = true;
        ev.target.dispatchEvent(again);
        if (adOpenedAt === before && lastAdUrl) origOpen.call(window, lastAdUrl, '_blank');
      }
      if (count === 1) setTimeout(rearmPopunder, 600);
      if (count >= LIMIT) {
        exhausted = true;
        setTimeout(cleanOverlay, 0); setTimeout(cleanOverlay, 350); setTimeout(cleanOverlay, 1000);
      }
    } else if (ov) {
      ev.preventDefault(); ev.stopPropagation();
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      clickUnder(ev.clientX, ev.clientY, ov);
    }
  }
  origAdd.call(window, 'click', onClickCapture, true);
  setInterval(function () { if (exhausted && !isAdmin()) cleanOverlay(); }, 800);
  try {
    new MutationObserver(function () { if (exhausted && !isAdmin()) cleanOverlay(); })
      .observe(document.documentElement, { childList: true, subtree: false });
  } catch (e) {}
  window.addEventListener('hashchange', function () { count = 0; exhausted = false; mark(); setTimeout(rearmPopunder, 600); });
  mark();
})();
