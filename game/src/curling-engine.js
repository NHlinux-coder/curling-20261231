// curling-engine.js — stone physics, curl, collisions, end scoring, AI shot choice.
// Pure logic, no DOM: the same file runs in the browser and in Node unit tests.
(function (root) {
  'use strict';

  var SHEET = {
    width: 1280, height: 800,
    iceLeft: 64, iceRight: 1216, iceTop: 146, iceBottom: 724,
    centreY: 435, hackX: 178, hogX: 438,
    houseX: 985, houseY: 435, houseR: 150, backX: 1158,
    stoneR: 18,
  };
  var FRICTION = 150;          // px/s^2 of slide deceleration on unswept ice
  var SWEPT_FRICTION = 104;    // sweeping polishes the pebble: stone runs farther
  var RESTITUTION = 0.92;      // granite on granite keeps most of its pace
  var STONES_PER_END = 4;
  var ENDS = 6;

  // Match formats: Regulation is the full 8-stone, 10-end game; Quick keeps
  // the shorter 4-stone, 6-end match. Physics constants above never change.
  var MODES = {
    regulation: { name: 'regulation', label: 'REGULATION', stonesPerEnd: 8, ends: 10 },
    quick: { name: 'quick', label: 'QUICK', stonesPerEnd: 4, ends: 6 },
  };
  function matchMode(name) { return MODES[name] || MODES.regulation; }

  // AI skip difficulty: Club throws with a human wobble, Pro is steadier and
  // calls the takeout earlier in the end.
  var DIFFICULTY = {
    club: { name: 'club', label: 'CLUB', angleError: 0.016, powerError: 0.045, takeoutAt: 0.75 },
    pro: { name: 'pro', label: 'PRO', angleError: 0.007, powerError: 0.02, takeoutAt: 0.9 },
  };
  function aiDifficulty(name) { return DIFFICULTY[name] || DIFFICULTY.club; }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function speedOf(s) { return Math.sqrt(s.vx * s.vx + s.vy * s.vy); }

  function makeStone(team, x, y) {
    return { team: team, x: x, y: y, vx: 0, vy: 0, spin: 0, angle: 0, alive: true, thrown: false, id: Math.random().toString(36).slice(2, 8) };
  }

  // Power 0..1 -> launch speed. Draw weight to the button sits near 0.57,
  // a guard near 0.36, a firm takeout above 0.8.
  function launchSpeed(power) { return 300 + clamp(power, 0, 1) * 345; }
  function powerForDistance(d, swept) {
    var a = swept ? SWEPT_FRICTION : FRICTION;
    return clamp((Math.sqrt(2 * a * Math.max(d, 1)) - 300) / 345, 0.05, 1);
  }

  function throwStone(stone, angle, power, spin) {
    var v = launchSpeed(power);
    stone.x = SHEET.hackX; stone.y = SHEET.centreY;
    stone.vx = Math.cos(angle) * v;
    stone.vy = Math.sin(angle) * v;
    stone.spin = clamp(spin, -2, 2);
    stone.thrown = true;
    return stone;
  }

  // One physics step. sweep = 0..1 how hard the brush is working on `sweptStone`.
  // Returns collision events [{a, b, impact}] for sound and ice spray.
  function step(stones, dt, sweptStone, sweep) {
    var events = [];
    var i, j, s;
    for (i = 0; i < stones.length; i++) {
      s = stones[i];
      if (!s.alive) continue;
      var sp = speedOf(s);
      if (sp <= 0) continue;
      var ux = s.vx / sp, uy = s.vy / sp;
      // Curl: a rotating stone bends sideways, and bends more as it slows.
      var curlFactor = clamp(1.55 - sp / 620, 0.45, 1.55);
      var sweepingThis = sweptStone === s ? clamp(sweep || 0, 0, 1) : 0;
      var curlAccel = s.spin * 7.2 * curlFactor * (1 - 0.45 * sweepingThis);
      s.vx += -uy * curlAccel * dt;
      s.vy += ux * curlAccel * dt;
      // Friction opposes travel; sweeping lowers it.
      var friction = FRICTION - (FRICTION - SWEPT_FRICTION) * sweepingThis;
      sp = speedOf(s);
      var next = Math.max(0, sp - friction * dt);
      if (sp > 0) { s.vx *= next / sp; s.vy *= next / sp; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt * 1.7 + next * dt * 0.004;
      if (next < 2.5) { s.vx = 0; s.vy = 0; }
    }
    // Stone-on-stone: equal masses, exchange the normal component.
    for (i = 0; i < stones.length; i++) {
      for (j = i + 1; j < stones.length; j++) {
        var a = stones[i], b = stones[j];
        if (!a.alive || !b.alive) continue;
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        var min = SHEET.stoneR * 2;
        if (d === 0 || d >= min) continue;
        var nx = dx / d, ny = dy / d;
        var overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        var rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          var impulse = -(1 + RESTITUTION) / 2 * rel;
          a.vx -= impulse * nx; a.vy -= impulse * ny;
          b.vx += impulse * nx; b.vy += impulse * ny;
          // A struck stone picks up a whisper of the striker's rotation.
          b.spin = clamp(b.spin + a.spin * 0.25, -2, 2);
          events.push({ a: a, b: b, impact: -rel });
        }
      }
    }
    // Out of play: past the back line, off the side, or short of the hog line
    // once everything has stopped (checked by caller via settle()).
    for (i = 0; i < stones.length; i++) {
      s = stones[i];
      if (!s.alive || speedOf(s) > 0) continue;
      if (s.x > SHEET.backX + SHEET.stoneR || s.y < SHEET.iceTop + 6 || s.y > SHEET.iceBottom - 6) {
        s.alive = false; s.outReason = 'out';
      }
    }
    return events;
  }

  function allStopped(stones) {
    for (var i = 0; i < stones.length; i++) {
      if (stones[i].alive && speedOf(stones[i]) > 0) return false;
    }
    return true;
  }

  // After a delivery settles: a stone that never crossed the hog line and did
  // not touch another stone is removed, as in the real game.
  function settle(stones, delivered) {
    if (delivered && delivered.alive && delivered.x < SHEET.hogX && !delivered.touched) {
      delivered.alive = false; delivered.outReason = 'hog';
    }
  }

  function inHouse(s) {
    return dist(s, { x: SHEET.houseX, y: SHEET.houseY }) <= SHEET.houseR + SHEET.stoneR;
  }

  // Score an end: only the team with the closest stone scores, one point for
  // each of its stones nearer the button than the opponent's best.
  function scoreEnd(stones) {
    var live = stones.filter(function (s) { return s.alive && inHouse(s); })
      .map(function (s) { return { team: s.team, d: dist(s, { x: SHEET.houseX, y: SHEET.houseY }), stone: s }; })
      .sort(function (p, q) { return p.d - q.d; });
    if (!live.length) return { team: null, points: 0, counting: [] };
    var winner = live[0].team;
    var counting = [];
    for (var i = 0; i < live.length; i++) {
      if (live[i].team !== winner) break;
      counting.push(live[i].stone);
    }
    return { team: winner, points: counting.length, counting: counting };
  }

  function shotStone(stones) {
    var best = null, bestD = Infinity;
    stones.forEach(function (s) {
      if (!s.alive || !inHouse(s)) return;
      var d = dist(s, { x: SHEET.houseX, y: SHEET.houseY });
      if (d < bestD) { bestD = d; best = s; }
    });
    return best;
  }

  // Simulate a delivery on copies, for the aim preview arc.
  function previewPath(angle, power, spin, stones) {
    var ghost = makeStone('ghost', SHEET.hackX, SHEET.centreY);
    throwStone(ghost, angle, power, spin);
    var copies = stones.filter(function (s) { return s.alive; }).map(function (s) {
      var c = makeStone(s.team, s.x, s.y); c.id = s.id; return c;
    });
    var all = copies.concat([ghost]);
    var path = [{ x: ghost.x, y: ghost.y }];
    var hit = null;
    for (var t = 0; t < 420; t++) {
      var ev = step(all, 1 / 60, null, 0);
      if (ev.length && !hit) hit = ev[0].b === ghost ? ev[0].a : ev[0].b;
      if (t % 6 === 0) path.push({ x: ghost.x, y: ghost.y });
      if (allStopped(all)) break;
    }
    path.push({ x: ghost.x, y: ghost.y });
    return { path: path, rest: { x: ghost.x, y: ghost.y }, hit: hit };
  }

  // AI skip: take out the shot stone when it is the opponent's and reachable,
  // draw to the button when the house is open, guard a counting stone late.
  function aiShot(stones, team, stonesLeft, rng, opts) {
    rng = rng || Math.random;
    opts = opts || {};
    var diff = aiDifficulty(opts.difficulty);
    var perEnd = opts.stonesPerEnd || STONES_PER_END;
    var shot = shotStone(stones);
    var opp = team === 'red' ? 'yellow' : 'red';
    var mine = stones.filter(function (s) { return s.alive && s.team === team && inHouse(s); }).length;
    var target, power, spin = (rng() < 0.5 ? -1 : 1), call = 'DRAW';
    if (shot && shot.team === opp && stonesLeft <= Math.ceil(perEnd * diff.takeoutAt)) {
      call = 'TAKEOUT';
      target = { x: shot.x, y: shot.y };
      power = powerForDistance(dist({ x: SHEET.hackX, y: SHEET.centreY }, target) + 330);
    } else if (shot && shot.team === team && mine >= 1 && stonesLeft <= Math.ceil(perEnd / 2)) {
      call = 'GUARD';
      target = { x: SHEET.houseX - 235, y: SHEET.houseY + (shot.y > SHEET.houseY ? -46 : 46) };
      power = powerForDistance(dist({ x: SHEET.hackX, y: SHEET.centreY }, target));
    } else {
      target = { x: SHEET.houseX + (rng() - 0.5) * 56, y: SHEET.houseY + (rng() - 0.5) * 72 };
      power = powerForDistance(dist({ x: SHEET.hackX, y: SHEET.centreY }, target));
    }
    // Aim wide of the target so the curl bends the stone back onto it.
    var bend = spin * 46;
    var aimY = target.y - bend;
    var angle = Math.atan2(aimY - SHEET.centreY, target.x - SHEET.hackX);
    // Human error, scaled by difficulty: Pro misses by less than Club.
    angle += (rng() - 0.5) * diff.angleError;
    power = clamp(power + (rng() - 0.5) * diff.powerError, 0.08, 1);
    return { angle: angle, power: power, spin: spin, target: target, call: call };
  }
  // Named entry the match flow uses, so the shot call reads in the outline.
  function chooseAiShot(stones, team, stonesLeft, mode, difficulty) {
    return aiShot(stones, team, stonesLeft, null, {
      stonesPerEnd: matchMode(mode).stonesPerEnd, difficulty: difficulty,
    });
  }

  var api = {
    SHEET: SHEET, FRICTION: FRICTION, SWEPT_FRICTION: SWEPT_FRICTION,
    STONES_PER_END: STONES_PER_END, ENDS: ENDS,
    clamp: clamp, dist: dist, speedOf: speedOf, makeStone: makeStone,
    launchSpeed: launchSpeed, powerForDistance: powerForDistance,
    throwStone: throwStone, step: step, allStopped: allStopped,
    settle: settle, inHouse: inHouse, scoreEnd: scoreEnd,
    shotStone: shotStone, previewPath: previewPath, aiShot: aiShot,
    MODES: MODES, matchMode: matchMode,
    DIFFICULTY: DIFFICULTY, aiDifficulty: aiDifficulty, chooseAiShot: chooseAiShot,
  };
  root.CurlingEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
