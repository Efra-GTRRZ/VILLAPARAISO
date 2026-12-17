(() => {
  const en = document.documentElement.lang === 'en';
  const header = document.querySelector('.site-header');
  if (header) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    syncHeader();
    window.addEventListener('scroll', syncHeader, {passive:true});
    window.addEventListener('pageshow', syncHeader);
  }
  const nav = document.getElementById('nav');
  const toggle = document.querySelector('.menu-toggle');
  const mobile = matchMedia('(max-width:850px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let expanded = false;
  function menu() {
    toggle.hidden = !mobile.matches;
    nav.hidden = mobile.matches && !expanded;
    toggle.setAttribute('aria-expanded', String(mobile.matches && expanded));
  }
  if (toggle && nav) {
    menu(); mobile.addEventListener('change', menu);
    toggle.addEventListener('click', () => { expanded = !expanded; menu(); });
    header.addEventListener('keydown', event => {
      if (event.key === 'Escape' && mobile.matches && expanded) {
        expanded = false; menu(); toggle.focus();
      }
    });
  }

  function open(id, opener) {
    const dialog = document.getElementById(id);
    if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
    const map = dialog.querySelector('[data-map-src]');
    if (map && !map.hasAttribute('src')) map.src = map.dataset.mapSrc;
    dialog.addEventListener('close', () => {
      dialog.querySelectorAll('video').forEach(video => video.pause());
      opener?.focus();
    }, {once:true});
    dialog.showModal();
    dialog.querySelector('[data-close]')?.focus();
  }
  document.querySelectorAll('[data-open]').forEach(button => {
    button.addEventListener('click', () => open(button.dataset.open, button));
  });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    });
  });
  function deepLink() {
    if (location.hash === '#ubicacion') open('ubicacion', document.querySelector('[data-open="ubicacion"]'));
  }
  deepLink(); window.addEventListener('hashchange', deepLink);
  document.querySelector('[data-share]')?.addEventListener('click', async event => {
    const url = event.currentTarget.dataset.share;
    const status = document.querySelector('[data-share-status]');
    try {
      if (navigator.share) {
        await navigator.share({title:'Villa Paraíso SJL',url}); return;
      }
    } catch (error) { if (error.name === 'AbortError') return; }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = en ? 'Map link copied.' : 'Enlace al mapa copiado.';
    } catch {
      const fallback = document.querySelector('.share-fallback');
      fallback.hidden = false;
      const input = fallback.querySelector('input'); input.focus(); input.select();
    }
  });

  const stats = document.querySelector('.stats');
  if (stats && 'IntersectionObserver' in window && !reduced.matches) {
    const obs = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      obs.disconnect();
      const counters = [...stats.querySelectorAll('[data-count]')].map(el => {
        const dt = el.parentElement.querySelector('dt');
        const accessible = document.createElement('span');
        accessible.className = 'sr-only';
        accessible.textContent = el.dataset.count + ' ';
        dt.prepend(accessible);
        el.setAttribute('aria-hidden','true');
        return [el,Number(el.dataset.count)];
      });
      let start;
      function frame(time) {
        start ??= time;
        const progress = reduced.matches ? 1 : Math.min((time-start)/620, 1);
        counters.forEach(([el,n]) => { el.textContent = String(Math.round(n*(1-(1-progress)**3))); });
        if (progress < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    },{threshold:0.25});
    obs.observe(stats);
  }
})();

