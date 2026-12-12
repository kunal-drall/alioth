// Alioth landing page. Everything here is an enhancement: without JS the page shows
// the High risk sample, both trade modes as plain text, every fear with its answer and
// the first sign-in screen. Motion only runs under html.motion (set in the head when
// the visitor hasn't asked for reduced motion).
(function () {
  var root = document.documentElement;
  var motion = root.classList.contains('motion');

  function replay(el) {
    if (!motion) return;
    el.classList.remove('swap-in');
    void el.offsetWidth; // restart the CSS animation
    el.classList.add('swap-in');
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  // ---------- Menu, below 980px ----------
  var head = document.querySelector('.site-head--menu');
  var menuBtn = head && head.querySelector('.menu-btn');
  if (head && menuBtn) {
    var setOpen = function (open) {
      head.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.querySelector('.sr-only').textContent = open ? 'Close menu' : 'Menu';
    };
    menuBtn.addEventListener('click', function () {
      setOpen(!head.classList.contains('is-open'));
    });
    head.querySelectorAll('nav a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && head.classList.contains('is-open')) {
        setOpen(false);
        menuBtn.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (head.classList.contains('is-open') && !head.contains(e.target)) setOpen(false);
    });
  }

  // ---------- Verdict switcher in "Know what you're buying" ----------
  var verdictButtons = document.querySelectorAll('[data-verdict-btn]');
  var verdictCards = document.querySelectorAll('[data-verdict-card]');
  verdictButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var v = btn.getAttribute('data-verdict-btn');
      verdictButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      verdictCards.forEach(function (card) {
        var on = card.getAttribute('data-verdict-card') === v;
        card.hidden = !on;
        if (on) replay(card);
      });
    });
  });

  // ---------- Practice / Real money toggle ----------
  var practice = document.getElementById('practice');
  var modeButtons = document.querySelectorAll('[data-mode-btn]');
  var panels = document.querySelectorAll('[data-mode-panel]');
  var screens = document.querySelectorAll('[data-mode-screen]');

  function setMode(mode, animate) {
    if (practice) practice.setAttribute('data-mode', mode);
    modeButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-mode-btn') === mode));
    });
    panels.forEach(function (p) {
      var on = p.getAttribute('data-mode-panel') === mode;
      p.hidden = !on;
      if (on && animate) replay(p);
    });
    screens.forEach(function (s) {
      var on = s.getAttribute('data-mode-screen') === mode;
      s.hidden = !on;
      if (on && animate) replay(s);
    });
  }
  modeButtons.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode-btn'), true); });
  });
  setMode('practice', false);

  // ---------- Sign-in walkthrough: the step nearest the middle drives the phone ----------
  var flowSteps = Array.prototype.slice.call(document.querySelectorAll('[data-step]'));
  var flowScreens = document.querySelectorAll('[data-step-screen]');
  var flowList = document.querySelector('.flow-steps');
  var activeStep = 0;

  function setStep(i) {
    if (i === activeStep) return;
    activeStep = i;
    flowSteps.forEach(function (s, n) { s.classList.toggle('is-on', n === i); });
    flowScreens.forEach(function (s) {
      s.classList.toggle('is-on', Number(s.getAttribute('data-step-screen')) === i);
    });
  }

  function updateFlow() {
    if (!flowSteps.length || !flowList) return;
    // On phones the steps are a sideways row; elsewhere they stack beside a sticky phone.
    var row = flowList.scrollWidth > flowList.clientWidth + 2;
    var best = 0;
    var bestDist = Infinity;
    var target;
    if (row) {
      var box = flowList.getBoundingClientRect();
      target = box.left + 20;
      flowSteps.forEach(function (s, n) {
        var d = Math.abs(s.getBoundingClientRect().left - target);
        if (d < bestDist) { bestDist = d; best = n; }
      });
    } else {
      target = window.innerHeight * 0.5;
      flowSteps.forEach(function (s, n) {
        var r = s.getBoundingClientRect();
        var d = Math.abs(r.top + r.height / 2 - target);
        if (d < bestDist) { bestDist = d; best = n; }
      });
    }
    setStep(best);
  }

  if (flowList) {
    flowList.addEventListener('scroll', function () { requestAnimationFrame(updateFlow); }, { passive: true });
    flowSteps.forEach(function (s, n) {
      s.addEventListener('click', function () {
        if (flowList.scrollWidth > flowList.clientWidth + 2) {
          flowList.scrollTo({ left: s.offsetLeft - 20, behavior: motion ? 'smooth' : 'auto' });
        }
        setStep(n);
      });
    });
  }

  // ---------- Why most people stay out: the star rises as each fear gets its answer ----------
  var why = document.getElementById('why');
  var whyPin = why && why.querySelector('.why-pin');
  var fears = why ? Array.prototype.slice.call(why.querySelectorAll('.fear')) : [];

  function updateWhy() {
    if (!why || !motion) return;
    var r = why.getBoundingClientRect();
    var vh = window.innerHeight;
    var pinned = getComputedStyle(whyPin).position === 'sticky';
    if (pinned) {
      var travel = why.offsetHeight - vh;
      var p = clamp(-r.top / travel, 0, 1);
      // The four answers arrive over the first 85% of the scroll, then the scene holds.
      var seg = clamp(p / 0.85, 0, 1) * fears.length;
      why.style.setProperty('--p', p.toFixed(3));
      fears.forEach(function (f, i) {
        var fill = clamp(seg - i, 0, 1);
        f.style.setProperty('--fill', fill.toFixed(3));
        f.classList.toggle('is-on', seg > i + 0.12 || (i === 0 && p > 0.01));
      });
    } else {
      // Stacked on phones: each fear lights up as it scrolls into view.
      why.style.setProperty('--p', clamp((vh - r.top) / (r.height + vh * 0.2), 0, 1).toFixed(3));
      fears.forEach(function (f) {
        var fr = f.getBoundingClientRect();
        var fill = clamp((vh * 0.85 - fr.top) / (fr.height * 0.6), 0, 1);
        f.style.setProperty('--fill', fill.toFixed(3));
        f.classList.toggle('is-on', fr.top < vh * 0.78);
      });
    }
  }

  // ---------- Split headings, reveals and drift (motion only) ----------
  var drifters = [];

  if (motion) {
    // Each letter in a masked word, so headings rise out of their own baseline.
    document.querySelectorAll('[data-split]').forEach(function (el) {
      var label = el.textContent.replace(/\s+/g, ' ').trim();
      var n = 0;
      var walk = function (node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (child) {
          if (child.nodeType === 3) {
            var frag = document.createDocumentFragment();
            child.textContent.split(/([ \t\n\r]+)/).forEach(function (part) {
              if (!part) return;
              if (/^[ \t\n\r]+$/.test(part)) {
                frag.appendChild(document.createTextNode(' '));
                return;
              }
              var w = document.createElement('span');
              w.className = 'w';
              w.setAttribute('aria-hidden', 'true');
              Array.from(part).forEach(function (c) {
                var ch = document.createElement('span');
                ch.className = 'ch';
                ch.style.setProperty('--d', n++);
                ch.textContent = c;
                w.appendChild(ch);
              });
              frag.appendChild(w);
            });
            child.parentNode.replaceChild(frag, child);
          } else if (child.nodeType === 1 && child.tagName !== 'BR') {
            walk(child);
          }
        });
      };
      walk(el);
      var sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = label;
      el.appendChild(sr);
      el.classList.add('split');
    });

    // Things that fade up as they arrive, staggered within their group.
    var groups = ['.steps > li', '.any-grid > .any', '.pillars > .pillar', '.bento > .tile', '.next-list > li', '.scan', '.check-demo', '.auto-demo', '.practice-grid .phone-fig'];
    groups.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el, i) {
        el.classList.add('rv');
        el.style.setProperty('--rv', String(i % 4));
      });
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px' });

    document.querySelectorAll('.split, .rv').forEach(function (el) {
      // The hero title plays on load, not on scroll.
      if (el.classList.contains('hero-title')) return;
      io.observe(el);
    });

    var heroTitle = document.querySelector('.hero-title.split');
    if (heroTitle) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { heroTitle.classList.add('is-in'); });
      });
    }

    // Glass that drifts against the scroll, a little slower or faster than the page.
    [
      ['.float--a', -0.1],
      ['.float--b', -0.16],
      ['.float--c', -0.06],
      ['.wordmark', 0.12],
      ['.wallet-card', -0.03],
      ['.browser', -0.035],
      ['.any--share .phone', 0.03],
      ['.log-card', -0.04]
    ].forEach(function (d) {
      document.querySelectorAll(d[0]).forEach(function (el) {
        el.setAttribute('data-drift', '');
        drifters.push({ el: el, k: d[1] });
      });
    });
  }

  function updateDrift() {
    var vh = window.innerHeight;
    drifters.forEach(function (d) {
      var r = d.el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var off = r.top + r.height / 2 - vh / 2;
      // Read without the drift already applied, so it doesn't feed back on itself.
      var current = parseFloat(d.el.style.getPropertyValue('--drift')) || 0;
      d.el.style.setProperty('--drift', ((off - current) * d.k).toFixed(1) + 'px');
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      updateFlow();
      updateWhy();
      if (drifters.length) updateDrift();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
})();
