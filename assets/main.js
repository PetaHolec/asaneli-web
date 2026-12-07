/* ASANELI – interakce. Web funguje i bez nich. */
(() => {
  window.__asaneli = true;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Hlavička a mobilní nabídka ------------------------------------------ */
  const header = $('[data-header]');
  const menu = $('[data-menu]');
  const bar = $('[data-mbar]');
  const cta = $('[data-main-cta]') || $('main h1');
  const form = $('[data-form]');
  const foot = $('.foot');

  const onScroll = () => {
    header.classList.toggle('is-scrolled', scrollY > 10);
    if (!bar) return;
    const passed = cta ? cta.getBoundingClientRect().bottom < 80 : scrollY > 300;
    const near = [form, foot].some((el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.top < innerHeight * 0.8 && r.bottom > 0;
    });
    bar.classList.toggle('is-shown', passed && !near);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  if (menu) {
    const close = () => { menu.open = false; };
    menu.addEventListener('toggle', () => document.body.classList.toggle('menu-open', menu.open));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { close(); $('summary', menu).focus(); } });
    $$('a', menu).forEach((a) => a.addEventListener('click', close));
    matchMedia('(min-width: 1181px)').addEventListener('change', close);
    addEventListener('pageshow', close);
  }

  /* Mapa působnosti ------------------------------------------------------ */
  $$('[data-region-list]').forEach((list) => {
    const map = $('.map', list.closest('.region'));
    if (!map) return;
    const items = $$('li', list);
    const focus = (li) => {
      items.forEach((i) => i.classList.toggle('is-active', i === li));
      if (li) map.setAttribute('data-focus', li.dataset.area);
      else map.removeAttribute('data-focus');
    };
    items.forEach((li) => {
      li.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && focus(li));
      li.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && focus(null));
      li.addEventListener('focus', () => focus(li));
      li.addEventListener('blur', () => focus(null));
      li.addEventListener('click', () => focus(li));
    });
  });

  /* Posuvník zakázek ----------------------------------------------------- */
  $$('[data-rail]').forEach((rail) => {
    const track = $('[data-rail-track]', rail);
    const prev = $('[data-rail-prev]', rail);
    const next = $('[data-rail-next]', rail);
    const sync = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft > max - 4;
      prev.parentElement.hidden = max < 4;
    };
    const move = (dir) => {
      const step = track.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0);
      track.scrollBy({ left: dir * step, behavior: reduced ? 'auto' : 'smooth' });
    };
    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    track.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    sync();
  });

  /* Filtr zakázek -------------------------------------------------------- */
  const filter = $('[data-filter]');
  if (filter) {
    const buttons = $$('button', filter);
    const apply = (value) => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === value)));
      $$('[data-group]').forEach((group) => {
        let visible = 0;
        $$('[data-services]', group).forEach((card) => {
          const show = !value || card.dataset.services.split(' ').includes(value);
          card.hidden = !show;
          if (show) visible++;
        });
        group.hidden = !visible;
      });
    };
    buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.value)));
  }

  /* Formulář ------------------------------------------------------------- */
  const fields = (name) => form && form.elements.namedItem(name);

  if (form) {
    const status = $('[data-form-status]', form);
    const msg = status.dataset;
    const service = fields('sluzba');
    const scaffold = $('[data-scaffold-fields]', form);
    const works = $('[data-works-fields]', form);
    const hint = $('[data-hints]', form);
    const hints = hint ? JSON.parse(hint.dataset.hints) : {};
    const syncService = () => {
      scaffold.hidden = service.value !== 'pronajem-leseni';
      // Skrytá skupina je zároveň vypnutá, takže se zaškrtnuté práce neodešlou.
      if (works) works.hidden = works.disabled = service.value !== 'stavebni-prace';
      if (hint) hint.textContent = hints[service.value] || hints[''];
    };
    service.addEventListener('change', syncService);
    syncService();

    const started = Date.now();

    const setError = (name, text) => {
      const input = fields(name);
      const err = document.getElementById(`${input.id}-err`);
      input.setAttribute('aria-invalid', text ? 'true' : 'false');
      if (!err) return;
      err.hidden = !text;
      err.textContent = text || '';
      if (text) {
        const ids = (input.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== err.id);
        input.setAttribute('aria-describedby', [...ids, err.id].join(' '));
      }
    };

    const validate = () => {
      const v = (n) => fields(n).value.trim();
      const errors = {};
      if (v('jmeno').length < 2) errors.jmeno = msg.errName;
      if (v('obec').length < 2) errors.obec = msg.errTown;
      if (!v('telefon') && !v('email')) errors.telefon = msg.errContact;
      else if (v('telefon') && v('telefon').replace(/\D/g, '').length < 9) errors.telefon = msg.errPhone;
      if (v('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))) errors.email = msg.errEmail;
      if (v('zprava').length < 5) errors.zprava = msg.errMessage;
      const order = ['jmeno', 'obec', 'telefon', 'email', 'zprava'];
      order.forEach((n) => setError(n, errors[n]));
      return order.filter((n) => errors[n]);
    };

    ['jmeno', 'obec', 'telefon', 'email', 'zprava'].forEach((n) => {
      fields(n).addEventListener('input', () => {
        if (fields(n).getAttribute('aria-invalid') === 'true') setError(n, '');
      });
    });

    const mailto = () => {
      const label = service.value ? service.options[service.selectedIndex].text : '';
      const lines = [
        ['Služba', label], ['Jméno', fields('jmeno').value], ['Telefon', fields('telefon').value],
        ['E-mail', fields('email').value], ['Obec', fields('obec').value],
        ['Práce', works && !works.disabled ? $$('input:checked', works).map((i) => i.parentNode.textContent.trim()).join(', ') : ''],
        ['Délka fasády (m)', scaffold.hidden ? '' : fields('delka').value],
        ['Výška (m)', scaffold.hidden ? '' : fields('vyska').value],
        ['Termín', scaffold.hidden ? '' : fields('termin').value],
        ['Montáž a doprava', scaffold.hidden || !fields('montaz').value ? '' : fields('montaz').options[fields('montaz').selectedIndex].text],
      ].filter(([, val]) => val).map(([k, val]) => `${k}: ${val}`);
      const body = `${lines.join('\n')}\n\n${fields('zprava').value}`;
      return `mailto:${form.dataset.email}?subject=${encodeURIComponent(`Poptávka${label ? `: ${label}` : ''}`)}&body=${encodeURIComponent(body)}`;
    };

    const show = (state, text) => {
      status.dataset.state = state;
      status.textContent = text;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errors = validate();
      if (errors.length) { fields(errors[0]).focus(); return; }
      form.classList.add('is-sending');
      show('sending', msg.sending);
      const data = new FormData(form);
      data.set('doba', String(Math.round((Date.now() - started) / 1000)));
      try {
        const res = await fetch(form.getAttribute('action'), { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error('send');
        form.reset();
        syncService();
        show('success', msg.success);
      } catch {
        show('fail', `${msg.fail} `);
        const a = document.createElement('a');
        a.href = mailto();
        a.textContent = msg.mailLabel;
        status.append(a);
      } finally {
        form.classList.remove('is-sending');
        status.setAttribute('tabindex', '-1');
        status.focus({ preventScroll: false });
      }
    });

    // Rozměry přenesené z jiné stránky
    const q = new URLSearchParams(location.search);
    if (q.get('delka') || q.get('vyska')) {
      service.value = 'pronajem-leseni';
      syncService();
      fields('delka').value = (q.get('delka') || '').slice(0, 10);
      fields('vyska').value = (q.get('vyska') || '').slice(0, 10);
    }
  }

  /* Stavitel lešení ------------------------------------------------------ */
  $$('[data-calc]').forEach((calc) => {
    const svg = $('[data-calc-svg]', calc);
    const len = $('#calc-delka', calc);
    const hei = $('#calc-vyska', calc);
    const out = (k) => $(`[data-out="${k}"]`, calc);
    const BAY = 2.5;   // délka pole v náčrtu (m)
    const LIFT = 2;    // výška patra (m)
    const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
    const clamp = (input) => {
      const v = parseFloat(String(input.value).replace(',', '.'));
      if (!Number.isFinite(v)) return parseFloat(input.defaultValue);
      return Math.min(parseFloat(input.max), Math.max(parseFloat(input.min), v));
    };
    let seen = new Set();     // díly, které už stojí
    let view = null;          // měřítko; při tažení se nemění
    let drag = false;
    let geo = null;

    const fit = (w, h, L, H) => {
      const small = w < 600;
      const pad = { l: small ? 40 : 70, r: small ? 24 : 90, t: 22, b: small ? 58 : 72 };
      const roof = 1.5;
      const spanX = Math.max(L + (small ? 1.8 : 2.6), small ? 11 : 17);
      const spanY = Math.max(H + roof + 0.4, small ? 8 : 9);
      const k = Math.min((w - pad.l - pad.r) / spanX, (h - pad.t - pad.b) / spanY);
      return { w, h, k, pad, small };
    };

    const draw = () => {
      const L = clamp(len);
      const H = clamp(hei);
      const bays = Math.max(1, Math.ceil(L / BAY - 1e-9));
      const lifts = Math.max(1, Math.ceil((H - 2) / LIFT - 1e-9));
      out('area').textContent = Math.round(L * H).toLocaleString('cs-CZ');
      out('bays').textContent = bays;
      out('lifts').textContent = lifts;

      const w = Math.round(svg.clientWidth) || 800;
      const h = Math.round(svg.clientHeight) || 420;
      const S = bays * BAY;
      if (!drag || !view || view.w !== w) view = fit(w, h, S, H);
      const { k, pad, small } = view;
      const gy = h - pad.b;
      const x0 = pad.l + Math.max(0, (w - pad.l - pad.r - (drag ? geo.S : S + 1.8) * k) / 2);
      const X = (m) => +(x0 + m * k).toFixed(1);
      const Y = (m) => +(gy - m * k).toFixed(1);
      geo = { x0, gy, k, S: drag ? geo.S : S + 1.8, fx: (S - L) / 2 };
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.style.setProperty('--sw', Math.min(1, Math.max(0.4, k / 36)).toFixed(2));

      const next = new Set();
      let order = 0;
      const part = (key, el) => {
        next.add(key);
        if (reduced || drag || seen.has(key)) return el;
        return el.replace('class="', `style="animation-delay:${Math.min(order++ * 16, 900)}ms" class="pop `);
      };
      const line = (key, cls, d) => part(key, `<path class="${cls}" d="${d}"/>`);

      let s = '';
      let grid = '';
      const g = Math.max(2 * k, 24);
      for (let x = x0 % g; x < w; x += g) grid += `M${x.toFixed(1)} 0V${gy}`;
      for (let y = gy - g; y > 0; y -= g) grid += `M0 ${y.toFixed(1)}H${w}`;
      s += `<path class="d-grid" d="${grid}"/>`;

      // dům
      const fx = (S - L) / 2;
      const roof = Math.min(1.5, 0.6 + L * 0.06);
      s += `<path class="d-roof" d="M${X(fx - 0.35)} ${Y(H)}L${X(fx + Math.min(1.8, L / 4))} ${Y(H + roof)}H${X(fx + L - Math.min(1.8, L / 4))}L${X(fx + L + 0.35)} ${Y(H)}Z"/>`;
      s += `<rect class="d-wall" x="${X(fx)}" y="${Y(H)}" width="${(L * k).toFixed(1)}" height="${(H * k).toFixed(1)}"/>`;
      s += `<rect class="d-plinth" x="${X(fx)}" y="${Y(0.45)}" width="${(L * k).toFixed(1)}" height="${(0.45 * k).toFixed(1)}"/>`;
      const cols = Math.floor(L / 2.8);
      const rows = Math.floor((H - 0.2) / 2.8);
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const wx = fx + (L / cols) * (c + 0.5) - 0.55;
          const wy = 0.9 + r * 2.8;
          if (wy + 1.4 < H - 0.3) s += `<rect class="d-window" x="${X(wx)}" y="${Y(wy + 1.4)}" width="${(1.1 * k).toFixed(1)}" height="${(1.4 * k).toFixed(1)}" rx="2"/>`;
        }
      }

      // terén
      s += `<rect class="d-ground" x="0" y="${gy}" width="${w}" height="${h - gy}"/>`;

      // lešení; sloupky a podlahy mají tmavý obrys kvůli kontrastu na světlé stěně
      const topStd = lifts * LIFT + 1.05;
      const edged = (key, cls, edge, d) => part(key, `<g class=""><path class="d-edge ${edge}" d="${d}"/><path class="${cls}" d="${d}"/></g>`);
      for (let b = 0; b <= bays; b++) {
        for (let l = 0; l < lifts; l++) {
          const to = l === lifts - 1 ? topStd : (l + 1) * LIFT;
          s += edged(`s${b}-${l}`, 'd-std', '', `M${X(b * BAY)} ${Y(l ? l * LIFT : 0.14)}V${Y(to)}`);
        }
        s += part(`f${b}`, `<rect class="d-base" x="${X(b * BAY) - 7}" y="${gy - 5}" width="14" height="5" rx="2"/>`);
      }
      for (let b = 0; b < bays; b++) {
        for (let l = 0; l < lifts; l++) {
          const a = X(b * BAY);
          const z = X((b + 1) * BAY);
          if (b % 4 === 0 || b === bays - 1) {
            s += line(`x${b}-${l}`, 'd-brace', l % 2 ? `M${z} ${Y(l * LIFT)}L${a} ${Y((l + 1) * LIFT)}` : `M${a} ${Y(l * LIFT + (l === 0 ? 0.18 : 0))}L${z} ${Y((l + 1) * LIFT)}`);
          }
          const y = (l + 1) * LIFT;
          s += edged(`d${b}-${l}`, 'd-deck', 'd-edge--deck', `M${a} ${Y(y)}H${z}`);
          s += line(`r${b}-${l}`, 'd-rail', `M${a} ${Y(y + 0.5)}H${z}M${a} ${Y(y + 1)}H${z}`);
        }
      }

      // postava 1,8 m jako měřítko
      const px = X(S + 0.95);
      const u = k;
      s += `<g class="d-person"><circle cx="${px}" cy="${Y(1.6)}" r="${(0.15 * u).toFixed(1)}"/>` +
        `<path d="M${px - 0.24 * u} ${Y(1.41)}h${0.48 * u}l${-0.05 * u} ${0.62 * u}h${-0.07 * u}v${0.79 * u}h${-0.12 * u}v${-0.56 * u}h${-0.0 * u}v${0.56 * u}h${-0.12 * u}v${-0.79 * u}h${-0.07 * u}z"/></g>` +
        `<path class="d-helmet" d="M${px - 0.2 * u} ${Y(1.66)}a${0.2 * u} ${0.2 * u} 0 0 1 ${0.4 * u} 0z"/>`;

      // kóty
      const dy = gy + (small ? 24 : 28);
      s += `<path class="d-dim" d="M${X(fx)} ${dy}H${X(fx + L)}M${X(fx)} ${dy - 7}v14M${X(fx + L)} ${dy - 7}v14"/>`;
      s += `<text class="d-label" x="${(X(fx) + X(fx + L)) / 2}" y="${dy + 24}" text-anchor="middle">${fmt(L)} m</text>`;
      const dx = X(Math.min(0, fx)) - (small ? 12 : 24);
      s += `<path class="d-dim" d="M${dx} ${Y(0)}V${Y(H)}M${dx - 7} ${Y(0)}h14M${dx - 7} ${Y(H)}h14"/>`;
      s += `<text class="d-label" transform="translate(${dx - 11} ${(Y(0) + Y(H)) / 2}) rotate(-90)" text-anchor="middle">${fmt(H)} m</text>`;

      // úchyt v rohu domu
      const hx = X(fx + L);
      const hy = Y(H);
      s += `<g class="d-handle" data-handle aria-hidden="true"><circle class="d-halo" cx="${hx}" cy="${hy}" r="25"/><circle cx="${hx}" cy="${hy}" r="14"/><path d="M${hx - 5} ${hy + 5}L${hx + 5} ${hy - 5}M${hx - 1} ${hy - 5}h6v6M${hx + 1} ${hy + 5}h-6v-6"/></g>`;

      svg.innerHTML = s;
      seen = next;
    };

    const sync = (input) => { $(`[data-range="${input.id}"]`, calc).value = clamp(input); };
    [len, hei].forEach((input) => {
      const range = $(`[data-range="${input.id}"]`, calc);
      input.addEventListener('input', () => {
        if (input.value === '') return;
        sync(input);
        draw();
      });
      input.addEventListener('change', () => { input.value = clamp(input); sync(input); draw(); });
      range.addEventListener('input', () => { input.value = range.value; draw(); });
    });

    // Tažení za roh domu mění délku i výšku po půl metru
    const snap = (v) => Math.round(v * 2) / 2;
    svg.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('[data-handle]')) return;
      e.preventDefault();
      drag = true;
      svg.classList.add('is-dragging');
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const box = svg.getBoundingClientRect();
      const mx = (e.clientX - box.left - geo.x0) / geo.k;
      const my = (geo.gy - (e.clientY - box.top)) / geo.k;
      len.value = snap(mx - geo.fx);
      hei.value = snap(my);
      len.value = clamp(len);
      hei.value = clamp(hei);
      sync(len);
      sync(hei);
      draw();
    });
    const release = () => {
      if (!drag) return;
      drag = false;
      svg.classList.remove('is-dragging');
      draw();
    };
    svg.addEventListener('pointerup', release);
    svg.addEventListener('pointercancel', release);

    let width = 0;
    const onResize = () => {
      if (svg.clientWidth === width) return;
      width = svg.clientWidth;
      draw();
    };
    if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(svg);
    else { draw(); addEventListener('resize', onResize); }

    $('[data-calc-send]', calc).addEventListener('click', () => {
      const L = fmt(clamp(len));
      const H = fmt(clamp(hei));
      if (form) {
        fields('sluzba').value = 'pronajem-leseni';
        fields('sluzba').dispatchEvent(new Event('change'));
        fields('delka').value = L;
        fields('vyska').value = H;
        form.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        fields('jmeno').focus({ preventScroll: true });
      } else {
        location.href = `/asaneli-web/kontakt/?delka=${encodeURIComponent(L)}&vyska=${encodeURIComponent(H)}#poptavka`;
      }
    });
  });

  /* Fotografie ze zakázek: zvětšení ------------------------------------- */
  const dialog = $('[data-lightbox]');
  const shots = $$('[data-shot]');
  if (dialog && dialog.showModal && shots.length) {
    const img = $('img', dialog);
    const cap = $('figcaption', dialog);
    let index = 0;
    const open = (n) => {
      index = (n + shots.length) % shots.length;
      img.src = $('[data-zoom]', shots[index]).dataset.zoom;
      img.alt = $('img', shots[index]).alt;
      cap.textContent = $('figcaption', shots[index]).textContent.trim().replace(/\s+/g, ' ');
      if (!dialog.open) dialog.showModal();
    };
    shots.forEach((shot, n) => $('[data-zoom]', shot).addEventListener('click', () => open(n)));
    $('[data-lb-prev]', dialog).addEventListener('click', () => open(index - 1));
    $('[data-lb-next]', dialog).addEventListener('click', () => open(index + 1));
    $('[data-lb-close]', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') open(index - 1);
      if (e.key === 'ArrowRight') open(index + 1);
    });
  }
})();
