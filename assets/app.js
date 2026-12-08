/* Usman Ali — site behaviour. Dependency-free; every feature degrades gracefully. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Theme ---------- */
  function currentTheme() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function applyThemeMeta() {
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', currentTheme() === 'dark' ? '#0b0f17' : '#fafaf8');
    $$('.mode-toggle').forEach(function (b) {
      b.setAttribute('aria-pressed', String(currentTheme() === 'dark'));
      b.setAttribute('aria-label', currentTheme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }
  $$('.mode-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      applyThemeMeta();
      document.dispatchEvent(new CustomEvent('themechange'));
    });
  });
  applyThemeMeta();

  /* ---------- Navigation ---------- */
  var nav = $('.site-nav');
  var links = $('.nav-links');
  var toggle = $('.nav-toggle');
  function setMenu(open) {
    if (!links || !toggle) return;
    links.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('menu-open', open);
  }
  if (toggle) {
    toggle.addEventListener('click', function () { setMenu(!links.classList.contains('open')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    $$('a', links).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    window.addEventListener('resize', function () { if (window.innerWidth > 920) setMenu(false); });
  }

  // Sliding hover indicator (desktop)
  var indicator = $('.nav-indicator');
  if (indicator && links) {
    var moveTo = function (el) {
      if (!el) { indicator.style.opacity = '0'; return; }
      indicator.style.width = el.offsetWidth + 'px';
      indicator.style.transform = 'translate(' + el.offsetLeft + 'px, -50%)';
      indicator.style.opacity = '1';
    };
    $$('a', links).forEach(function (a) {
      a.addEventListener('mouseenter', function () { moveTo(a); });
      a.addEventListener('focus', function () { moveTo(a); });
    });
    links.addEventListener('mouseleave', function () { moveTo(null); });
  }

  /* ---------- Scroll: nav state + progress ---------- */
  var progress = $('.progress');
  var ticking = false;
  function onScroll() {
    var y = window.scrollY;
    if (nav) nav.classList.toggle('is-scrolled', y > 8);
    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
    }
    updateTimeline();
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { window.requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });

  /* ---------- Reveal on scroll ---------- */
  var revealables = $$('.reveal, .chart, .tl-item');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealables.forEach(function (el) { io.observe(el); });
  } else {
    revealables.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- Timeline progress line ---------- */
  var timeline = $('.timeline');
  var tlLine = timeline ? $('.tl-progress', timeline) : null;
  function updateTimeline() {
    if (!timeline || !tlLine) return;
    var r = timeline.getBoundingClientRect();
    var mid = window.innerHeight * 0.6;
    var h = Math.max(0, Math.min(r.height - 16, mid - r.top));
    tlLine.style.height = h + 'px';
  }
  onScroll();

  /* ---------- Hero rotating focus line ---------- */
  var word = $('.rotator-word');
  if (word && !reduceMotion) {
    var words = (word.getAttribute('data-words') || '').split('|').filter(Boolean);
    var idx = 0;
    if (words.length > 1) {
      setInterval(function () {
        if (document.hidden) return;
        word.classList.remove('swap-in');
        word.classList.add('swap-out');
        setTimeout(function () {
          idx = (idx + 1) % words.length;
          word.textContent = words[idx];
          word.classList.remove('swap-out');
          word.classList.add('swap-in');
        }, 340);
      }, 3200);
    }
  }

  /* ---------- Research pipeline ---------- */
  var arch = $('.arch');
  if (arch) {
    var steps = $$('.arch-step', arch);
    var detail = $('.arch-detail');
    var select = function (step, focus) {
      steps.forEach(function (s) {
        var on = s === step;
        s.setAttribute('aria-selected', String(on));
        s.tabIndex = on ? 0 : -1;
      });
      if (detail) detail.textContent = step.getAttribute('data-detail');
      if (focus) step.focus();
    };
    steps.forEach(function (step, i) {
      step.addEventListener('click', function () { select(step); });
      step.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = steps[(i + 1) % steps.length];
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = steps[(i - 1 + steps.length) % steps.length];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    select(steps[0]);
  }

  /* ---------- Filtering (projects, publications) ---------- */
  $$('[data-filter-group]').forEach(function (group) {
    var target = document.getElementById(group.getAttribute('data-filter-group'));
    if (!target) return;
    var items = $$('[data-filter-item]', target);
    var buttons = $$('[data-filter]', group);
    var status = $('.filter-status', group);
    buttons.forEach(function (b) {
      var f = b.getAttribute('data-filter');
      var c = f === 'all' ? items.length : items.filter(function (it) { return (' ' + it.getAttribute('data-tags') + ' ').indexOf(' ' + f + ' ') > -1; }).length;
      var span = document.createElement('span');
      span.className = 'count'; span.textContent = c;
      b.appendChild(span);
    });
    function apply(f) {
      var shown = 0;
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === f)); });
      items.forEach(function (it) {
        var match = f === 'all' || (' ' + it.getAttribute('data-tags') + ' ').indexOf(' ' + f + ' ') > -1;
        if (match) {
          shown++;
          it.hidden = false;
          requestAnimationFrame(function () { it.classList.remove('is-hiding'); it.classList.add('is-visible'); });
        } else {
          it.classList.add('is-hiding');
          setTimeout(function () { if (it.classList.contains('is-hiding')) it.hidden = true; }, reduceMotion ? 0 : 250);
        }
      });
      // Hide year groups / sections whose items are all filtered out
      $$('[data-filter-section]', target).forEach(function (sec) {
        var any = $$('[data-filter-item]', sec).some(function (it) {
          return f === 'all' || (' ' + it.getAttribute('data-tags') + ' ').indexOf(' ' + f + ' ') > -1;
        });
        sec.hidden = !any;
      });
      if (status) status.textContent = 'Showing ' + shown + ' of ' + items.length;
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-filter')); }); });
    apply('all');
  });

  /* ---------- Copy helpers (BibTeX, email) ---------- */
  function copyText(text, done) {
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'absolute'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(true); } catch (e) { done(false); }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else { fallback(); }
  }
  $$('[data-bib-toggle]').forEach(function (btn) {
    var box = document.getElementById(btn.getAttribute('aria-controls'));
    if (!box) return;
    btn.addEventListener('click', function () {
      var open = !box.classList.contains('open');
      box.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = btn.getAttribute('data-copy');
      var el = src.charAt(0) === '#' ? $(src) : null;
      var text = el ? el.textContent.trim() : src;
      var label = btn.textContent;
      copyText(text, function (ok) {
        btn.textContent = ok ? 'Copied' : 'Press Ctrl+C';
        var t = btn.getAttribute('data-toast') ? $(btn.getAttribute('data-toast')) : null;
        if (t && ok) { t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 1800); }
        setTimeout(function () { btn.textContent = label; }, 1800);
      });
    });
  });

  /* ---------- Local time in Hamburg ---------- */
  var clock = $('[data-clock]');
  if (clock) {
    var tick = function () {
      try {
        clock.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date());
      } catch (e) { clock.textContent = 'CET / CEST'; }
    };
    tick(); setInterval(tick, 30000);
  }

  /* ---------- Footer year ---------- */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- GitHub repositories (live, cached, failure-safe) ---------- */
  var repoBox = $('[data-github-repos]');
  if (repoBox) {
    var user = repoBox.getAttribute('data-github-repos');
    var exclude = (repoBox.getAttribute('data-exclude') || '').split(',');
    var KEY = 'gh-repos-' + user, TTL = 60 * 60 * 1000;
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var render = function (repos) {
      var list = repos.filter(function (r) { return !r.fork && exclude.indexOf(r.name) === -1; })
        .sort(function (a, b) { return new Date(b.pushed_at) - new Date(a.pushed_at); });
      if (!list.length) throw new Error('empty');
      repoBox.innerHTML = list.map(function (r) {
        var updated = new Date(r.pushed_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
        return '<a class="repo" href="' + esc(r.html_url) + '" target="_blank" rel="noopener">' +
          '<span class="repo-name">' + esc(r.name) + '</span>' +
          (r.description ? '<p class="repo-desc">' + esc(r.description) + '</p>' : '') +
          '<span class="repo-meta">' + (r.language ? '<span class="lang">' + esc(r.language) + '</span>' : '') +
          '<span>★ ' + r.stargazers_count + '</span><span>Updated ' + updated + '</span></span></a>';
      }).join('');
      repoBox.setAttribute('aria-busy', 'false');
    };
    var fail = function () {
      repoBox.setAttribute('aria-busy', 'false');
      repoBox.innerHTML = '<p class="repo-fallback">Live repository data could not be loaded right now. ' +
        'Browse everything directly on <a href="https://github.com/' + esc(user) + '?tab=repositories" target="_blank" rel="noopener">GitHub</a>.</p>';
    };
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (cached && Date.now() - cached.t < TTL) {
      try { render(cached.d); } catch (e) { fail(); }
    } else if (window.fetch) {
      var ctrl = 'AbortController' in window ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
      fetch('https://api.github.com/users/' + encodeURIComponent(user) + '/repos?per_page=100&sort=pushed', { signal: ctrl ? ctrl.signal : undefined, headers: { Accept: 'application/vnd.github+json' } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          clearTimeout(timer);
          var slim = d.map(function (r) { return { name: r.name, html_url: r.html_url, description: r.description, language: r.language, stargazers_count: r.stargazers_count, pushed_at: r.pushed_at, fork: r.fork }; });
          try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: slim })); } catch (e) {}
          render(slim);
        })
        .catch(function () { clearTimeout(timer); fail(); });
    } else { fail(); }
  }

  /* ---------- Hero visual: federated network around the portrait ---------- */
  var canvas = $('.hero-canvas');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, dpr = 1, clients = [], packets = [], t = 0, running = false, visible = true, raf = 0;
    var colors = {};
    var readColors = function () {
      var cs = getComputedStyle(root);
      colors.accent = cs.getPropertyValue('--accent').trim() || '#1f3a68';
      colors.line = cs.getPropertyValue('--line-2').trim() || '#cfd3d9';
      colors.ink3 = cs.getPropertyValue('--ink-3').trim() || '#6f7681';
      colors.surface = cs.getPropertyValue('--surface').trim() || '#fff';
    };
    var layout = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = 7;
      clients = [];
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 - Math.PI / 2 + 0.3;
        var devices = [];
        var dn = 2 + (i % 2);
        for (var j = 0; j < dn; j++) devices.push({ a: (j - (dn - 1) / 2) * 0.5, r: 0.09 + (j % 2) * 0.03 });
        clients.push({ a: a, devices: devices, phase: Math.random() * Math.PI * 2 });
      }
    };
    var pos = function (c, rot) {
      var cx = W / 2, cy = H / 2;
      var rx = W * 0.44, ry = H * 0.43;
      var a = c.a + rot;
      return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, a: a };
    };
    var spawn = function () {
      if (!clients.length) return;
      var c = clients[Math.floor(Math.random() * clients.length)];
      packets.push({ c: c, p: 0, dir: Math.random() < 0.6 ? 1 : -1, speed: 0.004 + Math.random() * 0.004 });
    };
    var draw = function () {
      ctx.clearRect(0, 0, W, H);
      var rot = reduceMotion ? 0 : t * 0.00025;
      var cx = W / 2, cy = H / 2;
      // ring
      ctx.strokeStyle = colors.line; ctx.lineWidth = 1; ctx.setLineDash([2, 6]);
      ctx.beginPath(); ctx.ellipse(cx, cy, W * 0.44, H * 0.43, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      clients.forEach(function (c) {
        var p = pos(c, rot);
        // spoke to aggregator (centre, under the portrait)
        ctx.globalAlpha = 0.5; ctx.strokeStyle = colors.line;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(cx + (p.x - cx) * 0.55, cy + (p.y - cy) * 0.55); ctx.stroke();
        ctx.globalAlpha = 1;
        // local devices
        c.devices.forEach(function (d) {
          var da = p.a + d.a;
          var dx = p.x + Math.cos(da) * W * d.r, dy = p.y + Math.sin(da) * H * d.r;
          ctx.globalAlpha = 0.6; ctx.strokeStyle = colors.line;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(dx, dy); ctx.stroke();
          ctx.globalAlpha = 1; ctx.fillStyle = colors.ink3;
          ctx.beginPath(); ctx.arc(dx, dy, 1.8, 0, Math.PI * 2); ctx.fill();
        });
        // client node
        var pulse = reduceMotion ? 0 : (Math.sin(t * 0.03 + c.phase) + 1) / 2;
        ctx.fillStyle = colors.surface; ctx.strokeStyle = colors.accent; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = 0.18 + pulse * 0.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 9 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = 1;
      });
      // packets: model updates travelling client <-> aggregator
      ctx.fillStyle = colors.accent;
      packets.forEach(function (k) {
        var p = pos(k.c, rot);
        var ex = cx + (p.x - cx) * 0.55, ey = cy + (p.y - cy) * 0.55;
        var f = k.dir === 1 ? k.p : 1 - k.p;
        var x = p.x + (ex - p.x) * f, y = p.y + (ey - p.y) * f;
        ctx.globalAlpha = Math.sin(k.p * Math.PI);
        ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    };
    var frame = function () {
      t++;
      if (t % 26 === 0 && packets.length < 14) spawn();
      packets.forEach(function (k) { k.p += k.speed; });
      packets = packets.filter(function (k) { return k.p < 1; });
      draw();
      if (running) raf = requestAnimationFrame(frame);
    };
    var start = function () { if (!running && visible && !document.hidden && !reduceMotion) { running = true; raf = requestAnimationFrame(frame); } };
    var stop = function () { running = false; cancelAnimationFrame(raf); };

    readColors(); layout(); draw();
    start();
    window.addEventListener('resize', function () { layout(); draw(); });
    document.addEventListener('themechange', function () { readColors(); draw(); });
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; visible ? start() : stop(); }).observe(canvas);
    }
  }
})();
