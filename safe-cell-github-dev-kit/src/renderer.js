import { W, H, N, stages, coast } from './maps.js';
import { neighbors, safe, routeTo } from './rules.js';
import { positionAt } from './animation.js';
import {
  paintPixelGround,
  makeGrid,
  drawPixelActors,
  drawPixelCloseup,
  makeCloseupBackground,
} from './pixel-field.js';
const pad = (n) => String(n).padStart(2, '0');
const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Perspective terrain: fixed, illustrative fictional map; geometry has no real-world scale.
function proj(x, y) {
  const yy = 93 + y * 49,
    scale = 0.76 + y * 0.025;
  return { x: 500 + (x - W / 2) * 61 * scale, y: yy };
}
function poly(c, points, fill, stroke, width = 1) {
  c.beginPath();
  points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
function line(c, x1, y1, x2, y2, col, w = 1) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}
function ellipse(c, x, y, rx, ry, color) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function tilePoly(i, inset = 0) {
  let x = i % W,
    y = Math.floor(i / W);
  return [
    proj(x + inset, y + inset),
    proj(x + 1 - inset, y + inset),
    proj(x + 1 - inset, y + 1 - inset),
    proj(x + inset, y + 1 - inset),
  ];
}
export function hitTile(p) {
  let y = (p.y - 93) / 49;
  if (y < 0 || y >= H) return -1;
  let x = (p.x - 500) / (61 * (0.76 + y * 0.025)) + W / 2;
  if (x < 0 || x >= W) return -1;
  return Math.floor(y) * W + Math.floor(x);
}

