// OSNOWA storefront — front-end prototype. Bag is kept in this browser only.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const zl = n => new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 }).format(n);

  const PRODUCTS = [
    {
      id: 'n01', no: 'N°01', name: 'Sea Island', cat: 'edition', price: 5000, edition: 150, left: 37,
      fibre: 'West Indian Sea Island cotton, 160 g/m²',
      story: 'Less than 0.0004% of the world\'s cotton is Sea Island. Its fibres are long enough to spin into a jersey that feels closer to silk than to cotton. We knit it slowly on loopwheel machines, so the body is a seamless tube with no side seams.',
      colours: [{ n: 'Bone', c: '#ede6da' }, { n: 'Ink', c: '#1d1c20' }, { n: 'Stone', c: '#b9b0a2' }],
      details: [['Fibre', '100% West Indian Sea Island cotton'], ['Yarn', 'Spun in Biella, Italy'], ['Knit', 'Loopwheel, Wakayama, Japan'], ['Make', 'Hand-finished, one artisan'], ['Fit', 'Classic, true to size'], ['Edition', '150 pieces, numbered']]
    },
    {
      id: 'n02', no: 'N°02', name: 'Cashmere Silk', cat: 'edition', price: 6800, edition: 100, left: 22,
      fibre: '70% cashmere, 30% mulberry silk fine jersey',
      story: 'Inner Mongolian cashmere twisted with mulberry silk and knitted at fine gauge. It is warm in winter, cool in summer, and has a soft sheen in daylight. Made for wearing under tailoring.',
      colours: [{ n: 'Oat', c: '#d9cbb3' }, { n: 'Charcoal', c: '#3b3a3a' }, { n: 'Camel', c: '#b48a5e' }],
      details: [['Fibre', '70% cashmere, 30% silk'], ['Gauge', '30 gg fine jersey'], ['Origin', 'Spun and knitted in Italy'], ['Collar', 'Self-fabric, hand-linked'], ['Fit', 'Slim, under tailoring'], ['Edition', '100 pieces, numbered']]
    },
    {
      id: 'n03', no: 'N°03', name: 'Gravitas', cat: 'edition', price: 5000, edition: 150, left: 61,
      fibre: 'Giza 45 heavyweight jersey, 300 g/m², garment-dyed',
      story: 'Our answer to the heavyweight tee: the rarest Egyptian cotton knitted dense enough to hold a sculpted, boxy shape. Each piece is dyed after it is sewn, so no two are quite the same colour.',
      colours: [{ n: 'Espresso', c: '#4a3a2e' }, { n: 'Chalk', c: '#efece4' }, { n: 'Moss', c: '#6b6a4e' }],
      details: [['Fibre', '100% Giza 45 Egyptian cotton'], ['Weight', '300 g/m² compact jersey'], ['Dye', 'Garment-dyed by hand, Italy'], ['Fit', 'Boxy, dropped shoulder'], ['Seams', 'Single-needle, taped'], ['Edition', '150 pieces, numbered']]
    },
    {
      id: 'n04', no: 'N°04', name: 'Vicuña Touch', cat: 'edition', price: 8900, edition: 50, left: 9,
      fibre: 'Baby alpaca and vicuña blend jersey',
      story: 'Our rarest jersey. Hand-sorted baby alpaca blended with a touch of vicuña from Andean cooperatives, knitted into a lightweight tee for evening wear.',
      colours: [{ n: 'Natural', c: '#c9a77f' }, { n: 'Night', c: '#22232b' }],
      details: [['Fibre', '90% baby alpaca, 10% vicuña'], ['Origin', 'Fibre from Peru, knitted in Italy'], ['Weight', '170 g/m²'], ['Fit', 'Relaxed'], ['Certification', 'CITES-traceable vicuña'], ['Edition', '50 pieces, numbered']]
    },
    {
      id: 'n05', no: 'N°05', name: 'Su Misura', cat: 'bespoke', price: 9000, from: true, edition: null,
      fibre: 'Made to measure, in any of our eleven fibres',
      story: 'Three fittings and twenty-two measurements, then a pattern cut for your body alone and kept in our archive. Any fibre, any neckline, any length.',
      colours: [{ n: 'Your choice', c: '#e6dccb' }, { n: 'Ink', c: '#1d1c20' }, { n: 'Navy', c: '#1f2a3c' }],
      details: [['Fittings', 'Three, in person or at home'], ['Lead time', '6–8 weeks'], ['Pattern', 'Archived for life'], ['Fibre', 'Choice of eleven'], ['Returns', 'Made for you; non-returnable'], ['From', '9,000 zł']]
    },
    {
      id: 'n06', no: 'N°06', name: 'Atelier · Edition I', cat: 'art', price: 14000, edition: 30, left: 4,
      fibre: 'Hand-painted by a Polish contemporary artist',
      story: 'Every season we invite one artist to paint directly on N°01 Sea Island. Thirty pieces, all different, each signed and sold with a certificate. Part of every sale funds a residency in Kraków.',
      colours: [{ n: 'Unique', c: '#e9e1d2', art: true }],
      details: [['Base', 'N°01 Sea Island'], ['Work', 'Hand-painted, signed'], ['Certificate', 'Artist + NFC passport'], ['Edition', '30 unique pieces'], ['Patronage', '10% to an artist residency'], ['Delivery', 'In a framed archive box']]
    }
  ];

  // --- T-shirt SVG ---
  let uid = 0;
  function tee(colour, art = false) {
    const id = 't' + (uid++);
    const dark = luminance(colour) < 0.35;
    const stitch = dark ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.18)';
    const shade = dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)';
    const artLayer = art ? `
      <g opacity=".85" clip-path="url(#c${id})">
        <path d="M70 150 C120 110 160 200 230 140" stroke="#8a6a45" stroke-width="10" fill="none" stroke-linecap="round"/>
        <path d="M80 220 C140 260 170 170 225 240" stroke="#1d1c20" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="185" cy="185" r="26" fill="#b0452f" opacity=".75"/>
        <path d="M95 280 L210 270" stroke="#2f4b5a" stroke-width="6" stroke-linecap="round"/>
      </g>` : '';
    return `<div class="tee-wrap"><svg viewBox="0 0 300 330" role="img" aria-label="T-shirt">
      <defs>
        <filter id="f${id}" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${uid}"/>
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0"/>
          <feComposite in2="SourceGraphic" operator="in"/>
        </filter>
        <linearGradient id="g${id}" x1="0" x2="1">
          <stop offset="0" stop-color="${shade}"/><stop offset=".25" stop-color="rgba(0,0,0,0)"/>
          <stop offset=".75" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="${shade}"/>
        </linearGradient>
        <clipPath id="c${id}"><path d="${TEE}"/></clipPath>
      </defs>
      <ellipse cx="150" cy="322" rx="110" ry="6" fill="rgba(0,0,0,.08)"/>
      <path d="${TEE}" fill="${colour}"/>
      <path d="${TEE}" fill="url(#g${id})"/>
      <path d="${TEE}" fill="${colour}" filter="url(#f${id})"/>
      ${artLayer}
      <path d="M110 22 C122 46 178 46 190 22" fill="none" stroke="${stitch}" stroke-width="1.2" stroke-dasharray="3 3"/>
      <path d="M104 18 C118 52 182 52 196 18" fill="none" stroke="${shade}" stroke-width="7"/>
      <path d="M63 300 L237 300 M52 128 L66 104 M248 128 L234 104" stroke="${stitch}" stroke-width="1" stroke-dasharray="3 3"/>
      <rect x="140" y="58" width="20" height="3" fill="${stitch}"/>
    </svg></div>`;
  }
  const TEE = 'M98 14 C112 34 132 40 150 40 C168 40 188 34 202 14 L262 42 L294 112 L248 134 L236 108 L238 310 L62 310 L64 108 L52 134 L6 112 L38 42 Z';
  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  // --- Storage (safe) ---
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  let bag = store.get('osnowa-bag', []);

  // --- Grid ---
  const grid = $('[data-grid]');
  function renderGrid(filter = 'all') {
    grid.innerHTML = PRODUCTS.filter(p => filter === 'all' || p.cat === filter).map(p => `
      <button class="product reveal" data-id="${p.id}">
        <div class="frame">
          ${p.edition ? `<span class="badge">Edition of ${p.edition}</span>` : `<span class="badge">Made to measure</span>`}
          ${tee(p.colours[0].c, p.colours[0].art)}
          ${p.left ? `<span class="left">${p.left} remaining</span>` : ''}
        </div>
        <div class="meta">
          <div>
            <span class="no">${p.no}</span>
            <h3>${p.name}</h3>
            <p class="fibre">${p.fibre}</p>
            <div class="swatches">${p.colours.map(c => `<i style="background:${c.c}" title="${c.n}"></i>`).join('')}</div>
          </div>
          <span class="price">${p.from ? 'from ' : ''}${zl(p.price)}</span>
        </div>
      </button>`).join('');
    observe();
  }
  $$('[data-filter]').forEach(b => b.addEventListener('click', () => {
    $$('[data-filter]').forEach(x => x.classList.toggle('active', x === b));
    renderGrid(b.dataset.filter);
  }));
  grid.addEventListener('click', e => {
    const card = e.target.closest('[data-id]');
    if (card) openProduct(card.dataset.id);
  });

  // --- Product dialog ---
  const pdDialog = $('[data-product-dialog]');
  const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  function openProduct(id) {
    const p = PRODUCTS.find(x => x.id === id);
    const sel = { colour: 0, size: p.cat === 'bespoke' ? 'Bespoke' : null };
    const body = $('[data-product-body]');
    const draw = () => {
      const c = p.colours[sel.colour];
      body.innerHTML = `
        <div class="pd-visual" style="background:${tint(c.c)}">${tee(c.c, c.art)}</div>
        <div class="pd-info">
          <div>
            <p class="eyebrow">${p.no} · ${p.edition ? `Edition of ${p.edition}` : 'Made to measure'}</p>
            <h2>${p.name}</h2>
          </div>
          <div class="pd-price">${p.from ? 'from ' : ''}${zl(p.price)}</div>
          <p class="pd-story">${p.story}</p>
          <div>
            <div class="opt-label"><span>Colour</span><span>${c.n}</span></div>
            <div class="opt-row">${p.colours.map((x, i) => `<button class="colour ${i === sel.colour ? 'on' : ''}" style="background:${x.c}" data-colour="${i}" aria-label="${x.n}"></button>`).join('')}</div>
          </div>
          ${p.cat === 'bespoke' ? `<p class="form-note">Your concierge will arrange three fittings after you reserve.</p>` : `
          <div>
            <div class="opt-label"><span>Size</span><a href="#misura" data-to-misura>Or have it made to measure →</a></div>
            <div class="opt-row">${SIZES.map(s => `<button class="opt ${s === sel.size ? 'on' : ''}" data-size="${s}">${s}</button>`).join('')}</div>
          </div>`}
          <button class="btn full" data-add ${sel.size ? '' : 'disabled'}>${sel.size ? (p.cat === 'bespoke' ? 'Reserve a commission' : 'Add to bag') : 'Select a size'}</button>
          <ul class="details">${p.details.map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join('')}</ul>
        </div>`;
    };
    body.onclick = e => {
      const t = e.target.closest('button,a');
      if (!t) return;
      if (t.dataset.colour) { sel.colour = +t.dataset.colour; draw(); }
      else if (t.dataset.size) { sel.size = t.dataset.size; draw(); }
      else if (t.hasAttribute('data-add')) {
        bag.push({ id: p.id, colour: p.colours[sel.colour].n, hex: p.colours[sel.colour].c, art: !!p.colours[sel.colour].art, size: sel.size });
        saveBag(); pdDialog.close(); openBag(); toast(`${p.name} added to your bag`);
      } else if (t.hasAttribute('data-to-misura')) pdDialog.close();
    };
    draw();
    pdDialog.showModal();
  }
  function tint(hex) { return luminance(hex) < 0.35 ? '#e7e1d6' : '#faf8f4'; }

  // --- Bag ---
  const bagEl = $('[data-bag]'), scrim = $('[data-scrim]');
  function saveBag() { store.set('osnowa-bag', bag); renderBag(); }
  function renderBag() {
    $('[data-bag-count]').textContent = bag.length;
    const items = $('[data-bag-items]');
    if (!bag.length) {
      items.innerHTML = '<p class="bag-empty">Your bag is empty.</p>';
    } else {
      items.innerHTML = bag.map((b, i) => {
        const p = PRODUCTS.find(x => x.id === b.id);
        return `<div class="bag-item">
          <div class="thumb">${tee(b.hex, b.art)}</div>
          <div><h4>${p.name}</h4><small>${p.no} · ${b.colour} · ${b.size}</small><button class="rm" data-rm="${i}">Remove</button></div>
          <span>${zl(p.price)}</span>
        </div>`;
      }).join('');
    }
    const total = bag.reduce((s, b) => s + PRODUCTS.find(x => x.id === b.id).price, 0);
    $('[data-bag-total]').textContent = zl(total);
    $('[data-checkout]').disabled = !bag.length;
  }
  function openBag() { bagEl.hidden = false; scrim.hidden = false; }
  function closeBag() { bagEl.hidden = true; scrim.hidden = true; }
  $('[data-open-bag]').addEventListener('click', openBag);
  $('[data-close-bag]').addEventListener('click', closeBag);
  scrim.addEventListener('click', closeBag);
  $('[data-bag-items]').addEventListener('click', e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { bag.splice(+rm.dataset.rm, 1); saveBag(); }
  });

  // --- Checkout ---
  const coDialog = $('[data-checkout-dialog]');
  $('[data-checkout]').addEventListener('click', () => {
    closeBag();
    $('[data-checkout-form]').hidden = false; $('[data-thanks]').hidden = true;
    coDialog.showModal();
  });
  $('[data-checkout-form]').addEventListener('submit', e => {
    e.preventDefault();
    const order = Object.fromEntries(new FormData(e.target));
    store.set('osnowa-last-order', { ...order, items: bag, at: new Date().toISOString() });
    bag = []; saveBag();
    e.target.hidden = true; $('[data-thanks]').hidden = false;
  });

  // --- Dialog close buttons + backdrop ---
  $$('dialog').forEach(d => {
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    });
  });

  // --- Forms ---
  $('[data-fitting-form]').addEventListener('submit', e => {
    e.preventDefault();
    const name = new FormData(e.target).get('name').split(' ')[0];
    $('[data-fitting-note]').textContent = `Thank you, ${name}. Your concierge will be in touch within 24 hours.`;
    e.target.reset(); toast('Appointment requested');
  });
  $('[data-letter-form]').addEventListener('submit', e => {
    e.preventDefault(); e.target.reset();
    $('[data-letter-note]').textContent = 'Thank you. The next letter arrives with Edition III.';
  });

  // --- Mobile menu ---
  const menu = $('[data-menu]');
  $('[data-open-menu]').addEventListener('click', () => { menu.hidden = !menu.hidden; });
  menu.addEventListener('click', e => { if (e.target.tagName === 'A') menu.hidden = true; });

  // --- Nav border + reveal ---
  const nav = $('.nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 10), { passive: true });
  let io;
  function observe() {
    if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(el => el.classList.add('in')); return; }
    io = io || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12 });
    $$('.reveal:not(.in)').forEach(el => io.observe(el));
  }
  $$('.section-head, .steps li, .circle-grid .card, .misura > *, .passport > *').forEach(el => el.classList.add('reveal'));

  // --- Toast ---
  let tt;
  function toast(msg) {
    const t = $('[data-toast]'); t.textContent = msg; t.classList.add('show');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // --- Init ---
  $('[data-hero-tee]').outerHTML = tee('#ede6da');
  renderGrid();
  renderBag();
  observe();

  // Installable as an app (PWA)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
