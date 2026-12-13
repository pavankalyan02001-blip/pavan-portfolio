/* ============================================================
   PAVAN KALYAN — Premium cinematic portfolio (v3)
   GSAP + ScrollTrigger reveals · Three.js hero particles ·
   custom cursor · magnetic controls · filters · case studies ·
   film modal — all progressive, reduced-motion & touch safe.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;
  var hasGsap = typeof window.gsap !== 'undefined';
  var hasST = hasGsap && typeof window.ScrollTrigger !== 'undefined';
  if (hasST) window.gsap.registerPlugin(window.ScrollTrigger);

  /* ---------- Footer year + Hyderabad local time ---------- */
  (function clock() {
    var yearEl = $('#year'), timeEl = $('#localTime');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
    if (!timeEl) return;
    var fmt = null;
    try {
      fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      });
    } catch (e) { fmt = null; }
    function tick() {
      var s = null;
      if (fmt) { try { s = fmt.format(new Date()); } catch (e) { s = null; } }
      if (!s) {
        var d = new Date();
        s = [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) { return (n < 10 ? '0' : '') + n; }).join(':');
      }
      timeEl.textContent = s;
    }
    tick();
    window.setInterval(tick, 1000);
  })();

  /* ---------- Marquee: duplicate track for a seamless loop ---------- */
  (function marquee() {
    var track = $('#marqueeTrack');
    if (track && !track.dataset.duplicated) {
      track.innerHTML += track.innerHTML;
      track.dataset.duplicated = '1';
    }
  })();

  /* ---------- Nav state, scroll progress, active link ---------- */
  (function nav() {
    var nav = $('#siteNav'), bar = $('#progressBar');
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        var y = window.scrollY || document.documentElement.scrollTop || 0;
        if (nav) nav.classList.toggle('is-scrolled', y > 40);
        if (bar) {
          var max = (document.documentElement.scrollHeight || 1) - window.innerHeight;
          var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
          bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
        }
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var links = $$('.nav-links a[data-nav]');
    var sections = links.map(function (a) { return document.getElementById(a.dataset.nav); }).filter(Boolean);
    if ('IntersectionObserver' in window && sections.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          links.forEach(function (a) { a.classList.toggle('is-active', a.dataset.nav === en.target.id); });
        });
      }, { rootMargin: '-40% 0px -55% 0px' });
      sections.forEach(function (s) { io.observe(s); });
    }
  })();

  /* ---------- Mobile menu ---------- */
  (function menu() {
    var btn = $('#menuToggle'), panel = $('#mobileMenu');
    if (!btn || !panel) return;
    function setOpen(open) {
      document.body.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      panel.setAttribute('aria-hidden', String(!open));
      document.body.style.overflow = open ? 'hidden' : '';
      if (open) {
        var first = panel.querySelector('a');
        if (first) window.setTimeout(function () { first.focus({ preventScroll: true }); }, 80);
      } else {
        btn.focus({ preventScroll: true });
      }
    }
    btn.addEventListener('click', function () {
      setOpen(!document.body.classList.contains('menu-open'));
    });
    $$('a', panel).forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('menu-open')) setOpen(false);
    });
    window.__closeMenu = function () { if (document.body.classList.contains('menu-open')) setOpen(false); };
  })();

  /* ---------- Preloader + hero entrance ---------- */
  (function intro() {
    var pre = $('#preloader');
    function killPreloader() {
      if (pre) pre.style.display = 'none';
    }
    // Failsafe: never trap the visitor behind the preloader.
    var failsafe = window.setTimeout(killPreloader, 3500);

    if (!pre || !hasGsap || reduced) {
      window.clearTimeout(failsafe);
      killPreloader();
      return;
    }
    var gsap = window.gsap;
    var countEl = $('#preloaderCount'), barEl = $('#preloaderBar');
    var counter = { v: 0 };

    gsap.set('.hero-line', { yPercent: 115 });
    gsap.set('.hero-anim', { opacity: 0, y: 26 });
    gsap.set('#heroImg', { scale: 1.22 });

    var tl = gsap.timeline({
      defaults: { ease: 'power4.out' },
      onComplete: function () {
        window.clearTimeout(failsafe);
        killPreloader();
        if (hasST && window.ScrollTrigger) window.ScrollTrigger.refresh();
      }
    });

    tl.to(counter, {
      v: 100, duration: 1.05, ease: 'power2.inOut',
      onUpdate: function () {
        var v = Math.round(counter.v);
        if (countEl) countEl.textContent = String(v);
        if (barEl) barEl.style.transform = 'scaleX(' + (counter.v / 100).toFixed(3) + ')';
      }
    })
    .to(pre, { yPercent: -100, duration: 0.9, ease: 'power4.inOut' }, '+=0.12')
    .to('#heroImg', { scale: 1.06, duration: 1.9, ease: 'power3.out' }, '-=0.55')
    .to('.hero-line', { yPercent: 0, duration: 1.15, stagger: 0.13, ease: 'power4.out' }, '-=1.7')
    .to('.hero-anim', { opacity: 1, y: 0, duration: 0.9, stagger: 0.1 }, '-=0.8');
  })();

  /* ---------- Scroll-triggered reveals & parallax ---------- */
  (function scrollFx() {
    if (!hasST || reduced) return;
    var gsap = window.gsap, ST = window.ScrollTrigger;

    $$('[data-reveal]').forEach(function (el) {
      gsap.fromTo(el,
        { opacity: 0, y: 38 },
        {
          opacity: 1, y: 0, duration: 1.05, ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true }
        });
    });

    $$('[data-parallax]').forEach(function (fig) {
      var img = $('img', fig);
      if (!img) return;
      gsap.fromTo(img,
        { yPercent: -6 },
        {
          yPercent: 6, ease: 'none',
          scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true }
        });
    });

    // Hero portrait drifts gently as you scroll away.
    var heroImg = $('#heroImg');
    if (heroImg) {
      gsap.to(heroImg, {
        yPercent: 8, ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
      });
    }

    // Timeline progress line.
    var progress = $('.timeline-progress');
    if (progress) {
      gsap.to(progress, {
        scaleY: 1, ease: 'none',
        scrollTrigger: { trigger: '#timeline', start: 'top 75%', end: 'bottom 55%', scrub: true }
      });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { ST.refresh(); });
    }
  })();

  /* ---------- Hero mouse parallax (depth) ---------- */
  (function heroParallax() {
    if (!hasGsap || reduced || !finePointer) return;
    var media = $('#heroMedia'), content = $('.hero-content');
    if (!media) return;
    var gsap = window.gsap;
    var mx = gsap.quickTo(media, 'x', { duration: 0.9, ease: 'power3.out' });
    var my = gsap.quickTo(media, 'y', { duration: 0.9, ease: 'power3.out' });
    var cx = content ? gsap.quickTo(content, 'x', { duration: 1.1, ease: 'power3.out' }) : null;
    var cy = content ? gsap.quickTo(content, 'y', { duration: 1.1, ease: 'power3.out' }) : null;
    window.addEventListener('mousemove', function (e) {
      if (window.menuOpen) return;
      var nx = (e.clientX / window.innerWidth - 0.5) * 2;
      var ny = (e.clientY / window.innerHeight - 0.5) * 2;
      if (Math.abs(window.scrollY) > window.innerHeight * 0.9) return;
      mx(nx * 14); my(ny * 10);
      if (cx) cx(nx * -7);
      if (cy) cy(ny * -5);
    }, { passive: true });
  })();

  /* ---------- Three.js — quiet champagne dust behind the hero ---------- */
  (function initGL() {
    var canvas = $('#gl');
    if (!canvas || typeof window.THREE === 'undefined' || reduced) {
      if (canvas) canvas.style.display = 'none';
      return;
    }
    var THREE = window.THREE;
    var renderer, scene, camera, group;
    var mouseX = 0, mouseY = 0, smX = 0, smY = 0;
    var heroVisible = true, clock;

    function makePoints(count, color, size, opacity) {
      var geo = new THREE.BufferGeometry();
      var pos = new Float32Array(count * 3);
      for (var i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 30;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 17;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 3;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var mat = new THREE.PointsMaterial({
        color: color, size: size, transparent: true, opacity: opacity,
        depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
      });
      return new THREE.Points(geo, mat);
    }

    function resize() {
      if (!renderer || !camera) return;
      var w = canvas.clientWidth || window.innerWidth;
      var h = canvas.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
      camera.position.set(0, 0, 13);
      clock = new THREE.Clock();

      group = new THREE.Group();
      var small = window.innerWidth < 760;
      group.add(makePoints(small ? 500 : 900, 0xc8a15a, 0.045, 0.75));
      group.add(makePoints(small ? 350 : 650, 0xf4f1ea, 0.025, 0.4));
      scene.add(group);

      resize();
      window.addEventListener('resize', resize);

      if (finePointer) {
        window.addEventListener('mousemove', function (e) {
          mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
          mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
        }, { passive: true });
      }

      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          heroVisible = entries[0].isIntersecting;
        }, { threshold: 0.02 });
        var hero = $('.hero');
        if (hero) io.observe(hero);
      }

      (function loop() {
        window.requestAnimationFrame(loop);
        if (!heroVisible || document.hidden) return;
        var t = clock.getElapsedTime();
        smX += (mouseX - smX) * 0.045;
        smY += (mouseY - smY) * 0.045;
        if (group) {
          group.rotation.y = t * 0.018 + smX * 0.14;
          group.rotation.x = smY * 0.08 + Math.sin(t * 0.12) * 0.02;
          group.position.y = Math.sin(t * 0.25) * 0.18;
        }
        renderer.render(scene, camera);
      })();
    } catch (err) {
      canvas.style.display = 'none';
    }
  })();

  /* ---------- Custom cursor ---------- */
  (function cursor() {
    if (!finePointer || reduced) return;
    var dot = $('.cursor-dot'), ring = $('.cursor-ring'), label = $('.cursor-label');
    if (!dot || !ring) return;
    document.body.classList.add('has-cursor');
    var x = -100, y = -100;
    var rx = x, ry = y;

    window.addEventListener('mousemove', function (e) {
      x = e.clientX; y = e.clientY;
      dot.style.transform = 'translate(' + (x - 3) + 'px,' + (y - 3) + 'px)';
    }, { passive: true });

    (function loop() {
      window.requestAnimationFrame(loop);
      rx += (x - rx) * 0.16;
      ry += (y - ry) * 0.16;
      ring.style.left = rx + 'px';
      ring.style.top = ry + 'px';
    })();

    window.addEventListener('mousedown', function () { ring.classList.add('is-down'); });
    window.addEventListener('mouseup', function () { ring.classList.remove('is-down'); });

    document.addEventListener('mouseover', function (e) {
      var labelled = e.target.closest('[data-cursor-label]');
      var interactive = e.target.closest('a, button, .skill-row, .cert-row, .project-visual');
      ring.classList.remove('is-hover', 'is-label');
      if (labelled) {
        if (label) label.textContent = labelled.getAttribute('data-cursor-label') || '';
        ring.classList.add('is-label');
      } else if (interactive) {
        ring.classList.add('is-hover');
      }
    });
  })();

  /* ---------- Magnetic buttons ---------- */
  (function magnetic() {
    if (!hasGsap || reduced || !finePointer) return;
    var gsap = window.gsap;
    $$('.magnetic').forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        gsap.to(el, {
          x: (e.clientX - (r.left + r.width / 2)) * 0.32,
          y: (e.clientY - (r.top + r.height / 2)) * 0.32,
          duration: 0.4, ease: 'power3.out'
        });
      });
      el.addEventListener('mouseleave', function () {
        gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' });
      });
    });
  })();

  /* ---------- Skills filter ---------- */
  (function skills() {
    var btns = $$('.filter-btn');
    var rows = $$('#skillList .skill-row');
    var count = $('#filterCount');
    if (!btns.length || !rows.length) return;
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filter = btn.dataset.filter;
        btns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        var visible = [];
        rows.forEach(function (row) {
          var show = filter === 'all' || row.dataset.cat === filter;
          row.style.display = show ? '' : 'none';
          if (show) visible.push(row);
        });
        if (count) count.textContent = 'Showing ' + visible.length + ' of ' + rows.length;
        if (hasGsap && !reduced && visible.length) {
          window.gsap.fromTo(visible,
            { opacity: 0, y: 16 },
            { opacity: 1, y: 0, duration: 0.55, stagger: 0.045, ease: 'power3.out', clearProps: 'transform' });
        }
        if (hasST) window.setTimeout(function () { window.ScrollTrigger.refresh(); }, 650);
      });
    });
  })();

  /* ---------- Case study accordions ---------- */
  (function cases() {
    $$('.case-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var project = btn.closest('.project');
        if (!project) return;
        var panel = $('.case-panel', project);
        if (!panel) return;
        var open = panel.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(open));
        var text = $('.case-toggle-text', btn);
        if (text) text.textContent = open ? 'Close case study' : 'Read case study';
        if (hasST) window.setTimeout(function () { window.ScrollTrigger.refresh(); }, 700);
      });
    });
  })();

  /* ---------- Floating project hover preview (large fine-pointer screens) ---------- */
  (function preview() {
    if (!hasGsap || reduced || !finePointer) return;
    if (!window.matchMedia('(min-width: 1025px)').matches) return;
    var box = $('#projectPreview');
    var work = $('#work');
    if (!box || !work) return;
    var gsap = window.gsap;
    gsap.set(box, { scale: 0.88, rotation: -3, transformOrigin: 'center' });
    var qx = gsap.quickTo(box, 'x', { duration: 0.55, ease: 'power3.out' });
    var qy = gsap.quickTo(box, 'y', { duration: 0.55, ease: 'power3.out' });

    work.addEventListener('mousemove', function (e) {
      qx(e.clientX + 30);
      qy(e.clientY - 120);
    }, { passive: true });

    // Preview follows the cursor only over the artwork, so it never
    // covers the project text or an open case study panel.
    $$('.project[data-preview]').forEach(function (project) {
      var key = project.dataset.preview;
      var visual = $('.project-visual', project);
      if (!visual) return;
      visual.addEventListener('mouseenter', function () {
        $$('.preview-layer', box).forEach(function (layer) {
          layer.classList.toggle('is-active', layer.dataset.layer === key);
        });
        gsap.to(box, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'power3.out' });
      });
      visual.addEventListener('mouseleave', function () {
        gsap.to(box, { autoAlpha: 0, scale: 0.88, duration: 0.35, ease: 'power3.in' });
      });
    });
  })();

  /* ---------- Film modal ---------- */
  (function film() {
    var modal = $('#filmModal'), video = $('#filmVideo');
    if (!modal || !video) return;
    var lastFocused = null;
    function open(e) {
      lastFocused = e && e.currentTarget ? e.currentTarget : document.activeElement;
      modal.hidden = false;
      document.body.classList.add('modal-open');
      try { video.load(); } catch (err) { /* poster remains */ }
      if (typeof video.play === 'function') {
        var p = video.play();
        if (p && p.catch) p.catch(function () { /* user can press play */ });
      }
      var closeBtn = $('.film-close', modal);
      if (closeBtn) closeBtn.focus();
    }
    function close() {
      modal.hidden = true;
      document.body.classList.remove('modal-open');
      try { video.pause(); } catch (err) { /* noop */ }
      if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
    }
    $$('[data-open-film]').forEach(function (btn) { btn.addEventListener('click', open); });
    $$('[data-close-film]', modal).forEach(function (el) { el.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) close();
    });
  })();

  /* ---------- Back to top ---------- */
  (function toTop() {
    var btn = $('#toTop');
    if (!btn) return;
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  })();
})();
