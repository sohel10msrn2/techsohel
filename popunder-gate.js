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
    '.ad-slot{width:100%!important;max-width:100vw!important;overflow:hidden!important;min-height:0;}',
    '.ad-slot iframe{max-width:100%!important;}',
    '.sticky-ad{left:0!important;right:0!important;width:100%!important;max-width:100vw!important;overflow:hidden!important;}',
    '.bottom-nav{left:0!important;right:0!important;width:100%!important;max-width:100vw!important;transform:none!important;}',
    '.app-row{overflow-x:auto!important;max-width:100%!important;touch-action:pan-x pan-y;}',
    'body>iframe,body>div,body>a{max-width:100vw!important;}',
    '@media(max-width:640px){.ad-slot{min-height:0;}}'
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

  var LIMIT = 2; var DIRECT_AD = 'https://araplhn.org/4/a1823a73b50177de681e5b1c239ee005'; var count = 0, exhausted = false;
  var lastAdUrl = '', adOpenedAt = 0; try { lastAdUrl = sessionStorage.getItem('ts_last_ad_url') || ''; } catch (e) {}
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
    if (url && String(url).indexOf(location.host) === -1) { lastAdUrl = String(url); try { sessionStorage.setItem('ts_last_ad_url', lastAdUrl); } catch (e) {} adOpenedAt = Date.now(); }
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
      ev.__tsGate = false; if (window.__tsDlLocked && target.closest && target.closest('a[href*="drive.google.com"],a[href*="SM-Automation-v4.5.8.apk"]')) ev.preventDefault();
      target.dispatchEvent(ev);
      return;
    }
  }
  function onClickCapture(ev) {
    if (isAdmin() || ev.__tsGate !== undefined) return;
    var ov = overlayOf(ev.target); var dl = null; try { var els = document.elementsFromPoint ? document.elementsFromPoint(ev.clientX, ev.clientY) : [ev.target]; for (var di = 0; di < els.length && !dl; di++) { if (els[di].closest) dl = els[di].closest('a.dl-btn, a[href*="drive.google.com"],a[href*="SM-Automation-v4.5.8.apk"]'); } } catch (e) {} if (dl && dlCount < 4) { dlCount++; ev.preventDefault(); window.__tsDlLocked = true; try { var __ad = (ov && ov.href) ? ov.href : (lastAdUrl || DIRECT_AD); if (__ad) { lastAdUrl = __ad; try { sessionStorage.setItem('ts_last_ad_url', __ad); } catch (e) {} adOpenedAt = Date.now(); origOpen.call(window, __ad, '_blank'); } setTimeout(rearmPopunder, 600); } catch (e) {} try { dl.textContent = '🔒 বিজ্ঞাপন ক্লিক ' + dlCount + '/4 — আবার ডাউনলোড বাটনে ক্লিক করুন'; } catch (e) {} if (count >= LIMIT) { count = 0; exhausted = false; mark(); setTimeout(rearmPopunder, 50); } } else if (dl) { window.__tsDlLocked = false; count = LIMIT; exhausted = true; try { dl.textContent = '⬇️ ডাউনলোড আনলক হয়েছে — সরাসরি ডাউনলোড শুরু হচ্ছে...'; } catch (e) {} }
    if (count < LIMIT) {
      ev.__tsGate = true;
      count++; mark();
      if (ov && ov.tagName === 'A' && ov.href) { lastAdUrl = ov.href; adOpenedAt = Date.now(); }
      if (!ov) {
        ev.preventDefault(); ev.stopPropagation();
        var before = adOpenedAt;
        var again = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: ev.clientX, clientY: ev.clientY });
        again.__tsGate = true; if (window.__tsDlLocked && ev.target.closest && ev.target.closest('a[href*="drive.google.com"],a[href*="SM-Automation-v4.5.8.apk"]')) again.preventDefault();
        ev.target.dispatchEvent(again);
        if (adOpenedAt === before && !dl) origOpen.call(window, lastAdUrl || DIRECT_AD, '_blank');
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
  var dlCount = 0;origAdd.call(window, 'hashchange', function () { dlCount = 0; });origAdd.call(window, 'click', onClickCapture, true);
  setInterval(function () { if (exhausted && !isAdmin()) cleanOverlay(); }, 800); try{(function(){ function fixArt(){try{var els=document.querySelectorAll('.art,span,div');for(var i=0;i<els.length;i++){var e=els[i];if(e.children.length===0&&/linear-gradient\(/.test(e.textContent||''))e.textContent='SM Automation';}}catch(x){}} try{for(var k=0;k<localStorage.length;k++){var key=localStorage.key(k),v=localStorage.getItem(key);if(v&&v.indexOf('linear-gradient(')>-1){var nv=v.replace(/("art"\s*:\s*")linear-gradient\([^)]*\)(")/g,'$1SM Automation$2');if(nv!==v)localStorage.setItem(key,nv);}}}catch(x){} function banner(id,key,w,h){var el=document.getElementById(id);if(!el||el.getAttribute('data-ts-ad')===key)return;el.setAttribute('data-ts-ad',key);el.classList.remove('ad-empty');el.style.display='block';if(el.parentElement&&el.parentElement.classList.contains('sticky-ad'))el.parentElement.style.cssText='display:block!important;left:0!important;right:0!important;width:100%!important;transform:none!important;text-align:center!important;';var cw=el.clientWidth||w;var s=Math.min(1,cw/w);el.innerHTML='';el.style.position='relative';el.style.minHeight=Math.round(h*s)+'px';var a=document.createElement('a');a.href=DIRECT_AD;a.target='_blank';a.rel='noopener sponsored';a.textContent='বিজ্ঞাপন';a.style.cssText='position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#001b4d,#00a8ff 55%,#ff8a00);color:#fff;font-weight:800;text-decoration:none;border-radius:10px;';el.appendChild(a);var f=document.createElement('iframe');f.width=w;f.height=h;f.scrolling='no';f.setAttribute('frameborder','0');f.style.cssText='position:relative!important;left:0!important;margin-left:auto!important;margin-right:auto!important;z-index:2;border:0;display:block;margin:0 auto;transform:scale('+s+');transform-origin:top center;';f.srcdoc='<body style="margin:0;overflow:hidden"><script>atOptions={"key":"'+key+'","format":"iframe","height":'+h+',"width":'+w+',"params":{}};<\/script><script src="https://www.highperformanceformat.com/'+key+'/invoke.js"><\/script></body>';el.appendChild(f);setTimeout(function(){try{var d=f.contentDocument;var ok=d&&d.querySelector('iframe,img,a');if(!ok)f.remove();}catch(x){}},7000);} function ads(){fixArt();if(window.innerWidth>=760)banner('topAdDirect','dda8c869776b1971a9c12a35d54c15d3',728,90);else banner('topAdDirect','76ee6cbc5c9b5c78cef52b81735dd613',468,60);banner('bottomAdDirect','76ee6cbc5c9b5c78cef52b81735dd613',468,60);} if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ads);else ads(); setInterval(ads,2500); })();}catch(x){}
  try {
    new MutationObserver(function () { if (exhausted && !isAdmin()) cleanOverlay(); })
      .observe(document.documentElement, { childList: true, subtree: false });
  } catch (e) {}
  window.addEventListener('hashchange', function () { count = 0; exhausted = false; mark(); setTimeout(rearmPopunder, 600); });
  mark();
})();

