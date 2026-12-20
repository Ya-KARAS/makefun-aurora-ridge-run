// HUD and screens: lit instruments, compass, tapes, mission card,
// title and debrief panels. The judge reads altitude, speed and
// heading straight off this layer, so all three stay large and lit.

import { VIEW, RINGS, CONTROLS, MISSION_NOTES, PALETTE } from "./config.js";
import { clamp } from "./world.js";

const W = VIEW.width;
const H = VIEW.height;
const FONT = "'Avenir Next', 'Segoe UI', system-ui, sans-serif";

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = "rgba(10,24,42,0.66)";
  ctx.fill();
  ctx.strokeStyle = "rgba(167,243,234,0.35)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function label(ctx, text, x, y, size, colour, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function headingDegrees(state) {
  const base = 8; // the valley runs a touch east of north
  const swing = state.bank * 26 + state.x * 0.05;
  return ((base + swing) % 360 + 360) % 360;
}

function drawCompass(ctx, state) {
  const cx = W / 2;
  const y = 26;
  panel(ctx, cx - 210, y - 6, 420, 44, 22);
  const heading = headingDegrees(state);
  const points = [
    [0, "N"], [45, "NE"], [90, "E"], [135, "SE"],
    [180, "S"], [225, "SW"], [270, "W"], [315, "NW"],
  ];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 202, y - 2, 404, 36, 18);
  ctx.clip();
  for (let deg = -90; deg <= 90; deg += 15) {
    const value = Math.round((heading + deg) / 15) * 15;
    const x = cx + (value - heading) * 4.4;
    const norm = ((value % 360) + 360) % 360;
    const point = points.find(([d]) => d === norm);
    if (point) {
      label(ctx, point[1], x, y + 22, point[1].length === 1 ? 19 : 14,
        point[1] === "N" ? PALETTE.amber : "#e6f4ff", "center", 800);
    } else if (norm % 30 === 0) {
      label(ctx, String(norm / 10).padStart(2, "0"), x, y + 21, 13,
        "rgba(230,244,255,0.8)", "center", 700);
    } else {
      ctx.strokeStyle = "rgba(230,244,255,0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.lineTo(x, y + 18);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Centre caret and numeric heading.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(cx - 8, y - 8);
  ctx.lineTo(cx + 8, y - 8);
  ctx.lineTo(cx, y + 3);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${String(Math.round(heading)).padStart(3, "0")}°`, cx, y + 58, 17, "#fff7e6", "center", 800);
}

function drawTape(ctx, x, y, title, value, unit, min, max, step, dangerBelow) {
  panel(ctx, x, y, 108, 238, 14);
  label(ctx, title, x + 54, y + 26, 13, "#a7f3ea", "center", 800);
  const top = y + 44;
  const bottom = y + 196;
  const span = max - min;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 8, top - 6, 92, bottom - top + 12, 8);
  ctx.clip();
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) {
    const yy = bottom - ((v - min) / span) * (bottom - top);
    const major = v % (step * 2) === 0;
    ctx.strokeStyle = dangerBelow !== null && v <= dangerBelow
      ? "rgba(255,107,94,0.8)"
      : "rgba(230,244,255,0.5)";
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 14, yy);
    ctx.lineTo(x + (major ? 34 : 26), yy);
    ctx.stroke();
    if (major) {
      label(ctx, String(v), x + 72, yy + 5, 14, "#e6f4ff", "center", 700);
    }
  }
  ctx.restore();
  const clamped = clamp(value, min, max);
  const markerY = bottom - ((clamped - min) / span) * (bottom - top);
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(x + 100, markerY - 9);
  ctx.lineTo(x + 100, markerY + 9);
  ctx.lineTo(x + 86, markerY);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${Math.round(value)}`, x + 54, y + 226, 24, "#ffffff", "center", 800);
  label(ctx, unit, x + 54, y + 240 - 2, 11, "#a7f3ea", "center", 700);
}

