// Зөөлөн Music-box дуу. Бичлэг чимээгүй байсан тул WebAudio-аар шууд үүсгэнэ.
export function createMusic() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  let timer = null;
  let playing = false;
  let nextT = 0;
  let step = 0;

  const BPM = 72;
  const STEP = 60 / BPM / 2; // наймны нэг
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  // F — C/E — Dm7 — Bb (дулаан, гуниггүй эргэлт)
  const chords = [
    [53, 57, 60, 64],
    [52, 55, 60, 64],
    [50, 53, 57, 60],
    [46, 50, 53, 57],
  ];
  const bass = [41, 40, 38, 34];
  const pattern = [0, 1, 2, 3, 2, 1, 2, 3];

  function note(time, freq, dur, gain, type = 'sine', attack = 0.006) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(gain, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(master);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  function bell(time, freq, gain) {
    note(time, freq, 1.7, gain);
    note(time, freq * 2, 0.7, gain * 0.22);
    note(time, freq * 3.01, 0.26, gain * 0.07);
  }

  function init() {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // бяцхан echo: дуу тэнгэрт хөвөх мэдрэмж өгнө
    const send = ctx.createGain();
    send.gain.value = 0.3;
    master.connect(send);
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.44;
    send.connect(delay);
    const fb = ctx.createGain();
    fb.gain.value = 0.34;
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(master);
  }

  function schedule() {
    while (nextT < ctx.currentTime + 0.16) {
      const bar = Math.floor(step / 8) % 4;
      const s = step % 8;
      const ch = chords[bar];
      const idx = pattern[s];
      bell(nextT, midi(ch[idx] + 12), s === 0 ? 0.2 : 0.13);
      if (s === 0) {
        note(nextT, midi(bass[bar]), 2.6, 0.17, 'triangle', 0.09);
        note(nextT, midi(bass[bar] + 12), 2.2, 0.05, 'sine', 0.35);
      }
      if (s === 4) bell(nextT, midi(ch[(idx + 1) % 4] + 12), 0.065);
      nextT += STEP;
      step++;
    }
  }

  function start() {
    if (!AC) return false;
    if (!ctx) init();
    if (ctx.state === 'suspended') ctx.resume();
    if (playing) return true;
    playing = true;
    nextT = ctx.currentTime + 0.08;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 1.4);
    schedule();
    timer = setInterval(schedule, 30);
    return true;
  }

  function stop() {
    if (!playing) return false;
    playing = false;
    clearInterval(timer);
    timer = null;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
    return false;
  }

  return {
    start,
    stop,
    toggle: () => (playing ? stop() : start()),
    get playing() {
      return playing;
    },
  };
}
