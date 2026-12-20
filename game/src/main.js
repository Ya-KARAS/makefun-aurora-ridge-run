// Aurora Ridge Run — main loop, flight model and mission logic.
// A dawn sortie down a river valley: eight aurora rings, a thirsty
// engine, crosswind gusts, and a short far runway to finish on.
// Throttle discipline is the heart of it: climb bleeds speed, full
// power drinks the tank, and the landing wants both in hand.

import { VIEW, RINGS, FUEL_DRUMS, AIRCRAFT, COURSE } from "./config.js";
import { clamp, groundHeight, isOnRunway, windAt } from "./world.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { drawWorld } from "./render.js";
import { drawHud, drawTitle, drawDebrief, drawPaused } from "./hud.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudio();

function freshState() {
  return {
    phase: "title", // title | flying | landed | crashed
    paused: false,
    time: 0,
    elapsed: 0,
    x: 0,
    alt: AIRCRAFT.startAltitude,
    z: 40,
    speed: AIRCRAFT.startSpeed,
    throttle: AIRCRAFT.cruiseThrottle,
    bank: 0,
    pitchVisual: 0.06,
    verticalSpeed: 0,
    fuel: AIRCRAFT.tankSize,
    damage: 0,
    score: 0,
    wind: 0,
    stalled: false,
    ringsHit: RINGS.map(() => false),
    ringsMissed: RINGS.map(() => false),
    drumsTaken: FUEL_DRUMS.map(() => false),
    nextRing: 0,
    message: "",
    messageUntil: 0,
    endReason: "",
    shake: 0,
  };
}

let state = freshState();

function say(text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function startFlight() {
  const keepTime = state.time;
  state = freshState();
  state.time = keepTime;
  state.phase = "flying";
  say("Wheels up — first ring ahead", 2.6);
  audio.ensure();
}

function endFlight(phase, reason) {
  state.phase = phase;
  state.endReason = reason;
  if (phase === "landed") {
    const hit = state.ringsHit.filter(Boolean).length;
    state.score += 400 + Math.round(state.fuel) * 3;
    state.score += hit === RINGS.length ? 500 : 0;
    state.score -= Math.round(state.damage) * 4;
    audio.landed();
  }
}

// Screenshot poses: ?shot=start|play|end freezes the sortie at a
// composed moment so screenshots are real renders of this same code.
function applyShotPose(pose) {
  state = freshState();
  state.time = 12.5;
  if (pose === "start") {
    state.phase = "title";
    state.z = 468;
    state.x = -12;
    state.alt = 90;
    state.speed = 118;
    state.throttle = 0.74;
    state.bank = -0.12;
    state.pitchVisual = 0.1;
    state.elapsed = 9;
    state.fuel = 96;
    state.verticalSpeed = 4;
  } else if (pose === "play") {
    state.phase = "flying";
    state.z = RINGS[2].z - 215;
    state.x = -34;
    state.alt = 138;
    state.speed = 132;
    state.throttle = 0.82;
    state.bank = 0.34;
    state.pitchVisual = 0.14;
    state.elapsed = 47;
    state.fuel = 71;
    state.verticalSpeed = 6;
    state.ringsHit[0] = true;
    state.ringsHit[1] = true;
    state.nextRing = 2;
    state.score = 520;
    say("Mill Crossing ahead — hold the bank", 99);
  } else if (pose === "end") {
    state.phase = "landed";
    state.z = 5380;
    state.x = 2;
    state.alt = 16;
    state.speed = 68;
    state.throttle = 0.18;
    state.bank = 0.02;
    state.pitchVisual = -0.04;
    state.elapsed = 96;
    state.fuel = 34;
    state.verticalSpeed = -1;
    state.ringsHit = RINGS.map(() => true);
    state.nextRing = RINGS.length;
    state.damage = 6;
    state.score = 2840;
    state.endReason = "All eight rings threaded, and a gentle arrival on the far strip.";
  }
  state.wind = windAt(state.z, state.time);
}

const shotPose = new URLSearchParams(window.location.search).get("shot");
if (shotPose) applyShotPose(shotPose);

function updateFlight(dt) {
  const intent = input.intent();

  // Throttle is a lever, not a button: it stays where you leave it.
  state.throttle = clamp(
    state.throttle + intent.throttleDelta * dt * 0.55,
    0,
    1,
  );
  if (state.fuel <= 0) state.throttle = 0;

  // Attitude eases toward the pilot's intent; bank turns the aircraft
  // sideways across the valley, pitch trades speed for altitude.
  state.bank += (intent.bank * 0.85 - state.bank) * Math.min(1, dt * 3.2);
  state.pitchVisual += (intent.pitch * 0.55 - state.pitchVisual) * Math.min(1, dt * 2.6);

  const targetSpeed =
    38 + state.throttle * 158 - state.pitchVisual * 46 - (intent.brake ? 44 : 0);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.55);
  state.speed = clamp(state.speed, AIRCRAFT.minSpeed, AIRCRAFT.maxSpeed);

  state.stalled = state.speed < AIRCRAFT.stallSpeed && state.alt > 26;
  let climb = state.pitchVisual * state.speed * 0.34;
  if (state.stalled) climb -= 17;
  if (state.speed < 66) climb -= (66 - state.speed) * 0.22;
  state.verticalSpeed += (climb - state.verticalSpeed) * Math.min(1, dt * 2.4);
  state.alt += state.verticalSpeed * dt;
  state.alt = Math.min(state.alt, AIRCRAFT.maxAltitude);

  state.wind = windAt(state.z, state.time);
  state.x += (state.bank * state.speed * 0.42 + state.wind * 0.55) * dt;
  state.x = clamp(state.x, -COURSE.valleyHalfWidth - 60, COURSE.valleyHalfWidth + 60);
  state.z += state.speed * dt;
  state.elapsed += dt;

  // Fuel: cruise sips, full throttle gulps. The drums matter.
  state.fuel = Math.max(
    0,
    state.fuel - dt * (0.34 + state.throttle * state.throttle * 1.55),
  );
  if (state.fuel === 0 && state.throttle > 0) {
    say("Tank dry — glide her home", 3);
  }

  checkRings();
  checkDrums();
  checkGround(dt);
}

