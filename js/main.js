(() => {
  const CFG = window.THRUM_CONFIG || {};
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const nav = document.getElementById('nav');

  /* Reveal on scroll */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  /* Videos play only near the viewport */
  const vio = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { if (!reduced) v.play().catch(() => {}); } else if (!v.paused) v.pause();
    });
  }, { rootMargin: '200px 0px' });
  document.querySelectorAll('video[data-autoplay]').forEach((v) => vio.observe(v));

  /* Hero: the machine video moves with the scroll (Apple-style) */
  const stage = document.getElementById('stage');
  const frame = stage.querySelector('.hero-frame');
  const scrub = stage.querySelector('.hero-scrub');
  const wide = window.matchMedia('(min-width: 901px)');
  let target = 0, now = 0, ready = false;
  scrub.src = scrub.dataset.src;
  scrub.addEventListener('loadedmetadata', () => { ready = true; }, { once: true });
  if (!wide.matches || reduced) { scrub.loop = true; scrub.addEventListener('canplay', () => { if (!reduced) scrub.play().catch(() => {}); }, { once: true }); }

  function onScroll() {
    nav.classList.toggle('scrolled', window.scrollY > 10);
    if (!wide.matches || reduced) return;
    const r = stage.getBoundingClientRect();
    const p = clamp((window.innerHeight - r.top) / (r.height));
    target = clamp((p - 0.35) / 0.6);
    frame.style.transform = `scale(${(0.9 + 0.1 * clamp(p / 0.45)).toFixed(4)})`;
  }
  function loop() {
    if (ready && wide.matches && !reduced && scrub.duration) {
      now += (target - now) * 0.15;
      const t = now * (scrub.duration - 0.05);
      if (Math.abs(scrub.currentTime - t) > 0.01) scrub.currentTime = t;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* Live demo: how the 15:30 shot changes */
  const dosesEl = document.getElementById('doses');
  const whyEl = document.getElementById('why');
  const pick = (n) => document.querySelector(`input[name=${n}]:checked`).value;
  function plan() {
    const sleep = pick('sleep'), train = pick('train'), day = pick('day');
    let caf = { short: 30, ok: 60, great: 40 }[sleep];
    let the = { short: 200, ok: 120, great: 100 }[sleep];
    if (day === 'meet') { caf -= 10; the += 50; }
    const d = [
      ['Caffeine', caf + ' mg', { short: 'Capped after a short night, so you can still fall asleep.', ok: 'A normal dose for a normal night.', great: 'You slept well, so a little is enough.' }[sleep]],
      ['L-theanine', the + ' mg', day === 'meet' ? 'A calmer edge for back-to-back calls.' : sleep === 'short' ? 'More calm alongside less caffeine.' : 'Pairs with caffeine for a smooth focus.'],
      ['Creatine', (train === 'hard' ? '5 g' : '3 g'), train === 'hard' ? 'Topped up after yesterday’s session.' : 'Your daily baseline.'],
      ['Electrolytes', train === 'hard' ? '700 mg' : '0 mg', train === 'hard' ? 'Replaces what you sweated out.' : 'Held: not needed after a rest day.'],
      ['Flavor', 'Yuzu', 'Your pick.'],
    ];
    dosesEl.innerHTML = d.map(([n, v, w]) => `<li class="${v.startsWith('0 ') ? 'held' : ''}"><b>${n}</b><span class="mg">${v}</span><small>${w}</small></li>`).join('');
    const parts = [];
    parts.push({ short: 'Short night', ok: 'Okay night', great: 'Great night' }[sleep]);
    if (train === 'hard') parts.push('hard workout');
    parts.push(day === 'meet' ? 'a day of meetings' : 'a deep-work day');
    whyEl.textContent = parts.join(', ').replace(/^./, (c) => c.toUpperCase()) + '. Your last caffeine today is at 15:30.';
  }
  document.querySelectorAll('.controls input').forEach((i) => i.addEventListener('change', plan));
  plan();

  /* Sign-up forms -> Google Apps Script web app (see backend/waitlist.gs) */
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  async function send(fields) {
    const body = new URLSearchParams(fields);
    try {
      const r = await fetch(CFG.endpoint, { method: 'POST', body });
      return await r.json();
    } catch (e) {
      // Apps Script redirects can block reading the answer; the sign-up still arrives.
      await fetch(CFG.endpoint, { method: 'POST', body, mode: 'no-cors' });
      return { ok: true };
    }
  }

  document.querySelectorAll('.js-signup').forEach((form) => {
    const status = form.querySelector('.status');
    const btn = form.querySelector('button[type=submit]');
    const set = (cls, html) => { status.className = 'status ' + cls; status.innerHTML = html; };

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const email = String(fd.get('email') || '').trim();
      if (!emailOk(email)) { set('err', 'Please enter a valid email address.'); form.email.focus(); return; }
      if (!CFG.endpoint) { set('err', 'The waitlist opens in a moment. Please try again later.'); return; }

      const fields = {
        email,
        name: String(fd.get('name') || ''),
        moment: String(fd.get('moment') || ''),
        newsletter: fd.get('newsletter') === 'yes' ? 'yes' : 'no',
        website: String(fd.get('website') || ''),
        consent: 'yes',
        source: form.dataset.source + (location.search ? ' ' + location.search.slice(0, 30) : ''),
      };
      btn.disabled = true; set('', 'Joining…');
      const res = await send(fields).catch(() => ({ ok: false }));
      btn.disabled = false;
      if (!res.ok) { set('err', 'Something went wrong. Please try again.'); return; }

      form.classList.add('done');
      const again = res.duplicate ? "You're already on the list, thanks." : "You're on the list. We'll email you when the Zurich pilot opens.";
      if (fields.newsletter === 'yes' || form.dataset.source !== 'hero') { set('ok', again); return; }

      set('ok', again + ' <button type="button">Also get the newsletter</button>');
      status.querySelector('button').addEventListener('click', async () => {
        set('', 'Adding…');
        const r2 = await send({ ...fields, newsletter: 'yes' }).catch(() => ({ ok: false }));
        set(r2.ok ? 'ok' : 'err', r2.ok ? "Done. You'll get the newsletter too." : 'Something went wrong. Please try again.');
      }, { once: true });
    });
  });
})();