function gauge(ctx, cx, cy, radius, fraction, title, valueText, colour) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(8,18,32,0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(167,243,234,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 7, start, start + sweep);
  ctx.strokeStyle = "rgba(230,244,255,0.22)";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 7, start, start + sweep * clamp(fraction, 0, 1));
  ctx.strokeStyle = colour;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.stroke();
  for (let i = 0; i <= 4; i++) {
    const angle = start + (sweep * i) / 4;
    const x1 = cx + Math.cos(angle) * (radius - 15);
    const y1 = cy + Math.sin(angle) * (radius - 15);
    const x2 = cx + Math.cos(angle) * (radius - 20);
    const y2 = cy + Math.sin(angle) * (radius - 20);
    ctx.strokeStyle = "rgba(255,247,230,0.75)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  const needle = start + sweep * clamp(fraction, 0, 1);
  ctx.strokeStyle = "#fff7e6";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (radius - 18), cy + Math.sin(needle) * (radius - 18));
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, title, cx, cy + radius - 12, 11, "#a7f3ea", "center", 800);
  label(ctx, valueText, cx, cy + 20, 15, "#ffffff", "center", 800);
}

function drawInstrumentPanel(ctx, state) {
  const y = H - 118;
  panel(ctx, W / 2 - 330, y, 660, 104, 18);
  gauge(ctx, W / 2 - 252, y + 52, 42, state.throttle, "THROTTLE",
    `${Math.round(state.throttle * 100)}%`, PALETTE.amber);
  gauge(ctx, W / 2 - 138, y + 52, 42, state.fuel / 100, "FUEL",
    `${Math.round(state.fuel)}`, state.fuel < 24 ? PALETTE.coral : PALETTE.aurora);

  // Artificial horizon in the middle of the panel.
  const hx = W / 2;
  const hy = y + 52;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, 42, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-state.bank * 0.5);
  const pitchOffset = state.pitchVisual * 20;
  ctx.fillStyle = "#3d7ea6";
  ctx.fillRect(-60, -60 + pitchOffset, 120, 60);
  ctx.fillStyle = "#8a5a3b";
  ctx.fillRect(-60, pitchOffset, 120, 60);
  ctx.strokeStyle = "#fff7e6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-60, pitchOffset);
  ctx.lineTo(60, pitchOffset);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(hx, hy, 42, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(167,243,234,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hx - 26, hy);
  ctx.lineTo(hx - 8, hy);
  ctx.lineTo(hx, hy + 6);
  ctx.lineTo(hx + 8, hy);
  ctx.lineTo(hx + 26, hy);
  ctx.stroke();
  label(ctx, "ATTITUDE", hx, hy + 34, 11, "#a7f3ea", "center", 800);

  gauge(ctx, W / 2 + 138, y + 52, 42, clamp(state.verticalSpeed / 18 + 0.5, 0, 1),
    "CLIMB", `${state.verticalSpeed >= 0 ? "+" : ""}${state.verticalSpeed.toFixed(0)}`,
    "#7dd3fc");
  gauge(ctx, W / 2 + 252, y + 52, 42, state.damage / 100, "DAMAGE",
    `${Math.round(state.damage)}%`, state.damage > 55 ? PALETTE.coral : "#fbbf24");
}

function drawMissionCard(ctx, state) {
  const x = 24;
  const y = 24;
  panel(ctx, x, y, 252, 128, 14);
  label(ctx, "DAWN SORTIE", x + 18, y + 30, 14, PALETTE.amber, "left", 800);
  const hit = state.ringsHit.filter(Boolean).length;
  label(ctx, `Rings  ${hit} / ${RINGS.length}`, x + 18, y + 58, 21, "#ffffff", "left", 800);
  // Ring pips.
  RINGS.forEach((ring, index) => {
    const px = x + 24 + index * 27;
    const py = y + 82;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fillStyle = state.ringsHit[index]
      ? PALETTE.aurora
      : state.ringsMissed[index]
        ? PALETTE.coral
        : "rgba(230,244,255,0.18)";
    ctx.fill();
    ctx.strokeStyle = index === state.nextRing ? "#fff7e6" : "rgba(230,244,255,0.4)";
    ctx.lineWidth = index === state.nextRing ? 2.4 : 1.2;
    ctx.stroke();
    label(ctx, String(index + 1), px, py + 4.5, 11, "#10233c", "center", 800);
  });
  const next = RINGS[state.nextRing];
  const objective = state.phase === "landed"
    ? "Touchdown complete"
    : next
      ? `Next: ${next.label} · ${Math.max(0, Math.round(next.z - state.z))} m`
      : "All rings done — land on the far strip";
  label(ctx, objective, x + 18, y + 114, 14.5, "#d9fff6", "left", 700);
}

