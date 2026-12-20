// Input: keyboard for throttle and attitude, mouse as a gentle
// steering pointer. Both feed the same intent object each frame.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, down: false };
  const pressed = new Set();

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.key.toLowerCase());
  });
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener("pointerdown", () => { mouse.down = true; });
  window.addEventListener("pointerup", () => { mouse.down = false; });
  canvas.addEventListener("pointerleave", () => { mouse.active = false; });

  function intent() {
    let bank = 0;
    let pitch = 0;
    let throttleDelta = 0;
    if (keys.has("a") || keys.has("arrowleft")) bank -= 1;
    if (keys.has("d") || keys.has("arrowright")) bank += 1;
    if (keys.has("arrowup")) pitch += 1;
    if (keys.has("arrowdown")) pitch -= 1;
    if (keys.has("w")) throttleDelta += 1;
    if (keys.has("s")) throttleDelta -= 1;
    // Mouse steering only bites while the pointer is held or moved
    // well off centre, so keyboard pilots are never fought.
    if (mouse.active && (mouse.down || Math.abs(mouse.x) > 0.22)) {
      bank += mouse.x * 0.9;
    }
    if (mouse.active && mouse.down) {
      pitch += -mouse.y * 0.8;
    }
    return {
      bank: Math.max(-1.25, Math.min(1.25, bank)),
      pitch: Math.max(-1.25, Math.min(1.25, pitch)),
      throttleDelta,
      brake: keys.has("shift"),
    };
  }

  function consumePress(key) {
    if (pressed.has(key)) {
      pressed.delete(key);
      return true;
    }
    return false;
  }

  function endFrame() {
    pressed.clear();
  }

  return { intent, consumePress, endFrame, mouse };
}
