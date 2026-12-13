/* Collection pages: let each description leave together with its project.
   --------------------------------------------------------------
   Without this, a description stays pinned until the END of its project,
   so the last picture scrolls fully away first and the text is left
   alone. This script makes the text start moving up at the moment the
   top of the project's last picture reaches the top of the text, so
   both leave together. It only sets a small margin under each
   description; add <script src="collection.js"></script> at the bottom
   of any collection page (under the other script tags). */
(function () {
  const items = Array.from(document.querySelectorAll('.collection-item'));
  if (!items.length) return;

  const desktop = window.matchMedia('(min-width: 701px)');

  function update() {
    items.forEach((item) => {
      const aside = item.querySelector('.project-info');
      const visuals = item.querySelector('.project-visuals');
      if (!aside || !visuals) return;

      // phones: nothing is pinned. The LAST project's description also
      // stays pinned until the very end (it has no next project to make
      // room for), so it ends up exactly where the first one starts.
      if (!desktop.matches || item === items[items.length - 1]) {
        aside.style.marginBottom = '';
        return;
      }

      // the last real visual (a caption under it belongs to it)
      const blocks = Array.from(visuals.children).filter(
        (el) => !el.classList.contains('project-caption')
      );
      const last = blocks[blocks.length - 1];
      if (!last) return;

      // height from the top of that last visual to the end of the project
      const tail =
        visuals.getBoundingClientRect().bottom - last.getBoundingClientRect().top;
      const extra = Math.max(0, tail - aside.offsetHeight);
      aside.style.marginBottom = extra + 'px';
    });
  }

  update();
  window.addEventListener('load', update);          // pictures/videos have their sizes now
  window.addEventListener('resize', update);
  if (desktop.addEventListener) desktop.addEventListener('change', update);

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(update);
    items.forEach((item) => {
      const v = item.querySelector('.project-visuals');
      if (v) ro.observe(v);
      Array.from(item.querySelectorAll('img, video')).forEach((m) => {
        ro.observe(m);
        m.addEventListener('loadedmetadata', update);
        m.addEventListener('load', update);
      });
    });
  }
})();