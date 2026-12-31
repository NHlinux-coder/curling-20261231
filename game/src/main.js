// main.js — match flow: aim, charge, deliver, sweep, AI skip, ends, hammer,
// scoreboard, menus. You throw RED; the AI skip throws YELLOW.
(function () {
  'use strict';
  var E = window.CurlingEngine, S = E.SHEET, R = window.IceRenderer, A = window.BrushAudio;
  var canvas = document.getElementById('rink');
  var g = canvas.getContext('2d');

  var st = {
    phase: 'menu',           // menu | aim | charging | sliding | aiAim | endScore | matchEnd
    paused: false, help: false,
    stones: [], current: null, turn: 'red', hammer: 'yellow',
    end: 1, extraEnd: false, ends: [], score: { red: 0, yellow: 0 },
    stonesLeft: { red: E.STONES_PER_END, yellow: E.STONES_PER_END },
    thrownThisEnd: 0,
    angle: 0, power: 0.57, spin: 1, chargeDir: 1,
    aimPoint: { x: S.houseX, y: S.houseY },
    preview: null, trail: [], particles: [], banner: null, hint: '',
    brush: { visible: false, x: 0, y: 0, angle: 0, active: false, sway: 0, team: 'red' },
    sweeping: false, sweepLevel: 0, pointer: { x: S.houseX, y: S.houseY, down: false, lastX: 0, lastY: 0, speed: 0 },
    keys: {}, aiTimer: 0, aiPlan: null, settleTimer: 0, lastEndResult: null,
    best: Number(localStorage.getItem('button-brush-best') || 0),
  };

  function other(team) { return team === 'red' ? 'yellow' : 'red'; }
  function banner(text, colour) { st.banner = { text: text, colour: colour || R.INK, t: performance.now() }; }
  function spray(x, y, n, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, v = (30 + Math.random() * 130) * (power || 1);
      st.particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26, r: 1.4 + Math.random() * 2.6, life: 0.9 });
    }
  }

  function newMatch() {
    st.score = { red: 0, yellow: 0 };
    st.ends = [];
    st.end = 1; st.extraEnd = false;
    st.hammer = 'yellow';           // AI has last stone in end 1; you open.
    startEnd();
    banner('END 1 — YOU THROW FIRST', R.RED);
  }

  function startEnd() {
    st.stones = [];
    st.trail = [];
    st.stonesLeft = { red: E.STONES_PER_END, yellow: E.STONES_PER_END };
    st.thrownThisEnd = 0;
    st.turn = other(st.hammer);     // non-hammer throws first, hammer last
    beginTurn();
  }

  function beginTurn() {
    st.current = E.makeStone(st.turn, S.hackX, S.centreY);
    st.current.angle = 0.4;
    st.sweeping = false; st.sweepLevel = 0;
    st.brush.visible = false;
    if (st.turn === 'red') {
      st.phase = 'aim';
      st.power = 0.57; st.spin = 1; st.angle = -0.045;
      st.hint = 'Mouse aims · A/D curl · HOLD mouse or SPACE for weight, release to throw';
      updatePreview();
    } else {
      st.phase = 'aiAim';
      st.aiTimer = 1.15;
      var left = st.stonesLeft.yellow;
      st.aiPlan = E.aiShot(st.stones, 'yellow', left);
      st.angle = st.aiPlan.angle; st.power = st.aiPlan.power; st.spin = st.aiPlan.spin;
      st.aimPoint = st.aiPlan.target;
      st.hint = 'Yellow skip is calling the shot…';
      updatePreview();
    }
  }

  function updatePreview() {
    st.preview = E.previewPath(st.angle, st.power, st.spin, st.stones);
  }

  function deliver() {
    var stone = st.current;
    E.throwStone(stone, st.angle, st.power, st.spin);
    stone.touched = false;
    st.stones.push(stone);
    st.stonesLeft[st.turn]--;
    st.thrownThisEnd++;
    st.phase = 'sliding';
    st.settleTimer = 0;
    st.preview = null;
    st.hint = st.turn === 'red'
      ? 'SWEEP: hold mouse / SPACE and scrub the brush in front of your stone'
      : 'Yellow stone away — watch the curl';
    A.unlock(); A.release();
    spray(S.hackX, S.centreY, 10, 0.6);
  }

  function afterSettle() {
    var stone = st.current;
    E.settle(st.stones, stone);
    A.slide(0, 0);
    if (stone && !stone.alive && stone.outReason === 'hog') {
      banner('HOG LINE — STONE REMOVED', R.RED);
      A.hog();
    } else if (stone && !stone.alive) {
      banner('THROUGH THE HOUSE', R.INK);
    }
    st.current = null;
    st.brush.visible = false;
    if (st.thrownThisEnd >= E.STONES_PER_END * 2) {
      scoreTheEnd();
    } else {
      st.turn = other(st.turn);
      beginTurn();
    }
  }

  function scoreTheEnd() {
    var result = E.scoreEnd(st.stones);
    st.lastEndResult = result;
    var rec = { red: 0, yellow: 0 };
    if (result.team) {
      rec[result.team] = result.points;
      st.score[result.team] += result.points;
      banner(result.team.toUpperCase() + ' SCORES ' + result.points, result.team === 'red' ? R.RED : '#b97e06');
      A.score(result.points);
      // Scoring team gives up the hammer; a blank end keeps it where it is.
      st.hammer = other(result.team);
    } else {
      banner('BLANK END — HAMMER STAYS', R.INK);
      A.blank();
    }
    st.ends[st.end - 1] = rec;
    st.phase = 'endScore';
    st.hint = '';
    showEndPanel(result);
  }

  function nextEnd() {
    hidePanels();
    var tied = st.score.red === st.score.yellow;
    if (st.end >= E.ENDS && !tied) { matchOver(); return; }
    if (st.end >= E.ENDS && tied) { st.extraEnd = true; }
    st.end++;
    startEnd();
    banner((st.extraEnd ? 'EXTRA END' : 'END ' + st.end) + ' — ' + st.hammer.toUpperCase() + ' HAS HAMMER', R.INK);
  }

  function matchOver() {
    st.phase = 'matchEnd';
    var won = st.score.red > st.score.yellow;
    if (won && st.score.red > st.best) {
      st.best = st.score.red;
      localStorage.setItem('button-brush-best', String(st.best));
    }
    if (won) A.win();
    document.getElementById('final-title').textContent = won ? 'YOU WIN THE GRANITE CUP' : 'YELLOW TAKES THE CUP';
    document.getElementById('final-line').textContent =
      'RED ' + st.score.red + ' — ' + st.score.yellow + ' YELLOW over ' + st.end + ' ends' +
      (st.best ? ' · your best winning score: ' + st.best : '');
    document.getElementById('end-table').innerHTML = endTableHtml();
    show('panel-final');
  }

  function endTableHtml() {
    var html = '<table><tr><th>End</th>';
    for (var i = 0; i < st.ends.length; i++) html += '<th>' + (i + 1) + '</th>';
    html += '<th>Total</th></tr>';
    ['red', 'yellow'].forEach(function (team) {
      html += '<tr><td class="' + team + '">' + team.toUpperCase() + '</td>';
      st.ends.forEach(function (rec) { html += '<td>' + (rec ? rec[team] : '·') + '</td>'; });
      html += '<td><strong>' + st.score[team] + '</strong></td></tr>';
    });
    return html + '</table>';
  }

  function showEndPanel(result) {
    var title = result.team
      ? result.team.toUpperCase() + ' +' + result.points + ' IN END ' + st.end
      : 'END ' + st.end + ' BLANKED';
    document.getElementById('end-title').textContent = title;
    document.getElementById('end-line').textContent =
      'RED ' + st.score.red + ' — ' + st.score.yellow + ' YELLOW · hammer next end: ' +
      (result.team ? other(result.team).toUpperCase() : st.hammer.toUpperCase() + ' (kept)');
    document.getElementById('end-table-2').innerHTML = endTableHtml();
    var last = st.end >= E.ENDS && st.score.red !== st.score.yellow;
    document.getElementById('btn-next-end').textContent = last ? 'SEE FINAL RESULT' : 'NEXT END →';
    show('panel-end');
  }

  // ---------- DOM panels ----------
  function show(id) {
    ['panel-menu', 'panel-help', 'panel-pause', 'panel-end', 'panel-final'].forEach(function (p) {
      document.getElementById(p).classList.toggle('hidden', p !== id);
    });
  }
  function hidePanels() { show('none'); }

  document.getElementById('btn-play').addEventListener('click', function () {
    A.unlock(); A.click(); hidePanels(); newMatch();
  });
  document.getElementById('btn-how').addEventListener('click', function () { A.click(); show('panel-help'); });
  document.getElementById('btn-help-back').addEventListener('click', function () {
    A.click(); show(st.phase === 'menu' ? 'panel-menu' : 'none');
  });
  document.getElementById('btn-next-end').addEventListener('click', function () { A.click(); nextEnd(); });
  document.getElementById('btn-again').addEventListener('click', function () {
    A.unlock(); A.click(); hidePanels(); newMatch();
  });
  document.getElementById('btn-resume').addEventListener('click', function () { togglePause(false); });
  document.getElementById('btn-restart').addEventListener('click', function () {
    togglePause(false); hidePanels(); newMatch();
  });
  document.getElementById('btn-mute').addEventListener('click', function () {
    A.unlock();
    var m = A.setMuted(!A.isMuted());
    this.textContent = m ? 'SOUND OFF' : 'SOUND ON';
  });
  document.getElementById('btn-pause').addEventListener('click', function () { togglePause(); });

  function togglePause(force) {
    if (st.phase === 'menu' || st.phase === 'matchEnd') return;
    st.paused = typeof force === 'boolean' ? force : !st.paused;
    show(st.paused ? 'panel-pause' : 'none');
  }

  // ---------- Input ----------
  function toSheet(ev) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) / rect.width * S.width,
      y: (ev.clientY - rect.top) / rect.height * S.height,
    };
  }

  canvas.addEventListener('pointermove', function (ev) {
    var p = toSheet(ev);
    var dx = p.x - st.pointer.lastX, dy = p.y - st.pointer.lastY;
    st.pointer.speed = Math.min(1, Math.hypot(dx, dy) / 26);
    st.pointer.lastX = p.x; st.pointer.lastY = p.y;
    st.pointer.x = p.x; st.pointer.y = p.y;
    if (st.phase === 'aim' && st.turn === 'red' && !st.paused) {
      st.aimPoint = { x: E.clamp(p.x, S.hogX, S.iceRight - 30), y: E.clamp(p.y, S.iceTop + 30, S.iceBottom - 30) };
      st.angle = E.clamp(Math.atan2(st.aimPoint.y - S.centreY, st.aimPoint.x - S.hackX), -0.24, 0.24);
      updatePreview();
    }
  });

  canvas.addEventListener('pointerdown', function (ev) {
    A.unlock();
    st.pointer.down = true;
    var p = toSheet(ev); st.pointer.x = p.x; st.pointer.y = p.y;
    if (st.paused) return;
    if (st.phase === 'aim' && st.turn === 'red') {
      st.phase = 'charging';
      st.power = 0.08; st.chargeDir = 1;
      st.hint = 'Release to throw — draw weight sits in the amber zone';
    }
  });

  window.addEventListener('pointerup', function () {
    st.pointer.down = false;
    if (st.phase === 'charging' && !st.paused) deliver();
  });

  window.addEventListener('keydown', function (ev) {
    var k = ev.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) ev.preventDefault();
    if (k === 'm') { document.getElementById('btn-mute').click(); return; }
    if (k === 'p' || k === 'escape') { togglePause(); return; }
    if (st.paused) return;
    if (st.phase === 'menu' && (k === 'enter' || k === ' ')) {
      hidePanels(); A.unlock(); newMatch(); return;
    }
    if ((st.phase === 'endScore' || st.phase === 'matchEnd') && k === 'enter') {
      if (st.phase === 'endScore') nextEnd(); else { hidePanels(); newMatch(); }
      return;
    }
    st.keys[k] = true;
    if (st.phase === 'aim' && st.turn === 'red') {
      if (k === 'a' || k === 'arrowleft') { st.spin = E.clamp(st.spin - 0.5, -2, 2); updatePreview(); }
      if (k === 'd' || k === 'arrowright') { st.spin = E.clamp(st.spin + 0.5, -2, 2); updatePreview(); }
      if (k === 'w' || k === 'arrowup') { st.angle = E.clamp(st.angle - 0.006, -0.24, 0.24); syncAimPoint(); updatePreview(); }
      if (k === 's' || k === 'arrowdown') { st.angle = E.clamp(st.angle + 0.006, -0.24, 0.24); syncAimPoint(); updatePreview(); }
      if (k === 'q') { st.power = E.clamp(st.power - 0.02, 0.05, 1); updatePreview(); }
      if (k === 'e') { st.power = E.clamp(st.power + 0.02, 0.05, 1); updatePreview(); }
      if (k === ' ' && !ev.repeat) {
        A.unlock();
        st.phase = 'charging'; st.power = 0.08; st.chargeDir = 1;
        st.hint = 'Release SPACE to throw — draw weight sits in the amber zone';
      }
    }
  });
  window.addEventListener('keyup', function (ev) {
    var k = ev.key.toLowerCase();
    st.keys[k] = false;
    if (k === ' ' && st.phase === 'charging' && !st.paused) deliver();
  });

  function syncAimPoint() {
    st.aimPoint = {
      x: S.hackX + Math.cos(st.angle) * 807,
      y: S.centreY + Math.sin(st.angle) * 807,
    };
  }

  // ---------- Simulation ----------
  var lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.033, (now - lastT) / 1000);
    lastT = now;
    if (!st.paused) update(dt, now);
    R.draw(g, st);
  }

  function update(dt, now) {
    // Particles always drift.
    st.particles = st.particles.filter(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt * 1.5;
      return p.life > 0;
    });
    st.pointer.speed *= Math.pow(0.02, dt);

    if (st.phase === 'charging') {
      st.power += st.chargeDir * dt * 0.85;
      if (st.power >= 1) { st.power = 1; st.chargeDir = -1; }
      if (st.power <= 0.05) { st.power = 0.05; st.chargeDir = 1; }
      updatePreview();
    }

    if (st.phase === 'aiAim') {
      st.aiTimer -= dt;
      if (st.aiTimer <= 0) deliver();
    }

    if (st.phase === 'sliding') {
      var stone = st.current;
      // Sweeping: your brush (pointer) or SPACE; the AI sweeps its own stone
      // when it looks light.
      var wantSweep = false, brushX = 0, brushY = 0;
      if (st.turn === 'red') {
        brushX = st.pointer.x; brushY = st.pointer.y;
        var nearStone = Math.hypot(brushX - stone.x, brushY - stone.y) < 190;
        wantSweep = (st.pointer.down && nearStone) || !!st.keys[' '];
        if (st.keys[' ']) { brushX = stone.x + 52; brushY = stone.y + Math.sin(now / 55) * 30; }
      } else {
        var speed = E.speedOf(stone);
        var remaining = speed * speed / (2 * E.FRICTION);
        wantSweep = stone.x + remaining < S.houseX - 40 && speed > 60;
        brushX = stone.x + 52; brushY = stone.y + Math.sin(now / 55) * 30;
      }
      var scrub = st.turn === 'red' && !st.keys[' '] ? 0.35 + st.pointer.speed * 0.85 : 0.9;
      st.sweepLevel += ((wantSweep ? scrub : 0) - st.sweepLevel) * Math.min(1, dt * 9);
      st.sweeping = st.sweepLevel > 0.18 && E.speedOf(stone) > 30;
      st.brush.visible = E.speedOf(stone) > 20;
      st.brush.x += (brushX - st.brush.x) * Math.min(1, dt * 14);
      st.brush.y += (brushY - st.brush.y) * Math.min(1, dt * 14);
      st.brush.team = st.turn;
      st.brush.active = st.sweeping;
      st.brush.sway = Math.sin(now / 55);
      st.brush.angle = Math.atan2(stone.vy, stone.vx) * 0.35;
      if (st.sweeping && Math.random() < dt * 7) A.sweepSwish();
      if (st.sweeping) spray(stone.x + 30, stone.y, 1, 0.5);

      // Sub-step physics so fast takeouts never tunnel through a stone.
      var steps = 4, events = [];
      for (var i = 0; i < steps; i++) {
        events = events.concat(E.step(st.stones, dt / steps, stone, st.sweepLevel));
      }
      events.forEach(function (ev) {
        if (ev.a === stone || ev.b === stone) stone.touched = true;
        A.clack(ev.impact);
        spray((ev.a.x + ev.b.x) / 2, (ev.a.y + ev.b.y) / 2, Math.min(22, 5 + ev.impact / 16), 0.8);
        if (ev.impact > 190) banner('TAKEOUT!', R.INK);
      });

      // Trail: faint slide track, glossy where the brush worked.
      var last = st.trail[st.trail.length - 1];
      if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 13) {
        st.trail.push({ x: stone.x, y: stone.y, t: now, swept: st.sweeping });
        if (st.trail.length > 260) st.trail.shift();
      }
      A.slide(E.speedOf(stone), st.sweepLevel);

      if (E.allStopped(st.stones)) {
        st.settleTimer += dt;
        st.sweeping = false;
        if (st.settleTimer > 0.55) afterSettle();
      } else {
        st.settleTimer = 0;
      }
    }
  }

  // ---------- Deterministic scenes for screenshots (real game states) ----------
  function placeStone(team, x, y, angle) {
    var s = E.makeStone(team, x, y);
    s.thrown = true; s.touched = true; s.angle = angle || 0;
    st.stones.push(s);
    return s;
  }
  function seedTrail(points, sweptFrom) {
    var now = performance.now();
    st.trail = points.map(function (p, i) {
      return { x: p[0], y: p[1], t: now - (points.length - i) * 260, swept: i >= sweptFrom };
    });
  }
  function shotScene(name) {
    hidePanels();
    st.score = { red: 4, yellow: 3 };
    st.ends = [{ red: 2, yellow: 0 }, { red: 0, yellow: 2 }, { red: 2, yellow: 1 }];
    st.end = 4; st.hammer = 'red'; st.turn = 'red';
    st.stones = []; st.particles = [];
    if (name === 'cover') {
      // Mid-end: guards up, shot stone contested, you are aiming the draw.
      placeStone('yellow', 1006, 462, 0.7);
      placeStone('red', 952, 408, 2.1);
      placeStone('yellow', 1084, 386, 1.2);
      placeStone('red', 896, 512, 0.2);
      placeStone('yellow', 806, 492, 2.8);
      placeStone('red', 742, 382, 1.6);
      st.stonesLeft = { red: 1, yellow: 1 };
      st.thrownThisEnd = 6;
      seedTrail([[210, 437], [330, 430], [470, 424], [600, 420], [700, 414], [742, 404]], 3);
      st.current = E.makeStone('red', S.hackX, S.centreY);
      st.phase = 'aim'; st.angle = -0.028; st.power = 0.60; st.spin = 1;
      st.aimPoint = { x: 985, y: 412 };
      st.hint = 'Mouse aims · A/D curl · HOLD mouse or SPACE for weight, release to throw';
      banner('END 4 — RED HAS HAMMER', R.RED);
      updatePreview();
    } else if (name === 'sweep') {
      placeStone('yellow', 1018, 448, 0.9);
      placeStone('red', 946, 398, 2.4);
      placeStone('yellow', 1092, 402, 1.1);
      placeStone('red', 872, 520, 0.3);
      placeStone('yellow', 782, 500, 2.6);
      st.stonesLeft = { red: 1, yellow: 1 };
      st.thrownThisEnd = 5;
      var cur = placeStone('red', 668, 452, 0.8);
      cur.vx = 215; cur.vy = 14; cur.spin = 1;
      st.current = cur;
      st.phase = 'sliding';
      seedTrail([[200, 436], [300, 434], [410, 436], [510, 442], [590, 448], [648, 452]], 2);
      st.brush = { visible: true, x: 728, y: 430, angle: 0.06, active: true, sway: 0.8, team: 'red' };
      st.sweeping = true; st.sweepLevel = 0.86;
      st.pointer.x = 728; st.pointer.y = 430; st.pointer.down = true;
      st.hint = 'SWEEP: hold mouse / SPACE and scrub the brush in front of your stone';
      banner('HURRY HARD!', R.RED);
    } else if (name === 'score') {
      placeStone('red', 968, 424, 0.5);
      placeStone('red', 1014, 472, 1.9);
      placeStone('yellow', 1046, 398, 2.7);
      placeStone('yellow', 906, 500, 1.3);
      placeStone('red', 1102, 486, 0.1);
      st.stonesLeft = { red: 0, yellow: 0 };
      st.thrownThisEnd = 8;
      seedTrail([[220, 438], [380, 432], [560, 430], [730, 428], [880, 426], [968, 424]], 2);
      st.phase = 'endScore';
      st.hint = '';
      st.score = { red: 6, yellow: 3 };
      st.ends = [{ red: 2, yellow: 0 }, { red: 0, yellow: 2 }, { red: 2, yellow: 1 }, { red: 2, yellow: 0 }];
      st.hammer = 'yellow';
      showEndPanel({ team: 'red', points: 2 });
    }
  }

  var params = new URLSearchParams(location.search);
  if (params.has('shot')) {
    shotScene(params.get('shot'));
  } else {
    // Menu over a dressed sheet so the first frame already reads as curling.
    st.score = { red: 0, yellow: 0 };
    st.stonesLeft = { red: 4, yellow: 4 };
    placeStone('red', 962, 416, 0.6);
    placeStone('yellow', 1018, 466, 2.2);
    placeStone('yellow', 806, 486, 1.4);
    placeStone('red', 736, 388, 2.9);
    seedTrail([[210, 437], [360, 431], [520, 427], [680, 424], [840, 420], [962, 416]], 3);
    st.hint = '';
    show('panel-menu');
  }

  // Test hooks for the headless playtest (state only, no shortcuts in play).
  window.__curling = { state: st, newMatch: newMatch, deliver: deliver, engine: E };

  requestAnimationFrame(frame);
})();
