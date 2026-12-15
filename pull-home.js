/* Pull a project away to get back to the homepage.
   --------------------------------------------------------------
   Scroll (or swipe) to the very end of a project, then keep going: the
   project slides up like a sheet and the homepage
   with its carousel is revealed behind it, faded at first, clearer the
   further you pull. The sheet stays exactly where you leave it: scroll
   back down any time to carry on with the project. Only when you pull it all
   the way up are you on the homepage. Nothing snaps and nothing is thrown.

   There is no reload: the homepage preview simply becomes the page you
   are on (same carousel, same angle, videos keep playing).

   Works on normal project pages and on the collection page, with the
   mouse wheel / trackpad and with a finger on a phone. Add <script src="pull-home.js"></script> at the bottom of
   a project page (under the other script tags). */
(function () {
  const SETTINGS = {
    homeUrl: 'index.html',
    resistance: 0.8,     // 1 = the sheet follows the wheel 1:1, lower = heavier
    touchResistance: 1,  // the same for a finger (1 = the sheet sticks to your finger)
    maxStep: 28,         // the most one wheel tick can move the sheet (px): a hard scroll can't fling it away
    follow: 0.22,        // how smoothly the sheet follows (0.1 slow .. 0.5 snappy)
    startOpacity: 0.25,  // how faded the homepage is when the pull begins
    parallaxVh: 6,       // the homepage starts this much lower and rises into place
    preloadScreens: 2,   // start loading the homepage preview this many screens before the end
    phonePreloadScreens: 1, // phones: only start loading it this close to the end (it is heavy)
    minScrolledPx: 40,   // phones: the pull only works after you have really scrolled this far
  };

  const detail = document.querySelector('.project-detail');
  const collection = document.querySelector('.project-detail.collection');
  const visuals = document.querySelector('.project-visuals');
  const sheet = document.querySelector('.screen-wrap');
  if (!detail || !sheet) return;

  /* What scrolls? Looked up, not assumed: the first of these that really has
     a scrollbar-less scroll area with more content than fits. (Which one it
     is depends on the screen size and on which CSS is in your style.css.)
     While a pull is going on, the one found at the start is kept. */
  const screenContent = document.querySelector('.screen-content');
  const phone = window.matchMedia('(max-width: 700px)');
  const allScrollers = [screenContent, detail, collection, visuals].filter(Boolean);
  let pullScroller = null;
  function findScroller() {
    const order = phone.matches
      ? [screenContent, detail, collection, visuals]
      : [collection, visuals, detail, screenContent];
    for (const el of order) {
      if (!el) continue;
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el;
    }
    return null;
  }
  let scrollerCache = null, scrollerCacheAt = -1e9;
  const getScroller = () => {
    if (pullScroller) return pullScroller;
    const now = performance.now();
    if (now - scrollerCacheAt > 400) { scrollerCache = findScroller(); scrollerCacheAt = now; }
    return scrollerCache;
  };

  /* no rubber-banding or pull-to-refresh at the end of a project */
  const guard = document.createElement('style');
  guard.textContent = '.screen-content,.project-detail,.project-visuals{overscroll-behavior:none}html,body{overscroll-behavior-y:none}';
  document.head.appendChild(guard);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  const isTouch = window.matchMedia('(hover: none)').matches;   // phones and tablets

  let frame = null;        // the preview iframe (made lazily)
  let frameReady = false;
  let pull = 0;            // drawn
  let goal = 0;            // where it is heading
  let leaving = false;
  let raf = 0;
  let done = false;

  /* At the very end of the page? A page that has nothing left to scroll at
     all (or that we can't find the scroll area of) never counts as the end,
     so a normal scroll or swipe can never start the pull by mistake. */
  const atEnd = () => {
    const sc = getScroller();
    if (!sc) return false;
    // phones: while the page is still loading (and so still short) or barely scrolled, it is never "the end"
    if (isTouch && (document.readyState !== 'complete' || sc.scrollTop < SETTINGS.minScrolledPx)) return false;
    return sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
  };

  /* ---- the preview of the homepage ---- */
  function makeFrame() {
    if (frame) return;
    if (matchMedia('(hover: none)').matches) {
      /* phones: NOT the real homepage (far too heavy). A plain light layer is revealed
         instead, and the real homepage opens when the sheet is all the way up. */
      frame = document.createElement('div');
      frame.setAttribute('aria-hidden', 'true');
      frame.textContent = 'Home';
      frame.style.cssText =
        'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:1;display:flex;' +
        'align-items:center;justify-content:center;font:600 1.1rem Inter,Arial,sans-serif;' +
        'color:#8a8a85;pointer-events:none;opacity:0;visibility:hidden;background:#fff;';
      frameReady = true;
      document.body.appendChild(frame);
      return;
    }
    frame = document.createElement('iframe');
    frame.src = SETTINGS.homeUrl;
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText =
      'position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;z-index:1;' +
      'pointer-events:none;opacity:0;visibility:hidden;background:#fff;';
    frame.addEventListener('load', () => { frameReady = true; });   // the preview stays asleep (no video playing) until it is shown
    document.body.appendChild(frame);
  }

  function nearEnd() {
    const sc = getScroller();
    if (!sc) return false;
    if (isTouch && sc.scrollTop < SETTINGS.minScrolledPx) return false;
    const screens = isTouch ? SETTINGS.phonePreloadScreens : SETTINGS.preloadScreens;
    return sc.scrollHeight - sc.scrollTop - sc.clientHeight < screens * window.innerHeight;
  }
  function maybePreload() { if (!frame && nearEnd()) makeFrame(); }
  allScrollers.forEach((el) => {
    if (el) el.addEventListener('scroll', maybePreload, { passive: true });
  });
  if (!isTouch) window.addEventListener('load', () => setTimeout(maybePreload, 300));   // phones: only when you get near the end

  /* the preview homepage only runs (videos, spinning) while it is actually shown */
  let previewOn = false;
  function setPreview(on) {
    if (on === previewOn) return;
    previewOn = on;
    try { frame.contentWindow.__ring.setActive(on); } catch (err) { /* not ready / not readable */ }
  }

  /* ---- drawing ---- */
  function prepareSheet() {
    const cs = getComputedStyle(sheet);
    if (cs.position === 'static') sheet.style.position = 'relative';
    sheet.style.zIndex = '2';
    const bg = getComputedStyle(document.body).backgroundColor;
    sheet.style.background = bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#fff';
    sheet.style.willChange = 'transform';
  }

  function draw() {
    if (done) return;
    const vh = window.innerHeight;
    const p = Math.min(1, pull / vh);
    sheet.style.transform = pull > 0 ? `translate3d(0,${-pull}px,0)` : '';
    sheet.style.boxShadow = pull > 0 ? '0 30px 80px rgba(0,0,0,.28)' : '';
    const strip = document.querySelector('.project-strip');
    if (strip) strip.style.transform = pull > 0 ? `translate3d(0,${-pull}px,0)` : '';
    if (frame) {
      const show = pull > 0 && frameReady;
      setPreview(show);
      frame.style.visibility = show ? 'visible' : 'hidden';
      frame.style.opacity = String(SETTINGS.startOpacity + (1 - SETTINGS.startOpacity) * p);
      frame.style.transform = `translate3d(0,${(1 - p) * SETTINGS.parallaxVh}vh,0)`;
    }
  }

  function tick() {
    raf = 0;
    pull += (goal - pull) * SETTINGS.follow;
    if (Math.abs(goal - pull) < 0.5) pull = goal;
    draw();
    if (leaving && pull >= window.innerHeight - 1) { takeOver(); return; }
    if (pull !== goal) raf = requestAnimationFrame(tick);
    else if (pull === 0) cleanup();
  }
  function run() { if (!raf) raf = requestAnimationFrame(tick); }

  function cleanup() {
    sheet.style.transform = sheet.style.boxShadow = sheet.style.willChange = '';
    const strip = document.querySelector('.project-strip');
    if (strip) strip.style.transform = '';
    if (frame) { frame.style.visibility = 'hidden'; setPreview(false); }
  }

  /* The preview becomes the real page: no navigation, nothing restarts. */
  function takeOver() {
    if (frame && frame.tagName !== 'IFRAME') { goHome(); return; }
    let doc;
    try { doc = frameReady && frame.contentDocument; } catch (err) { doc = null; }
    if (!doc || !doc.head) { goHome(); return; }
    done = true;
    setPreview(true);
    const base = doc.createElement('base');        // links inside open as normal pages
    base.target = '_top';
    doc.head.prepend(base);
    frame.style.cssText =
      'position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;z-index:300;' +
      'background:#fff;opacity:1;visibility:visible;transform:none;pointer-events:auto;';
    document.title = doc.title || document.title;
    try { history.replaceState(null, '', SETTINGS.homeUrl); } catch (err) { /* ignore */ }
    document.documentElement.style.overflow = 'hidden';
    document.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch (e) { /* ignore */ } });
    sheet.style.display = 'none';
    ['.project-strip', '.back-link'].forEach((sel) => {
      const el = document.querySelector(sel);
      if (el) el.style.display = 'none';
    });
    try { frame.contentWindow.focus(); } catch (err) { /* ignore */ }
  }

  function goHome() {
    try {
      const r = frame && frameReady && frame.contentWindow.__ring;
      if (r) {
        sessionStorage.setItem('ringState', JSON.stringify({
          angle: r.angle, tilt: r.tilt, skipEntrance: true, t: Date.now(),
        }));
      }
    } catch (err) { /* preview not readable: the homepage just starts normally */ }
    window.location.href = SETTINGS.homeUrl;
  }

  /* ---- input ---- */
  const freeze = () => {                          // the finger moves the sheet, not the page
    if (!pullScroller) pullScroller = findScroller();
    if (pullScroller) pullScroller.style.overflowY = 'hidden';
  };
  const unfreeze = () => {
    if (pullScroller) pullScroller.style.overflowY = '';
    pullScroller = null;
  };

  window.addEventListener('wheel', (e) => {
    if (leaving || done || e.ctrlKey) return;
    const pulling = goal > 0;
    if (!pulling && !(e.deltaY > 0 && atEnd())) return;   // ordinary scrolling

    e.preventDefault();
    e.stopImmediatePropagation();
    if (!frame) makeFrame();
    if (!pulling) prepareSheet();
    freeze();

    const step = Math.max(-SETTINGS.maxStep, Math.min(SETTINGS.maxStep, e.deltaY)) * SETTINGS.resistance;
    goal = Math.max(0, Math.min(window.innerHeight, goal + step));
    if (goal === window.innerHeight) leaving = true;      // pulled all the way up = home
    else if (goal === 0) unfreeze();                      // back where it began: normal scrolling again
    run();
  }, { capture: true, passive: false });

  /* ---- input: finger. The sheet starts moving the moment the swipe runs
          out of page, in the same swipe, and follows your finger ---- */
  let touchY = 0, touchPulling = false;

  window.addEventListener('touchstart', (e) => {
    if (leaving || done || e.touches.length !== 1) return;
    touchY = e.touches[0].clientY;
    touchPulling = goal > 0;                       // grabbing a sheet that is still settling
    if (touchPulling) freeze();
    updateArmed();
  }, { passive: true });

  function onTouchMove(e) {
    if (leaving || done || e.touches.length !== 1) return;
    const y = e.touches[0].clientY;
    const dy = touchY - y;                         // positive = finger moving up
    touchY = y;
    if (!touchPulling) {
      if (!(dy > 0 && atEnd())) return;            // ordinary scrolling
      touchPulling = true;
      if (!frame) makeFrame();
      prepareSheet();
      freeze();
    }
    if (e.cancelable) e.preventDefault();
    goal = Math.max(0, Math.min(window.innerHeight, goal + dy * SETTINGS.touchResistance));
    if (goal === 0) { touchPulling = false; unfreeze(); }
    else if (goal === window.innerHeight) { leaving = true; }
    run();
  }

  /* A touchmove listener that is allowed to stop scrolling (passive: false) makes a phone
     wait for this script on every touch movement, which is what made scrolling stutter.
     So on phones it is only attached while the page is near its end (or a pull is going on);
     the rest of the time scrolling is entirely the browser's own, smooth and untouched. */
  let armed = false;
  function setArmed(on) {
    if (on === armed) return;
    armed = on;
    if (on) window.addEventListener('touchmove', onTouchMove, { passive: false });
    else window.removeEventListener('touchmove', onTouchMove);
  }
  function updateArmed() {
    if (!isTouch) { setArmed(true); return; }
    const sc = getScroller();
    const near = !!sc && sc.scrollTop >= SETTINGS.minScrolledPx &&
      sc.scrollHeight - sc.scrollTop - sc.clientHeight < window.innerHeight * 0.6;
    setArmed(near || goal > 0 || touchPulling);
  }
  allScrollers.forEach((el) => el.addEventListener('scroll', updateArmed, { passive: true }));
  updateArmed();

  function touchDone() {
    if (!touchPulling) return;
    touchPulling = false;          // the sheet simply stays where the finger left it
    updateArmed();
  }
  window.addEventListener('touchend', touchDone, { passive: true });
  window.addEventListener('touchcancel', touchDone, { passive: true });

  /* Coming back to this page with Back / a swipe: put everything exactly as on a fresh visit
     and throw the homepage preview away completely (it is rebuilt only if you pull again) */
  function resetAll() {
    if (frame) { frame.remove(); frame = null; frameReady = false; previewOn = false; }
    leaving = false; done = false; pull = goal = 0; touchPulling = false;
    unfreeze();
    sheet.style.display = '';
    ['.project-strip', '.back-link'].forEach((sel) => {
      const el = document.querySelector(sel);
      if (el) el.style.display = '';
    });
    document.documentElement.style.overflow = '';
    cleanup();
    updateArmed();
  }
  window.addEventListener('pagehide', () => { if (frame) { frame.remove(); frame = null; frameReady = false; previewOn = false; } });
  window.addEventListener('pageshow', (e) => { if (e.persisted) resetAll(); });
})();