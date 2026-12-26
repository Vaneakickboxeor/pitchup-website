/* The site's movement that needs a script. Nothing here is needed to read or book: if it fails, the page is just still. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function all(q, el) { return Array.prototype.slice.call((el || d).querySelectorAll(q)); }

  // Someone already signed in on this browser sees "My games" instead of "Sign in".
  var KEY = 'sb-serybtndcyzzsfuuzpwn-auth-token';
  // The booking page replaces this with its own. Elsewhere, end the session and forget it on this device.
  window.pitchupSignOut = window.pitchupSignOut || function () {
    var token = '';
    try { token = JSON.parse(localStorage.getItem(KEY)).access_token; } catch (e) { /* nothing readable to end */ }
    if (token) fetch('https://serybtndcyzzsfuuzpwn.supabase.co/auth/v1/logout?scope=local', { method: 'POST', keepalive: true, headers: { apikey: 'sb_publishable_-oQfZ2xr3gu1RktoIBJ_Nw_z7oHR8kz', Authorization: 'Bearer ' + token } }).catch(function () {});
    try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
    window.pitchupSignedIn(false);
  };
  window.pitchupSignedIn = function (yes) {
    root.classList.toggle('me-in', !!yes);
    all('[data-me]').forEach(function (a) {
      a.textContent = yes ? 'My games' : 'Sign in';
      var out = a.parentNode.querySelector('.out');
      if (yes && !out) {
        out = d.createElement('button'); out.type = 'button'; out.className = 'out'; out.textContent = 'Sign out';
        out.addEventListener('click', function () { window.pitchupSignOut(); });
        a.parentNode.appendChild(out);
      } else if (!yes && out) out.remove();
    });
  };
  try { if (localStorage.getItem(KEY)) window.pitchupSignedIn(true); } catch (e) { /* storage blocked: leave it as Sign in */ }

  // Called by the booking page after a place is saved.
  window.pitchupCheer = function () {
    if (still || !d.body.animate) return;
    var box = d.createElement('div'), colours = ['#f4f537', '#111b32', '#ffffff', '#1f7049', '#ff6a2b'];
    box.className = 'bits'; box.setAttribute('aria-hidden', 'true'); d.body.appendChild(box);
    for (var n = 0; n < 70; n++) {
      var bit = d.createElement('i'), size = 6 + Math.random() * 7, angle = -Math.PI / 2 + (Math.random() - .5) * 2.4;
      var speed = 260 + Math.random() * 420, dx = Math.cos(angle) * speed, up = Math.sin(angle) * speed, spin = (Math.random() - .5) * 1400, path = [];
      bit.style.cssText = 'width:' + size + 'px;height:' + size * (n % 3 ? 1.7 : 1) + 'px;border-radius:' + (n % 3 ? 2 : 50) + (n % 3 ? 'px' : '%') + ';background:' + colours[n % 5];
      for (var k = 0; k <= 10; k++) { var t = k / 10; path.push({ transform: 'translate(' + dx * (1 - (1 - t) * (1 - t)) + 'px,' + (up * 1.5 * t + 1000 * t * t) + 'px) rotate(' + spin * t + 'deg) rotateX(' + spin * 1.3 * t + 'deg)', opacity: t < .75 ? 1 : (1 - t) * 4 }); }
      box.appendChild(bit); bit.animate(path, { duration: 1900 + Math.random() * 500, delay: Math.random() * 120, fill: 'both' });
    }
    setTimeout(function () { box.remove(); }, 2700);
  };

  if (still || !window.IntersectionObserver) return;
  root.classList.add('js');

  var seen = new IntersectionObserver(function (items) {
    items.forEach(function (item) {
      if (!item.isIntersecting) return;
      seen.unobserve(item.target);
      item.target.classList.add('m-on');
      if (item.target.classList.contains('ph')) chat(item.target);
      if (item.target.classList.contains('m-phone')) setTimeout(function () { item.target.classList.add('settled'); }, 1700);
    });
  }, { threshold: .18, rootMargin: '0px 0px -6% 0px' });

  function watch(el, kind, n) {
    if (!el || el.classList.contains(kind)) return;
    // Anything already on screen, or above it, stays as it is.
    if (el.getBoundingClientRect().top < innerHeight * .9) { el.classList.add(kind, 'm-on'); return; }
    el.classList.add(kind); if (n) el.style.setProperty('--i', n);
    seen.observe(el);
  }

  all('main section h2').forEach(function (el) { watch(el, 'm-head'); });
  all('.how li,.chk>div,.steps li').forEach(function (el, n) { watch(el, 'm-up', n % 4); });
  all('dl.ans').forEach(function (list) { list.classList.add('m-ans'); all('div', list).forEach(function (el, n) { watch(el, 'm-up', n); }); });
  all('.faq details').forEach(function (el, n) { watch(el, 'm-up', n % 5); });
  all('.app').forEach(function (el) { el.classList.add('m-turf'); seen.observe(el); });
  var phones = all('.phones figure');
  phones.forEach(function (el, n) { el.style.setProperty('--tilt', (n - (phones.length - 1) / 2) * 4 + 'deg'); watch(el, 'm-phone', n); el.style.setProperty('--i', n); });

  /* The fixtures arrive after the page does */
  var list = d.getElementById('list');
  function fixtures() {
    all('.g', list).forEach(function (row, n) {
      all('.pips i', row).forEach(function (pip, p) { pip.style.setProperty('--p', p); });
      row.style.setProperty('--i', Math.min(n, 5)); row.classList.add('m-up'); seen.observe(row);
    });
  }
  if (list) { new MutationObserver(fixtures).observe(list, { childList: true }); fixtures(); }

  /* Group chat, one message at a time */
  var ph = d.querySelector('.ph');
  if (ph) seen.observe(ph);
  function chat(box) {
    var wait = 150;
    all('.b', box).forEach(function (b, n) {
      var types = !b.classList.contains('me') && !b.classList.contains('off') && !b.classList.contains('push');
      if (b.classList.contains('push')) wait += 650;
      setTimeout(function () { b.classList.add('on'); if (types) b.classList.add('typing'); }, wait);
      if (types) { wait += 420; setTimeout(function () { b.classList.remove('typing'); }, wait); wait += 260; } else wait += 520;
    });
  }

  /* Scroll: the photo drifts, the phones sway, the ball rolls */
  var photo = d.querySelector('.hero picture'), last = d.querySelector('.last'), ball = d.querySelector('.last .roll'), queued = false;
  function move() {
    queued = false;
    var h = innerHeight, w = innerWidth;
    if (photo && scrollY < h * 1.2) photo.style.setProperty('--drift', Math.round(scrollY * .22) + 'px');
    if (phones.length && w > 800) phones.forEach(function (el, n) {
      if (!el.classList.contains('settled')) return;
      var r = el.parentNode.getBoundingClientRect(); if (r.bottom < 0 || r.top > h) return;
      el.style.setProperty('--sway', ((r.top + r.height / 2 - h / 2) / h * (n % 2 ? -46 : 34)).toFixed(1) + 'px');
    });
    if (ball) {
      var box = last.getBoundingClientRect(), size = ball.offsetWidth;
      if (box.top < h && box.bottom > 0) {
        // From the moment its patch of ground appears until the bottom of the page.
        var after = root.scrollHeight - (scrollY + box.bottom), p = Math.max(0, Math.min(1, (h - (box.bottom - size * .7)) / Math.max(size * .7 + after, 1)));
        var ease = 1 - Math.pow(1 - p, 1.5);
        var from = -size * 1.1, to = w - size * (w > 800 ? 1.45 : 1.15), x = from + (to - from) * ease;
        ball.style.setProperty('--x', x.toFixed(1) + 'px');
        ball.style.setProperty('--r', ((x - to) / (Math.PI * size) * 360).toFixed(1) + 'deg');
      }
    }
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(move); } }
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); move();
})();
