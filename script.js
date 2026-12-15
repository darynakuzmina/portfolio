document.addEventListener('DOMContentLoaded', () => {
  /* ---- One-time staggered entrance for each section ---- */
  const groups = [
    { el: document.querySelector('.header'), delay: 0 },
    { el: document.querySelector('.hero'), delay: 160 },
    { el: document.querySelector('.footer'), delay: 320 },
  ];
  groups.forEach(({ el, delay }) => {
    if (!el) return;
    setTimeout(() => el.classList.add('is-in'), delay);
  });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Page transition: a black square grows to fill the screen ----
     Clicking the computer drawing doesn't navigate immediately. A
     square grows from the exact click point, in visible chunky steps,
     until it covers the whole viewport, then we navigate. */
  const overlay = document.querySelector('.page-transition');
  const square = document.querySelector('.transition-square');
  if (!overlay || !square) return;

  function goWithSquare(href, x, y) {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) {
      window.location.href = href;
      return;
    }

    // Distance from the click point to the farthest screen corner, so
    // the growing square is guaranteed to cover the viewport no
    // matter where on the page it was clicked.
    const corners = [
      [0, 0],
      [window.innerWidth, 0],
      [0, window.innerHeight],
      [window.innerWidth, window.innerHeight],
    ];
    const maxDist = Math.max(
      ...corners.map(([cx, cy]) => Math.hypot(cx - x, cy - y))
    );
    const scale = (maxDist / 24) * 1.05;

    square.style.left = `${x}px`;
    square.style.top = `${y}px`;

    overlay.classList.add('is-active');

    // Force a reflow so the browser registers the scale(0) start
    // state before the scale-up transition is applied.
    void square.offsetWidth;

    overlay.classList.add('is-growing');
    square.style.transform = `scale(${scale})`;

    setTimeout(() => {
      window.location.href = href;
    }, 550);
  }

  const trigger = document.querySelector('.computer-button');
  if (!trigger) return;

  trigger.addEventListener('click', (event) => {
    const href = trigger.getAttribute('href') || trigger.dataset.href;
    if (!href) return;
    event.preventDefault();

    let x = event.clientX;
    let y = event.clientY;
    // Keyboard activation (Enter/Space) reports 0,0 — grow from the
    // element's center instead of the top-left corner.
    if (!x && !y) {
      const rect = trigger.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
    goWithSquare(href, x, y);
  });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Hover hint that follows the cursor ----
     Tracks the real pointer position while hovering the computer
     drawing, so "Click to see the projects" reads as attached to the
     pixel cursor rather than pinned to one spot on the drawing. */
  const computerButton = document.querySelector('.computer-button');
  const hint = document.querySelector('.computer-hint');
  if (computerButton && hint) {
    const OFFSET_X = 30;
    const OFFSET_Y = 20;

    function moveHint(x, y) {
      hint.style.left = `${x + OFFSET_X}px`;
      hint.style.top = `${y + OFFSET_Y}px`;
    }

    computerButton.addEventListener('mouseenter', (event) => {
      moveHint(event.clientX, event.clientY);
      hint.classList.add('is-visible');
    });
    computerButton.addEventListener('mousemove', (event) => {
      moveHint(event.clientX, event.clientY);
    });
    computerButton.addEventListener('mouseleave', () => {
      hint.classList.remove('is-visible');
    });
    // Keyboard focus has no pointer position, so fall back to a spot
    // just above the drawing.
    computerButton.addEventListener('focus', () => {
      const rect = computerButton.getBoundingClientRect();
      moveHint(rect.left + rect.width / 2 - OFFSET_X, rect.top - 22);
      hint.classList.add('is-visible');
    });
    computerButton.addEventListener('blur', () => {
      hint.classList.remove('is-visible');
    });
  }
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- CRT power-flicker button: a real on/off toggle ----
     Off: flash, settle to solid black, and STAY there. On: flash
     again and fade back to reveal the page. The button itself
     switches to a solid white circle while off so it stays visible
     and clickable against the black overlay. */
  const powerButton = document.querySelector('.power-button');
  const crtFlicker = document.querySelector('.crt-flicker');
  if (!powerButton || !crtFlicker) return;

  let isOff = false;

  crtFlicker.addEventListener('animationend', (event) => {
    if (event.animationName === 'crt-power-off') {
      crtFlicker.classList.remove('is-turning-off');
      crtFlicker.classList.add('is-off-static');
    } else if (event.animationName === 'crt-power-on') {
      crtFlicker.classList.remove('is-turning-on');
    }
  });

  powerButton.addEventListener('click', () => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    isOff = !isOff;
    powerButton.classList.toggle('is-off', isOff);
    document.body.classList.toggle('crt-off', isOff);

    if (isOff) {
      crtFlicker.classList.remove('is-turning-on');
      if (reduceMotion) {
        crtFlicker.classList.add('is-off-static');
      } else {
        void crtFlicker.offsetWidth;
        crtFlicker.classList.add('is-turning-off');
      }
    } else {
      crtFlicker.classList.remove('is-off-static', 'is-turning-off');
      if (!reduceMotion) {
        void crtFlicker.offsetWidth;
        crtFlicker.classList.add('is-turning-on');
      }
    }
  });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Projects page: Escape returns home ----
     Guarded on .screen-wrap so this only ever does anything on
     projects.html — harmless no-op everywhere else. */
  if (!document.querySelector('.screen-wrap')) return;

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      window.location.href = 'index.html';
    }
  });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Projects overview: pixelate + title on hover ----
     A <canvas> is laid over each thumbnail. While the tile is hovered
     (or focused) the current image / video frame is drawn into a tiny
     canvas and scaled back up with smoothing off, which gives the
     pixel blocks. The blocks start coarse and settle to PIXEL_END.
     Tweak the three numbers below. */
  const items = document.querySelectorAll('.projects-page .project-item');
  if (!items.length) return;

  const PIXEL_START = 44;  /* block size (px) at the first frame   */
  const PIXEL_END = 16;    /* block size (px) it settles on        */
  const ANIM_MS = 260;     /* how long the settling takes          */
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  items.forEach((item) => {
    const thumb = item.querySelector('.project-thumb');
    const media = item.querySelector('video, img');
    const nameEl = item.querySelector('.project-name');
    if (!thumb || !media || !nameEl) return; /* empty placeholders: skip */

    item.classList.add('has-hover-title');
    const wrap = document.createElement('span');
    wrap.className = 'thumb-wrap';
    thumb.parentNode.insertBefore(wrap, thumb);
    wrap.appendChild(thumb);

    const canvas = document.createElement('canvas');
    canvas.className = 'thumb-pixels';
    canvas.setAttribute('aria-hidden', 'true');
    wrap.appendChild(canvas);

    const title = document.createElement('span');
    title.className = 'thumb-title';
    title.setAttribute('aria-hidden', 'true');
    const titleText = document.createElement('span');
    titleText.textContent = nameEl.textContent.trim();
    title.appendChild(titleText);
    wrap.appendChild(title);

    const ctx = canvas.getContext('2d');
    const small = document.createElement('canvas');
    const sctx = small.getContext('2d');
    let active = false;
    let startTime = 0;

    function draw(pixel) {
      const w = Math.max(1, Math.round(thumb.clientWidth - 2));
      const h = Math.max(1, Math.round(thumb.clientHeight - 2));
      const mw = media.videoWidth || media.naturalWidth;
      const mh = media.videoHeight || media.naturalHeight;
      if (!mw || !mh) return;

      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;

      /* same crop as object-fit: cover */
      const scale = Math.max(w / mw, h / mh);
      const cw = w / scale;
      const ch = h / scale;
      const sx = (mw - cw) / 2;
      const sy = (mh - ch) / 2;

      const sw = Math.max(1, Math.ceil(w / pixel));
      const sh = Math.max(1, Math.ceil(h / pixel));
      small.width = sw;
      small.height = sh;
      try {
        sctx.drawImage(media, sx, sy, cw, ch, 0, 0, sw, sh);
      } catch (e) {
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, sw, sh, 0, 0, w, h);
    }

    function tick(now) {
      if (!active) return;
      const t = reduce ? 1 : Math.min(1, (now - startTime) / ANIM_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      draw(PIXEL_START + (PIXEL_END - PIXEL_START) * eased);
      requestAnimationFrame(tick);
    }

    function on() {
      if (active) return;
      active = true;
      startTime = performance.now();
      draw(PIXEL_START); /* paint before fading in, so no empty flash */
      canvas.classList.add('is-on');
      wrap.classList.add('is-hovered');
      requestAnimationFrame(tick);
    }

    function off() {
      active = false;
      canvas.classList.remove('is-on');
      wrap.classList.remove('is-hovered');
    }

    item.addEventListener('mouseenter', on);
    item.addEventListener('mouseleave', off);
    item.addEventListener('focus', on);
    item.addEventListener('blur', off);
  });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Project pages: scroll the gallery from anywhere ----
     Only .project-visuals scrolls, so the wheel did nothing over the
     description. Forward wheel events from anywhere on the page to the
     gallery. Skipped when the gallery isn't its own scroller (mobile
     layout, where the page scrolls normally). */
  const visuals = document.querySelector('.project-visuals');
  if (!visuals) return;

  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey || visuals.contains(event.target)) return;
    if (visuals.scrollHeight <= visuals.clientHeight) return;

    let dy = event.deltaY;
    if (event.deltaMode === 1) dy *= 16;
    else if (event.deltaMode === 2) dy *= visuals.clientHeight;

    visuals.scrollTop += dy;
    event.preventDefault();
  }, { passive: false });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Project pages: slight tilt on hover for still images ----
     The image leans toward the cursor and settles back flat when the
     cursor leaves. Videos are left alone. Tweak MAX_TILT (degrees)
     and SCALE below. Switched off on phones (touch screens). */
  const images = document.querySelectorAll('.project-visuals img');
  if (!images.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover)').matches) return;
  if (window.matchMedia('(max-width: 700px) and (pointer: coarse)').matches) return;   /* phones only (touch screens): no tilt */

  const MAX_TILT = 5;   /* degrees at the very edge of the image */
  const SCALE = 1.01;   /* tiny zoom while hovered               */

  images.forEach((img) => {
    img.classList.add('tilt-image');

    img.addEventListener('pointermove', (event) => {
      const rect = img.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;   /* -0.5 .. 0.5 */
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      const rotateY = x * 2 * MAX_TILT;
      const rotateX = -y * 2 * MAX_TILT;
      img.style.transform =
        `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${SCALE})`;
    });

    img.addEventListener('pointerleave', () => {
      img.style.transform = '';
    });
  });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Main page: tilt the computer drawing on hover ----
     Same effect as the project images. The tilt is applied to the
     drawing itself, so the button's own hover zoom keeps working.
     Tweak MAX_TILT (degrees) below. */
  const button = document.querySelector('.computer-button');
  const drawing = document.querySelector('.computer-drawing');
  if (!button || !drawing) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover)').matches) return;

  const MAX_TILT = 6;

  button.addEventListener('pointermove', (event) => {
    const rect = button.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    drawing.style.transform =
      `perspective(900px) rotateX(${-y * 2 * MAX_TILT}deg) rotateY(${x * 2 * MAX_TILT}deg)`;
  });

  button.addEventListener('pointerleave', () => {
    drawing.style.transform = '';
  });
});

