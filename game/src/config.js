// Aurora Ridge Run — course and aircraft tuning constants.
// One dawn sortie: lift off the valley strip, thread eight aurora rings
// strung along the river, watch the fuel gauge, then put her back down
// gently on the far runway before the tank runs dry.

export const VIEW = {
  width: 1280,
  height: 720,
  horizon: 318,
  focal: 640,
};

export const COURSE = {
  length: 5900,
  startRunway: { from: -260, to: 460, halfWidth: 19 },
  finalRunway: { from: 5150, to: 5780, halfWidth: 21 },
  valleyHalfWidth: 230,
};

export const AIRCRAFT = {
  minSpeed: 34,
  maxSpeed: 196,
  stallSpeed: 58,
  cruiseThrottle: 0.68,
  maxAltitude: 340,
  startAltitude: 42,
  startSpeed: 104,
  tankSize: 100,
};

export const PALETTE = {
  ink: "#10233c",
  paper: "#fff7e6",
  amber: "#ffb84d",
  aurora: "#5eead4",
  auroraDeep: "#14b8a6",
  coral: "#ff6b5e",
  skyTop: "#274b7a",
  skyMid: "#7fb2d9",
  dawn: "#ffd9a0",
};

// Eight rings follow the river bend. Each entry is distance along the
// course, lateral offset from the centreline, and centre altitude.
// Later rings sit higher and further off-line, so the pilot must trade
// throttle against climb instead of simply holding one heading.
export const RINGS = [
  { z: 780, x: -18, alt: 92, radius: 34, label: "River Gate" },
  { z: 1330, x: 44, alt: 118, radius: 33, label: "Pine Bend" },
  { z: 1880, x: -58, alt: 146, radius: 32, label: "Mill Crossing" },
  { z: 2430, x: 26, alt: 108, radius: 31, label: "Low Bridge" },
  { z: 2980, x: 72, alt: 162, radius: 30, label: "Aurora Shelf" },
  { z: 3530, x: -72, alt: 138, radius: 30, label: "Shepherd's Turn" },
  { z: 4080, x: -24, alt: 184, radius: 29, label: "Cloud Stair" },
  { z: 4620, x: 12, alt: 126, radius: 31, label: "Home Gate" },
];

// Golden fuel drums hang beside three rings. Brushing one tops the tank
// up; chasing every drum costs time and altitude, so it is a decision,
// not a chore.
export const FUEL_DRUMS = [
  { z: 1600, x: -86, alt: 128 },
  { z: 3260, x: 96, alt: 150 },
  { z: 4340, x: -52, alt: 158 },
];

export const MISSION_NOTES = [
  "Thread all 8 aurora rings along the river.",
  "Keep speed above the stall; climb bleeds speed.",
  "Fuel burns faster at full throttle — drums refill it.",
  "Land on the far runway: slow, level, gentle.",
];

export const CONTROLS = [
  ["W / S", "throttle up / down"],
  ["A / D or ← →", "bank left / right"],
  ["↑ / ↓", "climb / descend"],
  ["Mouse", "steer toward the pointer"],
  ["Shift", "air brake"],
  ["P", "pause"],
  ["M", "mute"],
  ["R", "restart the sortie"],
];