/* ===== Tech Sohel premium logo theme: neon blue + gold-orange ===== */
(function(){
'use strict';
var LOGO='logo.webp';
var SM={id:'sm-automation-v458',cat:'quest',featured:true,title:'SM Automation v4.5.8 — সর্বশেষ ভার্সন ডাউনলোড',desc:'SM Automation অ্যাপের সর্বশেষ v4.5.8 ভার্সন। ফাইল সাইজ 86.17 MB। অটোমেশন-ভিত্তিক কাজ দ্রুত, সহজ ও স্মার্টভাবে করার জন্য তৈরি প্রিমিয়াম অ্যাপ — এখনই ডাউনলোড করুন।',thumb:'',art:'linear-gradient(135deg,#001b4d,#00a8ff 55%,#ff8a00)',icon:'🤖',date:'2026-12-31',views:0,g:'g4',developer:'Tech Sohel',version:'v4.5.8',size:'86.17 MB',updated:'31 ডিসেম্বর 2026',tags:'SM Automation, v4.5.8, latest, app download, automation, Tech Sohel',download:'https://github.com/sohel10msrn2/techsohel/releases/download/sm-automation-v4.5.8/SM-Automation-v4.5.8.apk',details:'📱 অ্যাপের নাম: SM Automation\n🔢 ভার্সন: v4.5.8 (সর্বশেষ / Latest)\n💾 ফাইল সাইজ: 86.17 MB\n👨‍💻 ডেভেলপার: Tech Sohel\n📅 আপডেট: 31 ডিসেম্বর 2026\n\n✨ অ্যাপ সম্পর্কে বিস্তারিত:\nSM Automation হলো অটোমেশন-ভিত্তিক কাজ সহজ করার জন্য তৈরি একটি স্মার্ট অ্যাপ। প্রতিদিনের পুনরাবৃত্তিমূলক অনলাইন কাজগুলো দ্রুত ও কম ঝামেলায় সম্পন্ন করতে এই অ্যাপটি ব্যবহার করা যায়। সর্বশেষ v4.5.8 ভার্সনে আগের তুলনায় আরও স্থিতিশীল পারফরম্যান্স, মসৃণ অভিজ্ঞতা এবং আপডেটেড ফিচার দেওয়া হয়েছে, যাতে মোবাইল থেকেই স্বাচ্ছন্দ্যে কাজ করা যায়।\n\n🚀 কেন এই ভার্সনটি ডাউনলোড করবেন?\n• সর্বশেষ v4.5.8 — পুরোনো ভার্সনের বদলে সবসময় লেটেস্ট ভার্সন ব্যবহার করুন\n• মোবাইল-ফ্রেন্ডলি ও সহজ ইন্টারফেস — নতুন ব্যবহারকারীর জন্যও বোঝা সহজ\n• দ্রুত ও স্থিতিশীল পারফরম্যান্স\n• নিয়মিত আপডেট — নতুন ভার্সন এলে Tech Sohel ওয়েবসাইটেই পাবেন\n\n⬇️ ডাউনলোডের নিয়ম:\n1) নিচের ডাউনলোড বাটনে ক্লিক করুন\n2) বিজ্ঞাপনে 4টি ক্লিক সম্পন্ন করুন (বাটনে 1/4, 2/4, 3/4, 4/4 দেখাবে)\n3) এরপর ডাউনলোড আনলক হবে — আবার ক্লিক করলেই সরাসরি APK ডাউনলোড শুরু হবে\n\n⚙️ ইনস্টল করার নিয়ম:\nডাউনলোড শেষ হলে ফাইলটিতে ক্লিক করে ইনস্টল করুন। ফোনে অনুমতি চাইলে Settings থেকে “Install unknown apps / অজানা উৎস থেকে ইনস্টল” অপশনটি শুধু এই ফাইলের জন্য চালু করে দিন, তারপর ইনস্টল সম্পন্ন করুন।\n\n⚠️ সতর্কতা:\nশুধুমাত্র Tech Sohel ওয়েবসাইটের অফিসিয়াল ডাউনলোড লিংক থেকেই অ্যাপটি ডাউনলোড করুন। অন্য কোনো ওয়েবসাইট থেকে ডাউনলোড করা ফাইলের নিরাপত্তার দায়িত্ব Tech Sohel নেবে না। অ্যাপ ব্যবহারের সময় নিজের অ্যাকাউন্টের তথ্য কারও সাথে শেয়ার করবেন না।\n\nধন্যবাদ Tech Sohel-এর সাথে থাকার জন্য! ❤️'};
try{
if(!localStorage.getItem('ts_premium_v5')){
try{var s=JSON.parse(localStorage.getItem('techsohel-settings-v1')||'null');if(s&&typeof s==='object'){s.c1='#00a8ff';s.c2='#0066ff';s.c3='#ff8a00';s.logo=LOGO;localStorage.setItem('techsohel-settings-v1',JSON.stringify(s));}}catch(e){}
try{var p=JSON.parse(localStorage.getItem('techsohel-posts-v6')||'null');if(Array.isArray(p)){p=p.filter(function(x){return x&&x.cat!=='quest';});p.unshift(SM);localStorage.setItem('techsohel-posts-v6',JSON.stringify(p));}}catch(e){}
localStorage.setItem('ts_premium_v5','1');
}
}catch(e){}
var css=[
':root{--c1:#00a8ff;--c2:#0066ff;--c3:#ff8a00;}',
'body{background:linear-gradient(180deg,#e8f5ff 0%,#f7fbff 45%,#fff6e8 100%)!important;}',
'header{background:linear-gradient(120deg,#010a24 0%,#003b8f 52%,#00a8ff 100%)!important;border-bottom:3px solid #ffb300!important;box-shadow:0 6px 24px rgba(0,102,255,.35)!important;}',
'footer{background:linear-gradient(140deg,#010a24 0%,#002a66 55%,#7a3c00 130%)!important;border-top:3px solid #ffb300!important;}',
'.hero,.hero-card{background:linear-gradient(130deg,#010a24 0%,#0047b3 55%,#00a8ff 100%)!important;border:1px solid rgba(255,179,0,.55)!important;box-shadow:0 14px 36px rgba(0,102,255,.35),inset 0 1px 0 rgba(255,255,255,.25)!important;}',
'img.js-logo{border:2px solid #ffb300!important;box-shadow:0 0 0 2px rgba(0,168,255,.65),0 6px 18px rgba(0,168,255,.45)!important;background:#010a24!important;object-fit:cover!important;}',
'.card,.post-card{border:1px solid rgba(0,168,255,.35)!important;box-shadow:0 8px 26px rgba(0,59,143,.14),0 2px 8px rgba(255,138,0,.10)!important;}',
'.dl-row .btn:first-child,.dl-btn{background:linear-gradient(120deg,#ff8a00,#ffb300 60%,#ffd54d)!important;color:#241300!important;border:1px solid #ff8a00!important;box-shadow:0 8px 22px rgba(255,138,0,.45)!important;font-weight:800!important;}',
'.btn-primary,.primary-btn{background:linear-gradient(120deg,#0066ff,#00a8ff)!important;box-shadow:0 8px 22px rgba(0,102,255,.40)!important;}',
'.bottom-nav{border-top:2px solid rgba(255,179,0,.7)!important;box-shadow:0 -6px 22px rgba(0,59,143,.18)!important;}',
'header .logo-tag{color:#ffd54d!important;}','header .logo-name{filter:brightness(1.25);}','a{color:#0066d6;}',
'::selection{background:#ffb300;color:#010a24;}'
].join('\n');
function inject(){try{var st=document.getElementById('ts-premium-theme');if(!st){st=document.createElement('style');st.id='ts-premium-theme';st.textContent=css;(document.head||document.documentElement).appendChild(st);}else if(document.head&&st.parentNode!==document.head){document.head.appendChild(st);}}catch(e){}}
function swapLogo(){try{
document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]').forEach(function(l){l.setAttribute('href',LOGO);l.setAttribute('type','image/webp');});
var og=document.querySelector('meta[property="og:image"]');if(og)og.setAttribute('content',LOGO);
var custom='';try{var s2=JSON.parse(localStorage.getItem('techsohel-settings-v1')||'null');if(s2)custom=s2.logo||'';}catch(e){}
if(!custom||custom===LOGO){document.querySelectorAll('img.js-logo').forEach(function(im){if(im.getAttribute('src')!==LOGO)im.setAttribute('src',LOGO);});}
}catch(e){}}
inject();swapLogo();
document.addEventListener('DOMContentLoaded',function(){inject();swapLogo();});
window.addEventListener('load',function(){inject();swapLogo();});
var n=0;var iv=setInterval(function(){inject();swapLogo();if(++n>20)clearInterval(iv);},500);
})();

