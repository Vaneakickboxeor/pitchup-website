/* My games and Account on the website, for someone signed in. Same screens, words and data as the app.
   Everything from the server is added as text, never as HTML. book.html passes in what it already has. */
window.pitchupMyGames = function (P) {
  'use strict';
  var h = P.h, sb = P.sb, user = P.user, app = P.app, me = user.id, d = document;
  var PLAY = 3600000, DAY = 86400000;
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var AWARDS = [
    { id: 'mvp', label: 'MVP', icon: 'star', ask: 'Who was the best on the pitch?', many: false },
    { id: 'top_scorer', label: 'Finisher', icon: 'football', ask: 'Who couldn’t stop scoring?', many: true },
    { id: 'playmaker', label: 'Playmaker', icon: 'git-network', ask: 'Who made it all happen?', many: true },
    { id: 'defender', label: 'Defender', icon: 'shield', ask: 'Who was hardest to get past?', many: true }];
  var S = { screen: 'games', tab: 'upcoming', loaded: false, error: false, details: {}, mvp: null };

  /* ---------- Small parts ---------- */
  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg', svg = d.createElementNS(ns, 'svg'), use = d.createElementNS(ns, 'use');
    svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', 'assets/icons.svg?v=2#' + name); svg.appendChild(use);
    return svg;
  }
  function initials(name) { return String(name || 'P').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase() || 'P'; }
  function face(name, url, size) {
    var letters = h('span', { class: 'av', 'aria-hidden': 'true', style: 'width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * .36) + 'px', text: size < 40 ? initials(name).charAt(0) : initials(name) });
    // Only photos uploaded to PitchUP are loaded.
    if (String(url || '').indexOf(P.avatars) !== 0) return letters;
    var img = h('img', { class: 'av', alt: '', src: url, width: size, height: size, style: 'width:' + size + 'px;height:' + size + 'px' });
    img.addEventListener('error', function () { img.replaceWith(letters); });
    return img;
  }
  function track(n) { P.track(n); }
  function first(name) { return P.firstName(name) || 'Player'; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }
  function names(list) { return list.length <= 1 ? list[0] || '' : list.length === 2 ? list[0] + ' and ' + list[1] : list[0] + ', ' + list[1] + ' and ' + (list.length - 2) + ' more'; }
  function dayKey(ms) { return P.dublin(ms, { year: 'numeric', month: '2-digit', day: '2-digit' }); }
  function until(at) {
    var now = Date.now();
    if (at <= now) return 'On now';
    if (dayKey(at) === dayKey(now)) return 'Today';
    if (dayKey(at) === dayKey(now + DAY)) return 'Tomorrow';
    for (var n = 2; n < 60; n++) if (dayKey(at) === dayKey(now + n * DAY)) return 'In ' + n + ' days';
    return P.dublin(at, { day: 'numeric', month: 'long' });
  }
  function shortDay(at) { return P.dublin(at, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''); }
  function track_(percent) { return h('div', { class: 'trk' }, h('i', { style: 'width:' + Math.min(100, percent) + '%' })); }
  function count(value) {
    var node = h('span', { class: 'num', text: value === null ? '–' : String(value) });
    if (value > 0 && !still) {
      var begin = performance.now();
      node.textContent = '0';
      (function step(now) { var t = Math.min(1, Math.max(0, now - begin) / 600); node.textContent = Math.round(value * (1 - Math.pow(1 - t, 3))); if (t < 1) requestAnimationFrame(step); })(begin);
      setTimeout(function () { node.textContent = value; }, 700); // a hidden tab does not draw frames
    }
    return node;
  }
  function toast(text) {
    d.querySelectorAll('.mgtoast').forEach(function (n) { n.remove(); });
    var node = h('div', { class: 'mgtoast', role: 'status', text: text });
    (d.querySelector('dialog[open]') || d.body).appendChild(node);
    setTimeout(function () { node.remove(); }, 2600);
  }
  function sheet(title, sub) {
    var body = h('div', { class: 'bd' }), foot = h('footer', { hidden: true });
    var line = h('p', { text: sub || '', hidden: !sub });
    var box = h('dialog', { class: 'mgs', 'aria-label': title },
      h('header', {}, h('div', {}, h('h2', { text: title }), line), h('button', { class: 'x press', type: 'button', 'aria-label': 'Close', onclick: function () { shut(); } }, icon('close'))), body, foot);
    var api = { box: box, body: body, foot: foot, title: box.querySelector('h2'), sub: line, ask: null, onclose: null, close: function () { box.close(); } };
    function shut() { if (api.ask && !api.ask()) return; box.close(); }
    box.addEventListener('click', function (e) { if (e.target === box) shut(); });
    box.addEventListener('cancel', function (e) { if (api.ask && !api.ask()) e.preventDefault(); });
    box.addEventListener('close', function () { box.remove(); d.documentElement.style.overflow = d.querySelector('dialog[open]') ? 'hidden' : ''; if (api.onclose) api.onclose(); });
    d.body.appendChild(box); box.showModal(); d.documentElement.style.overflow = 'hidden';
    return api;
  }
  function fill(node) { node.textContent = ''; for (var i = 1; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c) node.appendChild(c); }); }
  function waiting() { return h('div', { class: 'sk', style: 'height:180px' }); }

  /* ---------- Data: the same reads the app makes ---------- */
  async function load(ready) {
    var got = await Promise.all([
      sb.from('bookings').select('game_id').eq('user_id', me),
      sb.from('pitchup_social_players').select('display_name,position,playing_level,city,bio,instagram,avatar_url').eq('id', me).maybeSingle(),
      sb.from('games').select('*').eq('status', 'upcoming'),
      sb.rpc('pitchup_booking_overview'),
      sb.from('pitchup_social_friends').select('requester,recipient').eq('status', 'accepted'),
      sb.from('pitchup_game_awards').select('award').eq('player_id', me),
      sb.rpc('pitchup_player_games_played', { p_player_id: me }),
    ]);
    if (got[0].error) throw got[0].error;
    var ids = got[0].data.map(function (r) { return r.game_id; });
    var mine = ids.length ? await sb.from('games').select('*').in('id', ids) : { data: [] };
    if (mine.error) throw mine.error;
    var now = Date.now();
    S.taken = {}; (got[3].data || []).forEach(function (r) { S.taken[r.game_id] = Number(r.taken); });
    var all = (mine.data || []).map(function (g) { return { game: g, at: P.kickoffOf(g) }; });
    function over(m) { return m.game.status === 'finished' || m.at + (m.game.status === 'cancelled' ? 0 : PLAY) < now; }
    S.live = all.filter(function (m) { return !over(m) && m.game.status !== 'cancelled'; }).sort(function (a, b) { return a.at - b.at; });
    S.off = all.filter(function (m) { return !over(m) && m.game.status === 'cancelled'; }).sort(function (a, b) { return a.at - b.at; });
    S.played = all.filter(function (m) { return over(m) && m.game.status !== 'cancelled'; }).sort(function (a, b) { return b.at - a.at; });
    S.open = (got[2].data || []).filter(function (g) { var at = P.kickoffOf(g); return ids.indexOf(g.id) < 0 && at > now && at < now + 7 * DAY && (S.taken[g.id] || 0) < g.capacity; }).length;
    var row = got[1].data || {}, meta = user.user_metadata || {};
    S.me = { avatar: row.avatar_url || '' };
    ['display_name', 'position', 'playing_level', 'city', 'bio', 'instagram'].forEach(function (k) { S.me[k] = String(row[k] || meta[k] || ''); });
    S.friends = got[4].error ? null : (got[4].data || []).map(function (r) { return r.requester === me ? r.recipient : r.requester; });
    S.awards = got[5].error ? null : {};
    if (S.awards) got[5].data.forEach(function (r) { S.awards[r.award] = (S.awards[r.award] || 0) + 1; });
    S.count = got[6].error ? null : Number(got[6].data || 0);
    S.loaded = true;
    if (ready) ready();
    // Who is on each game, once the page is up.
    var want = S.live.slice(0, 1).concat(S.played.slice(0, 8)).map(function (m) { return m.game.id; });
    return Promise.all(want.map(async function (id) { var r = await sb.rpc('pitchup_game_details', { p_game_id: id }); if (!r.error && r.data) S.details[id] = r.data; }));
  }
  function roster(id) { return (S.details[id] && S.details[id].roster) || []; }
  function friendsOn(id) { return roster(id).filter(function (p) { return (S.friends || []).indexOf(p.user_id) >= 0; }).map(function (p) { return first(p.display_name); }); }

  /* ---------- My games: upcoming ---------- */
  function nextCard(m) {
    var g = m.game, list = roster(g.id), taken = list.length || S.taken[g.id] || 0, mates = friendsOn(g.id);
    var isMate = function (p) { return (S.friends || []).indexOf(p.user_id) >= 0; };
    var faces = list.filter(isMate).concat(list.filter(function (p) { return p.is_you; }), list.filter(function (p) { return !p.is_you && !isMate(p); })).slice(0, 4);
    var cover = h('a', { class: 'cov', href: P.gameLink(g), 'aria-label': 'Open ' + g.title }, h('b', { text: until(m.at) }), h('em', {}, icon('checkmark'), 'You’re in'));
    if (/^https:\/\/[\w./%-]+$/.test(g.cover_image_url || '')) cover.style.backgroundImage = 'url("' + g.cover_image_url + '")';
    return h('div', { class: 'nx' }, cover, h('div', { class: 'in' },
      h('a', { href: P.gameLink(g) }, h('div', { class: 'when', text: shortDay(m.at) + ', ' + P.timeText(m.at) }), h('h3', { text: g.title }), h('div', { class: 'meta', text: g.venue + ', ' + g.format })),
      faces.length ? h('button', { class: 'go press', type: 'button', 'aria-label': 'See who’s going', onclick: function () { team(m); } },
        h('span', { class: 'fc', style: 'flex:none' }, faces.map(function (p) { return face(p.display_name, p.avatar_url, 34); }), taken > faces.length ? h('span', { class: 'av more', style: 'width:34px;height:34px;font-size:13px', text: '+' + (taken - faces.length) }) : null),
        h('span', { text: mates.length ? names(mates) + (mates.length === 1 ? ' is in' : ' are in') : plural(taken, 'player') + ' going' }), icon('chevron-forward')) : null,
      h('div', { class: 'fill' }, track_(g.capacity ? taken / g.capacity * 100 : 0), taken + ' of ' + g.capacity),
      h('div', { class: 'acts' },
        h('a', { class: 'press', target: '_blank', rel: 'noopener', href: P.mapsLink(g), onclick: function () { track('me_directions'); } }, icon('navigate-outline'), 'Directions'),
        h('button', { class: 'press', type: 'button', onclick: function () { chat(m); } }, icon('chatbubble-outline'), 'Game chat'),
        h('button', { class: 'press hot', type: 'button', onclick: function () { invite(m); } }, icon('person-add-outline'), 'Invite a mate'))));
  }
  function row(tag, props, lead, title, sub) { return h(tag, props, lead, h('span', {}, h('b', { text: title }), sub ? h('small', { text: sub }) : null), icon('chevron-forward')); }
  function tile(at, dark) { return h('div', { class: 'dt' + (dark ? ' dk' : '') }, P.dublin(at, { weekday: 'short' }), h('b', { text: P.dublin(at, { day: 'numeric' }) })); }
  function ic(name, hot) { return h('div', { class: 'ic' + (hot ? ' hot' : '') }, icon(name)); }
  function planCard(m) {
    var g = m.game, full = S.details[g.id], host = full ? full.game.host : g.host;
    return h('div', { class: 'stack' }, h('h2', { text: 'On the day' }), h('div', { class: 'box' },
      row('a', { class: 'rw', target: '_blank', rel: 'noopener', href: P.mapsLink(g) }, ic('location-outline'), g.arrival_instructions || g.venue, [g.venue, g.venue_address].filter(Boolean).join(', ')),
      row('button', { class: 'rw', type: 'button', onclick: function () { P.calendar(g, m.at); toast('Calendar file downloaded'); } }, ic('calendar-outline'), 'Be there for ' + P.timeText(m.at - 600000), 'Kick-off ' + P.timeText(m.at) + '. Tap to add it to your calendar.'),
      host ? row('button', { class: 'rw', type: 'button', onclick: function () { team(m); } }, ic('people-outline'), first(host) + ' is hosting', 'Say hello when you arrive') : null,
      row('a', { class: 'rw', href: P.gameLink(g) }, ic('football-outline'), 'Game page', 'Price, pitch details, or cancel your place')));
  }
  function prompt(title, text) { return h('div', { class: 'tint' }, h('div', {}, h('b', { text: title }), h('p', { text: text })), h('a', { class: 'dark press', href: 'book.html', text: 'Find a game', onclick: function () { track('me_find_game'); } })); }
  function upcoming() {
    var next = S.live[0];
    return [[
      cameByCode() ? passwordPrompt() : null,
      S.off.map(function (m) { return row('a', { class: 'rw solo off', href: P.gameLink(m.game) }, icon('close-circle'), m.game.title, 'Cancelled, ' + shortDay(m.at) + ', ' + P.timeText(m.at)); }),
      next ? nextCard(next) : prompt('No game booked', S.open ? plural(S.open, 'game is', 'games are') + ' open this week.' : 'Book a spot and it will show up here.'),
    ], [
      next ? planCard(next) : null,
      S.live.length > 1 ? h('div', { class: 'stack' }, h('h2', { text: 'After that' }), S.live.slice(1).map(function (m) { return row('a', { class: 'rw solo press', href: P.gameLink(m.game) }, tile(m.at, true), m.game.title, P.timeText(m.at) + ', ' + m.game.area + ', ' + (S.taken[m.game.id] || 0) + ' of ' + m.game.capacity); })) : null,
      next && S.open ? prompt('Fancy another one?', S.open + ' more ' + (S.open === 1 ? 'game' : 'games') + ' open this week.') : null,
    ]];
  }

  /* ---------- My games: played ---------- */
  function played() {
    if (!S.played.length) return [[prompt('No games played yet', 'Your past games will show up here.')], []];
    var month = function (ms) { return P.dublin(ms, { month: 'long', year: 'numeric' }); }, now = Date.now(), groups = [];
    S.played.forEach(function (m) {
      var label = month(m.at), last = groups[groups.length - 1];
      if (P.dublin(m.at, { year: 'numeric' }) === P.dublin(now, { year: 'numeric' })) label = P.dublin(m.at, { month: 'long' });
      if (last && last.label === label) last.items.push(m); else groups.push({ label: label, items: [m] });
    });
    var mvp = S.awards ? S.awards.mvp || 0 : null;
    function stat(value, label) { return h('div', {}, count(value), h('small', { text: label })); }
    var last = S.played[0];
    return [[
      h('div', { class: 'st3' }, stat(S.played.length, S.played.length === 1 ? 'game played' : 'games played'), stat(S.played.filter(function (m) { return month(m.at) === month(now); }).length, 'this month'), stat(mvp, mvp === 1 ? 'MVP vote' : 'MVP votes')),
      now - last.at < 14 * DAY && roster(last.game.id).length > 1 ? voteCard(last) : null,
    ], groups.map(function (group) {
      return h('div', { class: 'stack' }, h('h2', { text: group.label }), h('div', { class: 'box' }, group.items.map(function (m) {
        var mates = friendsOn(m.game.id);
        return row('button', { class: 'rw', type: 'button', onclick: function () { vote(m, true); } }, tile(m.at), m.game.title, m.game.area + (mates.length ? ', with ' + names(mates) : ''));
      })));
    })];
  }
  function voteCard(m) {
    var mates = h('div', { class: 'mates' }), note = h('p', { role: 'status', text: 'One tap. It shows on their profile.' });
    var box = h('div', { class: 'vote' }, h('div', {}, h('small', { text: m.game.title + ', ' + shortDay(m.at) }), h('h3', { text: 'Who was the best on the pitch?' })), mates, note,
      h('button', { class: 'ln', type: 'button', text: 'All awards and results', onclick: function () { vote(m); } }));
    async function draw() {
      var match = await loadVotes(m);
      if (match.closed || match.error) { box.hidden = true; return; }
      var mine = match.votes.filter(function (v) { return v.created_by === me; }), pick = (mine.filter(function (v) { return v.award === 'mvp'; })[0] || {}).player_id;
      if (pick) note.textContent = 'Vote saved. Tap someone else to change it.';
      fill(mates, match.players.filter(function (p) { return !p.is_you && !match.blocked[p.user_id]; }).map(function (p) {
        return h('button', { type: 'button', 'aria-pressed': p.user_id === pick ? 'true' : 'false', 'aria-label': 'Vote ' + first(p.display_name) + ' as best player', onclick: async function () {
          if (p.user_id === pick || box.dataset.busy) return;
          if (mine.some(function (v) { return v.player_id === p.user_id && v.award !== 'mvp'; })) { note.textContent = 'You already gave them another award for this game. Change it under All awards.'; return; }
          box.dataset.busy = 1;
          mates.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); this.setAttribute('aria-pressed', 'true');
          var ok = await castVote(m.game.id, 'mvp', p.user_id, true, false);
          delete box.dataset.busy;
          if (ok) { track('me_vote'); note.textContent = 'Vote saved. Tap someone else to change it.'; pick = p.user_id; } else { note.textContent = 'Could not save your vote. Please try again.'; draw(); }
        } }, h('span', { class: 'rg' }, face(p.display_name, p.avatar_url, 50)), h('span', { text: first(p.display_name) }));
      }));
    }
    S.redrawVote = draw; draw();
    return box;
  }

  /* ---------- Voting: same rows and rules as the app ---------- */
  async function loadVotes(m) {
    var got = await Promise.all([
      sb.rpc('pitchup_game_details', { p_game_id: m.game.id }),
      sb.from('pitchup_game_awards').select('award,player_id,created_by').eq('game_id', m.game.id),
      sb.from('pitchup_social_blocks').select('blocked').eq('blocker', me)]);
    if (got[0].error || got[1].error) return { error: true };
    var players = got[0].data.roster || [], blocked = {};
    (got[2].data || []).forEach(function (r) { blocked[r.blocked] = 1; });
    return { players: players, votes: got[1].data || [], blocked: blocked, closed: !got[0].data.joined ? 'Only players who booked this game can vote.' : players.length < 2 ? 'There were no teammates to vote for in this one.' : '' };
  }
  async function castVote(gameId, award, player, replace, had) {
    function mine() { return sb.from('pitchup_game_awards').delete().eq('game_id', gameId).eq('created_by', me).eq('award', award); }
    if (had) return !(await mine().eq('player_id', player)).error;
    if (replace && (await mine()).error) return false;
    return !(await sb.from('pitchup_game_awards').insert({ game_id: gameId, award: award, player_id: player, created_by: me })).error;
  }
  function vote(m, fromList) {
    var s = sheet('Vote your teammates', m.game.title + ', ' + shortDay(m.at)), award = AWARDS[0], view = 'vote', match, busy = false, error = '';
    s.onclose = function () { if (S.redrawVote) S.redrawVote(); };
    fill(s.body, waiting());
    function leaders(id) {
      var n = {}, top = 0;
      match.votes.forEach(function (v) { if (v.award === id) { n[v.player_id] = (n[v.player_id] || 0) + 1; top = Math.max(top, n[v.player_id]); } });
      return { votes: top, players: match.players.filter(function (p) { return top && n[p.user_id] === top; }) };
    }
    function called(p) { return p.is_you ? 'You' : first(p.display_name); }
    function draw() {
      var page = h('a', { class: 'out press', style: 'display:grid;place-items:center;text-decoration:none;color:inherit', href: P.gameLink(m.game), text: 'Game page' });
      if (match.error || match.closed) {
        fill(s.body, h('div', { class: 'bx' }, h('p', { class: 'hint', text: match.closed || 'Couldn’t load the vote. Check your connection and try again.' })));
        s.title.textContent = m.game.title; s.sub.textContent = shortDay(m.at); s.foot.hidden = false; fill(s.foot, page); return;
      }
      var mine = match.votes.filter(function (v) { return v.created_by === me; }), voted = mine.some(function (v) { return v.award === 'mvp'; });
      var result = view === 'result' && (voted || fromList);
      s.title.textContent = result ? 'Player of the match' : 'Vote your teammates';
      if (result) {
        var top = leaders('mvp'), voters = {}; match.votes.forEach(function (v) { voters[v.created_by] = 1; });
        fill(s.body, h('div', { class: 'bx win' }, h('div', {}, top.players.map(function (p) { return h('figure', {}, face(p.display_name, p.avatar_url, top.players.length > 2 ? 64 : 92), called(p)); })),
          h('p', { class: 'hint', text: top.players.length ? (top.players.length > 1 ? 'Joint MVP, ' : 'MVP with ') + plural(top.votes, 'vote') + (top.players.length > 1 ? ' each' : '') : 'No MVP votes yet.' })),
          h('div', { class: 'bx ls' }, AWARDS.slice(1).map(function (a) { var l = leaders(a.id).players; return h('div', { class: 'kv' }, a.label, h('b', { class: l.length ? '' : 'none', text: l.length ? l.map(called).join(', ') : 'No votes yet' })); })),
          h('p', { class: 'hint', text: Object.keys(voters).length + ' of ' + match.players.length + ' players have voted' }));
      } else {
        fill(s.body, h('div', { class: 'vt', role: 'tablist' }, AWARDS.map(function (a) {
          var done = mine.some(function (v) { return v.award === a.id; });
          return h('button', { type: 'button', role: 'tab', 'aria-selected': a === award ? 'true' : 'false', 'aria-label': a.label + (done ? ', voted' : ''), onclick: function () { award = a; error = ''; draw(); } }, done ? icon('checkmark-circle') : null, a.label);
        })), h('h3', { style: 'font-size:22px;font-weight:900;padding:4px 2px 0', text: award.ask }),
        h('div', { class: 'gd' }, match.players.filter(function (p) { return !p.is_you && !match.blocked[p.user_id]; }).map(function (p) {
          var on = mine.some(function (v) { return v.award === award.id && v.player_id === p.user_id; });
          var other = AWARDS.filter(function (a) { return a !== award && mine.some(function (v) { return v.award === a.id && v.player_id === p.user_id; }); })[0];
          return h('button', { class: 'press', type: 'button', 'aria-pressed': on ? 'true' : 'false', disabled: !!other, onclick: async function () {
            if (busy) return; busy = true;
            var ok = await castVote(m.game.id, award.id, p.user_id, !award.many, on);
            error = ok ? '' : 'Your vote didn’t save. Please try again.'; if (ok && !on) track('me_vote');
            match = await loadVotes(m); busy = false; draw();
          } }, face(p.display_name, p.avatar_url, 60), first(p.display_name), other ? h('small', { text: other.label }) : null, on ? h('span', { class: 'tk' }, icon('checkmark')) : null);
        })), h('p', { class: 'hint' + (error ? ' bad' : ''), role: 'status', text: error || (voted ? 'Saved. The other three are optional.' : 'One tap saves it. You can change it later.') }));
      }
      s.foot.hidden = false;
      // Nobody sees who is ahead before having their own say.
      fill(s.foot, page, voted ? h('button', { class: 'yel press', type: 'button', text: result ? 'Change my vote' : 'See who’s ahead', onclick: function () { view = result ? 'vote' : 'result'; draw(); } }) : null);
    }
    loadVotes(m).then(function (r) { match = r; if (fromList && !r.error && !r.closed && r.votes.some(function (v) { return v.created_by === me && v.award === 'mvp'; })) view = 'result'; draw(); });
  }

  /* ---------- Who's going, and a player's card ---------- */
  function team(m) {
    var list = roster(m.game.id), s = sheet('Who’s going', list.length + ' of ' + m.game.capacity + ', ' + m.game.title);
    fill(s.body, h('div', { class: 'bx ls' }, list.map(function (p) {
      return h('button', { class: 'pl', type: 'button', onclick: function () { player(p.user_id); } }, face(p.display_name, p.avatar_url, 44),
        h('span', {}, h('b', {}, p.display_name, p.is_host ? h('span', { class: 'tag', text: 'Host' }) : null), h('small', { text: p.is_you ? 'You' : (S.friends || []).indexOf(p.user_id) >= 0 ? 'Friend' : 'See player card' })), icon('chevron-forward'));
    })), m.game.capacity > list.length ? h('button', { class: 'yel press', type: 'button', text: plural(m.game.capacity - list.length, 'spot') + ' left. Invite a mate', onclick: function () { invite(m); } }) : null);
  }
  async function player(id) {
    var s = sheet(id === me ? 'How players see you' : 'Player');
    fill(s.body, waiting());
    var got = await Promise.all([
      sb.from('pitchup_social_players').select('display_name,position,playing_level,city,bio,instagram,avatar_url').eq('id', id).maybeSingle(),
      sb.rpc('pitchup_player_games_played', { p_player_id: id }),
      sb.from('pitchup_game_awards').select('award').eq('player_id', id)]);
    var p = got[0].data;
    if (!p) return fill(s.body, h('div', { class: 'bx' }, h('p', { class: 'hint', text: 'This player hasn’t set up a profile yet.' })));
    var n = {}, handle = String(p.instagram || '').replace(/[^A-Za-z0-9._]/g, ''); (got[2].data || []).forEach(function (r) { n[r.award] = (n[r.award] || 0) + 1; });
    fill(s.body, stage(p, face(p.display_name, p.avatar_url, 104)), h('div', { class: 'bx ls' }, h('div', { class: 'kv' }, 'Games played', h('b', { text: got[1].error ? '–' : String(got[1].data || 0) })),
      handle ? h('div', { class: 'kv' }, 'Instagram', h('b', {}, h('a', { target: '_blank', rel: 'noopener nofollow', href: 'https://instagram.com/' + handle, text: '@' + handle }))) : null), h('div', { class: 'bx', style: 'padding-block:2px' }, awards(n)));
  }
  function stage(p, photo, hint) {
    return h('div', { class: 'stage' }, photo, hint, h('strong', { text: p.display_name.trim() || 'Your name' }),
      h('div', { class: 'tags' }, h('span', { text: p.position || 'Any position' }), p.playing_level ? h('span', { text: p.playing_level }) : null, p.city ? h('span', { text: p.city }) : null), p.bio ? h('p', { text: p.bio }) : null);
  }
  function awards(n) { return h('div', { class: 'awds' }, AWARDS.map(function (a) { var v = n ? n[a.id] || 0 : null; return h('div', { class: v ? 'on' : '' }, h('i', {}, icon(a.icon)), h('b', { text: v === null ? '–' : String(v) }), a.label); })); }

  /* ---------- Game chat ---------- */
  function chat(m) {
    track('me_chat');
    var s = sheet('Game chat', m.game.title), list = h('div', { class: 'cht' }), seen = null, who = {}, id = m.game.id;
    roster(id).forEach(function (p) { who[p.user_id] = p.display_name; });
    fill(s.body, list); s.foot.hidden = false;
    var input = h('input', { 'aria-label': 'Message the game', placeholder: 'Message the game', maxlength: 500, autocomplete: 'off' }), send = h('button', { class: 'yel press', type: 'submit', text: 'Send' });
    fill(s.foot, h('form', { onsubmit: async function (e) {
      e.preventDefault(); var text = input.value.trim(); if (!text) return;
      send.disabled = true; var r = await sb.from('game_messages').insert({ game_id: id, sender_id: me, message: text }); send.disabled = false;
      if (r.error) return toast('Message not sent. Try again.');
      input.value = ''; pull(true);
    } }, input, send));
    async function pull(jump) {
      var r = await sb.from('game_messages').select('id,sender_id,message,created_at').eq('game_id', id).order('created_at', { ascending: false }).limit(100);
      if (r.error) { if (seen === null) fill(list, h('p', { class: 'hint', text: 'The chat didn’t load. It will try again in a moment.' })); return; }
      var rows = r.data.slice().reverse(), key = rows.length + ':' + (rows.length ? rows[rows.length - 1].id : '');
      if (key === seen) return;
      var follow = jump || seen === null || s.body.scrollHeight - s.body.scrollTop - s.body.clientHeight < 80; seen = key;
      fill(list, rows.length ? rows.map(function (x) { var mine = x.sender_id === me; return h('div', { class: 'bubble' + (mine ? ' me' : '') }, h('b', { text: (mine ? 'You' : who[x.sender_id] || 'PitchUP') + ', ' + P.timeText(x.created_at) }), x.message); }) : h('p', { class: 'hint', text: 'Quiet so far. Say hello.' }));
      if (follow) s.body.scrollTop = s.body.scrollHeight;
    }
    pull(); var timer = setInterval(function () { if (!d.hidden) pull(); }, 4000);
    s.onclose = function () { clearInterval(timer); };
  }

  /* ---------- Invites: same link and words as the app ---------- */
  function inviteText(m) {
    var q = [['i', 1], ['f', first(S.me.display_name).slice(0, 20)]], text = 'Nobody free for football? Play anyway. I’m on PitchUP: join a game on your own, no team needed.';
    if (m) {
      var g = m.game, taken = roster(g.id).length || S.taken[g.id] || 0, left = Math.max(g.capacity - taken, 0);
      q.push(['t', g.title], ['k', Math.round(m.at / 1000)], ['v', g.venue], ['n', taken], ['c', g.capacity], ['g', g.id]);
      var what = [g.title, P.dublin(m.at, { weekday: 'long', day: 'numeric', month: 'short' }) + ' at ' + P.timeText(m.at), g.venue].join(', ');
      text = left ? 'I’m in: ' + what + '. ' + plural(left, 'spot') + ' left and one has your name on it. No team needed.' : 'Full house: ' + what + '. Get in early for the next one.';
    }
    return { text: text, url: 'https://pitchup.life/download.html?' + q.map(function (p) { return p[0] + '=' + encodeURIComponent(p[1]).replace(/%20/g, '+'); }).join('&') };
  }
  async function invite(m) {
    track('me_invite');
    var msg = inviteText(m), whole = msg.text + '\n' + msg.url;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: whole }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    var s = sheet('Invite a mate', m ? m.game.title : ''), box = h('textarea', { readonly: true, 'aria-label': 'Invite message', style: 'min-height:170px' }); box.value = whole;
    fill(s.body, h('div', { class: 'bx' }, box)); s.foot.hidden = false;
    fill(s.foot, h('a', { class: 'out press', style: 'display:grid;place-items:center;text-decoration:none;color:inherit', target: '_blank', rel: 'noopener', href: 'https://wa.me/?text=' + encodeURIComponent(whole), text: 'WhatsApp' }),
      h('button', { class: 'yel press', type: 'button', text: 'Copy message', onclick: async function () { try { await navigator.clipboard.writeText(whole); } catch (e) { box.select(); d.execCommand('copy'); } toast('Copied. Paste it to your mate.'); } }));
  }

  /* ---------- Account ---------- */
  function account() {
    var p = S.me, line = [p.position, p.playing_level, p.city].filter(Boolean).join(', ');
    var steps = [[p.display_name, 'your name'], [p.avatar, 'a photo'], [p.position, 'your position'], [p.playing_level, 'your level'], [p.city, 'your city']];
    var done = steps.filter(function (s) { return s[0]; }).length, missing = steps.filter(function (s) { return !s[0]; })[0];
    var won = S.awards ? AWARDS.reduce(function (n, a) { return n + (S.awards[a.id] || 0); }, 0) : null;
    function link(name, title, sub, go, hot) { return row(typeof go === 'string' ? 'a' : 'button', typeof go === 'string' ? { class: 'rw', href: go, target: /^http/.test(go) ? '_blank' : null, rel: 'noopener' } : { class: 'rw', type: 'button', onclick: go }, ic(name, hot), title, sub); }
    var banner = h('div', { class: 'bn' }, h('div', { class: 'wrap' }, bar(), h('div', { class: 'who' }, photo(82), h('div', { style: 'min-width:0' }, h('h1', { text: p.display_name || 'Add your name' }), h('p', { text: line || 'Position, level and city not set' }))),
      p.bio ? h('p', { text: p.bio }) : null,
      h('div', { class: 'two' }, h('button', { class: 'hot press', type: 'button', onclick: edit }, icon('create-outline'), 'Edit profile'), h('button', { class: 'press', type: 'button', onclick: function () { player(me); } }, icon('eye-outline'), 'How players see you'))));
    return [banner, [
      h('div', { class: 'st4' }, h('button', { type: 'button', onclick: function () { go('played'); } }, count(S.count), h('small', { text: 'Games played' })), h('div', {}, count(S.friends ? S.friends.length : null), h('small', { text: 'Friends' })), h('div', {}, count(won), h('small', { text: 'Votes won' }))),
      missing ? h('button', { class: 'tint press', type: 'button', onclick: edit }, h('div', { class: 'bar2' }, h('b', { text: 'Add ' + missing[1] }), h('span', { text: done + ' of ' + steps.length })), h('div', { style: 'display:flex' }, track_(done / steps.length * 100)), h('p', { text: missing[1] === 'a photo' ? 'Players join games where they recognise faces.' : 'A full profile helps other players know who they’re playing with.' })) : null,
      h('div', { class: 'stack' }, h('h2', { text: 'Voted by teammates' }), h('div', { class: 'box' }, awards(S.awards), won === 0 ? h('p', { class: 'nt', text: 'After a game, teammates can vote for you here.' }) : null)),
    ], [
      h('div', { class: 'box' }, link('person-add-outline', 'Invite a mate', 'Send them PitchUP', function () { invite(null); }, true)),
      h('div', { class: 'stack' }, h('h2', { text: 'Settings' }), h('div', { class: 'box' },
        link('notifications-outline', 'Notifications', 'Choose what the app sends you', notifications),
        link('lock-closed-outline', 'Password', 'Set one or change it', password),
        link('megaphone-outline', 'Want to host games?', 'Message us on Instagram', P.ask),
        link('help-buoy-outline', 'Help and support', 'Payments, bookings, anything else', 'mailto:support@pitchup.life'),
        link('document-text-outline', 'Privacy policy', '', 'privacy.html'))),
      h('div', { class: 'box' }, link('log-out-outline', 'Sign out', user.email, P.signOut)),
    ]];
  }
  function photo(size, after) {
    var box = h('label', { class: 'ph', title: 'Change photo' }, face(S.me.display_name || 'PitchUP player', S.me.avatar, size), h('u', {}, icon('camera')));
    var file = h('input', { type: 'file', accept: 'image/*', 'aria-label': 'Change your photo. Anyone with its link can see it.' });
    file.addEventListener('change', async function () {
      var chosen = file.files[0]; if (!chosen) return;
      if (!S.me.display_name) return toast('Add your name first, then your photo.');
      box.classList.add('busy'); file.disabled = true;
      var path = me + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 9) + '.jpg', up = false;
      try {
        var blob = await square(chosen), store = sb.storage.from('pitchup-avatars');
        var r = await store.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false }); if (r.error) throw r.error; up = true;
        var url = store.getPublicUrl(path).data.publicUrl;
        var saved = await sb.from('pitchup_social_players').upsert({ id: me, display_name: S.me.display_name, avatar_url: url }, { onConflict: 'id' }); if (saved.error) throw saved.error;
        S.me.avatar = url; track('me_photo'); toast('Photo saved'); draw(); if (after) after();
      } catch (e) {
        if (up) sb.storage.from('pitchup-avatars').remove([path]);
        box.classList.remove('busy'); file.disabled = false; file.value = ''; toast(e && e.photo ? e.photo : 'Could not save that photo. Try another one.');
      }
    });
    box.appendChild(file); return box;
  }
  // Crops to a square and redraws it, which also drops the location phones hide inside photos.
  function square(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), src = URL.createObjectURL(file);
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight), out = Math.min(800, side), c = d.createElement('canvas'); c.width = c.height = out;
        c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out); URL.revokeObjectURL(src);
        c.toBlob(function (b) { if (b) ok(b); else no(); }, 'image/jpeg', .85);
      };
      img.onerror = function () { URL.revokeObjectURL(src); no({ photo: 'That file isn’t a photo we can open. Try a JPG or PNG.' }); };
      img.src = src;
    });
  }
  function edit() {
    var keys = ['display_name', 'position', 'playing_level', 'city', 'bio', 'instagram'], v = {}, before, s = sheet('Edit profile'), sure = false; keys.forEach(function (k) { v[k] = S.me[k]; }); before = JSON.stringify(v);
    var LEVELS = [['Beginner', 'New to it, or back after years.'], ['Intermediate', 'You play now and then and can hold your own.'], ['Advanced', 'You play most weeks.'], ['Pro', 'Club standard or higher.']];
    var card = h('div'), save = h('button', { class: 'yel press', type: 'button', onclick: store });
    function field(key, label, extra) {
      var input = h(key === 'bio' ? 'textarea' : 'input', Object.assign({ id: 'pf-' + key }, extra)); input.value = v[key];
      input.addEventListener('input', function () { v[key] = input.value; preview(); });
      return [h('label', { for: 'pf-' + key, text: label }), input];
    }
    function preview() {
      fill(card, stage(v, photo(104, preview), h('p', { class: 'hint', text: 'Tap to change photo. It saves straight away.' })));
      var changed = JSON.stringify(v) !== before; save.disabled = !changed || !v.display_name.trim(); save.textContent = !v.display_name.trim() ? 'Add your name to save' : changed ? 'Save changes' : 'No changes yet'; sure = false;
    }
    var pitch = h('div', { class: 'field', role: 'radiogroup', 'aria-label': 'Position' }), any = h('button', { class: 'any1 press', type: 'button', role: 'radio', text: 'I’ll play anywhere', onclick: function () { v.position = 'Anywhere'; spots(); } });
    function spots() {
      fill(pitch, ['Forward', 'Midfielder', 'Defender', 'Goalkeeper'].map(function (x) { return h('button', { class: 'press', type: 'button', role: 'radio', 'aria-checked': v.position === x ? 'true' : 'false', text: x, onclick: function () { v.position = x; spots(); } }); }));
      pitch.classList.toggle('any', v.position === 'Anywhere'); any.setAttribute('aria-checked', v.position === 'Anywhere' ? 'true' : 'false'); preview();
    }
    var bars = h('div', { class: 'lv', role: 'radiogroup', 'aria-label': 'Level' }), about = h('p', { class: 'hint', style: 'text-align:left' });
    function levels() {
      var at = LEVELS.map(function (l) { return l[0]; }).indexOf(v.playing_level);
      fill(bars, LEVELS.map(function (l, i) { return h('button', { class: i <= at ? 'on' : '', type: 'button', role: 'radio', 'aria-checked': i === at ? 'true' : 'false', onclick: function () { v.playing_level = l[0]; levels(); } }, h('i', { style: 'height:' + (14 + i * 10) + 'px' }), l[0]); }));
      about.textContent = at >= 0 ? LEVELS[at][1] : 'Be honest, it makes for better games.'; preview();
    }
    var bio = field('bio', 'About you', { maxlength: 250, placeholder: 'A little about your football' });
    var chips = h('div', { class: 'chips' }, ['Here to get fit and meet people.', 'Play every week, happy anywhere.', 'Back after a long break.'].map(function (t) { return h('button', { type: 'button', onclick: function () { v.bio = bio[1].value = t; chips.hidden = true; preview(); } }, icon('add'), t); })); chips.hidden = !!v.bio.trim();
    fill(s.body, card, h('div', { class: 'bx' }, field('display_name', 'Name', { maxlength: 50, autocomplete: 'name' }), field('city', 'City', { maxlength: 80, placeholder: 'e.g. Dublin' })),
      h('div', { class: 'bx' }, h('h3', { text: 'Where do you play?' }), pitch, any), h('div', { class: 'bx' }, h('h3', { text: 'How good are you?' }), bars, about),
      h('div', { class: 'bx' }, bio, chips, field('instagram', 'Instagram (optional)', { maxlength: 31, placeholder: '@yourhandle', autocapitalize: 'none', autocomplete: 'off' })),
      h('p', { class: 'hint', text: 'Signed-in players can see these details, and anyone with its link can see your photo. Your email is never shown.' }));
    s.foot.hidden = false; fill(s.foot, save); spots(); levels();
    s.ask = function () { if (JSON.stringify(v) === before || sure) return true; sure = true; toast('Not saved yet. Close again to throw away your changes.'); return false; };
    async function store() {
      save.disabled = true; save.textContent = 'Saving…';
      var next = { display_name: v.display_name.trim().slice(0, 50), position: v.position.slice(0, 50), playing_level: v.playing_level.slice(0, 30), city: v.city.trim().slice(0, 80), bio: v.bio.trim().slice(0, 250), instagram: v.instagram.trim().replace(/^@+/, '').slice(0, 30) };
      var r = await sb.from('pitchup_social_players').upsert(Object.assign({ id: me }, next), { onConflict: 'id' });
      if (!r.error) { var u = await sb.auth.updateUser({ data: next }); if (u.data && u.data.user) user = u.data.user; r = u; }
      if (r.error) { preview(); return toast(P.words(r.error)); }
      Object.assign(S.me, next); try { localStorage.setItem('pitchup_name', next.display_name); } catch (e) { /* storage blocked */ }
      before = JSON.stringify(v); track('me_profile_saved'); s.close(); draw(); toast('Profile saved');
    }
  }
  function cameByCode() { try { return localStorage.getItem('pitchup_code') === '1'; } catch (e) { return false; } }
  function forgetCode() { try { localStorage.removeItem('pitchup_code'); } catch (e) { /* storage blocked */ } }
  function passwordPrompt() {
    var box = h('div', { class: 'tint' }, h('div', {}, h('b', { text: 'Skip the code next time' }), h('p', { text: 'Set a password and use it here and in the app.' })),
      h('button', { class: 'dark press', type: 'button', text: 'Set a password', onclick: password }), h('button', { class: 'nah', type: 'button', text: 'No thanks', onclick: function () { forgetCode(); box.remove(); } }));
    return box;
  }
  function password() {
    var s = sheet('Your password', 'For the website and the app'), needs = false;
    var one = h('input', { id: 'pw-new', type: 'password', autocomplete: 'new-password', minlength: 8 }), code = h('input', { id: 'pw-code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 10 });
    var codeRow = h('div', { hidden: true }, h('label', { for: 'pw-code', text: 'Code from your email' }), code), note = h('p', { class: 'hint', style: 'text-align:left;margin-top:10px', role: 'status', text: 'At least 8 characters.' });
    var show = h('input', { type: 'checkbox', onchange: function () { one.type = show.checked ? 'text' : 'password'; } }), save = h('button', { class: 'yel press', type: 'submit', text: 'Save password' });
    function say(text, bad) { note.textContent = text; note.className = 'hint' + (bad ? ' bad' : ''); }
    var form = h('form', { class: 'bx', id: 'pw-form', novalidate: true, onsubmit: async function (e) {
      e.preventDefault();
      if (one.value.length < 8) return say('Use at least 8 characters.', true);
      if (needs && !code.value.trim()) return say('Enter the code we emailed you.', true);
      save.disabled = true; save.textContent = 'Saving…';
      var change = { password: one.value }; if (needs) change.nonce = code.value.replace(/\s/g, '');
      var r = await sb.auth.updateUser(change), err = r.error;
      // Signed in a while ago: a code proves it is still them before the password changes.
      if (err && !needs && /reauth/i.test((err.code || '') + err.message)) {
        var sent = await sb.auth.reauthenticate(); save.disabled = false; save.textContent = 'Save password';
        if (sent.error) return say(P.words(sent.error), true);
        needs = true; codeRow.hidden = false; code.focus(); return say('We sent a code to ' + user.email + ' to check it’s you.');
      }
      save.disabled = false; save.textContent = 'Save password';
      if (err) return say(/different/i.test(err.message) ? 'That’s already your password.' : /nonce|reauth/i.test((err.code || '') + err.message) ? 'That code didn’t work. Check the newest email.' : P.words(err), true);
      forgetCode(); track('me_password_set'); s.close(); draw(); toast('Password saved');
    } }, h('input', { type: 'email', autocomplete: 'username', value: user.email || '', readonly: true, hidden: true }), h('label', { for: 'pw-new', text: 'New password' }), one, codeRow, note);
    save.setAttribute('form', 'pw-form');
    fill(s.body, form, h('label', { class: 'bx sw' }, h('span', {}, h('b', { text: 'Show password' })), show)); s.foot.hidden = false; fill(s.foot, save); one.focus();
  }
  async function notifications() {
    var s = sheet('Notifications', 'What the app sends to your phone'), KEYS = [['booking_confirmations', 'Booking confirmed', 'When you get a spot'], ['booking_cancellations', 'Cancellations', 'If a game or your place is cancelled'], ['game_reminders', 'Game reminders', 'Before you play'], ['new_games', 'New games', 'When one goes up'], ['promotions', 'Offers', 'Discounts and deals']];
    fill(s.body, waiting());
    var r = await sb.from('notification_preferences').select('*').eq('user_id', me).maybeSingle();
    if (r.error) return fill(s.body, h('div', { class: 'bx' }, h('p', { class: 'hint', text: 'Couldn’t load these. Close this and try again.' })));
    var now = r.data || {};
    fill(s.body, h('div', { class: 'bx ls' }, KEYS.map(function (k) {
      var box = h('input', { type: 'checkbox', role: 'switch', checked: now[k[0]] !== false });
      box.addEventListener('change', async function () {
        var row = { user_id: me, updated_at: new Date().toISOString() }; row[k[0]] = box.checked; box.disabled = true;
        var x = await sb.from('notification_preferences').upsert(row); box.disabled = false;
        if (x.error) { box.checked = !box.checked; toast('That didn’t save. Try again.'); }
      });
      return h('label', { class: 'sw' }, h('span', {}, h('b', { text: k[1] }), h('small', { text: k[2] })), box);
    })), h('p', { class: 'hint', text: 'These need the app on your phone, signed in with this account.' }));
  }

  /* ---------- Screen ---------- */
  function bar() {
    function tab(name, label, href, on) { return h('a', { href: href, 'aria-current': on ? 'page' : null }, h('span', {}, icon(name + (on ? '' : '-outline'))), label); }
    var games = S.screen === 'games';
    return h('nav', { class: 'mgbar', 'aria-label': 'My PitchUP' }, tab('compass', 'Explore', 'book.html', false), tab('calendar', 'My games', '#upcoming', games), tab('person-circle', 'Account', '#account', !games));
  }
  function header() {
    var up = S.tab === 'upcoming', pill = h('i');
    var tabs = h('div', { class: 'tabs', role: 'tablist' }, pill, [['upcoming', 'Upcoming'], ['played', 'Played']].map(function (t) { return h('button', { type: 'button', role: 'tab', 'aria-selected': S.tab === t[0] ? 'true' : 'false', text: t[1], onclick: function () { go(t[0]); } }); }));
    requestAnimationFrame(function () { // the white pill slides from the last tab
      var on = tabs.querySelector('[aria-selected=true]'), was = S.pill; if (!on) return;
      function put(p) { pill.style.width = p.w + 'px'; pill.style.transform = 'translateX(' + p.x + 'px)'; }
      S.pill = { x: on.offsetLeft, w: on.offsetWidth };
      if (was) { pill.style.transition = 'none'; put(was); void pill.offsetWidth; pill.style.transition = ''; }
      put(S.pill);
    });
    var sub = !S.loaded ? 'Loading your games' : up ? (S.live.length ? plural(S.live.length, 'game') + ' coming up' : 'Nothing booked yet') : plural(S.played.length, 'game') + ' played';
    return h('div', { class: 'top' }, h('div', { class: 'wrap' }, bar(), h('h1', { text: 'My games' }), h('p', { text: sub }), tabs));
  }
  function draw(rise) {
    var top, cols, lift = false;
    S.redrawVote = null;
    if (!S.loaded) { top = header(); cols = [[S.error ? h('div', { class: 'tint' }, h('b', { text: 'Your games didn’t load' }), h('p', { text: 'Check your connection and try again.' }), h('button', { class: 'dark', type: 'button', text: 'Try again', onclick: boot })) : h('div', { class: 'sk', style: 'height:420px' })], S.error ? [] : [h('div', { class: 'sk', style: 'height:90px' }), h('div', { class: 'sk', style: 'height:90px' })]]; }
    else if (S.screen === 'account') { var a = account(); top = a[0]; cols = [a[1], a[2]]; lift = true; }
    else { top = header(); cols = S.tab === 'upcoming' ? upcoming() : played(); }
    var k = 0;
    app.className = 'mg' + (rise ? ' rise' : '');
    fill(app, top, h('div', { class: 'wrap cols' + (lift ? ' lift' : '') }, cols.map(function (c) { return h('div', {}, [].concat.apply([], c).filter(Boolean).map(function (n) { n.style.setProperty('--k', k++); return n; })); })));
    d.body.classList.add('has-mgbar');
    d.title = (S.screen === 'account' ? 'Account' : 'My games') + ' · PitchUP';
  }
  function route() {
    var at = location.hash.slice(1), was = S.screen + S.tab;
    S.screen = at === 'account' ? 'account' : 'games'; if (at !== 'account') S.tab = at === 'played' ? 'played' : 'upcoming';
    if (S.screen === 'account') S.pill = null;
    return was !== S.screen + S.tab;
  }
  function go(at) { if (location.hash.slice(1) === at) return; location.hash = at; }
  async function boot() {
    S.error = false; draw(true);
    try {
      await load(function () { draw(true); }); // the games first, then faces and votes
      draw();
    } catch (e) { S.loaded = false; S.error = true; draw(true); }
  }
  addEventListener('hashchange', function () { if (route()) { draw(true); scrollTo(0, 0); } });
  // Coming back to the tab: spots and faces may have moved on.
  var left = 0;
  d.addEventListener('visibilitychange', function () { if (d.hidden) left = Date.now(); else if (S.loaded && Date.now() - left > 60000 && !d.querySelector('dialog[open]')) load().then(function () { draw(); }, function () {}); });
  route(); return boot();
};
