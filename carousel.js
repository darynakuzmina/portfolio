/* Rotating project ring (experiment).
   --------------------------------------------------------------
   1. Edit PROJECTS below: every `cards` entry becomes one card on the
      ring, and clicking it opens that project's page.
      File names are relative to the main site folder (one level up).
   2. Tweak the numbers in SETTINGS.
   Cards of different projects are interleaved so neighbours differ. */

const PROJECTS = [
  {
    title: 'Website for Kunsthaus Hamburg',
    href: 'project-01.html',
    cards: [
      { video: 'cards/politicsofloveloop-card.mp4' },
      { img: 'cards/showcase.jpg' },
    ],
  },
  {
    title: 'Branding for Motriè',
    href: 'project-02.html',
    cards: [
      { video: 'cards/motrieloop-card.mp4' },
      { img: 'cards/citrus.jpg' },
      { video: 'cards/insta2-card.mp4' },
    ],
  },
  {
    title: 'Identity for Art Exhibition',
    href: 'project-03.html',
    cards: [
       { video: 'cards/slime-card.mp4' },
    ],
  },
  {
    title: 'Conceptual Website for an Exhibition "9 to 5"',
    href: 'project-04.html',
    cards: [
      { video: 'cards/9to5loop-card.mp4' },
      { img: 'cards/artists.jpg' },
    ],
  },
  {
    title: 'Editorial Design for Being(s)',
    href: 'project-05.html',
    cards: [
      { img: 'cards/beings.jpg' },
      { img: 'cards/article.jpg' },
    ],
  },
  {
    title: 'Brand Identity for a Clothing Brand',
    href: 'project-06.html',
    cards: [
      { img: 'cards/poster1.jpg' },
      { video: 'cards/reshotka-card.mp4' },
    ],
  },
  {
    title: 'Your Digital Aura Extraction Machine',
    href: 'project-07.html',
    cards: [
      { video: 'cards/aura2-card.mp4' },
    ],
  },
  {
    title: 'Social media posts for Spilno',
    href: 'project-07.html?to=2',
    cards: [
      { video: 'cards/socials3-card.mp4' },
    ],
  },
  {
    title: 'Portfolio Website for a Photographer',
    href: 'project-07.html?to=4',
    cards: [
      { video: 'cards/portfolioloop-card.mp4' },
    ],
  },
];

const SETTINGS = {
  gapPx: 40,          // space between neighbouring cards on the ring (px)
  wheelSpeed: 0.12,   // degrees of rotation per wheel "pixel"
  dragSpeed: 0.28,    // degrees of rotation per dragged pixel
  ease: 0.1,          // how quickly the ring follows (0.05 slow .. 0.3 snappy)
  idleSpin: 0.035,    // slow automatic spin in degrees/frame (0 = off)
  idleDelayMs: 0,     // wait after the last wheel/drag before spinning again
  tiltStart: -6,      // starting view angle in degrees (negative = looking from above)
  tiltMin: -18,       // steepest view from above you can drag to
  tiltMax: 8,         // lowest view (slightly from below) you can drag to
  tiltDragSpeed: 0.14,// degrees of tilt per vertical dragged pixel
  tiltReturnMs: 400,  // after letting go, wait this long, then swing back to tiltStart (0 = at once, -1 = never)
  edgeMarginPx: 40,   // the ring is shrunk, if needed, to keep this much space at the left/right window edge
  stopDistancePx: 40, // the ring stops when the cursor is this close to a visual (0 = only when exactly on it)
  scatterMs: 520,      // click on a card: the others fly away this long (0 = no scatter, just the white fade)
  scatterDistance: 1.1,// how far they fly, in screen sizes
  phoneCardHeight: 0.3, // phones: tallest card, as a share of the stage height (the drum is shrunk to fit anyway)
  phoneCardWidth: 0.8,  // phones: widest card, as a share of the screen width
  phoneTiltStart: 0,    // phones: starting view angle in degrees, from the side (bigger = back column further away)
  phoneTiltMin: -16,    // phones: furthest you can drag it to one side
  phoneTiltMax: 16,     // phones: ... and to the other side (keep both the same for an even tilt)
  phoneStrokePx: 0.6,   // phones: thickness of the outline around each card (px)
  phoneFitOverflow: 1.08,// phones: the drum may reach slightly past the stage (1 = stay inside, bigger = bigger cards)
  phoneFocusScale: 2.2, // phones: how much bigger the card in the middle is
  phoneFocusRangeDeg: 30,// phones: how far round the drum the enlargement reaches
  phoneGapPx: 14,       // phones: space between cards on the drum
  minAspect: 0.1,     // only a safety net for extreme shapes; normal projects keep
  maxAspect: 10,      // their exact original proportions (width / height)
};

