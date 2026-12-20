// Renderer: a chase view over a dawn valley, drawn entirely with
// Canvas 2D. Terrain is projected band by band from the horizon to
// the bottom of the screen; rings, villages, runways and the aircraft
// share the same projection so depth always reads correctly.

import { VIEW, RINGS, FUEL_DRUMS, PALETTE } from "./config.js";
import {
  clamp, hash2, groundKind, groundHeight, GROUND_COLOURS,
  VILLAGES, villageHouses, riverCentre,
} from "./world.js";

const W = VIEW.width;
const H = VIEW.height;

// Project a world point into screen space. dz is metres ahead of the
// aircraft; points at or behind the camera return null.
export function project(state, x, alt, z) {
  const dz = z - state.z;
  if (dz < 6) return null;
  const scale = VIEW.focal / dz;
  const horizon = VIEW.horizon + state.pitchVisual * 46;
  return {
    x: W / 2 + (x - state.x) * scale - state.bank * 26,
    y: horizon + (state.alt - alt) * scale,
    scale,
    dz,
  };
}

function skyGradient(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 130);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(0.82, "#f4c98b");
  grad.addColorStop(1, PALETTE.dawn);
  return grad;
}

function drawSky(ctx, state) {
  ctx.fillStyle = skyGradient(ctx);
  ctx.fillRect(0, 0, W, H);

  // Low sun, off to the left of the course, with a soft halo.
  const sunX = W * 0.24 - state.x * 0.14;
  const sunY = VIEW.horizon - 92 + state.pitchVisual * 30;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, "rgba(255,236,190,0.95)");
  halo.addColorStop(0.25, "rgba(255,205,130,0.45)");
  halo.addColorStop(1, "rgba(255,205,130,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  // Aurora ribbons fading into the dawn — the valley's namesake.
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    const baseY = 44 + band * 30;
    for (let x = 0; x <= W; x += 32) {
      const wave =
        Math.sin(x * 0.004 + state.time * 0.22 + band * 1.4) * 22 +
        Math.sin(x * 0.011 - state.time * 0.13) * 9;
      const y = baseY + wave + x * 0.028;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1
      ? "rgba(94,234,212,0.34)"
      : "rgba(45,212,191,0.20)";
    ctx.lineWidth = 17 - band * 4;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.restore();

  // Drifting dawn clouds, two parallax layers.
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 9; i++) {
      const seed = hash2(i * 13 + layer * 71, 4);
      const drift = (state.time * (3 + layer * 4) + seed * 1600) % 1700;
      const cx = drift - 210 - state.x * (0.1 + layer * 0.16);
      const cy = 58 + seed * 150 + layer * 36 + state.pitchVisual * 18;
      const s = 0.65 + seed * 0.9 + layer * 0.35;
      ctx.fillStyle = layer === 0
        ? "rgba(255,244,224,0.55)"
        : "rgba(255,250,238,0.82)";
      for (const [ox, oy, r] of [[0, 0, 34], [38, 6, 26], [-40, 8, 24], [12, -13, 24]]) {
        ctx.beginPath();
        ctx.ellipse(cx + ox * s, cy + oy * s, r * s * 1.55, r * s * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// Distant ridge silhouettes behind the projected terrain.
function drawFarRidges(ctx, state) {
  const layers = [
    { base: VIEW.horizon + 6, amp: 118, colour: "#5b7fa6", speed: 0.05, seed: 3 },
    { base: VIEW.horizon + 16, amp: 84, colour: "#476b8c", speed: 0.11, seed: 9 },
  ];
  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(0, layer.base);
    for (let x = 0; x <= W; x += 24) {
      const worldX = x + state.x * layer.speed * 8 + state.z * layer.speed;
      const peak =
        Math.abs(Math.sin(worldX * 0.006 + layer.seed)) * layer.amp +
        Math.sin(worldX * 0.021 + layer.seed * 2) * 16;
      ctx.lineTo(x, layer.base - peak + state.pitchVisual * 34);
    }
    ctx.lineTo(W, layer.base + 40);
    ctx.lineTo(0, layer.base + 40);
    ctx.closePath();
    ctx.fillStyle = layer.colour;
    ctx.fill();
  }
}

// The ground itself: exponential depth bands, each split into field
// segments coloured by groundKind, with ridge height lifting the
// far edges of the valley.
function drawTerrain(ctx, state) {
  const bands = 46;
  const near = 14;
  const far = 1250;
  const horizon = VIEW.horizon + state.pitchVisual * 46;
  for (let i = bands - 1; i >= 0; i--) {
    const t0 = i / bands;
    const t1 = (i + 1) / bands;
    const dz0 = near * Math.pow(far / near, t0);
    const dz1 = near * Math.pow(far / near, t1);
    const z0 = state.z + dz0;
    const z1 = state.z + dz1;
    const segments = 34;
    const halfSpan = 288;
    for (let s = 0; s < segments; s++) {
      const x0 = -halfSpan + (s / segments) * halfSpan * 2;
      const x1 = -halfSpan + ((s + 1) / segments) * halfSpan * 2;
      const midX = (x0 + x1) / 2;
      const midZ = (z0 + z1) / 2;
      const kind = groundKind(midX, midZ);
      const shade = hash2(Math.floor(midX / 46), Math.floor(midZ / 46)) > 0.5 ? 0 : 1;
      const corners = [
        [x0, groundHeight(x0, z1), z1],
        [x1, groundHeight(x1, z1), z1],
        [x1, groundHeight(x1, z0), z0],
        [x0, groundHeight(x0, z0), z0],
      ];
      ctx.beginPath();
      let ok = true;
      corners.forEach(([x, alt, z], index) => {
        const p = project(state, x, alt, z);
        if (!p) { ok = false; return; }
        if (index === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      if (!ok) continue;
      ctx.closePath();
      ctx.fillStyle = GROUND_COLOURS[kind][shade];
      // Distance haze: far bands melt toward the dawn colour.
      if (dz0 > 520) {
        ctx.globalAlpha = 1;
        ctx.fill();
        ctx.globalAlpha = clamp((dz0 - 520) / 900, 0, 0.62);
        ctx.fillStyle = "#f2cf9e";
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fill();
      }
    }
  }
  // Warm light pooling on the valley floor near the horizon.
  const glow = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 190);
  glow.addColorStop(0, "rgba(255,214,150,0.30)");
  glow.addColorStop(1, "rgba(255,214,150,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, horizon - 30, W, 220);
}

function drawRunwayMarkings(ctx, state) {
  // Centreline dashes and threshold bars on both strips.
  for (const strip of [
    { from: -260, to: 460 },
    { from: 5150, to: 5780 },
  ]) {
    for (let z = strip.from + 26; z < strip.to - 10; z += 46) {
      const a = project(state, -1.6, 0.4, z);
      const b = project(state, 1.6, 0.4, z);
      const c = project(state, 1.6, 0.4, z + 22);
      const d = project(state, -1.6, 0.4, z + 22);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fillStyle = "rgba(255,250,235,0.92)";
      ctx.fill();
    }
    for (const edgeZ of [strip.from + 12, strip.to - 12]) {
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const a = project(state, i * 4.6 - 1.5, 0.4, edgeZ);
        const b = project(state, i * 4.6 + 1.5, 0.4, edgeZ);
        const c = project(state, i * 4.6 + 1.5, 0.4, edgeZ + 20);
        const d = project(state, i * 4.6 - 1.5, 0.4, edgeZ + 20);
        if (!a || !b || !c || !d) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fillStyle = "rgba(255,250,235,0.95)";
        ctx.fill();
      }
    }
    // Edge lights, amber, guiding the eye down the strip.
    for (let z = strip.from; z <= strip.to; z += 58) {
      for (const side of [-1, 1]) {
        const p = project(state, side * 22, 1.2, z);
        if (!p || p.dz > 900) continue;
        const r = clamp(p.scale * 0.55, 1.2, 5);
        ctx.fillStyle = "#ffcf7a";
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawVillages(ctx, state) {
  const items = [];
  for (const village of VILLAGES) {
    for (const house of villageHouses(village)) {
      const dz = house.z - state.z;
      if (dz > 30 && dz < 1050) items.push({ ...house, dz });
    }
  }
  items.sort((a, b) => b.dz - a.dz);
  for (const house of items) {
    const base = project(state, house.x, groundHeight(house.x, house.z), house.z);
    if (!base) continue;
    const w = house.w * base.scale;
    const h = w * 0.72;
    if (w < 2) continue;
    ctx.fillStyle = house.tone > 0.5 ? "#f3e3c2" : "#e8d3ae";
    ctx.fillRect(base.x - w / 2, base.y - h, w, h);
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.62, base.y - h);
    ctx.lineTo(base.x, base.y - h - w * 0.42);
    ctx.lineTo(base.x + w * 0.62, base.y - h);
    ctx.closePath();
    ctx.fillStyle = house.tone > 0.5 ? "#b5543f" : "#96503e";
    ctx.fill();
    if (w > 9) {
      ctx.fillStyle = "#ffd97a";
      ctx.fillRect(base.x - w * 0.14, base.y - h * 0.62, w * 0.28, h * 0.3);
    }
  }
}

// Pine trees scattered on the slopes: simple dark cones with trunks,
// denser where the groundKind says pine.
function drawTrees(ctx, state) {
  const trees = [];
  const startBand = Math.floor(state.z / 38);
  for (let band = startBand; band < startBand + 26; band++) {
    for (let i = 0; i < 7; i++) {
      const seed = hash2(band * 7 + i, 19);
      const z = band * 38 + seed * 34;
      const side = hash2(i, band) > 0.5 ? 1 : -1;
      const x = side * (86 + hash2(band, i * 3) * 165);
      const dz = z - state.z;
      if (dz > 26 && dz < 980) trees.push({ x, z, dz, seed });
    }
  }
  trees.sort((a, b) => b.dz - a.dz);
  for (const tree of trees) {
    const base = project(state, tree.x, groundHeight(tree.x, tree.z), tree.z);
    if (!base) continue;
    const h = (13 + tree.seed * 9) * base.scale;
    if (h < 3) continue;
    ctx.fillStyle = "#5a4230";
    ctx.fillRect(base.x - h * 0.035, base.y - h * 0.22, h * 0.07, h * 0.22);
    ctx.fillStyle = tree.seed > 0.5 ? "#26513c" : "#2f6147";
    for (let tier = 0; tier < 3; tier++) {
      const tw = h * (0.46 - tier * 0.11);
      const ty = base.y - h * (0.16 + tier * 0.27);
      ctx.beginPath();
      ctx.moveTo(base.x - tw / 2, ty);
      ctx.lineTo(base.x, ty - h * 0.4);
      ctx.lineTo(base.x + tw / 2, ty);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawRings(ctx, state) {
  const ordered = RINGS
    .map((ring, index) => ({ ring, index, dz: ring.z - state.z }))
    .filter((item) => item.dz > -30 && item.dz < 1150)
    .sort((a, b) => b.dz - a.dz);
  for (const { ring, index } of ordered) {
    const centre = project(state, ring.x, ring.alt, ring.z);
    if (!centre) continue;
    const radius = ring.radius * centre.scale;
    const done = state.ringsHit[index];
    const missed = state.ringsMissed[index];
    const isNext = index === state.nextRing;
    const pulse = isNext ? 1 + Math.sin(state.time * 4.2) * 0.035 : 1;
    ctx.save();
    ctx.translate(centre.x, centre.y);
    ctx.scale(pulse, pulse * 0.94);
    // Glow halo first, then the bright core ring.
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = done
      ? "rgba(94,234,212,0.20)"
      : missed
        ? "rgba(255,107,94,0.20)"
        : "rgba(94,234,212,0.38)";
    ctx.lineWidth = Math.max(5, radius * 0.16);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = done ? "#5eead4" : missed ? "#ff8a7a" : isNext ? "#a7f3ea" : "#5eead4";
    ctx.lineWidth = Math.max(2.4, radius * 0.055);
    ctx.stroke();
    // Segment ticks around the ring, like marker lights.
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + state.time * (isNext ? 0.5 : 0.08);
      const lx = Math.cos(angle) * radius;
      const ly = Math.sin(angle) * radius;
      ctx.fillStyle = isNext ? "#fff7d6" : "rgba(255,247,214,0.75)";
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(1.6, radius * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (isNext && centre.dz > 60 && centre.dz < 900) {
      ctx.fillStyle = "rgba(16,35,60,0.72)";
      const label = `${index + 1} · ${ring.label}`;
      ctx.font = "600 15px 'Avenir Next', system-ui, sans-serif";
      const w = ctx.measureText(label).width + 22;
      const lx = centre.x - w / 2;
      const ly = centre.y - radius - 34;
      ctx.beginPath();
      ctx.roundRect(lx, ly, w, 24, 12);
      ctx.fill();
      ctx.fillStyle = "#d9fff6";
      ctx.textAlign = "center";
      ctx.fillText(label, centre.x, ly + 16);
    }
  }
}

function drawFuelDrums(ctx, state) {
  FUEL_DRUMS.forEach((drum, index) => {
    if (state.drumsTaken[index]) return;
    const p = project(state, drum.x, drum.alt, drum.z);
    if (!p || p.dz > 950) return;
    const bob = Math.sin(state.time * 2.4 + index * 2) * 4;
    const s = clamp(p.scale, 0.14, 2.4);
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = "rgba(255,184,77,0.28)";
    ctx.beginPath();
    ctx.arc(0, 0, 26 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.roundRect(-11 * s, -16 * s, 22 * s, 32 * s, 5 * s);
    ctx.fill();
    ctx.fillStyle = "#b45309";
    ctx.fillRect(-11 * s, -5 * s, 22 * s, 4 * s);
    ctx.fillRect(-11 * s, 6 * s, 22 * s, 4 * s);
    ctx.fillStyle = "#fff7e6";
    ctx.font = `800 ${Math.max(9, 15 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("F", 0, 5 * s);
    ctx.restore();
  });
}

// The aircraft, seen from behind and slightly above: cream fuselage,
// teal wings, spinning prop disc, lit nav lights, exhaust shimmer.
function drawAircraft(ctx, state) {
  const cx = W / 2 + state.bank * 34;
  const cy = H * 0.585 - state.pitchVisual * 26 + Math.sin(state.time * 2.1) * 2.5;
  const s = 1.06;

  // Shadow on the ground far below, shrinking with altitude.
  const shadowAlt = groundHeight(state.x, state.z + 60);
  const shadow = project(state, state.x, shadowAlt, state.z + 60);
  if (shadow && state.alt - shadowAlt < 260) {
    const spread = clamp(120 - (state.alt - shadowAlt) * 0.32, 26, 120);
    ctx.fillStyle = "rgba(20,40,30,0.30)";
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, spread, spread * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.bank * 0.42);
  ctx.scale(s, s);

  // Propeller disc, a translucent blur ahead of the nose.
  ctx.fillStyle = "rgba(240,248,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, -34, 74, 74, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(240,248,255,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -34, 74, 74, 0, 0, Math.PI * 2);
  ctx.stroke();
  const propAngle = state.time * 46;
  ctx.strokeStyle = "rgba(30,41,59,0.55)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  for (const offset of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(propAngle + offset) * 12, -34 + Math.sin(propAngle + offset) * 12);
    ctx.lineTo(Math.cos(propAngle + offset) * 70, -34 + Math.sin(propAngle + offset) * 70);
    ctx.stroke();
  }

  // Main wing with teal tips and aileron shading.
  const wingGrad = ctx.createLinearGradient(-196, 0, 196, 0);
  wingGrad.addColorStop(0, "#0f766e");
  wingGrad.addColorStop(0.16, "#f6ead2");
  wingGrad.addColorStop(0.5, "#fff7e6");
  wingGrad.addColorStop(0.84, "#f6ead2");
  wingGrad.addColorStop(1, "#0f766e");
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-198, 26);
  ctx.quadraticCurveTo(-120, 2, -34, -6);
  ctx.lineTo(34, -6);
  ctx.quadraticCurveTo(120, 2, 198, 26);
  ctx.quadraticCurveTo(120, 34, 36, 30);
  ctx.lineTo(-36, 30);
  ctx.quadraticCurveTo(-120, 34, -198, 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(16,35,60,0.35)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Aileron hinge lines.
  ctx.strokeStyle = "rgba(16,35,60,0.28)";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 92, 14 + state.bank * side * -4);
    ctx.quadraticCurveTo(side * 150, 20, side * 192, 27);
    ctx.stroke();
  }
  // Wing stripes.
  ctx.fillStyle = "#ff6b5e";
  ctx.fillRect(-168, 12, 26, 9);
  ctx.fillRect(142, 12, 26, 9);

  // Tailplane and fin.
  ctx.fillStyle = "#f6ead2";
  ctx.beginPath();
  ctx.moveTo(-72, 86);
  ctx.quadraticCurveTo(0, 72, 72, 86);
  ctx.quadraticCurveTo(0, 96, -72, 86);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(16,35,60,0.3)";
  ctx.stroke();
  ctx.fillStyle = "#0f766e";
  ctx.beginPath();
  ctx.moveTo(-7, 88);
  ctx.quadraticCurveTo(-4, 34, 3, 18);
  ctx.quadraticCurveTo(13, 40, 12, 88);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(3, 44, 6, 0, Math.PI * 2);
  ctx.fill();

  // Fuselage, tapering from the tail toward the engine cowling.
  const bodyGrad = ctx.createLinearGradient(-30, 0, 30, 0);
  bodyGrad.addColorStop(0, "#e7d7b8");
  bodyGrad.addColorStop(0.42, "#fffaf0");
  bodyGrad.addColorStop(1, "#e2cfab");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-13, 92);
  ctx.quadraticCurveTo(-30, 40, -27, -2);
  ctx.quadraticCurveTo(-24, -40, -12, -52);
  ctx.lineTo(12, -52);
  ctx.quadraticCurveTo(24, -40, 27, -2);
  ctx.quadraticCurveTo(30, 40, 13, 92);
  ctx.quadraticCurveTo(0, 100, -13, 92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(16,35,60,0.32)";
  ctx.stroke();
  // Cheatline stripe along the body.
  ctx.fillStyle = "#14b8a6";
  ctx.beginPath();
  ctx.moveTo(-27, 8);
  ctx.quadraticCurveTo(0, 16, 27, 8);
  ctx.lineTo(28, 20);
  ctx.quadraticCurveTo(0, 28, -28, 20);
  ctx.closePath();
  ctx.fill();

  // Canopy glass with a dawn reflection.
  const glass = ctx.createLinearGradient(-16, -34, 16, 6);
  glass.addColorStop(0, "#bfe3f2");
  glass.addColorStop(0.55, "#4d7fa3");
  glass.addColorStop(1, "#2c4f6e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -14, 16.5, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath();
  ctx.ellipse(-6, -26, 5, 13, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // Pilot silhouette.
  ctx.fillStyle = "rgba(16,35,60,0.75)";
  ctx.beginPath();
  ctx.arc(0, -8, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-8, -2, 16, 10);

  // Engine cowling and spinner.
  ctx.fillStyle = "#0f766e";
  ctx.beginPath();
  ctx.ellipse(0, -48, 17, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(0, -52, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Landing gear struts and wheels, tucked under the wing.
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 40, 28);
    ctx.lineTo(side * 52, 58);
    ctx.stroke();
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.ellipse(side * 54, 64, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(side * 54, 64, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Navigation lights: red port, green starboard, white tail strobe.
  const blink = Math.sin(state.time * 5.2) > 0.55;
  ctx.fillStyle = "#ff4d4d";
  ctx.beginPath(); ctx.arc(-197, 25, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2ee66b";
  ctx.beginPath(); ctx.arc(197, 25, 5, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath(); ctx.arc(0, 96, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath(); ctx.arc(0, 96, 15, 0, Math.PI * 2); ctx.fill();
  }

  // Exhaust wisps trailing from the cowling.
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 15, -36);
    ctx.quadraticCurveTo(
      side * 26, 6 + Math.sin(state.time * 9 + side) * 4,
      side * 20, 52,
    );
    ctx.stroke();
  }
  ctx.restore();
}

// Speed streaks at the edges when the throttle is wide open.
function drawSpeedStreaks(ctx, state) {
  if (state.speed < 138) return;
  const strength = clamp((state.speed - 138) / 70, 0, 1);
  ctx.strokeStyle = `rgba(255,255,255,${0.16 + strength * 0.2})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const seed = hash2(i * 31, Math.floor(state.time * 9));
    const side = i % 2 === 0 ? 1 : -1;
    const x = W / 2 + side * (300 + seed * 300);
    const y = 90 + hash2(i, 7) * 500;
    const len = 34 + strength * 70 * seed;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * len * 0.24, y + len);
    ctx.stroke();
  }
}

export function drawWorld(ctx, state) {
  drawSky(ctx, state);
  drawFarRidges(ctx, state);
  drawTerrain(ctx, state);
  drawRunwayMarkings(ctx, state);
  drawVillages(ctx, state);
  drawTrees(ctx, state);
  drawFuelDrums(ctx, state);
  drawRings(ctx, state);
  drawAircraft(ctx, state);
  drawSpeedStreaks(ctx, state);
}

export { riverCentre };
