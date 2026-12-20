// Sound: a small WebAudio engine hum, wind rush and chime set.
// Everything is synthesised; the game ships no audio files and makes
// no network requests. Sound starts on the first key or click, as
// browsers require a gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();

    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseLength = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function update(throttle, speed, running) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const engineLevel = muted || !running ? 0 : 0.015 + throttle * 0.05;
    const windLevel = muted || !running ? 0 : Math.min(0.05, speed / 4200);
    engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
    windGain.gain.setTargetAtTime(windLevel, t, 0.2);
    engineOsc.frequency.setTargetAtTime(52 + throttle * 74, t, 0.1);
  }

  function chime(base, steps) {
    if (!ensure() || muted) return;
    steps.forEach((step, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = base * Math.pow(2, step / 12);
      const at = ctx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.5);
    });
  }

  return {
    ensure,
    update,
    ring: () => chime(660, [0, 4, 7]),
    fuel: () => chime(440, [0, 7]),
    warn: () => chime(196, [0, 0]),
    landed: () => chime(523, [0, 4, 7, 12]),
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() { return muted; },
  };
}