document.addEventListener('DOMContentLoaded', () => {
  const stage = document.getElementById('ringStage');
  const ring = document.getElementById('ring');
  const titleEl = document.getElementById('ringTitle');
  if (!stage || !ring) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Wrap the ring in a tilt layer (see .ring-tilt in carousel.css). */
  const tilt = document.createElement('div');
  tilt.className = 'ring-tilt';
  ring.parentNode.insertBefore(tilt, ring);
  tilt.appendChild(ring);

  /* ---- build the cards (round-robin across projects) ---- */
  const queue = [];
  const longest = Math.max(...PROJECTS.map((p) => p.cards.length));
  for (let i = 0; i < longest; i++) {
    PROJECTS.forEach((p) => {
      if (p.cards[i]) queue.push({ project: p, media: p.cards[i] });
    });
  }

  /* Inside the preview behind a project page (pull-home.js) this homepage stays asleep:
     no video playing and no spinning, until the preview is actually shown. */
  const inPreview = (() => { try { return window.parent !== window; } catch (e) { return true; } })();
  let active = !inPreview;

  /* ---- loading gate: the ring appears once, fully built, when every card has loaded ---- */
  let pending = queue.length;
  let revealed = false;
  stage.style.opacity = '0';
  stage.style.transition = 'opacity 0.7s ease';
  /* Safari (Low Power Mode) can refuse to autoplay: ask the videos to play once the ring
     is shown, and again on every touch, which counts as the permission Safari wants. */
  function playVideos() {
    if (!active) return;
    ring.querySelectorAll('video').forEach((v) => { const p = v.play(); if (p && p.catch) p.catch(() => {}); });
  }
  function pauseVideos() { ring.querySelectorAll('video').forEach((v) => v.pause()); }
  window.addEventListener('touchend', playVideos, { passive: true });
  function reveal() {
    if (revealed) return;
    revealed = true;
    requestAnimationFrame(() => { layout(); stage.style.opacity = '1'; playVideos(); });
  }
  function markReady(card) {
    if (card.done) return;
    card.done = true;
    if (--pending <= 0) reveal();
  }
  setTimeout(reveal, 5000);   // never wait longer than this, even if a file is slow or missing

  /* Every card keeps its own proportions: same height, own width. */
  const cards = queue.map(({ project, media: media0 }) => {
    let media = media0;
    const a = document.createElement('a');
    a.className = 'ring-card';
    a.href = project.href;
    a.setAttribute('aria-label', project.title);
    const face = document.createElement('div');
    face.className = 'ring-face';
    a.appendChild(face);

    const card = { el: a, project, aspect: 0.8, angle: 0, half: 10 };
    let mediaEl;
    /* hidden preview on a phone: stills instead of videos (light), same look */
    if (inPreview && media.video && matchMedia('(hover: none)').matches) {
      media = { img: media.video.replace(/-card\.mp4$/, '-poster.jpg') };
    }
    if (media.video) {
      mediaEl = document.createElement('video');
      mediaEl.autoplay = !inPreview; mediaEl.muted = true; mediaEl.loop = true;
      mediaEl.playsInline = true;
      mediaEl.preload = 'auto';
      mediaEl.setAttribute('muted', '');
      const s = document.createElement('source');
      s.src = media.video;
      s.type = 'video/mp4';
      mediaEl.appendChild(s);
      mediaEl.addEventListener('loadedmetadata', () => measure(card, mediaEl));
      mediaEl.addEventListener('loadeddata', () => { measure(card, mediaEl); markReady(card); });
      mediaEl.addEventListener('error', () => markReady(card));
      s.addEventListener('error', () => markReady(card));   // a missing file reports on the <source>
    } else {
      mediaEl = document.createElement('img');
      mediaEl.src = media.img;
      mediaEl.alt = '';
      mediaEl.draggable = false;
      mediaEl.addEventListener('load', () => { measure(card, mediaEl); markReady(card); });
      mediaEl.addEventListener('error', () => markReady(card));
      if (mediaEl.complete) { measure(card, mediaEl, true); markReady(card); }
    }
    face.appendChild(mediaEl);
    ring.appendChild(a);
    return card;
  });

  function measure(card, el, skipLayout) {
    const w = el.videoWidth || el.naturalWidth;
    const h = el.videoHeight || el.naturalHeight;
    if (!w || !h) return;
    card.aspect = Math.min(SETTINGS.maxAspect, Math.max(SETTINGS.minAspect, w / h));
    if (!skipLayout) layout();
  }

  const N = cards.length;
  let radius = 600;
  let vertical = false;
  const phone = window.matchMedia('(max-width: 700px)');

  /* styles for the upright (phone) version live here, so only this file changes */
  const vstyle = document.createElement('style');
  vstyle.textContent =
    /* phones: your own line break in the bio, and a compact header / footer so the
       carousel gets the room. <br class="m-br"> = the break you choose for phones. */
    /* footer: logo left, email truly centred, "I enjoy" line right */
    '.footer{grid-template-columns:1fr auto 1fr}' +
    '.footer-logo{grid-column:1;justify-self:start;display:block;line-height:0}' +
    '.footer-logo img{height:clamp(2.6rem,4.2vw,3.6rem);width:auto;display:block}' +
    '.footer-welcome{display:none}' +
    '.footer-logo,.footer-name,.footer-email,.footer-fun{grid-row:1}' +
    '.footer-name{grid-column:1;justify-self:start}' +
    '.footer-email{grid-column:2;justify-self:center;text-align:center;margin:0}' +
    '.footer-fun{grid-column:3}' +
    '.bio br.m-br{display:none}' +
    '@media (max-width:700px){' +
      /* the page is exactly the visible screen high and never scrolls: header, carousel and footer all fit */
      'html,body{height:100vh;height:100dvh;min-height:0;overflow:hidden;overscroll-behavior:none}' +
      '.bio br{display:none}.bio br.m-br{display:inline}.bio{max-width:none;margin-right:0}' +
      '.header{padding:1.1rem 5vw 0.6rem}' +
      /* the CV button moves to the bottom right, the power button and the welcome line are gone */
      '.footer .cv-button{position:static;grid-area:1/3/3/4;align-self:center;justify-self:end;margin:0}' +
      '.power-button,.footer-welcome{display:none}' +
      '.footer{grid-template-columns:1fr auto 1fr;gap:0.15rem 0.8rem;align-items:center;padding:0.5rem 5vw 1.4rem;font-size:0.72rem}' +
      '.footer-logo{grid-area:1/1;justify-self:start}.footer-logo img{height:2rem}' +
      '.footer-name{font-size:0.85rem;grid-area:1/1;justify-self:start;margin:0}' +
      '.footer-email{font-size:0.85rem;text-align:left;justify-self:start;margin:0;grid-area:2/1/3/3}' +
      '.footer-fun{display:none}' +
      '.footer-name,.footer-email{font-weight:400}' +
      /* phones: the name is replaced by a short line (change the words between the quotes) */
      '.footer-name{font-size:0}.footer-name::before{content:"Let\\2019s work together";font-size:0.85rem}' +
      '.header .bio{font-size:1rem;line-height:1.08}' +
    '}' +
    '.ring-hero.is-vertical{padding:0.3rem 0 0;min-height:0;overflow:visible}' +
    '.ring-hero.is-vertical .ring-caption{display:none}' +
    '.ring-stage.is-vertical{flex-shrink:0;touch-action:none}' +
    /* Safari: no big play button on the videos */
    'video::-webkit-media-controls-start-playback-button{display:none!important;-webkit-appearance:none}' +
    'video::-webkit-media-controls{display:none!important}';
  document.head.appendChild(vstyle);
  /* the "Hi, I'm Lola..." line is gone for good */
  const welcomeLine = document.querySelector('.footer-welcome');
  if (welcomeLine) welcomeLine.remove();

  /* Lay the cards side by side around a circle: the circle is exactly
     as long as all the card widths (+ gaps) put together, so cards of
     different widths sit close together without overlapping. */
  const tiltBase = () => (vertical ? SETTINGS.phoneTiltStart : SETTINGS.tiltStart);
  const tiltLo = () => (vertical ? SETTINGS.phoneTiltMin : SETTINGS.tiltMin);
  const tiltHi = () => (vertical ? SETTINGS.phoneTiltMax : SETTINGS.tiltMax);
  let modeSet = false;
  let tiltReset = false;
  /* on phones the CV button sits in the footer; on desktop it goes back where it was */
  const cvBtn = document.querySelector('.cv-button');
  const cvHome = cvBtn ? { parent: cvBtn.parentNode, next: cvBtn.nextSibling } : null;
  function placeCv(inFooter) {
    const footer = document.querySelector('.footer');
    if (!cvBtn || !footer) return;
    if (inFooter && cvBtn.parentNode !== footer) footer.appendChild(cvBtn);
    else if (!inFooter && cvBtn.parentNode === footer) cvHome.parent.insertBefore(cvBtn, cvHome.next);
  }
  function layout() {
    const was = vertical;
    vertical = phone.matches;
    if (!modeSet || was !== vertical) { tiltReset = true; modeSet = true; }   // first run, or the window switched mode
    placeCv(vertical);
    stage.classList.toggle('is-vertical', vertical);
    if (stage.parentElement) stage.parentElement.classList.toggle('is-vertical', vertical);
    if (vertical) {
      // the stage takes all the height the header, caption and footer leave free
      const used = ['.header', '.footer', '.ring-caption'].reduce((sum, sel) => {
        const el = document.querySelector(sel);
        return sum + (el ? el.offsetHeight : 0);
      }, 0);
      stage.style.height = `${Math.max(380, window.innerHeight - used - 12)}px`;
      layoutVertical();
    } else {
      stage.style.height = '';
      layoutHorizontal();
    }
  }

  function layoutHorizontal() {
    // offsetHeight ignores the 3D transforms; getBoundingClientRect() would
    // shrink as the ring turns away from the viewer and make the cards smaller.
    const H = ring.offsetHeight || 240;
    const widths = cards.map((c) => H * c.aspect);
    const circumference = widths.reduce((s, w) => s + w + SETTINGS.gapPx, 0);
    radius = circumference / (2 * Math.PI);
    let run = 0;
    cards.forEach((c, i) => {
      const w = widths[i];
      const center = run + w / 2;
      c.angle = (center / radius) * (180 / Math.PI);            // degrees
      c.half = ((w / 2) / radius) * (180 / Math.PI);             // half width in degrees
      c.el.firstElementChild.style.scale = '';
      c.el.firstElementChild.style.borderWidth = '';
      c.el.style.width = `${w}px`;
      c.el.style.height = '';
      c.el.style.top = '';
      c.el.style.marginTop = '';
      c.el.style.marginLeft = `${-w / 2}px`;
      c.el.style.transform = `rotateY(${c.angle}deg) translateZ(${radius}px)`;
      run += w + SETTINGS.gapPx;
    });
  }

  /* Phones: the ring stands upright like a drum. Cards share the screen
     width (as far as their height allows) and are stacked along the circle
     by their heights, exactly like the flat ring turned on its side: the
     whole drum is visible, seen a little from the side, back side dimmer. */
  function verticalSizes(scale) {
    const maxH = stage.clientHeight * SETTINGS.phoneCardHeight * scale;
    const maxW = stage.clientWidth * SETTINGS.phoneCardWidth * scale;
    const ws = cards.map((c) => Math.min(maxW, maxH * c.aspect));
    const hs = cards.map((c, i) => ws[i] / c.aspect);
    const circ = hs.reduce((s, h) => s + h + SETTINGS.phoneGapPx * scale, 0);
    return { ws, hs, r: circ / (2 * Math.PI) };
  }
  function layoutVertical() {
    // the whole drum, back side included, is shrunk until it fits the stage
    const half = (stage.clientHeight / 2) * SETTINGS.phoneFitOverflow;
    const apparent = (v) => {
      let m = 0;
      for (let d = 0; d <= 180; d += 2) {
        const t = d * Math.PI / 180;
        m = Math.max(m, v.r * Math.sin(t) * PERSP / (PERSP + v.r * (1 - Math.cos(t))));
      }
      return m + Math.max(...v.hs) * 0.3;
    };
    let scale = 1;
    if (apparent(verticalSizes(1)) > half) {
      let lo = 0.2, hi = 1;
      for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) / 2;
        if (apparent(verticalSizes(mid)) <= half) lo = mid; else hi = mid;
      }
      scale = lo;
    }
    const v = verticalSizes(scale);
    radius = v.r;
    let run = 0;
    cards.forEach((c, i) => {
      const h = v.hs[i], w = v.ws[i];
      const center = run + h / 2;
      c.angle = (center / radius) * (180 / Math.PI);
      c.half = ((h / 2) / radius) * (180 / Math.PI);
      c.baseW = w; c.baseH = h;
      c.el.style.width = `${w}px`;
      c.el.style.height = `${h}px`;
      c.el.style.top = '50%';
      c.el.style.marginTop = `${-h / 2}px`;
      c.el.style.marginLeft = `${-w / 2}px`;
      c.el.style.transform = `rotateX(${-c.angle}deg) translateZ(${radius}px)`;
      run += h + SETTINGS.phoneGapPx * scale;
    });
  }
  /* Keep the whole ring inside the window: the nearer cards look bigger
     (perspective), so work out how wide the ring really appears and, if
     it is wider than the window, shrink it until it fits. */
  const PERSP = 1500;                                  // matches perspective in CSS
  let fit = 1;
  function projectedHalfWidth(r) {
    let max = 0;
    for (let d = 0; d <= 180; d += 1) {
      const t = d * Math.PI / 180;
      const x = r * Math.sin(t);
      const z = -r * (1 - Math.cos(t));                // 0 at the front, -2r at the back
      max = Math.max(max, x * PERSP / (PERSP + z * -1 * -1 + 0) );
    }
    return max;
  }
  function computeFit() {
    const half = stage.clientWidth / 2 - SETTINGS.edgeMarginPx;
    // widest the ring appears is at the sides; check a full sweep of angles
    const apparent = (s) => {
      const r = radius * s;
      let m = 0;
      for (let d = 0; d <= 180; d += 1) {
        const t = d * Math.PI / 180;
        const x = r * Math.sin(t);
        const z = r * Math.cos(t) - r;                 // depth relative to the ring's centre line
        m = Math.max(m, x * PERSP / (PERSP - z));
      }
      return m;
    };
    let lo = 0.2, hi = 1;
    if (apparent(1) <= half) { fit = 1; return; }
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (apparent(mid) <= half) lo = mid; else hi = mid;
    }
    fit = lo;
  }
  const _layout = layout;
  layout = function () { _layout(); computeFit(); };
  layout();
  window.addEventListener('resize', layout);
  window.addEventListener('load', () => layout());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layout());
  // Coming back with the browser's Back button can restore the page from
  // memory: re-measure and clear the page-transition square.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    const ov = document.querySelector('.page-transition');
    if (ov) {
      ov.classList.remove('is-active', 'is-growing');
      ov.style.opacity = ''; ov.style.transition = ''; ov.style.background = '';
    }
    if (typeof resetLeave === 'function') resetLeave();
    layout();
  });

  /* ---- rotation state ---- */
  let current = 0;      // what is drawn
  let target = 0;       // where it is heading
  let lastInput = -1e9;
  let dragging = false;
  let dragMoved = 0;
  let lastX = 0;
  let lastY = 0;
  let pointerId = 0;
  let captured = false;
  let nearest = -1;
  let hovering = false;
  let tiltCur = SETTINGS.tiltStart;   // view angle drawn
  let tiltTarget = SETTINGS.tiltStart;
  let tiltReleasedAt = -1e9;
  let restoredTilt = false;

  /* Lets pull-home.js read the ring's angle from the preview of this page,
     and hands the same angle to the real page when you arrive from a project. */
  window.__ring = {
    get angle() { return current; },
    get tilt() { return tiltCur; },
    setActive(on) { active = !!on; if (active) playVideos(); else pauseVideos(); },
  };
  try {
    const saved = JSON.parse(sessionStorage.getItem('ringState') || 'null');
    sessionStorage.removeItem('ringState');
    if (saved && Date.now() - saved.t < 8000) {
      current = target = saved.angle;
      tiltCur = tiltTarget = saved.tilt; restoredTilt = true;
      if (saved.skipEntrance) {
        // no entrance: the page is already what you saw behind the project
        ['.header', '.hero', '.footer'].forEach((sel) => {
          const el = document.querySelector(sel);
          if (!el) return;
          el.style.transition = 'none';
          el.classList.add('is-in');
          setTimeout(() => { el.style.transition = ''; }, 60);
        });
      }
    }
  } catch (err) { /* storage blocked: just start normally */ }

  const norm = (deg) => ((deg % 360) + 540) % 360 - 180;   // -180..180

  function indexNearest(rot) {
    let best = 0, bestAbs = 999;
    cards.forEach((c, i) => {
      const d = Math.abs(norm(c.angle + rot));
      if (d < bestAbs) { bestAbs = d; best = i; }
    });
    return best;
  }

  function rotateToIndex(i) {
    target -= norm(cards[i].angle + target);
  }

  function snapTarget() {
    rotateToIndex(indexNearest(target));
  }

  function render() {
    ring.style.transform = vertical
      ? `translateZ(${-radius}px) rotateX(${-current}deg)`
      : `translateZ(${-radius}px) rotateY(${current}deg)`;
    // Tilt layer: the far side of the ring rises as the view gets steeper,
    // so shift the whole thing down by about half of that rise.
    const t = tiltCur * Math.PI / 180;
    const P = 1500;                                  // matches perspective in CSS
    const rise = 2 * radius * Math.sin(-t) * (P / (P + 2 * radius));
    tilt.style.transform = vertical
      ? `translateX(${-rise * 0.52}px) rotateY(${tiltCur}deg)`
      : `translateY(${Math.max(0, rise) * 0.52}px) rotateX(${tiltCur}deg)`;
    const range = SETTINGS.phoneFocusRangeDeg;
    const avgH = vertical ? cards.reduce((sum, c) => sum + c.baseH, 0) / N : 0;
    const pushMax = vertical ? ((SETTINGS.phoneFocusScale - 1) * avgH * 0.62 / radius) * (180 / Math.PI) : 0;
    cards.forEach((c) => {
      const dn = norm(c.angle + current);
      const d = Math.abs(dn);
      // Cards on the far side of the ring (seen from behind) are a bit softer.
      c.el.style.opacity = String(1 - 0.45 * Math.min(1, d / 180));
      if (vertical) {
        // the card in the middle is enlarged; the others stay small and are
        // nudged away from it so it has room
        const k = Math.max(0, 1 - d / range);
        const grow = k * k * (3 - 2 * k);
        const maxS = Math.min(SETTINGS.phoneFocusScale, (stage.clientWidth * 0.9) / c.baseW);
        const sc = 1 + (maxS - 1) * grow;
        const face = c.el.firstElementChild;
        face.style.scale = sc.toFixed(3);
        // enlarging a card would also fatten its outline: counter that, so every card keeps the same thin line
        face.style.borderWidth = `${(SETTINGS.phoneStrokePx / sc).toFixed(3)}px`;
        const m = Math.min(1, d / range);
        const push = Math.sign(dn) * pushMax * (m * m * (3 - 2 * m));
        c.el.style.transform = `rotateX(${-(c.angle + push)}deg) translateZ(${radius}px)`;
      }
    });
    const f = indexNearest(current);
    if (f !== nearest) {
      nearest = f;
      if (titleEl) titleEl.textContent = cards[f].project.title;
    }
  }

  let snapTimer = null;
  function touched() {
    lastInput = performance.now();
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => { if (!dragging) snapTarget(); }, 180);
  }

  /* ---- hover: the ring stops only when the cursor is on, or close to,
          a visual — not just anywhere in the empty space around it ---- */
  let pointerIn = false;
  let pointerX = 0;
  let pointerY = 0;

  function nearCard(x, y) {
    const m = SETTINGS.stopDistancePx;
    return cards.some((c) => {
      const r = c.el.firstElementChild.getBoundingClientRect();
      return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
    });
  }

  function updateHover() {
    const near = pointerIn && nearCard(pointerX, pointerY);
    if (near && !hovering) {
      hovering = true;
      current = target = current;   // halt right where it is, no coasting
      clearTimeout(snapTimer);
    } else if (!near && hovering) {
      hovering = false;
      lastInput = -1e9;             // no waiting: resume at once
    }
  }

  function frame(now) {
    if (leaving || !active) { requestAnimationFrame(frame); return; }   // freeze while the cards fly away (and while this is a hidden preview)
    if (tiltReset) { tiltReset = false; if (!restoredTilt) tiltCur = tiltTarget = tiltBase(); restoredTilt = false; }
    if (pointerIn && !dragging) updateHover();   // cards drift under a resting cursor
    if (!dragging && !hovering && !reduce && SETTINGS.idleSpin &&
        now - lastInput > SETTINGS.idleDelayMs) {
      target -= SETTINGS.idleSpin;     // slow drift when nobody is touching it
      current += (target - current) * SETTINGS.ease;
    } else {
      current += (target - current) * (reduce ? 1 : SETTINGS.ease);
    }
    if (!dragging && SETTINGS.tiltReturnMs >= 0 && now - tiltReleasedAt > SETTINGS.tiltReturnMs) {
      tiltTarget = tiltBase();   // snap back to the start angle
    }
    tiltCur += (tiltTarget - tiltCur) * (reduce ? 1 : SETTINGS.ease);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---- input: wheel ---- */
  stage.addEventListener('wheel', (e) => {
    // Use whichever axis moved more, so a normal mouse wheel works too.
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    target -= d * SETTINGS.wheelSpeed;
    touched();
    e.preventDefault();
  }, { passive: false });

  /* ---- input: drag ---- */
  stage.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragMoved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    pointerId = e.pointerId;
    captured = false;
    stage.classList.add('is-dragging');
    // No pointer capture yet: capturing right away would swallow the click
    // that is meant to open a project. It starts once the pointer really drags.
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    if (!captured && dragMoved > 6) {
      captured = true;
      try { stage.setPointerCapture(pointerId); } catch (_) {}
    }
    if (vertical) {
      target += dy * SETTINGS.dragSpeed;                 // up / down: spin the drum
      tiltTarget = Math.min(tiltHi(), Math.max(tiltLo(),
        tiltTarget + dx * SETTINGS.tiltDragSpeed));      // sideways: the front of the drum follows your thumb
    } else {
      target += dx * SETTINGS.dragSpeed;                 // sideways: spin
      tiltTarget = Math.min(SETTINGS.tiltMax, Math.max(SETTINGS.tiltMin,
        tiltTarget - dy * SETTINGS.tiltDragSpeed));       // up / down: change the view angle
    }
    lastInput = performance.now();
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    tiltReleasedAt = performance.now();
    stage.classList.remove('is-dragging');
    touched();
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  stage.addEventListener('pointermove', (e) => {
    pointerIn = true;
    pointerX = e.clientX;
    pointerY = e.clientY;
  });
  stage.addEventListener('pointerleave', () => {
    pointerIn = false;
    updateHover();
  });

  /* ---- input: keyboard ---- */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { rotateToIndex((indexNearest(target) + 1) % N); touched(); }
    if (e.key === 'ArrowLeft') { rotateToIndex((indexNearest(target) - 1 + N) % N); touched(); }
    if (vertical && e.key === 'ArrowDown') { rotateToIndex((indexNearest(target) + 1) % N); touched(); }
    if (vertical && e.key === 'ArrowUp') { rotateToIndex((indexNearest(target) - 1 + N) % N); touched(); }
  });

  /* ---- click: open the front card, or bring a side card to the front ---- */
  const overlay = document.querySelector('.page-transition');
  const square = document.querySelector('.transition-square');

  /* Opening a project: the other cards scatter away from the one you
     clicked (always the same pattern), then the page fades to white. */
  let leaving = false;
  function resetLeave() {                    // back from a project via the Back button
    leaving = false;
    cards.forEach((c) => c.el.firstElementChild.getAnimations().forEach((a) => a.cancel()));
  }
  /* A card sits inside the ring's 3D turns, so "50px to the left" on screen
     is a different direction inside each card. Work out the matching
     direction for every card, so all of them really fly outwards on screen. */
  function toMatrix(el) {
    const t = getComputedStyle(el).transform;
    return !t || t === 'none' ? new DOMMatrix() : new DOMMatrix(t);
  }
  function scatter(clicked) {
    const o = clicked.el.firstElementChild.getBoundingClientRect();
    const ox = o.left + o.width / 2, oy = o.top + o.height / 2;
    const far = Math.max(window.innerWidth, window.innerHeight) * SETTINGS.scatterDistance;
    const tm = toMatrix(tilt), rm = toMatrix(ring);
    cards.forEach((c, i) => {
      if (c === clicked) return;
      const face = c.el.firstElementChild;
      const r = face.getBoundingClientRect();
      let dx = r.left + r.width / 2 - ox, dy = r.top + r.height / 2 - oy;
      if (Math.abs(dx) < 8) dx = (i % 2 ? 1 : -1) * 8;           // straight above / below: pick a side
      if (vertical) dx = (dx < 0 ? -1 : 1) * Math.max(Math.abs(dx), Math.abs(dy) * 0.6);
      const len = Math.hypot(dx, dy);
      // horizontal wins, so cards leave through the sides and corners
      const tx = (dx / len) * far * 1.25, ty = (dy / len) * far * 0.7;
      const M = tm.multiply(rm).multiply(toMatrix(c.el));
      const z = M.transformPoint(new DOMPoint(0, 0, 0)).z;
      const k = (PERSP - z) / PERSP;                               // far cards look smaller: go further
      const lx = (M.m11 * tx + M.m12 * ty) * k;
      const ly = (M.m21 * tx + M.m22 * ty) * k;
      const lz = (M.m31 * tx + M.m32 * ty) * k;
      const sign = dx < 0 ? -1 : 1;
      const turnY = sign * (35 + (i * 13) % 40);                   // same for every click
      const turnZ = sign * (8 + (i * 7) % 14);
      face.animate([
        { transform: 'translate3d(0,0,0) rotateY(0deg) rotateZ(0deg)', opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.8 },
        { transform: `translate3d(${lx}px,${ly}px,${lz}px) rotateY(${turnY}deg) rotateZ(${turnZ}deg)`, opacity: 0, offset: 1 },
      ], {
        duration: SETTINGS.scatterMs,
        delay: Math.min(120, (len / far) * 200),
        easing: 'cubic-bezier(.5,0,.9,.55)',                       // starts gently, then is flung away
        fill: 'forwards',
      });
    });
  }

  function goWithFade(href, clicked) {
    if (leaving) return;
    if (reduce || !overlay) { window.location.href = href; return; }
    leaving = true;
    const flying = SETTINGS.scatterMs > 0 && clicked;
    if (flying) scatter(clicked);
    const lead = flying ? SETTINGS.scatterMs * 0.6 : 0;       // the fade starts while they are still flying
    if (square) square.style.display = 'none';
    overlay.style.background = getComputedStyle(document.body).backgroundColor || '#fff';
    overlay.style.transition = 'none';
    overlay.style.opacity = '0';
    // inside the homepage preview of a project page, open in the whole window
    let win = window;
    try { if (window.top !== window) win = window.top; } catch (err) { /* keep window */ }
    setTimeout(() => {
      overlay.classList.add('is-active');
      void overlay.offsetWidth;
      overlay.style.transition = 'opacity 350ms ease';
      overlay.style.opacity = '1';
    }, lead);
    setTimeout(() => { win.location.href = href; }, lead + 380);
  }

  cards.forEach((c) => {
    c.el.addEventListener('click', (e) => {
      e.preventDefault();
      if (dragMoved > 6) return;                       // that was a drag, not a click
      // Every card opens its project right away, wherever it sits on the ring.
      let x = e.clientX, y = e.clientY;
      if (!x && !y) {
        const r = c.el.getBoundingClientRect();
        x = r.left + r.width / 2; y = r.top + r.height / 2;
      }
      goWithFade(c.el.getAttribute('href'), c);
    });
  });
});

/* Coming back with the browser's Back button can restore the page from
   memory, with no entrance at all. Play the same top-to-bottom entrance
   again in that case. */
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  /* The browser's own Back button brings back the page frozen exactly as it was when you
     left (cards mid-flight, videos asleep). That is unreliable on phones, so start the
     homepage fresh instead: hide the broken frame at once and reload. */
  document.documentElement.style.visibility = 'hidden';
  location.reload();
  return;
  const parts = ['.header', '.hero', '.footer']
    .map((s) => document.querySelector(s))
    .filter(Boolean);
  parts.forEach((el) => {
    el.style.transition = 'none';          // jump back to the hidden state
    el.classList.remove('is-in');
  });
  void document.body.offsetWidth;          // let the browser register it
  parts.forEach((el, i) => {
    el.style.transition = '';              // back to the CSS timing
    setTimeout(() => el.classList.add('is-in'), 60 + i * 160);
  });
});