document.addEventListener('DOMContentLoaded', () => {
  /* ---- Project pages on phones: only the videos on screen play ----
     Many videos playing at once is what makes a phone stutter and freeze.
     Here a video plays only while it is (nearly) on screen and is paused
     when it scrolls away. Also: if Safari blocks autoplay (Low Power Mode),
     the videos on screen are started on the next touch, and Safari's big
     play button is hidden. Desktop is not affected. */
  const hideButton = document.createElement('style');
  hideButton.textContent =
    'video::-webkit-media-controls-start-playback-button{display:none!important;-webkit-appearance:none}' +
    'video::-webkit-media-controls{display:none!important}';
  document.head.appendChild(hideButton);

  if (!window.matchMedia('(hover: none)').matches) return;     // phones and tablets only
  /* Phone-sized pictures: every picture is swapped for its small copy in the folder "m"
     (made by make-mobile.sh); if a copy is missing the original is used. Animated GIFs
     become small looping videos. */
  const base = (u) => u.split('?')[0].split('/').pop().replace(/\.[^.]+$/, '');
  document.querySelectorAll('.project-visuals img').forEach((img, i) => {
    const orig = img.getAttribute('src');
    if (!orig || /^data:/.test(orig)) return;
    if (/\.gif(\?|$)/i.test(orig)) {
      const v = document.createElement('video');
      v.className = img.className;
      v.setAttribute('style', img.getAttribute('style') || '');
      v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      const src = document.createElement('source');
      src.src = orig; src.type = 'video/mp4';           // swapped for m/NAME.mp4 by the loader below
      v.appendChild(src);
      img.replaceWith(v);
      return;
    }
    img.loading = 'lazy'; img.decoding = 'async';
    const tries = ['m/' + base(orig) + '.p.jpg', 'm/' + base(orig) + '.p.png', orig];   // small jpg, small png, then the original
    let k = 0;
    img.addEventListener('error', () => { if (++k < tries.length) img.setAttribute('src', tries[k]); });
    img.setAttribute('src', tries[0]);
  });

  const videos = Array.from(document.querySelectorAll('.project-visuals video'));
  if (!videos.length) return;

  /* Load the videos ONE AT A TIME, top to bottom (instead of all at once fighting for the
     connection), and let pictures further down wait until you get near them. The first
     video appears much sooner this way. */
  document.querySelectorAll('.project-visuals img').forEach((img, i) => {
    if (i > 1) { img.loading = 'lazy'; img.decoding = 'async'; }
  });
  const pending = videos.map((v) => {
    const srcs = Array.from(v.querySelectorAll('source')).map((s) => [s, s.getAttribute('src')]);
    const own = v.getAttribute('src');
    srcs.forEach(([s]) => s.removeAttribute('src'));
    if (own) v.removeAttribute('src');
    v.preload = 'none';
    try { v.load(); } catch (e) { /* ignore */ }
    return { v, srcs, own };
  });
  function loadNext() {
    const item = pending.shift();
    if (!item) return;
    const { v, srcs, own } = item;
    let moved = false;
    const go = () => { if (moved) return; moved = true; clearTimeout(t); loadNext(); };
    const t = setTimeout(go, 7000);
    v.addEventListener('loadeddata', go, { once: true });
    v.addEventListener('error', go, { once: true });
    /* phone-sized copy of the video (made by make-mobile.sh) if there is one, else the original */
    const mob = (u) => 'm/' + u.split('?')[0].split('/').pop().replace(/\.[^.]+$/, '.mp4');
    const first = (srcs[0] && srcs[0][1]) || own;
    if (first && !v.poster) v.poster = mob(first).replace(/\.mp4$/, '.jpg');
    srcs.forEach(([s, u]) => {
      if (!u) return;
      s.setAttribute('src', mob(u));
      s.addEventListener('error', () => {            // no phone copy: use the original file
        if (s.getAttribute('src') !== u) { s.setAttribute('src', u); try { v.load(); } catch (e) { /* ignore */ } }
      });
    });
    if (own) {
      v.setAttribute('src', mob(own));
      v.addEventListener('error', () => {
        if (v.getAttribute('src') !== own) { v.setAttribute('src', own); try { v.load(); } catch (e) { /* ignore */ } }
      });
    }
    v.preload = 'auto';
    try { v.load(); } catch (e) { go(); }
  }
  loadNext();

  const inView = new Set();
  const tryPlay = (v) => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };

  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) { inView.add(target); tryPlay(target); }
      else { inView.delete(target); target.pause(); }
    });
  }, { rootMargin: '150px 0px' });
  videos.forEach((v) => io.observe(v));

  // a touch counts as the "user gesture" Safari wants before it starts a video
  window.addEventListener('touchend', () => inView.forEach(tryPlay), { passive: true });
});