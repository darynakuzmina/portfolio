/* Collection page: arrive at the first project, then skim down to the one
   that was clicked on the homepage.
   --------------------------------------------------------------
   The homepage cards of the small projects all open the same page
   (project-07.html). Each card adds WHICH project it means, as a number:
        href: 'project-07.html'       -> just opens the page (project 1)
        href: 'project-07.html?to=2'  -> opens it, shows project 1 for a
                                          moment, then glides down to the 2nd
        href: 'project-07.html?to=3'  -> ... to the 3rd, and so on
   (counted in the order of the <section class="collection-item"> blocks).

   Scroll, swipe or press a key while it glides and it stops at once, so
   you are never fighting the page. Add <script src="collection-jump.js"></script>
   at the bottom of the collection page, under collection.js. */
(function () {
  const SETTINGS = {
    holdMs: 700,        // how long project 1 stays in view before the glide starts
    minMs: 900,         // the shortest glide
    perScreenMs: 380,   // extra time for every screen height travelled (longer way = a bit longer)
    maxMs: 5000,        // the longest glide
    maxSpeedPxPerSec: 3500, // fastest the page may move (px per second). Far projects take longer instead of flying faster: lower = slower and safer for long distances
    maxWaitMs: 2500,    // the most it waits for the pictures to be ready before it glides anyway
    pauseVideos: true,  // freeze the videos while gliding (they play again on arrival): much smoother
  };

  const to = parseInt(new URLSearchParams(location.search).get('to'), 10);
  const items = Array.from(document.querySelectorAll('.collection-item'));
  if (!to || to < 2 || to > items.length) return;

  /* the "?to=" part has done its job: remove it so a reload doesn't glide again */
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (err) { /* ignore */ }

  const first = items[0];
  const target = items[to - 1];

  /* what scrolls: the collection on desktop, the whole screen area on phones */
  function findScroller() {
    const phone = window.matchMedia('(max-width: 700px)').matches;
    const order = phone
      ? ['.screen-content', '.project-detail.collection']
      : ['.project-detail.collection', '.screen-content'];
    for (const sel of order) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el;
    }
    return null;
  }

  /* how far the clicked project lies below project 1 (measured live, so it
     stays right even while pictures and videos are still loading) */
  const distance = () => target.getBoundingClientRect().top - first.getBoundingClientRect().top;

  const ease = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);   // slow start, fast middle, soft landing

  let stopped = false, scroller = null, anims = [], movers = [], goalPx = 0, started = false;
  let pausedVideos = [];

  /* The jerkiness comes from the browser decoding big pictures for the first
     time at the very moment they scroll into view. So: decode every picture
     while project 1 is shown, and wait for it (up to maxWaitMs). */
  const decoded = Promise.all(
    Array.from(document.images).map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()))
  );

  function freezeVideos() {
    if (!SETTINGS.pauseVideos) return;
    pausedVideos = Array.from(document.querySelectorAll('video')).filter((v) => !v.paused);
    pausedVideos.forEach((v) => { try { v.pause(); } catch (err) { /* ignore */ } });
  }
  function thawVideos() {
    pausedVideos.forEach((v) => { try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* ignore */ } });
    pausedVideos = [];
  }

  /* How far the page has moved so far (read from the first moving piece). */
  function movedSoFar() {
    if (!movers.length) return 0;
    const m = getComputedStyle(movers[0]).transform;
    if (!m || m === 'none') return 0;
    return -new DOMMatrix(m).m42;
  }

  /* End of the glide, or the visitor took over: put the page for real at the
     place it has reached (scroll position), and remove the moving pieces. */
  function finish(toGoal) {
    if (stopped) return;
    stopped = true;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((ev) =>
      window.removeEventListener(ev, stop, true));
    if (started && scroller) {
      const at = toGoal ? goalPx : movedSoFar();
      scroller.style.scrollBehavior = 'auto';
      scroller.scrollTop = at;
      anims.forEach((a) => a.cancel());
      movers.forEach((el) => { el.style.willChange = ''; });
      scroller.style.scrollBehavior = '';
    }
    thawVideos();
  }
  const stop = () => finish(false);

  function start() {
    if (stopped) return;
    scroller = findScroller();
    if (!scroller) return;
    const from = scroller.scrollTop;
    const vh = window.innerHeight;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxTop = scroller.scrollHeight - scroller.clientHeight;
    goalPx = Math.min(maxTop, Math.max(0, from + distance()));

    if (reduce) { scroller.scrollTop = goalPx; finish(true); return; }

    /* The glide is done by the graphics card, not by scrolling: the projects
       are lifted into their own layers and slid upwards as pictures. Nothing
       the page is busy with (videos, scripts) can make that stutter. The page
       is put at the same place for real when it arrives. */
    const dist = goalPx - from;
    const screens = Math.abs(dist) / vh;
    /* time: a bit longer the further it goes, and never so short that the fastest
       moment exceeds maxSpeedPxPerSec (this easing peaks at 2x the average speed) */
    const byDistance = SETTINGS.minMs + screens * SETTINGS.perScreenMs;
    const bySpeed = (Math.abs(dist) * 2 / SETTINGS.maxSpeedPxPerSec) * 1000;
    const dur = Math.min(SETTINGS.maxMs, Math.max(byDistance, bySpeed));
    movers = items.slice();
    if (window.matchMedia('(max-width: 700px)').matches) {
      const back = document.querySelector('.back-link');
      if (back) movers.push(back);            // on phones the "Back" link scrolls away with the page
    }
    freezeVideos();
    started = true;
    movers.forEach((el) => { el.style.willChange = 'transform'; });
    anims = movers.map((el) => el.animate(
      [{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(0,${-dist}px,0)` }],
      { duration: dur, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'forwards' }   // soft start, even middle, soft landing (fastest = 2x the average)
    ));
    anims[0].onfinish = () => finish(true);
  }

  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((ev) =>
    window.addEventListener(ev, stop, { capture: true, passive: true }));

  const go = () => {
    const hold = new Promise((res) => setTimeout(res, SETTINGS.holdMs));
    const ready = Promise.race([decoded, new Promise((res) => setTimeout(res, SETTINGS.maxWaitMs))]);
    Promise.all([hold, ready]).then(start);
  };
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go);
})();