export function createRenderer(canvas, map, close) {
  const ctx = canvas.getContext('2d'),
    mc = map.getContext('2d'),
    cc = close.getContext('2d');
  const terrain = document.createElement('canvas');
  terrain.width = 1000;
  terrain.height = 720;
  const tc = terrain.getContext('2d');
  let activeArt, grid, closeupBackground;
  function buildTerrain(field, art) {
    activeArt = art && art.id === stages[field.index].art ? art : null;
    canvas.classList.toggle('pixel-art', Boolean(activeArt));
    close.classList.toggle('pixel-art', Boolean(activeArt));
    ctx.imageSmoothingEnabled = cc.imageSmoothingEnabled = !activeArt;
    if (activeArt) {
      paintPixelGround(tc, art.images, rng(field.seed), proj);
      grid ??= makeGrid(terrain.width, terrain.height, proj);
      closeupBackground ??= makeCloseupBackground(art.images);
      return;
    }
    buildLegacyTerrain(field);
  }

  function buildLegacyTerrain(field) {
    const c = tc,
      r = rng(field.seed),
      s = stages[field.index];
    const palette = {
      grass: ['#343e2d', '#48513b', '#62634a'],
      dust: ['#403e33', '#625644', '#82705a'],
      forest: ['#28392e', '#394b37', '#51624a'],
      rock: ['#393b39', '#51534b', '#6c6c5b'],
      city: ['#333a35', '#454a42', '#67695b'],
    }[s.theme];
    let g = c.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, '#29332e');
    g.addColorStop(0.24, palette[0]);
    g.addColorStop(1, '#1b251e');
    c.fillStyle = g;
    c.fillRect(0, 0, 1000, 720);
    // Broken hills along the horizon, atmospheric bands and coarse ground grain.
    for (let z = 0; z < 3; z++) {
      let a = [{ x: 0, y: 95 + z * 15 }];
      for (let x = 0; x <= 1000; x += 35) a.push({ x, y: 30 + z * 19 + r() * 35 });
      a.push({ x: 1000, y: 120 + z * 8 }, { x: 0, y: 120 + z * 8 });
      poly(c, a, ['#4a5547', '#3d4a3d', '#344337'][z]);
    }
    for (let k = 0; k < 12500; k++) {
      let x = r() * 1000,
        y = 95 + r() * 625;
      c.fillStyle = r() < 0.5 ? '#b0a9840b' : '#00000013';
      c.fillRect(x, y, 1 + r() * 3, 1 + r() * 2);
    }
    for (let i = 0; i < N; i++) {
      let points = tilePoly(i),
        v = r(),
        color = palette[v < 0.19 ? 0 : v < 0.82 ? 1 : 2];
      poly(c, points, color, '#202a21', 1);
      const p = proj((i % W) + 0.5, Math.floor(i / W) + 0.5);
      for (let k = 0; k < 18; k++) {
        let x = p.x + (r() - 0.5) * 42,
          y = p.y + (r() - 0.5) * 36;
        c.fillStyle = r() < 0.6 ? '#111b1a24' : '#d7c29a1e';
        c.fillRect(x, y, 1 + r() * 3, 1 + r() * 2);
      }
      if (r() < 0.3)
        ellipse(
          c,
          p.x + (r() - 0.5) * 20,
          p.y + (r() - 0.5) * 20,
          3 + r() * 6,
          1 + r() * 2,
          '#242a2066',
        );
    }
    // Outside-grid scenery and shattered silhouettes; no external art assets.
    for (let k = 0; k < 115; k++) {
      let y = 115 + r() * 525,
        gy = (y - 93) / 49,
        edge = proj(0, gy).x;
      let left = r() < 0.5,
        x = left ? r() * Math.max(5, edge - 20) : 1000 - r() * Math.max(5, edge - 20);
      if (x < 10 || x > 990) continue;
      let sc = 0.55 + y / 1000;
      ellipse(c, x, y, 11 * sc, 4 * sc, '#111b1690');
      if (s.theme === 'forest' || r() < 0.38) {
        line(c, x, y, x - 2 * sc, y - 23 * sc, '#30332b', 4 * sc);
        line(c, x - 1 * sc, y - 15 * sc, x + 9 * sc, y - 24 * sc, '#34362c', 2 * sc);
        line(c, x - 1 * sc, y - 12 * sc, x - 10 * sc, y - 19 * sc, '#34362c', 2 * sc);
        if (s.theme === 'forest' && r() < 0.45)
          poly(
            c,
            [
              { x: x - 16 * sc, y: y - 17 * sc },
              { x: x, y: y - 45 * sc },
              { x: x + 16 * sc, y: y - 17 * sc },
            ],
            '#283b2b',
          );
      } else if (s.theme === 'city' || r() < 0.35) {
        poly(
          c,
          [
            { x: x - 11 * sc, y },
            { x: x - 11 * sc, y: y - 18 * sc },
            { x: x - 2 * sc, y: y - 22 * sc },
            { x: x + 9 * sc, y: y - 13 * sc },
            { x: x + 9 * sc, y },
          ],
          '#626353',
          '#383e34',
        );
        line(c, x - 6 * sc, y - 8 * sc, x + 4 * sc, y - 8 * sc, '#252b25', 2);
      } else {
        ellipse(c, x, y, 9 * sc, 4 * sc, '#666b53');
      }
    }
    // Northern and southern borders, stylized fortifications and staging area.
    for (let x = 230; x < 775; x += 27) {
      c.fillStyle = '#202b24';
      c.fillRect(x, 55, 22, 13);
      c.fillStyle = '#66705a';
      c.fillRect(x, 54, 22, 5);
      line(c, x + 2, 61, x + 20, 61, '#3a4638');
    }
    for (let x = 115; x < 900; x += 25) {
      c.fillStyle = '#27362b';
      c.fillRect(x, 621, 23, 12);
      c.fillStyle = '#58634f';
      c.fillRect(x, 621, 23, 4);
    }
    c.fillStyle = '#1b2920';
    c.fillRect(0, 650, 1000, 70);
    c.fillStyle = '#7c8d73';
    c.font = '11px monospace';
    c.textAlign = 'center';
    c.fillText('S O U T H  /  ASSEMBLY  POINT', 500, 687);
    c.fillStyle = '#aab399';
    c.fillText('N O R T H  /  OPPOSING  TERRITORY', 500, 44);
    for (let i = 0; i < W; i++) {
      let p = proj(i + 0.5, 0);
      c.fillStyle = '#aab399';
      c.font = '10px monospace';
      c.fillText(String.fromCharCode(65 + i), p.x, p.y - 6);
    }
    for (let i = 0; i < H; i++) {
      let p = proj(0, i + 0.5);
      c.textAlign = 'right';
      c.fillText(pad(i + 1), p.x - 8, p.y + 4);
    }
    c.textAlign = 'left';
  }
  function drawFigure(c, p, guard = false, phase = 0, scale = 1, fade = 1) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(scale, scale);
    c.globalAlpha = fade;
    ellipse(c, 3, 2, 9, 3, '#11191399');
    let swing = Math.sin(phase) * 4;
    const cloth = guard ? '#586852' : '#8c8771',
      edge = guard ? '#27392a' : '#484a3b',
      skin = guard ? '#a29579' : '#baa38b';
    // Back view. Knees bend and feet alternate, shoulders and head tilt down.
    line(c, -4, -12, -5 + swing, -5, edge, 5);
    line(c, -5 + swing, -5, -6 + swing, 0, '#2c302a', 4);
    line(c, 4, -12, 5 - swing, -5, edge, 5);
    line(c, 5 - swing, -5, 6 - swing, 0, '#292e28', 4);
    let bob = Math.abs(Math.sin(phase)) * 1.2;
    c.translate(0, -bob);
    poly(
      c,
      [
        { x: -7, y: -25 },
        { x: 5, y: -27 },
        { x: 8, y: -13 },
        { x: -6, y: -12 },
      ],
      cloth,
      edge,
    );
    line(c, -6, -23, -8, -17, cloth, 4);
    line(c, 6, -23, 8, -17, cloth, 4);
    if (guard) {
      c.fillStyle = '#303f31';
      c.fillRect(-6, -24, 12, 10);
      line(c, -7, -14, 7, -14, '#222d24', 2);
      line(c, -8, -18, -9, -9, edge, 3);
      line(c, 8, -18, 9, -9, edge, 3);
    } else {
      line(c, -8, -17, -2, -13, skin, 3);
      line(c, 8, -17, 2, -13, skin, 3);
      line(c, -3, -14, 3, -14, '#c5b697', 1.6);
      line(c, -5, -23, 3, -18, '#77735f', 1.5);
    }
    ellipse(c, guard ? 0 : 1, -30, 5.8, 6.2, skin);
    if (guard) {
      ellipse(c, 0, -32, 7, 5, '#4b5b49');
      line(c, -7, -29, 7, -29, '#243429', 2);
    } else {
      ellipse(c, 1, -32, 5.7, 4.8, '#4c4b40');
      line(c, -2, -27, 4, -27, '#8c7864', 1.5);
    }
    c.restore();
  }
  function drawField(now, { field, campaign, animation, speed, hover, effects }) {
    if (!field) return;
    const busy = Boolean(animation);
    ctx.drawImage(terrain, 0, 0);
    if (activeArt) ctx.drawImage(grid, 0, 0);
    const t = field.tiles;
    for (let i = 0; i < N; i++) {
      let a = t[i],
        p = proj((i % W) + 0.5, Math.floor(i / W) + 0.5);
      if (a.checked) {
        if (a.kind === 'valid') {
          poly(ctx, tilePoly(i, 0.035), '#92af7f34', '#a2bd8b83', 1.25);
          ellipse(ctx, p.x, p.y, 2.2, 2.2, '#b9cfa2');
        } else {
          poly(ctx, tilePoly(i, 0.035), '#9d554e4a', '#b37968a0', 1.4);
          if (activeArt) {
            ctx.drawImage(activeArt.images.crater, 9, 9, 46, 46, p.x - 15, p.y - 10, 30, 20);
          } else {
            ellipse(ctx, p.x, p.y + 2, 15, 7, '#292a22a0');
            ellipse(ctx, p.x, p.y + 1, 9, 4, '#151c17');
            line(ctx, p.x - 5, p.y - 5, p.x + 5, p.y + 5, '#c49a82', 1.5);
            line(ctx, p.x + 5, p.y - 5, p.x - 5, p.y + 5, '#c49a82', 1.5);
          }
          if (a.losses > 1) {
            ctx.fillStyle = '#e5b39c';
            ctx.font = '10px monospace';
            ctx.fillText('×' + a.losses, p.x + 9, p.y + 12);
          }
        }
      } else if (
        !busy &&
        !a.flag &&
        (Math.floor(i / W) === H - 1 || neighbors(i).some((j) => safe(field, j)))
      ) {
        poly(ctx, tilePoly(i, 0.035), '#d2c27a19', '#c8bb726b', 1);
        ellipse(ctx, p.x, p.y, 1.5, 1.5, '#c7b97b');
      }
      if (a.flag) {
        line(ctx, p.x - 3, p.y + 9, p.x - 3, p.y - 9, '#d6c98d', 1.5);
        poly(
          ctx,
          [
            { x: p.x - 3, y: p.y - 9 },
            { x: p.x + 9, y: p.y - 5 },
            { x: p.x - 3, y: p.y - 1 },
          ],
          '#c6a569',
        );
      }
    }
    if (!busy && hover >= 0) {
      const path = routeTo(field, hover);
      if (path && !t[hover].flag) {
        poly(ctx, tilePoly(hover, 0.04), '#ded4a02b', '#e3d4a0', 2);
        ctx.setLineDash([3, 6]);
        const ps = [
          proj((path[0] % W) + 0.5, 10.85),
          ...path.map((i) => proj((i % W) + 0.5, Math.floor(i / W) + 0.5)),
        ];
        for (let j = 1; j < ps.length; j++)
          line(ctx, ps[j - 1].x, ps[j - 1].y, ps[j].x, ps[j].y, '#ded2a6a0', 1.2);
        ctx.setLineDash([]);
      }
    }
    if (activeArt)
      drawPixelActors(ctx, activeArt, campaign.queue.length, animation, now, speed, proj);
    else drawLegacyActors(campaign, animation, now, speed);
    for (let e of effects) {
      let a = (now - e.start) / 950,
        p = proj((e.i % W) + 0.5, Math.floor(e.i / W) + 0.5);
      if (a < 0.14)
        ellipse(
          ctx,
          p.x,
          p.y,
          22 * (1 + a),
          12,
          '#f2d4a0' +
            Math.floor((1 - a * 6) * 220)
              .toString(16)
              .padStart(2, '0'),
        );
      for (let k = 0; k < 7; k++) {
        let angle = k * 2.4;
        ellipse(
          ctx,
          p.x + Math.cos(angle) * a * 30,
          p.y - 15 - a * 30 + Math.sin(angle) * a * 15,
          9 + a * 14,
          7 + a * 9,
          `rgba(96,94,76,${(1 - a) * 0.25})`,
        );
      }
    }
    let vig = ctx.createRadialGradient(500, 350, 260, 500, 350, 650);
    vig.addColorStop(0, '#0000');
    vig.addColorStop(1, '#0b100b65');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1000, 720);
  }

  function drawLegacyActors(campaign, animation, now, speed) {
    // Waiting people are individualized silhouettes, not a numerical life bar.
    let count = Math.min(
      campaign.queue.length -
        (animation?.phase === 'out' || animation?.phase === 'return' || animation?.phase === 'win'
          ? 1
          : 0),
      10,
    );
    for (let j = 0; j < count; j++) {
      let p = { x: 335 + j * 31, y: 659 };
      drawFigure(ctx, p, false, 0, 0.87, 1);
    }
    drawFigure(ctx, { x: 300, y: 660 }, true, 0, 1.03);
    drawFigure(ctx, { x: 675, y: 660 }, true, 0, 1.03);
    if (animation) {
      const a = animation,
        v = a.progress;
      if (a.phase !== 'loss') {
        let pos = positionAt(a, v),
          p = proj(pos.x, pos.y);
        drawFigure(
          ctx,
          p,
          false,
          a.phase === 'win' ? 0 : now / (speed === 1 ? 105 : 65),
          0.78 + pos.y * 0.035,
        );
        let gp = positionAt(a, Math.max(0, v - 0.65)),
          g = proj(gp.x, gp.y);
        drawFigure(ctx, g, true, now / 100, 0.82 + gp.y * 0.035);
      } else {
        let gp = positionAt(a, Math.max(0, v - 0.85)),
          g = proj(gp.x, gp.y);
        drawFigure(ctx, g, true, 0, 0.82 + gp.y * 0.035);
      }
    }
  }

  // A close view of the two figures. Vector animation, no external art or graphic injury.
  function drawSideFigure(c, x, y, guard, t, walking, returning = false) {
    c.save();
    c.translate(x, y);
    if (returning) c.scale(-1, 1);
    let phase = walking ? t : 0,
      bob = walking ? Math.abs(Math.sin(phase)) * 2.5 : 0,
      stride = walking ? Math.sin(phase) * 12 : 0;
    c.translate(0, -bob);
    ellipse(c, 0, 3, 26, 5, '#131b1699');
    let coat = guard ? '#59684e' : '#88816c',
      shade = guard ? '#303f32' : '#49483c',
      skin = guard ? '#b7a78a' : '#b9a18a';
    // Feet, bent knees, layered clothing and slumped posture.
    line(c, -7, -53, -8 - stride * 0.65, -26, shade, 13);
    line(c, -8 - stride * 0.65, -26, -10 - stride, 0, '#393c31', 10);
    line(c, -15 - stride, 0, -1 - stride, 0, '#202720', 7);
    line(c, 7, -53, 9 + stride * 0.65, -27, coat, 13);
    line(c, 9 + stride * 0.65, -27, 12 + stride, 0, shade, 10);
    line(c, 7 + stride, 0, 22 + stride, 0, '#262c25', 7);
    let lean = guard ? 0 : 11;
    poly(
      c,
      [
        { x: -16 + lean, y: -107 },
        { x: 8 + lean, y: -108 },
        { x: 19, y: -56 },
        { x: -17, y: -51 },
      ],
      coat,
      '#2a3128',
      2,
    );
    poly(
      c,
      [
        { x: -16 + lean, y: -106 },
        { x: -6 + lean, y: -96 },
        { x: -7, y: -54 },
        { x: -17, y: -51 },
      ],
      '#3c4434a0',
    );
    line(c, 2 + lean, -100, 7, -61, '#b2ac8a44', 2);
    line(c, -15, -57, 17, -57, '#363b30', 4);
    if (guard) {
      poly(
        c,
        [
          { x: -18, y: -101 },
          { x: -31, y: -94 },
          { x: -31, y: -65 },
          { x: -17, y: -62 },
        ],
        '#394939',
        '#25332a',
        2,
      );
      line(c, 9, -101, 16, -80, coat, 11);
      line(c, 16, -80, 10 + stride * 0.25, -64, shade, 8);
      ellipse(c, 10 + stride * 0.25, -62, 4, 5, skin);
      line(c, -8, -97, -8, -63, '#29382c', 3);
      line(c, 13, -57, 13, -51, '#a9a485', 3);
    } else {
      line(c, 5 + lean, -103, -2, -83, coat, 11);
      line(c, -2, -83, -19, -68, shade, 9);
      line(c, -14, -70, -25, -69, skin, 7);
      line(c, -16, -75, -25, -69, skin, 6);
      line(c, -25, -73, -24, -65, '#dbceb0', 3);
      line(c, -21, -74, -20, -65, '#d1c2a1', 2);
    }
    let hx = guard ? 1 : 18,
      hy = guard ? -119 : -111;
    line(c, hx - 3, hy + 9, hx - 6, -104, skin, 9);
    ellipse(c, hx, hy, 13, 16, skin);
    poly(
      c,
      [
        { x: hx - 12, y: hy - 12 },
        { x: hx + 3, y: hy - 16 },
        { x: hx + 13, y: hy - 7 },
        { x: hx + 9, y: hy - 3 },
        { x: hx - 9, y: hy - 2 },
      ],
      '#3d4033',
    );
    if (guard) {
      ellipse(c, hx - 1, hy - 8, 16, 10, '#51604b');
      line(c, hx - 16, hy - 4, hx + 17, hy - 4, '#26362b', 3);
    } else {
      line(c, hx + 8, hy + 2, hx + 12, hy + 3, '#5a5042', 1.5);
      line(c, hx + 5, hy + 10, hx + 11, hy + 9, '#77634f', 1.5);
    }
    c.restore();
  }
  function drawCloseup(now, animation, speed) {
    let c = cc,
      a = animation,
      walking = a && (a.phase === 'out' || a.phase === 'return'),
      loss = a?.phase === 'loss',
      ret = a?.phase === 'return',
      phase = now / (speed === 1 ? 125 : 80);
    if (activeArt) drawPixelCloseup(c, activeArt, closeupBackground, animation, now, speed);
    else drawLegacyCloseup(c, now, speed, walking, ret, loss, phase);
    if (loss) {
      c.fillStyle = '#111a16aa';
      c.fillRect(0, 0, 540, 210);
      c.fillStyle = '#c2ad97';
      c.textAlign = 'center';
      c.font = '12px sans-serif';
      c.fillText('기록 중단', 270, 115);
    }
    let v = c.createRadialGradient(270, 110, 95, 270, 110, 300);
    v.addColorStop(0, '#0000');
    v.addColorStop(1, '#10161099');
    c.fillStyle = v;
    c.fillRect(0, 0, 540, 210);
    return loss
      ? '현장 기록 / 신호 끊김'
      : walking
        ? ret
          ? '현장 기록 / 귀환'
          : '현장 기록 / 이동'
        : '현장 기록 / 대기';
  }

  function drawLegacyCloseup(c, now, speed, walking, ret, loss, phase) {
    let g = c.createLinearGradient(0, 0, 0, 210);
    g.addColorStop(0, '#566053');
    g.addColorStop(0.6, '#404c3d');
    g.addColorStop(1, '#252e25');
    c.fillStyle = g;
    c.fillRect(0, 0, 540, 210);
    let scroll = walking ? (now * 0.025 * speed) % 75 : 0;
    for (let i = -1; i < 9; i++) {
      let x = i * 75 - scroll;
      poly(
        c,
        [
          { x: x - 30, y: 118 },
          { x: x + 12, y: 59 + (i % 3) * 9 },
          { x: x + 60, y: 118 },
        ],
        '#354237',
      );
      line(c, x + 37, 145, x + 37, 79, '#343c30', 4);
      line(c, x + 37, 100, x + 23, 89, '#343c30', 3);
    }
    c.fillStyle = '#303a2d';
    c.fillRect(0, 154, 540, 56);
    for (let i = 0; i < 22; i++) {
      let x = (i * 29 - scroll * 2 + 580) % 580;
      line(c, x, 181 + (i % 4) * 6, x + 12, 181 + (i % 4) * 6, '#68705b50', 1);
    }
    if (!loss) drawSideFigure(c, ret ? 192 : 335, 186, false, phase, walking, ret);
    drawSideFigure(c, ret ? 335 : 192, 186, true, phase + 0.7, walking, ret);
  }

  // A fictional continent drawn as a weathered campaign atlas.
  function drawWorld(campaign) {
    const c = mc,
      r = rng(9024);
    let g = c.createLinearGradient(0, 0, 1000, 650);
    g.addColorStop(0, '#263d39');
    g.addColorStop(1, '#132923');
    c.fillStyle = g;
    c.fillRect(0, 0, 1000, 650);
    for (let x = 0; x < 1000; x += 50) line(c, x, 0, x, 650, '#6f8e7c12');
    for (let y = 0; y < 650; y += 50) line(c, 0, y, 1000, y, '#6f8e7c12');
    let p = coast.map(([x, y]) => ({ x, y }));
    poly(c, p, '#525d45', '#95a083', 2);
    c.save();
    c.beginPath();
    p.forEach((a, i) => (i ? c.lineTo(a.x, a.y) : c.moveTo(a.x, a.y)));
    c.closePath();
    c.clip();
    for (let z = 0; z < 5; z++) {
      let yy = 60 + z * 114,
        pts = [
          { x: 160, y: yy - 125 },
          { x: 850, y: yy - 125 },
        ];
      for (let x = 850; x >= 150; x -= 45)
        pts.push({ x, y: yy + 55 + Math.sin(x * 0.023 + z) * 25 + r() * 15 });
      poly(c, pts, ['#6a6750', '#545d46', '#62654b', '#505a44', '#62684e'][z], '#a0a48948');
    }
    for (let k = 0; k < 9500; k++) {
      let x = 200 + r() * 600,
        y = r() * 650;
      c.fillStyle = r() < 0.5 ? '#0e1b1630' : '#d1c9a31b';
      c.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
    }
    for (let k = 0; k < 92; k++) {
      let x = 250 + r() * 500,
        y = 45 + r() * 550;
      if (r() < 0.62) {
        let h = 4 + r() * 13;
        poly(
          c,
          [
            { x: x - 7, y },
            { x, y: y - h },
            { x: x + 8, y },
          ],
          '#323f31',
          '#78816a50',
        );
        line(c, x, y - h, x + 2, y, '#8e9375', 0.8);
      } else ellipse(c, x, y, 3, 2, '#344c38');
    }
    c.beginPath();
    c.moveTo(401, 15);
    c.bezierCurveTo(435, 170, 350, 210, 380, 310);
    c.bezierCurveTo(410, 400, 350, 460, 402, 600);
    c.strokeStyle = '#7a9b8f';
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.moveTo(680, 52);
    c.bezierCurveTo(625, 150, 665, 240, 619, 345);
    c.bezierCurveTo(605, 433, 635, 485, 565, 582);
    c.strokeStyle = '#8ca39780';
    c.lineWidth = 2;
    c.stroke();
    c.restore();
    poly(
      c,
      [
        { x: 112, y: 141 },
        { x: 154, y: 116 },
        { x: 179, y: 166 },
        { x: 146, y: 210 },
        { x: 105, y: 194 },
      ],
      '#4c604b',
      '#82947b',
    );
    poly(
      c,
      [
        { x: 813, y: 390 },
        { x: 860, y: 362 },
        { x: 891, y: 410 },
        { x: 855, y: 447 },
        { x: 815, y: 438 },
      ],
      '#4c604b',
      '#82947b',
    );
    c.fillStyle = '#a0b7a280';
    c.font = 'italic 15px Georgia';
    c.textAlign = 'center';
    c.fillText('W E S T E R N   S E A', 135, 330);
    c.fillText('E A S T E R N   S E A', 850, 305);
    c.font = '10px monospace';
    c.fillStyle = '#b9bea28c';
    c.fillText('SOUTHERN TERRITORY', 477, 571);
    c.fillText('NORTHERN TERRITORY', 489, 68);
    c.textAlign = 'left';
    c.fillStyle = '#9aac94';
    c.font = '10px monospace';
    c.fillText('ARCHIVE / FICTIONAL GEOGRAPHY', 22, 28);
    c.fillText('MAP NO. 001', 22, 43);
    line(c, 912, 100, 912, 43, '#adb5a0', 1.2);
    poly(
      c,
      [
        { x: 912, y: 32 },
        { x: 906, y: 47 },
        { x: 918, y: 47 },
      ],
      '#adb5a0',
    );
    c.textAlign = 'center';
    c.fillText('N', 912, 25);
    line(c, 910, 70, 939, 70, '#adb5a0');
    line(c, 883, 70, 910, 70, '#adb5a0');
    for (let i = 0; i < stages.length - 1; i++) {
      let a = stages[i],
        b = stages[i + 1];
      c.setLineDash([6, 8]);
      line(c, a.x, a.y, b.x, b.y, i < campaign.completed ? '#b3cb9a' : '#c6c2a065', 2);
      c.setLineDash([]);
    }
    for (let i = 0; i < stages.length; i++) {
      let s = stages[i],
        active = i === campaign.completed && !campaign.ended,
        done = i < campaign.completed,
        clr = done ? '#aac997' : active ? '#ebd08b' : '#8b9a84';
      ellipse(c, s.x, s.y, 25, 25, '#101a16aa');
      c.beginPath();
      c.arc(s.x, s.y, 22, 0, Math.PI * 2);
      c.lineWidth = active ? 3 : 1.3;
      c.strokeStyle = clr;
      c.stroke();
      ellipse(c, s.x, s.y, 15, 15, active ? '#bca76d' : done ? '#5f8058' : '#4b5c4a');
      c.font = 'bold 13px monospace';
      c.textAlign = 'center';
      c.fillStyle = active ? '#20251c' : '#dae0c7';
      c.fillText(done ? '✓' : pad(i + 1), s.x, s.y + 4);
      let w = 142,
        lx = i % 2 ? s.x + 31 : s.x - w - 31;
      let ly = s.y - 13;
      c.fillStyle = '#18251eea';
      c.fillRect(lx, ly, w, 28);
      c.strokeStyle = clr + '85';
      c.strokeRect(lx, ly, w, 28);
      c.font = 'bold 13px sans-serif';
      c.fillStyle = clr;
      c.fillText(s.name, lx + w / 2, ly + 18);
    }
    c.textAlign = 'left';
    c.font = '10px monospace';
    c.fillStyle = '#a0b09b';
    c.fillText('NO SCALE / ILLUSTRATIVE MAP', 20, 600);
    line(c, 20, 612, 115, 612, '#a0b09b');
    line(c, 20, 608, 20, 616, '#a0b09b');
    line(c, 115, 608, 115, 616, '#a0b09b');
  }
  return { buildTerrain, drawField, drawCloseup, drawWorld };
}
