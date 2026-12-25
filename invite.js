/* PitchUP invites. Add to download.html, just before </body>:
     <script src="invite.js" defer></script>
   Without "?i=1" in the address the page is left exactly as it was. */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  if (q.get('i') !== '1') return;
  var d = document;
  var hero = d.getElementById('hero');
  if (!hero) return;

  var IOS = 'https://apps.apple.com/ie/app/pitchup-local-football/id6834001144';
  var AND = 'https://expo.dev/accounts/vaniusa4455s-team/projects/pitchup/builds/f57e297e-c914-499d-bf60-692f0acf0e57';

  // Anyone can edit a link, so everything from it is length-limited and only ever set as text.
  function text(key, max) { return (q.get(key) || '').replace(/\s+/g, ' ').trim().slice(0, max); }
  function number(key) { var n = parseInt(q.get(key), 10); return n >= 0 && n <= 30 ? n : null; }

  var from = text('f', 20), title = text('t', 50), venue = text('v', 60);
  var kick = parseInt(q.get('k'), 10) * 1000 || 0;
  var taken = number('n'), capacity = number('c');
  var code = text('x', 12).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  var id = text('g', 80);
  var game = !!(title && kick);
  var over = game && Date.now() > kick + 75 * 60000;
  var left = game && capacity !== null && taken !== null ? Math.max(capacity - taken, 0) : null;

  function el(tag, cls, content) {
    var node = d.createElement(tag);
    if (cls) node.className = cls;
    if (content) node.textContent = content;
    return node;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function when(options) {
    return new Intl.DateTimeFormat('en-IE', Object.assign({ timeZone: 'Europe/Dublin' }, options)).format(new Date(kick));
  }

  var css = el('style');
  css.textContent =
    '#stk{display:none!important}' +
    '#invite{position:relative;overflow:hidden;padding:104px 20px 56px;text-align:center}' +
    '#invite .iv-in{max-width:440px;margin:0 auto;position:relative}' +
    '#invite .iv-who{display:inline-flex;align-items:center;gap:10px;background:rgba(255,255,255,.08);border:1px solid var(--line);border-radius:999px;padding:6px 16px 6px 6px;font-weight:700}' +
    '#invite .iv-av{width:34px;height:34px;border-radius:50%;background:var(--y);color:var(--n);display:flex;align-items:center;justify-content:center;font-weight:900}' +
    '#invite h1{font-size:clamp(40px,12vw,60px);line-height:1;font-weight:900;letter-spacing:-.03em;margin:18px 0 0}' +
    '#invite h1 span{display:block;color:var(--y)}' +
    '#invite .iv-ticket{margin:24px 0 0;border-radius:24px;overflow:hidden;background:#fff;color:var(--n);text-align:left;box-shadow:0 30px 60px rgba(0,0,0,.45);transform:rotate(-1.2deg);animation:tk .7s cubic-bezier(.2,.8,.2,1) both}' +
    '@keyframes tk{from{opacity:0;transform:translateY(40px) rotate(-5deg)}}' +
    '#invite .iv-top2{padding:20px 20px 16px}' +
    '#invite .iv-day{font-weight:700;color:#5d6a85}' +
    '#invite .iv-time{font-size:52px;line-height:1.05;font-weight:900;letter-spacing:-.03em}' +
    '#invite .iv-name{font-size:20px;font-weight:900;margin-top:6px}' +
    '#invite .iv-venue{color:#5d6a85}' +
    '#invite .iv-pitch{position:relative;background:#2f6b4f;padding:18px 16px;border-top:2px dashed #dde3ee}' +
    '#invite .iv-pitch:before{content:"";position:absolute;left:50%;top:10px;bottom:10px;width:2px;background:rgba(255,255,255,.3)}' +
    '#invite .iv-pitch:after{content:"";position:absolute;left:50%;top:50%;width:70px;height:70px;margin:-36px 0 0 -36px;border:2px solid rgba(255,255,255,.3);border-radius:50%}' +
    '#invite .iv-spots{position:relative;z-index:1;display:grid;grid-template-columns:repeat(6,1fr);gap:12px;justify-items:center}' +
    '#invite .iv-s{width:34px;height:34px;border-radius:50%;border:2px dashed rgba(255,255,255,.85);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900}' +
    '#invite .iv-s.iv-on{background:var(--y);border:2px solid #fff}' +
    '#invite .iv-s.iv-you{background:#fff;border:3px solid var(--y);color:var(--n);font-size:11px;animation:you 1.6s ease-in-out infinite}' +
    '@keyframes you{50%{transform:scale(1.18)}}' +
    '#invite .iv-count{background:var(--y);padding:12px 20px;font-weight:900;text-align:center}' +
    '#invite .iv-code{margin-top:22px;border:2px dashed var(--y);border-radius:16px;padding:14px;color:var(--md)}' +
    '#invite .iv-code b{display:block;color:var(--y);font-size:34px;letter-spacing:.14em;user-select:all}' +
    '#invite .iv-btns{display:grid;gap:10px;margin-top:28px}' +
    '#invite .iv-btn{display:block;border-radius:16px;padding:16px;font-weight:900;font-size:17px;background:var(--y);color:var(--n)}' +
    '#invite .iv-btn.iv-alt{background:transparent;color:var(--w);border:1px solid var(--line)}' +
    '#invite .iv-after{color:var(--md);margin-top:14px;font-size:15px}' +
    '@media(prefers-reduced-motion:reduce){#invite *{animation:none!important}}';
  d.head.appendChild(css);

  var section = el('section'); section.id = 'invite';
  var box = el('div', 'iv-in');

  var who = el('div', 'iv-who');
  add(who, el('span', 'iv-av', (from || 'P').charAt(0).toUpperCase()), el('span', '', from ? from + ' invited you' : 'You’ve been invited'));

  var h1 = el('h1', '', over ? 'That one’s played.' : left === 0 ? 'It’s a full house.' : game ? 'Your spot’s' : 'Come play');
  add(h1, el('span', '', over || left === 0 ? 'Get the next.' : game ? 'waiting.' : 'with us.'));
  add(box, who, h1);

  if (game && !over) {
    var ticket = el('div', 'iv-ticket');
    var top = el('div', 'iv-top2');
    add(top, el('div', 'iv-day', when({ weekday: 'long', day: 'numeric', month: 'long' })),
      el('div', 'iv-time', when({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })),
      el('div', 'iv-name', title), venue ? el('div', 'iv-venue', venue) : null);
    add(ticket, top);
    if (left !== null && capacity > 0) {
      var pitch = el('div', 'iv-pitch'), spots = el('div', 'iv-spots');
      for (var i = 0; i < capacity; i++) {
        var yours = i === taken;
        add(spots, el('div', 'iv-s' + (i < taken ? ' iv-on' : yours ? ' iv-you' : ''), i < taken ? '' : yours ? 'YOU' : '+'));
      }
      add(ticket, add(pitch, spots),
        el('div', 'iv-count', left === 0 ? 'Every spot is taken' : left === 1 ? 'Last spot. It’s yours if you’re quick.' : left + ' spots left when this was sent'));
    }
    add(box, ticket);
  }

  var btns = el('div', 'iv-btns');
  var ua = navigator.userAgent || '';
  var android = /android/i.test(ua);
  var apple = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function button(href, label, platform, alt) {
    var a = el('a', 'iv-btn' + (alt ? ' iv-alt' : ''), label);
    a.href = href;
    a.addEventListener('click', function () {
      if (typeof window.gtag === 'function') window.gtag('event', 'invite_' + platform + '_click', { transport_type: 'beacon' });
    });
    add(btns, a);
  }
  // Booking on the website comes first: it works on any phone and needs nothing installed.
  var canBook = !!id && !over && left !== 0;
  if (canBook) button('book.html?g=' + encodeURIComponent(id) + (code ? '&x=' + code : ''), 'Book here, no app needed', 'web');
  if (!android) button(IOS, left === 0 || over || !game ? 'Get PitchUP on iPhone' : 'Claim your spot on iPhone', 'ios', canBook);
  if (!apple) button(AND, 'Download for Android', 'android', canBook || !android);
  add(box, btns, el('p', 'iv-after', canBook ? 'Come on your own, no team needed. Book on this page, or get the app for chat alerts and friends.'
    : 'Free to download. Come on your own, no team needed.' + (game && !over ? ' Then open the game and book.' : '')));

  if (code && !over && !canBook) {
    var pass = el('div', 'iv-code');
    add(pass, el('span', '', 'Invite only. In the app, tap “Got an invite code?”'), el('b', '', code));
    box.insertBefore(pass, btns);
  }

  add(section, box);
  hero.parentNode.insertBefore(section, hero);
  hero.style.display = 'none';
  Array.prototype.forEach.call(d.querySelectorAll('a[href="#download"]'), function (a) { a.setAttribute('href', '#invite'); });
  if (from) d.title = from + ' invited you to PitchUP';
  if (typeof window.gtag === 'function') window.gtag('event', 'invite_open', { has_game: game });
})();