/* Ad slots: no placeholder. Top/bottom stay fully collapsed until a real ad fills; cross removes the slot. */
(function(){
var css=document.createElement('style');
css.textContent='#topAdBox:not([data-ts-filled="1"]),#stickyAd:not([data-ts-filled="1"]){height:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;overflow:hidden!important;visibility:hidden!important;pointer-events:none!important}.ad-slot{min-height:0!important}#topAdBox{position:relative}.ts-ad-close{position:absolute;top:2px;right:2px;z-index:5;width:26px;height:26px;border:0;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;font-size:17px;line-height:1;cursor:pointer}';
(document.head||document.documentElement).appendChild(css);
function realFill(el){
var f=el&&el.querySelector('iframe');
if(!f)return false;
try{var d=f.contentDocument;return !!(d&&d.querySelector('iframe,img,a[href]'));}catch(e){return false;}
}
function watch(id,boxId,isSticky){
var tries=0;
var t=setInterval(function(){
var el=document.getElementById(id),box=document.getElementById(boxId);
if(!el||!box){clearInterval(t);return;}
if(box.getAttribute('data-ts-filled')==='1'){clearInterval(t);return;}
if(realFill(el)){
el.setAttribute('data-ts-filled','1');
box.setAttribute('data-ts-filled','1');
box.classList.remove('hidden');
if(isSticky){document.body.classList.add('bottom-ad-live');}
else if(!box.querySelector('.ts-ad-close')){
var b=document.createElement('button');
b.type='button';b.className='ts-ad-close';b.textContent='\u00d7';
b.setAttribute('aria-label','Close advertisement');
b.addEventListener('click',function(){box.remove();});
box.appendChild(b);
}
clearInterval(t);return;
}
if(++tries>=120){
el.innerHTML='';
box.setAttribute('data-ts-filled','0');
if(isSticky)document.body.classList.remove('bottom-ad-live');
clearInterval(t);
}
},250);
}
function start(){
watch('topAdDirect','topAdBox',false);
watch('bottomAdDirect','stickyAd',true);
var close=document.getElementById('stickyAdClose');
if(close)close.addEventListener('click',function(){
var s=document.getElementById('stickyAd');
document.body.classList.add('ad-closed');
document.body.classList.remove('bottom-ad-live');
if(s)s.remove();
setTimeout(function(){document.body.classList.remove('bottom-ad-live');},0);
setTimeout(function(){document.body.classList.remove('bottom-ad-live');},600);
},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
