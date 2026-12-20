// World model: the valley, its river, ridges, villages and runways.
// Everything is a pure function of course coordinates so the renderer,
// the collision check and the minimap all agree about the terrain.

import { COURSE } from "./config.js";

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Deterministic hash noise: the same valley on every load, no assets.
export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function riverCentre(z) {
  return Math.sin(z * 0.0016) * 74 + Math.sin(z * 0.00043 + 1.7) * 38;
}

// Ground height in metres. The valley floor is gentle farmland; the
// ridges climb steeply past |x| = 150 and carry snow near the top.
export function groundHeight(x, z) {
  const side = Math.max(0, Math.abs(x) - 132) / 150;
  const ridge = Math.pow(side, 1.55) * 72;
  const rolling =
    Math.sin(z * 0.004 + x * 0.01) * 5 +
    Math.sin(z * 0.011 - x * 0.006) * 3;
  const riverCut = Math.max(0, 1 - Math.abs(x - riverCentre(z)) / 46) * -4;
  return Math.max(0, ridge + rolling + riverCut);
}

export function isOnRunway(x, z) {
  const start = COURSE.startRunway;
  const final = COURSE.finalRunway;
  const onStart = z >= start.from && z <= start.to && Math.abs(x) <= start.halfWidth;
  const onFinal = z >= final.from && z <= final.to && Math.abs(x) <= final.halfWidth;
  return onStart || onFinal;
}

// What the ground is made of at a point; the renderer colours by this.
export function groundKind(x, z) {
  if (isOnRunway(x, z)) return "runway";
  const riverDist = Math.abs(x - riverCentre(z));
  if (riverDist < 17) return "river";
  if (riverDist < 23) return "shore";
  const h = groundHeight(x, z);
  if (h > 64) return "snow";
  if (h > 38) return "rock";
  if (h > 16) return "pine";
  const field = Math.floor((x + 400) / 64) + Math.floor(z / 92) * 7;
  const pick = hash2(field, Math.floor(z / 92));
  if (pick < 0.34) return "meadow";
  if (pick < 0.58) return "wheat";
  if (pick < 0.8) return "pasture";
  return "ploughed";
}

export const GROUND_COLOURS = {
  river: ["#3d7ea6", "#4d93bd"],
  shore: ["#d9c08a", "#e6cf9c"],
  snow: ["#eef4f8", "#ffffff"],
  rock: ["#6d6a63", "#7c786e"],
  pine: ["#2f5d46", "#38694f"],
  meadow: ["#6fae5a", "#7dbc66"],
  wheat: ["#d9b45c", "#e5c26e"],
  pasture: ["#8fbf6a", "#9ccb77"],
  ploughed: ["#9a6b4a", "#a97a55"],
  runway: ["#3c4148", "#454b53"],
};

// Village clusters and lone barns give the valley scale from the air.
export const VILLAGES = [
  { z: 1050, x: 118, houses: 9, name: "Millbrook" },
  { z: 2210, x: -128, houses: 12, name: "Low Bridge" },
  { z: 3420, x: 126, houses: 8, name: "Shepherd's Rest" },
  { z: 4860, x: -104, houses: 10, name: "Home Field" },
];

export function villageHouses(village) {
  const houses = [];
  for (let i = 0; i < village.houses; i++) {
    const a = hash2(i * 3 + 1, village.z);
    const b = hash2(i * 7 + 2, village.z);
    houses.push({
      x: village.x + (a - 0.5) * 64,
      z: village.z + (b - 0.5) * 110,
      w: 9 + a * 7,
      tone: b,
    });
  }
  return houses;
}

// Wind drifts across the valley in slow gusts; the HUD shows it and
// the aircraft feels it as a gentle sideways push.
export function windAt(z, time) {
  return Math.sin(z * 0.0009 + time * 0.14) * 6 + Math.sin(time * 0.05) * 3;
}
