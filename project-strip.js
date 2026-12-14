/* Running strip of projects along the top of every individual project page.
   --------------------------------------------------------------
   - Add <script src="project-strip.js"></script> under the other script
     tag on the project pages. On any page without a project (like the
     home page) it does nothing.
   - Edit PROJECTS if you add or rename a project: `href` is the page it
     opens, `cards` are the pictures/videos shown for it (file names are
     relative to the site folder, like in carousel.js).
   - Numbers you may want to change are in SETTINGS. */

const STRIP_PROJECTS = [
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

const STRIP_SETTINGS = {
  heightPx: 45,        // height of every picture in the strip
  gapPx: 10,           // space between pictures
  speedPxPerSec: 20,   // how fast the strip runs (0 = standing still)
  dimCurrent: 0.3,     // opacity of the current project's pictures (1 = not dimmed)
  restOpacity: 0.5,    // how visible the pictures are at rest (1 = full, 0 = invisible)
  borderPx: 0.5,       // thickness of the outline around each picture
  restGray: 1,         // 1 = black & white at rest, 0 = keep the colours
};

document.addEventListener('DOMContentLoaded', () => {
  if (!document.querySelector('.project-detail')) return;   // project pages only

  const S = STRIP_SETTINGS;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const here = location.pathname.split('/').pop();
  const canHover = window.matchMedia('(hover: hover)').matches;   // false on phones / tablets: no hover preview there

  /* ---- styles (injected, so no CSS file needs changing) ---- */
  const css = document.createElement('style');
  css.textContent = `
    :root { --strip-h: ${S.heightPx}px; }
    .project-strip {
      position: fixed; z-index: 60; top: 0; left: 0; right: 0;
      padding: 1.2rem 0 1.8rem;
      background: transparent;      /* visuals scroll behind the strip */
      overflow: hidden;
      pointer-events: none;         /* empty space around the pictures stays click-through */
    }
    .project-strip-track {
      display: flex; width: max-content;
      will-change: transform;
      pointer-events: auto;         /* the whole row (gaps included) counts as hovering */
      /* muted at rest: ONE grey, faded layer for the whole strip (cheap) */
      filter: ${canHover ? `grayscale(${S.restGray})` : 'none'}; opacity: ${S.restOpacity};
    }
    .project-strip-set { display: flex; gap: ${S.gapPx}px; padding-right: ${S.gapPx}px; }
    .project-strip-item {
      flex: 0 0 auto; display: block;
      height: var(--strip-h); aspect-ratio: 3 / 4;
      border: ${S.borderPx}px solid var(--ink); background: var(--paper);
      overflow: hidden;
    }
    .project-strip-item img, .project-strip-item video {
      display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none;
    }
    ${canHover ? '' : `.project-strip-item img { filter: grayscale(${S.restGray}); }`}
    .project-strip-item.is-current { opacity: ${Math.min(1, S.dimCurrent / S.restOpacity)}; pointer-events: none; }
    /* the hovered picture, drawn in full colour on top of the muted strip */
    .project-strip-pop {
      position: absolute; left: 0; top: 0; overflow: hidden;
      border: ${S.borderPx}px solid var(--ink); background: var(--paper);
      opacity: 0; pointer-events: none; transition: opacity 0.12s ease-out;
    }
    .project-strip-pop.is-on { opacity: 1; }
    /* project title under the hovered picture: instant, no fade */
    .project-strip-label {
      position: absolute; left: 0; top: 0; display: none;
      background: var(--ink); color: var(--paper);
      font-size: 0.68rem; line-height: 1.2; padding: 0.2rem 0.4rem;   /* title size */
      white-space: nowrap; pointer-events: none;
    }
    .project-strip-label.is-on { display: block; }
    .project-strip-pop img, .project-strip-pop video {
      display: block; width: 100%; height: 100%; object-fit: cover;
    }
    /* the page content starts below the strip */
    body.has-project-strip .screen-content { top: calc(var(--strip-h) + 4.2rem); }
    @media (max-width: 700px) {
      body.has-project-strip .screen-content { top: calc(var(--strip-h) + 3.6rem); }
    }
  `;
  document.head.appendChild(css);

  /* ---- build one set of pictures, then repeat it for a seamless loop ---- */
  const strip = document.createElement('nav');
  strip.className = 'project-strip';
  strip.setAttribute('aria-label', 'Projects');
  const track = document.createElement('div');
  track.className = 'project-strip-track';
  strip.appendChild(track);

  /* ---- the full-colour copy of the hovered picture ---- */
  const pop = document.createElement('div');
  pop.className = 'project-strip-pop';
  const label = document.createElement('div');
  label.className = 'project-strip-label';
  if (canHover) { strip.appendChild(pop); strip.appendChild(label); }
  let hoverItem = null;

  function placePop() {
    if (!hoverItem) return;
    const r = hoverItem.getBoundingClientRect();
    const s = strip.getBoundingClientRect();
    pop.style.width = r.width + 'px';
    pop.style.height = r.height + 'px';
    pop.style.transform = `translate(${r.left - s.left}px, ${r.top - s.top}px)`;
    // title sits right under the picture, kept inside the window
    const lw = label.offsetWidth;
    const lx = Math.max(8, Math.min(r.left, innerWidth - lw - 8));
    label.style.transform = `translate(${lx - s.left}px, ${r.bottom - s.top + 6}px)`;
  }

  function showPop(a, p) {
    if (a.classList.contains('is-current')) return;
    hoverItem = a;
    label.textContent = p.title;
    label.classList.add('is-on');
    const m = a._media;
    pop.textContent = '';
    let el;
    if (m.video) {
      el = document.createElement('video');
      el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true;
      el.setAttribute('muted', '');
      const s = document.createElement('source');
      s.src = m.video; s.type = 'video/mp4';
      el.appendChild(s);
    } else {
      el = document.createElement('img');
      el.src = m.img; el.alt = '';
    }
    pop.appendChild(el);
    placePop();
    pop.classList.add('is-on');
  }

  function hidePop(a) {
    if (hoverItem !== a) return;
    hoverItem = null;
    pop.classList.remove('is-on');
    label.classList.remove('is-on');
  }

  const COPIES = canHover ? 3 : 2;   // fewer copies on phones = fewer videos for the phone to handle
  for (let c = 0; c < COPIES; c++) {
    const set = document.createElement('div');
    set.className = 'project-strip-set';
    if (c > 0) set.setAttribute('aria-hidden', 'true');
    // round-robin so neighbours come from different projects
    const longest = Math.max(...STRIP_PROJECTS.map((p) => p.cards.length));
    for (let i = 0; i < longest; i++) {
      STRIP_PROJECTS.forEach((p) => {
        const m = p.cards[i];
        if (!m) return;
        const a = document.createElement('a');
        a.className = 'project-strip-item';
        a.href = p.href;
        a.setAttribute('aria-label', p.title);
        if (c > 0) a.tabIndex = -1;
        if (canHover) {
          a.addEventListener('pointerenter', () => showPop(a, p));
          a.addEventListener('pointerleave', () => hidePop(a));
          a.addEventListener('focus', () => showPop(a, p));
          a.addEventListener('blur', () => hidePop(a));
        }
        if (p.href.split('?')[0] === here) {      // the part after "?" doesn't count: on the collection page all its projects are "current"
           a.classList.add('is-current'); a.setAttribute('aria-current', 'page'); }
        let el;
        if (m.video && !canHover) {
          // phones: no video players in the strip at all, just a small still picture of the video
          el = document.createElement('img');
          el.src = m.video.replace(/-card\.mp4$/, '-poster.jpg'); el.alt = ''; el.draggable = false;
          const fit = () => { if (el.naturalWidth) a.style.aspectRatio = `${el.naturalWidth} / ${el.naturalHeight}`; };
          el.addEventListener('load', fit);
          if (el.complete) fit();
        } else if (m.video) {
          // Videos sit still on their first frame (dozens of videos playing at
          // once is what made the strip lag); the hovered one plays in colour.
          el = document.createElement('video');
          el.muted = true; el.loop = true; el.playsInline = true;
          el.preload = 'metadata';
          el.setAttribute('muted', '');
          const s = document.createElement('source');
          s.src = m.video + '#t=0.1'; s.type = 'video/mp4';
          el.appendChild(s);
          el.addEventListener('loadedmetadata', () => {
            if (el.videoWidth) a.style.aspectRatio = `${el.videoWidth} / ${el.videoHeight}`;
          });
        } else {
          el = document.createElement('img');
          el.src = m.img; el.alt = ''; el.draggable = false;
          const fit = () => { if (el.naturalWidth) a.style.aspectRatio = `${el.naturalWidth} / ${el.naturalHeight}`; };
          el.addEventListener('load', fit);
          if (el.complete) fit();
        }
        a._media = m;
        a.appendChild(el);
        set.appendChild(a);
      });
    }
    track.appendChild(set);
  }

  document.body.appendChild(strip);
  document.body.classList.add('has-project-strip');

  /* ---- motion: runs left, eases to a stop under the cursor ---- */
  let x = 0;
  let speed = reduce ? 0 : S.speedPxPerSec;
  let hovering = false;
  let last = performance.now();
  if (canHover) {
    strip.addEventListener('pointerenter', () => { hovering = true; });
    strip.addEventListener('pointerleave', () => { hovering = false; });
  }

  const firstSet = track.firstElementChild;
  let cur = speed;                                    // current speed, eased
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const goal = hovering ? 0 : speed;
    cur += (goal - cur) * Math.min(1, dt * (hovering ? 22 : 14));   // stop fast, resume fast
    const setW = firstSet.offsetWidth;
    if (setW > 0) {
      x -= cur * dt;
      if (x <= -setW) x += setW;
      track.style.transform = `translate3d(${x}px,0,0)`;
      placePop();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});