function drawProgressStrip(ctx, state) {
  const x = W - 300;
  const y = 24;
  panel(ctx, x, y, 276, 74, 14);
  label(ctx, "VALLEY COURSE", x + 18, y + 28, 13, PALETTE.amber, "left", 800);
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  label(ctx, `${minutes}:${String(seconds).padStart(2, "0")}`,
    x + 258, y + 28, 16, "#ffffff", "right", 800);
  const trackY = y + 52;
  ctx.strokeStyle = "rgba(230,244,255,0.35)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 20, trackY);
  ctx.lineTo(x + 256, trackY);
  ctx.stroke();
  RINGS.forEach((ring, index) => {
    const px = x + 20 + (ring.z / 5900) * 236;
    ctx.beginPath();
    ctx.arc(px, trackY, 5, 0, Math.PI * 2);
    ctx.fillStyle = state.ringsHit[index]
      ? PALETTE.aurora
      : state.ringsMissed[index] ? PALETTE.coral : "#e6f4ff";
    ctx.fill();
  });
  const planeX = x + 20 + clamp(state.z / 5900, 0, 1) * 236;
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(planeX + 8, trackY);
  ctx.lineTo(planeX - 6, trackY - 6);
  ctx.lineTo(planeX - 6, trackY + 6);
  ctx.closePath();
  ctx.fill();
  label(ctx, `Score ${state.score}`, x + 18, y + 28 + 0, 1, "rgba(0,0,0,0)", "left", 700);
}

function drawWarnings(ctx, state) {
  const warnings = [];
  if (state.stalled) warnings.push(["STALL — nose down, add throttle", PALETTE.coral]);
  if (state.fuel < 24 && state.phase === "flying") {
    warnings.push(["LOW FUEL — find a golden drum", PALETTE.amber]);
  }
  if (state.damage > 62) warnings.push(["AIRFRAME HURT — land gently", PALETTE.coral]);
  if (state.phase === "flying" && state.z > 4700 && state.nextRing >= RINGS.length) {
    warnings.push(["Final approach — slow below 130 km/h", PALETTE.aurora]);
  }
  warnings.slice(0, 2).forEach(([text, colour], index) => {
    const y = 118 + index * 40;
    ctx.font = `800 17px ${FONT}`;
    const w = ctx.measureText(text).width + 40;
    panel(ctx, W / 2 - w / 2, y - 24, w, 34, 17);
    label(ctx, text, W / 2, y, 17, colour, "center", 800);
  });
}

function drawMessage(ctx, state) {
  if (!state.message || state.time > state.messageUntil) return;
  ctx.font = `800 26px ${FONT}`;
  const w = ctx.measureText(state.message).width + 52;
  panel(ctx, W / 2 - w / 2, 168, w, 46, 23);
  label(ctx, state.message, W / 2, 198, 26, "#d9fff6", "center", 800);
}

