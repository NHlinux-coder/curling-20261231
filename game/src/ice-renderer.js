// ice-renderer.js — draws the whole rink on canvas: pebbled sheet, painted
// house, bevelled granite stones, brush + polished trail, arena scoreboard.
// Everything is procedural; there are no image assets.
(function (root) {
  'use strict';
  var E = root.CurlingEngine, S = E.SHEET;
  var RED = '#d7263d', RED_DARK = '#9c1626', YELLOW = '#f4b41a', YELLOW_DARK = '#b97e06';
  var INK = '#0d1b2e', ICE_A = '#e8f2f8', ICE_B = '#cfe3f0';

  // Deterministic RNG so the ice texture is identical every load.
  function rng(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  var iceLayer = null;
  function buildIce() {
    var c = document.createElement('canvas');
    c.width = S.width; c.height = S.height;
    var g = c.getContext('2d');
    var rand = rng(20261231);

    // Arena surround: deep navy boards, crowd speckle, light falloff.
    var bg = g.createLinearGradient(0, 0, 0, S.height);
    bg.addColorStop(0, '#12263f'); bg.addColorStop(0.55, '#0d1b2e'); bg.addColorStop(1, '#081423');
    g.fillStyle = bg; g.fillRect(0, 0, S.width, S.height);
    for (var i = 0; i < 900; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.02 + rand() * 0.05) + ')';
      g.fillRect(rand() * S.width, rand() * 108, 2, 2);
    }
    var glow = g.createRadialGradient(S.houseX, 300, 60, S.houseX, 300, 720);
    glow.addColorStop(0, 'rgba(150,200,240,0.20)'); glow.addColorStop(1, 'rgba(150,200,240,0)');
    g.fillStyle = glow; g.fillRect(0, 0, S.width, S.height);

    // Sheet with a soft drop shadow onto the boards.
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 34; g.shadowOffsetY = 10;
    var ice = g.createLinearGradient(S.iceLeft, 0, S.iceRight, 0);
    ice.addColorStop(0, ICE_B); ice.addColorStop(0.35, ICE_A); ice.addColorStop(0.75, '#eef6fb'); ice.addColorStop(1, ICE_B);
    g.fillStyle = ice;
    roundRect(g, S.iceLeft, S.iceTop, S.iceRight - S.iceLeft, S.iceBottom - S.iceTop, 18);
    g.fill();
    g.restore();

    g.save();
    roundRect(g, S.iceLeft, S.iceTop, S.iceRight - S.iceLeft, S.iceBottom - S.iceTop, 18);
    g.clip();

    // Pebbled ice: thousands of tiny frozen droplets, denser near the house.
    for (i = 0; i < 5200; i++) {
      var x = S.iceLeft + rand() * (S.iceRight - S.iceLeft);
      var y = S.iceTop + rand() * (S.iceBottom - S.iceTop);
      var a = 0.05 + rand() * 0.13;
      g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(120,160,195,' + a + ')';
      g.beginPath(); g.arc(x, y, 0.7 + rand() * 1.5, 0, 6.283); g.fill();
    }
    // Skate scratches and old slide marks.
    g.lineWidth = 1;
    for (i = 0; i < 90; i++) {
      var sx = S.iceLeft + rand() * (S.iceRight - S.iceLeft);
      var sy = S.iceTop + rand() * (S.iceBottom - S.iceTop);
      var len = 24 + rand() * 90, ang = (rand() - 0.5) * 0.5;
      g.strokeStyle = 'rgba(255,255,255,' + (0.10 + rand() * 0.16) + ')';
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); g.stroke();
    }
    // Faint lane sheen down the middle.
    var sheen = g.createLinearGradient(0, S.iceTop, 0, S.iceBottom);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.fillRect(S.iceLeft, S.iceTop, S.iceRight - S.iceLeft, S.iceBottom - S.iceTop);

    // House: 12ft blue, 8ft white, 4ft red, button. Painted, slightly worn.
    ring(g, S.houseR, '#1d5fa8');
    ring(g, 100, '#f4f8fb');
    ring(g, 50, RED);
    ring(g, 17, '#f4f8fb');
    g.fillStyle = INK;
    g.beginPath(); g.arc(S.houseX, S.houseY, 3.4, 0, 6.283); g.fill();
    for (i = 0; i < 700; i++) {
      var hx = S.houseX + (rand() - 0.5) * 310, hy = S.houseY + (rand() - 0.5) * 310;
      if (Math.hypot(hx - S.houseX, hy - S.houseY) > S.houseR) continue;
      g.fillStyle = 'rgba(255,255,255,' + (0.05 + rand() * 0.12) + ')';
      g.beginPath(); g.arc(hx, hy, 0.8 + rand() * 1.6, 0, 6.283); g.fill();
    }

    // Lines: centre, tee, hog (red), back.
    g.strokeStyle = 'rgba(29,95,168,0.35)'; g.lineWidth = 2;
    g.setLineDash([10, 9]);
    line(g, S.iceLeft + 14, S.centreY, S.iceRight - 14, S.centreY);
    g.setLineDash([]);
    g.strokeStyle = 'rgba(13,27,46,0.30)'; g.lineWidth = 2.5;
    line(g, S.houseX, S.iceTop + 16, S.houseX, S.iceBottom - 16);
    g.strokeStyle = 'rgba(215,38,61,0.85)'; g.lineWidth = 7;
    line(g, S.hogX, S.iceTop + 10, S.hogX, S.iceBottom - 10);
    g.strokeStyle = 'rgba(13,27,46,0.45)'; g.lineWidth = 4;
    line(g, S.backX, S.iceTop + 10, S.backX, S.iceBottom - 10);

    // Hacks: the rubber footholds the thrower pushes from.
    [-26, 26].forEach(function (dy) {
      g.save();
      g.translate(S.hackX - 16, S.centreY + dy);
      g.fillStyle = '#22344c';
      roundRect(g, -9, -17, 18, 34, 5); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.20)';
      roundRect(g, -9, -17, 18, 7, 5); g.fill();
      g.restore();
    });
    g.fillStyle = 'rgba(13,27,46,0.55)';
    g.font = '700 15px "Arial Narrow", Arial, sans-serif';
    g.textAlign = 'center';
    g.textAlign = 'right'; g.fillText('H O G   L I N E', S.hogX - 12, S.iceTop + 34); g.textAlign = 'center';
    g.textAlign = 'right'; g.fillText('B A C K   L I N E', S.backX - 12, S.iceTop + 34); g.textAlign = 'center';
    g.restore();

    // Board advertising along the bottom edge, like a real rink.
    g.font = '800 19px "Arial Narrow", Arial, sans-serif';
    g.textAlign = 'left';
    var boards = ['GRANITE CUP'];
    var bx = 76;
    boards.forEach(function (t, idx) {
      g.fillStyle = idx % 2 ? 'rgba(244,180,26,0.75)' : 'rgba(190,220,245,0.70)';
      g.fillText(t, bx, 762);
      bx = 1010;
    });
    return c;
  }

  function ring(g, r, colour) {
    g.fillStyle = colour;
    g.beginPath(); g.arc(S.houseX, S.houseY, r, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 2;
    g.beginPath(); g.arc(S.houseX, S.houseY, r - 1, 0, 6.283); g.stroke();
  }
  function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  var stoneSpeckle = [];
  (function () {
    var rand = rng(777);
    for (var i = 0; i < 46; i++) {
      var a = rand() * 6.283, d = Math.sqrt(rand()) * 0.82;
      stoneSpeckle.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.5 + rand() * 1.3, dark: rand() < 0.6 });
    }
  })();

  function drawStone(g, s, opts) {
    opts = opts || {};
    var r = S.stoneR * (opts.scale || 1);
    var colour = s.team === 'red' ? RED : YELLOW;
    var dark = s.team === 'red' ? RED_DARK : YELLOW_DARK;
    // Contact shadow.
    g.save();
    g.fillStyle = 'rgba(10,30,55,0.30)';
    g.beginPath(); g.ellipse(s.x + 4, s.y + 7, r * 1.02, r * 0.82, 0, 0, 6.283); g.fill();
    // Granite body with a bevelled striking band.
    var body = g.createRadialGradient(s.x - r * 0.4, s.y - r * 0.45, r * 0.15, s.x, s.y, r * 1.05);
    body.addColorStop(0, '#aeb9c2'); body.addColorStop(0.55, '#7d8a95'); body.addColorStop(0.85, '#5b6771'); body.addColorStop(1, '#454f58');
    g.fillStyle = body;
    g.beginPath(); g.arc(s.x, s.y, r, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(20,30,42,0.55)'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(s.x, s.y, r - 0.8, 0, 6.283); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2.4;
    g.beginPath(); g.arc(s.x, s.y, r * 0.86, 0, 6.283); g.stroke();
    // Speckled granite, rotating with the stone.
    g.save();
    g.translate(s.x, s.y); g.rotate(s.angle || 0);
    stoneSpeckle.forEach(function (p) {
      g.fillStyle = p.dark ? 'rgba(35,45,55,0.5)' : 'rgba(235,242,248,0.55)';
      g.beginPath(); g.arc(p.x * r, p.y * r, p.r, 0, 6.283); g.fill();
    });
    g.restore();
    // Coloured handle: a raised grip across the top, bolted in the middle.
    g.save();
    g.translate(s.x, s.y); g.rotate((s.angle || 0) * 0.9);
    g.fillStyle = 'rgba(10,25,45,0.28)';
    roundRect(g, -r * 0.72, -r * 0.30 + 3, r * 1.44, r * 0.60, r * 0.30); g.fill();
    var grip = g.createLinearGradient(0, -r * 0.34, 0, r * 0.34);
    grip.addColorStop(0, colour); grip.addColorStop(1, dark);
    g.fillStyle = grip;
    roundRect(g, -r * 0.72, -r * 0.32, r * 1.44, r * 0.64, r * 0.32); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1.2;
    roundRect(g, -r * 0.72, -r * 0.32, r * 1.44, r * 0.64, r * 0.32); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.38)';
    roundRect(g, -r * 0.60, -r * 0.26, r * 1.20, r * 0.20, r * 0.10); g.fill();
    g.fillStyle = '#2c3947';
    g.beginPath(); g.arc(0, 0, r * 0.17, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.arc(-r * 0.05, -r * 0.06, r * 0.06, 0, 6.283); g.fill();
    g.restore();
    if (opts.ring) {
      g.strokeStyle = opts.ring; g.lineWidth = 3;
      g.setLineDash([7, 6]);
      g.beginPath(); g.arc(s.x, s.y, r + 7, 0, 6.283); g.stroke();
      g.setLineDash([]);
    }
    g.restore();
  }

  // The brush: long shaft, head with bristle block, angled with its motion.
  function drawBrush(g, brush) {
    if (!brush || !brush.visible) return;
    g.save();
    g.translate(brush.x, brush.y);
    g.rotate(brush.angle || 0);
    g.strokeStyle = 'rgba(10,30,55,0.25)'; g.lineWidth = 7; g.lineCap = 'round';
    line(g, 6, 8, -118, -64);
    var shaft = g.createLinearGradient(0, 0, -120, -68);
    shaft.addColorStop(0, '#3b4c63'); shaft.addColorStop(1, '#16263c');
    g.strokeStyle = shaft; g.lineWidth = 6;
    line(g, 0, 0, -122, -70);
    g.strokeStyle = brush.team === 'yellow' ? YELLOW : RED; g.lineWidth = 8;
    line(g, -104, -60, -122, -70);
    // Head block + bristles.
    g.save();
    g.rotate(1.42);
    g.fillStyle = '#1b2c44';
    roundRect(g, -34, -11, 68, 17, 6); g.fill();
    g.fillStyle = brush.active ? '#ffd34d' : '#c8d6e2';
    roundRect(g, -34, -11, 68, 6, 4); g.fill();
    g.strokeStyle = 'rgba(230,240,250,0.9)'; g.lineWidth = 2;
    for (var i = -30; i <= 30; i += 5) line(g, i, 6, i + (brush.sway || 0) * 4, 15);
    g.restore();
    g.restore();
  }

  // Polished trail left by a swept stone: glossy twin streaks that fade.
  function drawTrail(g, trail, now) {
    if (!trail || trail.length < 2) return;
    for (var i = 1; i < trail.length; i++) {
      var p = trail[i], q = trail[i - 1];
      var age = Math.min(1, (now - p.t) / 9000);
      var alpha = (1 - age) * (p.swept ? 0.9 : 0.34);
      if (alpha <= 0.01) continue;
      g.strokeStyle = 'rgba(84,132,178,' + alpha * 0.55 + ')';
      g.lineWidth = p.swept ? 24 : 13;
      g.lineCap = 'round';
      line(g, q.x, q.y, p.x, p.y);
      g.strokeStyle = 'rgba(255,255,255,' + alpha + ')';
      g.lineWidth = p.swept ? 18 : 9;
      g.lineCap = 'round';
      line(g, q.x, q.y, p.x, p.y);
      if (p.swept) {
        g.strokeStyle = 'rgba(38,92,148,' + alpha * 0.55 + ')';
        g.lineWidth = 3;
        var dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
        var nx = -dy / d * 7, ny = dx / d * 7;
        line(g, q.x + nx, q.y + ny, p.x + nx, p.y + ny);
        line(g, q.x - nx, q.y - ny, p.x - nx, p.y - ny);
      }
    }
  }

  function drawScoreboard(g, st) {
    // Arena board across the top.
    var grad = g.createLinearGradient(0, 0, 0, 118);
    grad.addColorStop(0, '#16293f'); grad.addColorStop(1, '#0b1828');
    g.fillStyle = grad; g.fillRect(0, 0, S.width, 118);
    g.fillStyle = 'rgba(244,180,26,0.9)'; g.fillRect(0, 116, S.width, 2);

    g.textAlign = 'left';
    g.fillStyle = '#f2f7fc';
    g.font = '900 40px "Arial Narrow", Arial, sans-serif';
    g.fillText('BUTTON & BRUSH', 34, 52);
    g.fillStyle = '#9fc3e2';
    g.font = '700 16px "Arial Narrow", Arial, sans-serif';
    g.fillText('C U R L I N G   ·   G R A N I T E   C U P', 36, 78);
    g.fillStyle = '#ffd34d';
    g.font = '900 17px "Arial Narrow", Arial, sans-serif';
    g.fillText(st.modeLabel || 'REGULATION · 8 STONES · 10 ENDS', 36, 102);

    // Team panels with stones remaining as pips.
    teamPanel(g, 430, 'RED', RED, st.score.red, st.stonesLeft.red, st.turn === 'red', st.hammer === 'red', st.stonesPerEnd || E.STONES_PER_END);
    teamPanel(g, 690, 'YELLOW', YELLOW, st.score.yellow, st.stonesLeft.yellow, st.turn === 'yellow', st.hammer === 'yellow', st.stonesPerEnd || E.STONES_PER_END);

    // End + hammer readout.
    g.textAlign = 'center';
    g.fillStyle = '#9fc3e2';
    g.font = '700 15px "Arial Narrow", Arial, sans-serif';
    g.fillText(st.extraEnd ? 'EXTRA END' : 'END', 1018, 38);
    g.fillStyle = '#ffd34d';
    g.font = '900 46px "Arial Narrow", Arial, sans-serif';
    g.fillText(st.end + ' / ' + (st.endsTotal || E.ENDS), 1018, 84);
    g.fillStyle = '#9fc3e2';
    g.font = '700 14px "Arial Narrow", Arial, sans-serif';
    g.fillText('HAMMER: ' + st.hammer.toUpperCase(), 1018, 106);

    // Per-end mini table on the far right.
    g.textAlign = 'left';
    var endsTotal = st.endsTotal || E.ENDS;
    g.font = '700 ' + (endsTotal > 6 ? 11.5 : 14) + 'px "Courier New", monospace';
    var rows = [['', 'R', 'Y']];
    for (var i = 0; i < endsTotal; i++) {
      var rec = st.ends[i];
      rows.push([String(i + 1), rec ? String(rec.red) : '·', rec ? String(rec.yellow) : '·']);
    }
    rows.forEach(function (row, ri) {
      row.forEach(function (cell, ci) {
        g.fillStyle = ri === 0 ? '#9fc3e2' : ci === 1 ? '#ff8b9a' : ci === 2 ? '#ffd34d' : '#dbe9f5';
        g.fillText(cell, 1124 + ci * 42, 19 + ri * (endsTotal > 6 ? 9.2 : 13.5));
      });
    });
  }

  function teamPanel(g, x, name, colour, score, left, active, hammer, perEnd) {
    g.save();
    if (active) {
      g.fillStyle = 'rgba(255,255,255,0.10)';
      roundRect(g, x - 14, 14, 232, 92, 12); g.fill();
      g.strokeStyle = colour; g.lineWidth = 2.5;
      roundRect(g, x - 14, 14, 232, 92, 12); g.stroke();
    }
    g.fillStyle = colour;
    g.beginPath(); g.arc(x + 14, 42, 13, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.arc(x + 14, 42, 5, 0, 6.283); g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#f2f7fc';
    g.font = '900 27px "Arial Narrow", Arial, sans-serif';
    g.fillText(name, x + 36, 52);
    g.textAlign = 'right';
    g.fillStyle = '#ffd34d';
    g.font = '900 52px "Arial Narrow", Arial, sans-serif';
    g.fillText(String(score), x + 204, 66);
    // Stones still to throw.
    var step = perEnd > 4 ? 17 : 26, pipR = perEnd > 4 ? 6.5 : 9;
    for (var i = 0; i < perEnd; i++) {
      g.fillStyle = i < left ? colour : 'rgba(255,255,255,0.16)';
      g.beginPath(); g.arc(x + 14 + i * step, 88, pipR, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.beginPath(); g.arc(x + 14 + i * step, 88, pipR * 0.38, 0, 6.283); g.fill();
    }
    if (hammer) {
      g.textAlign = 'right';
      g.fillStyle = colour;
      g.font = '900 14px "Arial Narrow", Arial, sans-serif';
      g.fillText('⚒ HAMMER', x + 204, 93);
    }
    g.restore();
  }

  function drawAim(g, st) {
    if (!st.preview) return;
    var path = st.preview.path;
    // Predicted curl arc, dotted, fading with distance.
    for (var i = 1; i < path.length; i++) {
      var p = path[i];
      var k = i / path.length;
      g.fillStyle = 'rgba(13,60,110,' + (0.75 - k * 0.45) + ')';
      g.beginPath(); g.arc(p.x, p.y, 5.4 - k * 2.0, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath(); g.arc(p.x - 1, p.y - 1, 1.6, 0, 6.283); g.fill();
    }
    // Rest marker: where this weight would stop.
    var rest = st.preview.rest;
    g.strokeStyle = st.turn === 'red' ? RED : YELLOW_DARK;
    g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.beginPath(); g.arc(rest.x, rest.y, S.stoneR + 3, 0, 6.283); g.stroke();
    g.setLineDash([]);
    // Skip's broom target where the player is aiming.
    if (st.aimPoint) {
      g.save();
      g.translate(st.aimPoint.x, st.aimPoint.y);
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 9; g.lineCap = 'round';
      line(g, 0, 0, 30, -48);
      g.strokeStyle = 'rgba(13,27,46,0.9)'; g.lineWidth = 5;
      line(g, 0, 0, 30, -48);
      g.fillStyle = st.turn === 'red' ? RED : YELLOW;
      roundRect(g, -20, -9, 40, 16, 6); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2.5;
      roundRect(g, -20, -9, 40, 16, 6); g.stroke();
      g.restore();
    }
  }

  function drawMeters(g, st) {
    // Power meter, bottom-left, with named weight zones.
    var x = 84, y = 636, w = 330, h = 20;
    g.save();
    g.fillStyle = 'rgba(8,20,36,0.82)';
    roundRect(g, x - 16, y - 44, w + 32, 122, 12); g.fill();
    g.strokeStyle = 'rgba(159,195,226,0.5)'; g.lineWidth = 1.5;
    roundRect(g, x - 16, y - 44, w + 32, 122, 12); g.stroke();
    g.textAlign = 'left';
    g.fillStyle = '#dbe9f5';
    g.font = '900 18px "Arial Narrow", Arial, sans-serif';
    g.fillText('WEIGHT', x, y - 18);
    g.textAlign = 'right';
    g.fillStyle = '#ffd34d';
    g.fillText(weightName(st.power), x + w, y - 18);
    var zones = [[0, 0.30, '#5b8db8'], [0.30, 0.47, '#3f9e6e'], [0.47, 0.68, '#f4b41a'], [0.68, 1, '#d7263d']];
    zones.forEach(function (z) {
      g.fillStyle = z[2];
      g.globalAlpha = 0.35;
      g.fillRect(x + z[0] * w, y, (z[1] - z[0]) * w, h);
      g.globalAlpha = 1;
    });
    zones.forEach(function (z) {
      var upto = Math.min(st.power, z[1]);
      if (upto <= z[0]) return;
      g.fillStyle = z[2];
      g.fillRect(x + z[0] * w, y, (upto - z[0]) * w, h);
    });
    g.fillStyle = '#ffffff';
    g.fillRect(x + st.power * w - 2, y - 3, 4, h + 6);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = '700 12px "Arial Narrow", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('GUARD', x + 0.385 * w, y + h + 16);
    g.fillText('DRAW', x + 0.575 * w, y + h + 16);
    g.fillText('TAKEOUT', x + 0.84 * w, y + h + 16);
    // Curl dial.
    var cy = y + 52;
    g.textAlign = 'left';
    g.fillStyle = '#dbe9f5';
    g.font = '900 15px "Arial Narrow", Arial, sans-serif';
    g.fillText('CURL  ◀', x, cy + 5); g.textAlign = 'right'; g.fillText('▶', x + w, cy + 5); g.textAlign = 'left';
    for (var i = -2; i <= 2; i++) {
      var cx = x + 168 + i * 40;
      var on = Math.round(st.spin * 2) / 2 === i;
      g.fillStyle = on ? '#ffd34d' : 'rgba(255,255,255,0.22)';
      g.beginPath(); g.arc(cx, cy, on ? 11 : 9, 0, 6.283); g.fill();
      g.fillStyle = on ? INK : '#dbe9f5';
      g.font = '900 11px "Arial Narrow", Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText(String(i), cx, cy + 4);
    }
    g.restore();
  }

  function weightName(p) {
    if (p < 0.30) return 'LIGHT';
    if (p < 0.47) return 'GUARD';
    if (p < 0.68) return 'DRAW';
    if (p < 0.86) return 'HIT';
    return 'PEEL';
  }

  function drawBanner(g, banner) {
    if (!banner) return;
    var age = (performance.now() - banner.t) / 1000;
    if (age > 2.4) return;
    var pop = age < 0.22 ? 0.7 + (age / 0.22) * 0.38 : age < 0.4 ? 1.08 - (age - 0.22) * 0.44 : 1;
    var alpha = age > 1.9 ? 1 - (age - 1.9) / 0.5 : 1;
    g.save();
    g.globalAlpha = Math.max(0, alpha);
    g.translate(725, 178);
    g.scale(pop, pop);
    g.font = '900 36px "Arial Narrow", Arial, sans-serif';
    var w = g.measureText(banner.text).width + 56;
    g.fillStyle = banner.colour || INK;
    roundRect(g, -w / 2, -28, w, 50, 13); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3;
    roundRect(g, -w / 2, -28, w, 50, 13); g.stroke();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.fillText(banner.text, 0, 8);
    g.restore();
  }

  function drawParticles(g, particles) {
    particles.forEach(function (p) {
      g.fillStyle = 'rgba(240,248,255,' + Math.max(0, p.life) + ')';
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill();
    });
  }

  function drawHint(g, text) {
    if (!text) return;
    g.save();
    g.font = '700 19px "Arial Narrow", Arial, sans-serif';
    var w = g.measureText(text).width + 40;
    g.fillStyle = 'rgba(8,20,36,0.85)';
    roundRect(g, S.width / 2 - w / 2, 738, w, 38, 19); g.fill();
    g.strokeStyle = 'rgba(159,195,226,0.55)'; g.lineWidth = 1.5;
    roundRect(g, S.width / 2 - w / 2, 738, w, 38, 19); g.stroke();
    g.fillStyle = '#eaf3fb';
    g.textAlign = 'center';
    g.fillText(text, S.width / 2, 763);
    g.restore();
  }

  function drawSweepMeter(g, st) {
    if (!st.sweeping) return;
    var x = S.width / 2 - 150, y = 700;
    g.save();
    g.fillStyle = 'rgba(8,20,36,0.85)';
    roundRect(g, x - 14, y - 30, 328, 58, 12); g.fill();
    g.fillStyle = '#ffd34d';
    g.font = '900 20px "Arial Narrow", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('SWEEP!  HURRY HARD!', S.width / 2, y - 6);
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.fillRect(x, y + 4, 300, 12);
    g.fillStyle = '#f4b41a';
    g.fillRect(x, y + 4, 300 * Math.min(1, st.sweepLevel), 12);
    g.restore();
  }

  root.IceRenderer = {
    RED: RED, YELLOW: YELLOW, INK: INK,
    draw: function (g, st) {
      if (!iceLayer) iceLayer = buildIce();
      g.clearRect(0, 0, S.width, S.height);
      g.drawImage(iceLayer, 0, 0);
      drawTrail(g, st.trail, performance.now());
      drawAim(g, st);
      // Shot stone gets a pulsing ring so the count is readable at a glance.
      var shot = E.shotStone(st.stones);
      st.stones.forEach(function (s) {
        if (!s.alive) return;
        drawStone(g, s, { ring: shot === s ? 'rgba(13,27,46,0.75)' : null });
      });
      if (st.current && st.current.alive && st.phase === 'aim') {
        drawStone(g, st.current, { ring: 'rgba(255,255,255,0.9)' });
      }
      drawBrush(g, st.brush);
      drawParticles(g, st.particles);
      drawScoreboard(g, st);
      if (st.phase === 'aim' || st.phase === 'charging') drawMeters(g, st);
      drawSweepMeter(g, st);
      drawBanner(g, st.banner);
      drawHint(g, st.hint);
    },
    drawStone: drawStone,
    roundRect: roundRect,
  };
})(window);