function checkRings() {
  RINGS.forEach((ring, index) => {
    if (state.ringsHit[index] || state.ringsMissed[index]) return;
    if (state.z < ring.z) return;
    const dx = state.x - ring.x;
    const dy = state.alt - ring.alt;
    const distance = Math.hypot(dx, dy);
    if (distance <= ring.radius) {
      state.ringsHit[index] = true;
      const centred = 1 - distance / ring.radius;
      const points = 150 + Math.round(centred * 110);
      state.score += points;
      say(`${ring.label} threaded  +${points}`);
      audio.ring();
    } else {
      state.ringsMissed[index] = true;
      say(`${ring.label} missed`, 2);
      audio.warn();
    }
    state.nextRing = RINGS.findIndex(
      (_, i) => !state.ringsHit[i] && !state.ringsMissed[i],
    );
    if (state.nextRing === -1) state.nextRing = RINGS.length;
  });
}

function checkDrums() {
  FUEL_DRUMS.forEach((drum, index) => {
    if (state.drumsTaken[index]) return;
    const near =
      Math.abs(state.z - drum.z) < 26 &&
      Math.hypot(state.x - drum.x, state.alt - drum.alt) < 34;
    if (near) {
      state.drumsTaken[index] = true;
      state.fuel = Math.min(AIRCRAFT.tankSize, state.fuel + 38);
      state.score += 60;
      say("Fuel drum snagged  +38 fuel");
      audio.fuel();
    }
  });
}

function checkGround(dt) {
  const ground = groundHeight(state.x, state.z);
  const runway = isOnRunway(state.x, state.z);
  const floor = runway ? 2 : ground + 3;
  if (state.alt > floor) return;

  if (runway && state.z > COURSE.finalRunway.from - 40) {
    const gentle = state.verticalSpeed > -11;
    const slowEnough = state.speed < 104;
    if (gentle && slowEnough) {
      state.alt = 8;
      endFlight(
        "landed",
        state.ringsHit.every(Boolean)
          ? "All eight rings threaded, and a gentle arrival on the far strip."
          : "Down safely on the far strip as the sun clears the ridge.",
      );
      return;
    }
    // A hard or fast arrival bounces and bends things.
    state.damage += slowEnough ? 22 : 34;
    state.shake = 1;
    state.alt = floor + 16;
    state.verticalSpeed = 7;
    state.speed *= 0.72;
    say(slowEnough ? "Hard bounce — go around" : "Too fast — brake and go around", 2.6);
    audio.warn();
    if (state.damage >= 100) {
      endFlight("crashed", "The undercarriage gave up on the far strip.");
    }
    return;
  }

  if (runway && state.z < COURSE.startRunway.to && state.elapsed < 6) {
    state.alt = Math.max(state.alt, 10);
    return;
  }

  // Terrain contact anywhere else ends the sortie.
  state.alt = floor;
  state.damage = 100;
  state.shake = 1.6;
  endFlight(
    "crashed",
    ground > 60
      ? "The ridge was higher than it looked."
      : "She settled into the valley floor the hard way.",
  );
  audio.warn();
}

function update(dt) {
  state.time += dt;
  if (shotPose) return; // frozen pose for screenshots

  if (input.consumePress("m")) {
    audio.ensure();
    say(audio.toggleMute() ? "Sound off" : "Sound on", 1.4);
  }
  if (input.consumePress("p") && state.phase === "flying") {
    state.paused = !state.paused;
  }
  if (input.consumePress("r") && state.phase !== "title") {
    startFlight();
    return;
  }
  if (state.phase === "title") {
    // A slow cinematic drift behind the title card.
    state.z += dt * 26;
    if (state.z > 620) state.z = 40;
    state.alt = 84 + Math.sin(state.time * 0.4) * 7;
    state.bank = Math.sin(state.time * 0.3) * 0.16;
    state.wind = windAt(state.z, state.time);
    if (input.consumePress("enter") || input.consumePress(" ")) startFlight();
    return;
  }
  if (state.paused) return;
  if (state.phase === "flying") {
    updateFlight(dt);
  } else {
    // After landing or crashing, roll to a stop.
    state.speed = Math.max(0, state.speed - dt * 26);
    state.z += state.speed * dt;
    state.throttle = 0;
  }
  audio.update(state.throttle, state.speed, state.phase === "flying" && !state.paused);
}

canvas.addEventListener("pointerdown", () => {
  audio.ensure();
  if (state.phase === "title" && !shotPose) startFlight();
});
window.addEventListener("keydown", () => audio.ensure(), { once: true });

let lastStamp = performance.now();
function frame(stamp) {
  const dt = clamp((stamp - lastStamp) / 1000, 0, 0.05);
  lastStamp = stamp;
  update(dt);
  input.endFrame();

  ctx.save();
  if (state.shake > 0.01) {
    const amount = state.shake * 7;
    ctx.translate(
      (Math.random() - 0.5) * amount,
      (Math.random() - 0.5) * amount,
    );
    state.shake *= Math.pow(0.02, dt);
  }
  drawWorld(ctx, state);
  ctx.restore();

  drawHud(ctx, state);
  if (state.phase === "title") drawTitle(ctx, state);
  if (state.phase === "landed" || state.phase === "crashed") drawDebrief(ctx, state);
  if (state.paused) drawPaused(ctx);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
