import { stages } from './maps.js';
import { routeTo } from './rules.js';
import { fieldProjection } from './field-projection.js';
import { actorPositions, restingPose, prisonerAbsent } from './animation.js';
import {
  paintPixelGround,
  makeGrid,
  drawPixelActors,
  drawPixelEffects,
  drawTitleActors,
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
export function createRenderer(canvas, map) {
  const ctx = canvas.getContext('2d'),
    mc = map.getContext('2d');
  const terrain = document.createElement('canvas');
  const tc = terrain.getContext('2d');
  let W, H, projection;
  const proj = (x, y) => projection.project(x, y);
  const hitTile = (point) => projection?.hitTile(point) ?? -1;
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
  let activeArt, grid, background;
  function buildTerrain(field, art) {
    W = field.width;
    H = field.height;
    background = art?.scenes[field.index + 1];
    canvas.height = terrain.height = 720;
    canvas.width = terrain.width = background ? 720 * background.width / background.height : 1000;
    projection = fieldProjection(field, background, canvas);
    activeArt = art;
    canvas.classList.toggle('pixel-art', Boolean(activeArt));
    canvas.classList.toggle('rework-scene', Boolean(background));
    grid = null;
    if (background) {
      tc.drawImage(art.images[background.image], 0, 0, canvas.width, canvas.height);
    } else if (activeArt) {
      const prefix = art.world.nodes[field.index].backgroundPrefix;
      const { images } = art;
      paintPixelGround(tc, {
        ...images,
        horizon: images[prefix + 'horizon'],
        left: images[prefix + 'left'],
        right: images[prefix + 'right'],
      }, rng(field.seed), proj, field);
    } else {
      buildLegacyTerrain(field);
    }
    if (activeArt) grid = makeGrid(canvas.width, canvas.height, proj, field, background);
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
    for (let i = 0; i < field.tiles.length; i++) {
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
        gy = (y - 93) / 49 - (10 - H),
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
  function drawField(_now, { field, campaign, animation, hover }) {
    if (!field) return;
    const busy = Boolean(animation);
    ctx.drawImage(terrain, 0, 0);
    if (grid) ctx.drawImage(grid, 0, 0);
    ctx.imageSmoothingEnabled = !activeArt;
    const t = field.tiles;
    for (let i = 0; i < field.tiles.length; i++) {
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
        routeTo(field, i)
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
          field.position == null ? proj((hover % W) + 0.5, H + 0.85) : proj(field.position % W + 0.5, Math.floor(field.position / W) + 0.5),
          ...path.map((i) => proj((i % W) + 0.5, Math.floor(i / W) + 0.5)),
        ];
        for (let j = 1; j < ps.length; j++)
          line(ctx, ps[j - 1].x, ps[j - 1].y, ps[j].x, ps[j].y, '#ded2a6a0', 1.2);
        ctx.setLineDash([]);
      }
    }
    const pose = animation ?? restingPose(field);
    if (activeArt) {
      drawPixelEffects(ctx, activeArt, pose, proj);
      drawPixelActors(ctx, activeArt, campaign.queue.length, pose, proj, H, background, field.index === 0);
    } else {
      const { prisoner, escort } = actorPositions(pose);
      const e = proj(escort.x, escort.y);
      ellipse(ctx, e.x, e.y, 5, 4, '#bcc9b0');
      if (campaign.queue.length && !prisonerAbsent(pose)) {
        const p = proj(prisoner.x, prisoner.y);
        ellipse(ctx, p.x, p.y, 5, 4, '#e0c995');
      }
    }
    if (!background) {
      const vig = ctx.createRadialGradient(500, 350, 260, 500, 350, 650);
      vig.addColorStop(0, '#0000');
      vig.addColorStop(1, '#0b100b65');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function mapNodes(art) {
    return art?.world.nodes.map(({ x, y }) => ({ x: x * map.width, y: y * map.height })) ?? [];
  }

  function hitStage(point, art) {
    return mapNodes(art).findIndex(node => Math.hypot(point.x - node.x, point.y - node.y) < 42);
  }

  function drawWorld(campaign, art) {
    const c = mc;
    const nodes = mapNodes(art);
    map.classList.toggle('regional-art', Boolean(art));
    c.fillStyle = '#283228';
    c.fillRect(0, 0, map.width, map.height);
    if (!art) return;
    c.drawImage(art.images.world, 0, 0, map.width, map.height);
    c.textAlign = 'center';
    for (let i = 0; i < stages.length - 1; i++) {
      const a = nodes[i], b = nodes[i + 1];
      c.setLineDash([6, 8]);
      line(c, a.x, a.y, b.x, b.y, i < campaign.completed ? '#d2dfbc' : '#e5d3a3b8', 3);
      c.setLineDash([]);
    }
    for (let i = 0; i < stages.length; i++) {
      const s = nodes[i],
        active = i === campaign.completed && !campaign.ended,
        done = i < campaign.completed,
        clr = done ? '#aac997' : active ? '#ebd08b' : '#8b9a84';
      ellipse(c, s.x, s.y, 35, 35, '#101a16aa');
      c.beginPath();
      c.arc(s.x, s.y, 30, 0, Math.PI * 2);
      c.lineWidth = active ? 3 : 1.3;
      c.strokeStyle = clr;
      c.stroke();
      ellipse(c, s.x, s.y, 23, 23, active ? '#bca76d' : done ? '#5f8058' : '#4b5c4a');
      c.font = 'bold 19px monospace';
      c.textAlign = 'center';
      c.fillStyle = active ? '#20251c' : '#dae0c7';
      c.fillText(done ? '✓' : pad(i + 1), s.x, s.y + 6);
      const w = 204;
      const lx = i % 2 ? s.x + 45 : s.x - w - 45;
      const ly = s.y - 19;
      c.fillStyle = '#18251eea';
      c.fillRect(lx, ly, w, 38);
      c.strokeStyle = clr + '85';
      c.strokeRect(lx, ly, w, 38);
      c.font = 'bold 20px sans-serif';
      c.fillStyle = clr;
      c.fillText(stages[i].name, lx + w / 2, ly + 26);
    }
  }
  function drawTitle(canvas, art, showActors = true) {
    const context = canvas.getContext('2d');
    context.drawImage(art.images.border, 0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    if (showActors) drawTitleActors(context, art);
    canvas.classList.add('title-art');
  }

  return { buildTerrain, drawField, drawTitle, drawWorld, hitStage, hitTile };
}
