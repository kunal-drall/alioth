// Alioth landing page. Everything here is an enhancement: without JS the page shows
// the High risk sample, both trade modes as plain text, and a still phone.
(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function replay(el) {
    el.classList.remove('swap-in');
    void el.offsetWidth; // restart the CSS animation
    el.classList.add('swap-in');
  }

  // Verdict switcher in "Know what you're buying"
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

  // Practice / Real money toggle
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

  // Phone tilt follows the pointer (mouse and trackpad only, and never with reduced motion)
  var phone = document.querySelector('[data-tilt]');
  var stage = phone && phone.closest('.phone-stage');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (phone && stage) {
    stage.addEventListener('pointermove', function (e) {
      if (reduceMotion.matches || !finePointer.matches) return;
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      phone.style.setProperty('--ry', (x * 26).toFixed(2) + 'deg');
      phone.style.setProperty('--rx', (-y * 18).toFixed(2) + 'deg');
    });
    stage.addEventListener('pointerleave', function () {
      phone.style.removeProperty('--ry');
      phone.style.removeProperty('--rx');
    });
  }
})();