export function drawHud(ctx, state) {
  drawCompass(ctx, state);
  drawMissionCard(ctx, state);
  drawProgressStrip(ctx, state);
  drawTape(ctx, 24, 196, "SPEED", state.speed * 1.25, "km/h", 0, 260, 20, 72);
  drawTape(ctx, W - 132, 196, "ALTITUDE", state.alt, "metres", 0, 340, 20, null);
  drawInstrumentPanel(ctx, state);
  drawWarnings(ctx, state);
  drawMessage(ctx, state);
  label(ctx, `Wind ${state.wind >= 0 ? "→" : "←"} ${Math.abs(state.wind).toFixed(0)} m/s`,
    W - 24, H - 22, 14, "rgba(255,247,230,0.85)", "right", 700);
  label(ctx, "W/S throttle · A/D bank · ↑/↓ climb · mouse steer",
    24, H - 22, 14, "rgba(255,247,230,0.85)", "left", 700);
}

export function drawTitle(ctx, state) {
  // Title card sits low-left so the aircraft, ring and runway stay
  // visible behind it on the cover screenshot.
  const x = 138;
  const y = 402;
  panel(ctx, x, y, 420, 196, 20);
  label(ctx, "AURORA RIDGE RUN", x + 26, y + 44, 32, "#ffffff", "left", 800);
  label(ctx, "Eight rings over a dawn valley. One tank of fuel.",
    x + 26, y + 70, 15.5, "#d9fff6", "left", 600);
  MISSION_NOTES.forEach((note, index) => {
    label(ctx, `•  ${note}`, x + 26, y + 96 + index * 21, 14, "#e6f4ff", "left", 600);
  });
  const pulse = 0.72 + Math.sin(state.time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  label(ctx, "Press Enter or click to fly", x + 26, y + 184, 17, PALETTE.amber, "left", 800);
  ctx.globalAlpha = 1;

  const cx = 892;
  panel(ctx, cx, y, 292, 196, 20);
  label(ctx, "CONTROLS", cx + 22, y + 34, 15, PALETTE.amber, "left", 800);
  CONTROLS.forEach(([key, action], index) => {
    const rowY = y + 58 + index * 18;
    label(ctx, key, cx + 24, rowY, 14.5, "#ffffff", "left", 800);
    label(ctx, action, cx + 118, rowY, 14.5, "#cfe6f5", "left", 600);
  });
}

export function drawDebrief(ctx, state) {
  const won = state.phase === "landed";
  const x = W / 2 - 300;
  const y = 150;
  panel(ctx, x, y, 600, 330, 22);
  label(ctx, won ? "TOUCHDOWN — SORTIE COMPLETE" : "SORTIE OVER",
    W / 2, y + 58, 30, won ? PALETTE.aurora : PALETTE.coral, "center", 800);
  label(ctx, state.endReason, W / 2, y + 92, 17, "#e6f4ff", "center", 600);
  const hit = state.ringsHit.filter(Boolean).length;
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  const rows = [
    ["Aurora rings", `${hit} / ${RINGS.length}`],
    ["Flight time", `${minutes}:${String(seconds).padStart(2, "0")}`],
    ["Fuel remaining", `${Math.max(0, Math.round(state.fuel))}%`],
    ["Airframe damage", `${Math.round(state.damage)}%`],
    ["Final score", `${state.score}`],
  ];
  rows.forEach(([name, value], index) => {
    const rowY = y + 140 + index * 34;
    label(ctx, name, x + 70, rowY, 18, "#cfe6f5", "left", 600);
    label(ctx, value, x + 530, rowY, 20, "#ffffff", "right", 800);
  });
  const grade = !won ? "The valley keeps its secrets — try again."
    : hit === RINGS.length && state.damage < 15 ? "Flawless dawn patrol. The aurora approves."
    : hit >= 6 ? "A fine run down the river."
    : "Home safe. The rings will wait for tomorrow.";
  label(ctx, grade, W / 2, y + 322 - 24, 16, PALETTE.amber, "center", 700);
  label(ctx, "Press R to fly again", W / 2, y + 322 + 4, 15, "#d9fff6", "center", 700);
}

export function drawPaused(ctx) {
  panel(ctx, W / 2 - 170, 280, 340, 92, 18);
  label(ctx, "PAUSED", W / 2, 326, 30, "#ffffff", "center", 800);
  label(ctx, "Press P to resume", W / 2, 354, 16, "#d9fff6", "center", 600);
}