// The image stays visible if autoplay is unavailable or the visitor requests reduced motion.
(() => {
  const hero = document.querySelector('.hero-motion');
  if (!hero) return;
  const video = hero.querySelector('video'), button = hero.querySelector('button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const en = document.documentElement.lang === 'en';
  let choice = false;
  const label = (playing) => {
    button.setAttribute('aria-label', playing ? (en ? 'Pause cover video' : 'Pausar video de portada') : (en ? 'Play cover video' : 'Reproducir video de portada'));
    button.firstElementChild.textContent = playing ? 'Ⅱ' : '▶';
  };
  function play() {
    if (!video.getAttribute('src')) video.src = video.dataset.src;
    video.muted = true;
    video.play().catch(() => { hero.classList.remove('is-playing'); label(false); });
  }
  video.addEventListener('playing', () => { hero.classList.add('is-playing'); button.hidden = false; label(true); });
  video.addEventListener('pause', () => { hero.classList.remove('is-playing'); label(false); });
  video.addEventListener('error', () => { hero.classList.remove('is-playing'); button.hidden = true; });
  label(false);
  button.addEventListener('click', () => { choice = true; if (video.paused) play(); else video.pause(); });
  reduced.addEventListener('change', () => { if (reduced.matches) video.pause(); else if (!choice) play(); });
  if (!reduced.matches && !navigator.connection?.saveData) play();
})();

(() => {
  const trigger = document.querySelector('[data-book-trigger]');
  const dialog = document.getElementById('reserva');
  if (!trigger || !dialog) return;
  const form = dialog.querySelector('form');
  const caption = dialog.querySelector('[data-book-month]');
  const board = dialog.querySelector('[data-book-days]');
  const prev = dialog.querySelector('[data-book-prev]');
  const next = dialog.querySelector('[data-book-next]');
  const submit = form.querySelector('[type="submit"]');
  const feedback = dialog.querySelector('[data-book-date-status]');
  const en = document.documentElement.lang === 'en';
  const locale = en ? 'en-US' : 'es-PE';
  const monthFmt = new Intl.DateTimeFormat(locale, {month:'long', year:'numeric', timeZone:'UTC'});
  const fullFmt = new Intl.DateTimeFormat(locale, {dateStyle:'full', timeZone:'UTC'});
  const dayLima = new Intl.DateTimeFormat('en-CA', {year:'numeric', month:'2-digit', day:'2-digit', timeZone:'America/Lima'});
  const selections = {room:en ? 'a private room' : 'una habitación privada', cabin:en ? 'a cabin' : 'una cabaña'};
  const messageDate = new Intl.DateTimeFormat(locale, {dateStyle:'long', timeZone:'UTC'});
  const unit = () => form.querySelector('[name="estadia"]:checked')?.value;
  let today, month, day, selected, touch = false;
  const date = (y,m,d) => new Date(Date.UTC(y,m,d));
  function refreshToday() {
    const parts = Object.fromEntries(dayLima.formatToParts(new Date()).map(({type,value}) => [type,Number(value)]));
    today = date(parts.year, parts.month - 1, parts.day);
  }
  function sync() {
    const enabled = selected && unit() && selected >= today;
    submit.disabled = !enabled;
    if (!enabled) { form.removeAttribute('data-draft'); return; }
    const when = messageDate.format(selected);
    const text = en
      ? 'Hello Villa Paraíso, I’d like to book ' + selections[unit()] + ' for ' + when + '.'
      : 'Hola Villa Paraíso, quiero reservar ' + selections[unit()] + ' para el ' + when + '.';
    form.dataset.draft = 'https://wa.me/51935719221?text=' + encodeURIComponent(text);
  }
  function render() {
    const y = month.getUTCFullYear();
    const m = month.getUTCMonth();
    caption.textContent = monthFmt.format(month);
    prev.disabled = y === today.getUTCFullYear() && m === today.getUTCMonth();
    const offset = (month.getUTCDay() + 6) % 7;
    const count = date(y,m+1,0).getUTCDate();
    const frag = document.createDocumentFragment();
    for (let i=0;i<offset;i++) {
      const blank = document.createElement('span');
      blank.setAttribute('aria-hidden','true');
      frag.append(blank);
    }
    for (let n=1;n<=count;n++) {
      const b = document.createElement('button');
      const dt = date(y,m,n);
      b.type = 'button';
      b.textContent = n;
      b.disabled = dt < today;
      b.setAttribute('aria-label', fullFmt.format(dt));
      b.setAttribute('aria-pressed', String(+dt === +selected));
      if (+dt === +today) b.setAttribute('aria-current','date');
      b.addEventListener('click', () => {
        board.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');
        selected = dt;
        feedback.textContent = (en ? 'Selected: ' : 'Fecha elegida: ') + fullFmt.format(dt);
        sync();
      });
      frag.append(b);
    }
    board.replaceChildren(frag);
  }
  prev.addEventListener('click', () => {
    month = date(month.getUTCFullYear(),month.getUTCMonth()-1,1);
    render();
    if (prev.disabled) next.focus();
  });
  next.addEventListener('click', () => {month = date(month.getUTCFullYear(),month.getUTCMonth()+1,1);render();});
  form.addEventListener('change',sync);
  form.addEventListener('submit',event => {
    event.preventDefault();
    refreshToday();
    sync();
    if (form.dataset.draft) location.href = form.dataset.draft;
  });
  function collapse(){ trigger.classList.remove('is-unrolled'); }
  trigger.addEventListener('pointerdown', e => {touch = e.pointerType === 'touch' || e.pointerType === 'pen';});
  trigger.addEventListener('click', e => {
    if (e.detail > 0 && (touch || matchMedia('(hover: none)').matches) && !trigger.classList.contains('is-unrolled')) {
      trigger.classList.add('is-unrolled');
      return;
    }
    collapse();
    refreshToday();
    if (selected && selected < today) selected = undefined;
    day = selected || today;
    month = date(day.getUTCFullYear(),day.getUTCMonth(),1);
    render();
    sync();
    dialog.showModal();
    dialog.querySelector('[data-close]').focus();
  });
  document.addEventListener('pointerdown', e => {if (!trigger.contains(e.target)) collapse();}, {passive:true});
  dialog.addEventListener('close', () => {collapse();trigger.focus();});
})();
