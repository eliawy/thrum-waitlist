(() => {
  const CFG = window.THRUM_CONFIG || {};
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* Nav: border once scrolled, highlight the current chapter */
  const nav = document.getElementById('nav');
  const navLinks = [...document.querySelectorAll('.nav nav a')];
  const chapters = navLinks.map((a) => document.querySelector(a.getAttribute('href')));

  /* Reveal on scroll */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      e.target.querySelectorAll('[data-count]').forEach(countUp);
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  function countUp(el) {
    const target = +el.dataset.count;
    if (reduced) { el.textContent = target; return; }
    const t0 = performance.now(), dur = 1400;
    const tick = (t) => {
      const p = clamp((t - t0) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* Videos: load and play only near the viewport */
  const vio = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) {
        if (v.dataset.src && !v.src) v.src = v.dataset.src;
        if (!reduced) v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    });
  }, { rootMargin: '200px 0px' });
  document.querySelectorAll('video[data-autoplay]').forEach((v) => vio.observe(v));
  const heroVideo = document.querySelector('.hero-video');
  if (reduced && heroVideo) heroVideo.pause();

  /* Split the gap sentence into words */
  const words = [];
  document.querySelectorAll('.js-words').forEach((p) => {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part.trim()) { frag.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement('span');
            s.className = 'w'; s.textContent = part; frag.appendChild(s); words.push(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(p);
  });

  /* Pinned sections */
  const gap = document.getElementById('gap');
  const how = document.getElementById('how');
  const steps = [...how.querySelectorAll('.step')];
  const howImgs = [...how.querySelectorAll('.how-img')];
  const howBar = how.querySelector('.how-progress span');
  const card = how.querySelector('[data-step-card]');
  const machine = document.getElementById('machine');
  const scrub = machine.querySelector('.scrub');
  const callouts = [...machine.querySelectorAll('.callouts li')];
  let scrubReady = false, scrubTarget = 0, lastStep = -1;

  const progress = (el) => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / (r.height - window.innerHeight));
  };

  // Load the scrub video once the machine section gets close
  new IntersectionObserver((entries, obs) => {
    if (!entries[0].isIntersecting) return;
    scrub.src = scrub.dataset.src;
    scrub.load();
    scrub.addEventListener('loadedmetadata', () => { scrubReady = true; }, { once: true });
    obs.disconnect();
  }, { rootMargin: '100% 0px' }).observe(machine);

  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('scrolled', y > 40);

    let current = -1;
    chapters.forEach((c, i) => { if (c && c.getBoundingClientRect().top < window.innerHeight * 0.4) current = i; });
    navLinks.forEach((a, i) => a.classList.toggle('active', i === current));

    if (reduced) return;

    // Gap: words light up one by one
    const gp = progress(gap);
    const lit = Math.round(clamp(gp / 0.8) * words.length);
    words.forEach((w, i) => w.classList.toggle('on', i < lit));

    // How it works: three steps
    const hp = progress(how);
    const step = Math.min(2, Math.floor(hp * 3));
    if (step !== lastStep) {
      steps.forEach((s, i) => s.classList.toggle('is-active', i === step));
      howImgs.forEach((im, i) => im.classList.toggle('is-active', i === step));
      lastStep = step;
    }
    howBar.style.width = (hp * 100).toFixed(1) + '%';
    if (card) card.classList.toggle('show', step === 2);

    // Machine: scrub the push-in video
    const mp = progress(machine);
    scrubTarget = mp;
    callouts.forEach((li) => li.classList.toggle('on', mp >= +li.dataset.at));
  }

  // Smoothly ease the video toward the scroll position
  let scrubNow = 0;
  function scrubLoop() {
    if (scrubReady && scrub.duration) {
      scrubNow += (scrubTarget - scrubNow) * 0.18;
      const t = scrubNow * (scrub.duration - 0.05);
      if (Math.abs(scrub.currentTime - t) > 0.01) scrub.currentTime = t;
    }
    requestAnimationFrame(scrubLoop);
  }
  if (!reduced) requestAnimationFrame(scrubLoop);

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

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
    const status = form.querySelector('.form-status');
    const btn = form.querySelector('button[type=submit]');
    const set = (cls, html) => { status.className = 'form-status ' + cls; status.innerHTML = html; };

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

      form.classList.add('form-done');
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
