(() => {
  const frame = document.querySelector('.forest-frame iframe');
  const terrain = frame.parentElement;
  const comparison = document.querySelector('.viewer');
  const comparisonTools = document.querySelector('[data-open="tools"]');
  function setView() {
    const view = location.hash.slice(1);
    const compare = ['srovnani', 'cesty', 'kolorace-1953'].includes(view);
    terrain.hidden = compare;
    comparison.hidden = !compare;
    comparisonTools.hidden = !compare;
    for (const link of document.querySelectorAll('.forest-switch a')) {
      if (link.hash === (compare ? '#srovnani' : '#teren')) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (compare && view === 'cesty') preset('roads');
    if (compare && view === 'kolorace-1953') preset('color1953');
    if (!compare) {
      stop();
      if (!frame.hasAttribute('src')) frame.src = frame.dataset.src;
    }
  }

  // Paginate text and controls into columns sized to the available panel.
  function paginate(panel, content) {
    const doc = panel.ownerDocument, win = doc.defaultView;
    const pager = doc.createElement('div');
    pager.className = 'les-pager';
    pager.innerHTML = '<button type="button" aria-label="Předchozí strana">← Zpět</button><output aria-live="polite"></output><button type="button" aria-label="Další strana">Další →</button>';
    panel.classList.add('les-paged');
    content.classList.add('les-pages');
    panel.append(pager);
    const [back, next] = pager.querySelectorAll('button');
    const counter = pager.querySelector('output');
    let current = 0, count = 1, step = 1;
    function show(index) {
      current = Math.max(0, Math.min(index, count - 1));
      content.scrollLeft = current * step;
      back.disabled = current === 0;
      next.disabled = current + 1 === count;
      counter.value = (current + 1) + ' / ' + count;
    }
    function layout() {
      if (!content.clientWidth) return;
      const gap = parseFloat(win.getComputedStyle(content).columnGap);
      step = content.clientWidth + gap;
      count = Math.max(1, Math.ceil((content.scrollWidth - 1 + gap) / step));
      show(current);
    }
    back.onclick = () => show(current - 1);
    next.onclick = () => show(current + 1);
    content.addEventListener('focusin', event => {
      const area = content.getBoundingClientRect();
      const offset = event.target.getBoundingClientRect().left - area.left + content.scrollLeft;
      show(Math.floor((offset + 1) / step));
    });
    content.addEventListener('toggle', layout, true);
    new win.ResizeObserver(layout).observe(content);
    new win.MutationObserver(layout).observe(content, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['hidden','open','style']});
    layout();
  }
  document.querySelectorAll('dialog').forEach(dialog => paginate(dialog, dialog.querySelector('.inner')));
  frame.addEventListener('load', () => {
    let doc;
    try { doc = frame.contentDocument; } catch { return; }
    if (!doc || !doc.location.pathname.toLowerCase().includes('/3d/')) return;
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = document.querySelector('#les-app-style').href;
    doc.head.append(link);
    function connect() {
      const head = doc.querySelector('.forest-panel-head');
      if (!head) return false;
      const panel = head.parentElement;
      const content = doc.createElement('div');
      for (const child of [...panel.children]) if (child !== head) content.append(child);
      panel.append(content);
      paginate(panel, content);
      if (window.matchMedia('(max-width:760px)').matches && !panel.classList.contains('forest-collapsed')) head.querySelector('.forest-collapse')?.click();
      return true;
    }
    if (!connect()) {
      const observer = new MutationObserver(() => { if (connect()) observer.disconnect(); });
      observer.observe(doc.body, {childList:true, subtree:true});
    }
  });

  const full = document.getElementById('full');
  function syncFull() {
    const active = !!document.fullscreenElement || document.body.classList.contains('app-focus');
    full.setAttribute('aria-pressed', String(active));
    full.title = active ? 'Ukončit celou obrazovku' : 'Celá obrazovka';
    full.setAttribute('aria-label', full.title);
  }
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.body.classList.contains('app-focus')) document.body.classList.remove('app-focus');
    else {
      try { await document.documentElement.requestFullscreen(); }
      catch { document.body.classList.add('app-focus'); }
    }
    syncFull();
  };
  document.addEventListener('fullscreenchange', syncFull);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { document.body.classList.remove('app-focus'); syncFull(); }
  });
  window.addEventListener('hashchange', setView);
  setView();
})();