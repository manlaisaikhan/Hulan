// Дуу тоглуулагч: public/audio доторх mp3 файлуудыг жагсаалтаар тоглуулна.
// Файл олдохгүй бол (эсвэл тоглуулах боломжгүй бол) WebAudio synth рүү шилжинэ.
export function createMusic(tracks) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const list = (Array.isArray(tracks) && tracks.length
    ? tracks
    : [{ title: 'Бидний дуу', artist: 'Music box', src: 'audio/song.mp3' }]
  ).map((t) => ({ ...t, url: new URL(t.src, document.baseURI).href }));

  /* ---------- file player ---------- */
  let audio = null;
  let fileBroken = false;
  let fadeTimer = null;
  let trackIdx = 0;

  function ensureAudio() {
    if (audio || fileBroken) return;
    audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audio.src = list[trackIdx].url;
    audio.addEventListener('error', () => {
      fileBroken = true;
      audio = null;
      if (synthPlaying) {
        synthStop(false);
        synthStart();
      }
    });
    audio.load();
  }

  function fadeTo(target, ms) {
    if (!audio) return;
    clearInterval(fadeTimer);
    const from = audio.volume;
    const t0 = performance.now();
    fadeTimer = setInterval(() => {
      if (!audio) return clearInterval(fadeTimer);
      const k = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k >= 1) clearInterval(fadeTimer);
    }, 40);
  }

  const useFile = () => !fileBroken;

  /* ---------- synth fallback ---------- */
  let ctx = null;
  let master = null;
  let timer = null;
  let synthPlaying = false;
  let nextT = 0;
  let step = 0;
  const BPM = 72;
  const STEP = 60 / BPM / 2;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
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
  function synthInit() {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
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
      const idx2 = pattern[s];
      bell(nextT, midi(ch[idx2] + 12), s === 0 ? 0.2 : 0.13);
      if (s === 0) {
        note(nextT, midi(bass[bar]), 2.6, 0.17, 'triangle', 0.09);
        note(nextT, midi(bass[bar] + 12), 2.2, 0.05, 'sine', 0.35);
      }
      if (s === 4) bell(nextT, midi(ch[(idx2 + 1) % 4] + 12), 0.065);
      nextT += STEP;
      step++;
    }
  }
  function synthStart() {
    if (!AC) return false;
    if (!ctx) synthInit();
    if (ctx.state === 'suspended') ctx.resume();
    if (synthPlaying) return true;
    synthPlaying = true;
    nextT = ctx.currentTime + 0.08;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 1.4);
    schedule();
    timer = setInterval(schedule, 30);
    return true;
  }
  function synthStop(reset) {
    if (!synthPlaying) return false;
    synthPlaying = false;
    clearInterval(timer);
    timer = null;
    if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
    }
    if (reset) step = 0;
    return false;
  }

  /* ---------- public controls ---------- */
  function isPlaying() {
    return audio && useFile() ? !audio.paused : synthPlaying;
  }

  function loadTrack(i, autoplay) {
    trackIdx = ((i % list.length) + list.length) % list.length;
    if (useFile()) {
      ensureAudio();
      if (!audio) {
        if (autoplay) synthStart();
        return;
      }
      audio.src = list[trackIdx].url;
      audio.currentTime = 0;
      audio.volume = 0;
      audio.load();
      if (autoplay) {
        const p = audio.play();
        if (p && p.then) p.then(() => fadeTo(0.7, 700)).catch(() => {});
      }
    } else if (autoplay) {
      synthStart();
    }
  }

  function play() {
    if (isPlaying()) return true;
    if (useFile()) {
      ensureAudio();
      if (!audio) {
        synthStart();
        return true;
      }
      const p = audio.play();
      if (p && p.then) {
        p.then(() => fadeTo(0.7, 900)).catch(() => {
          if (fileBroken) synthStart();
          else if (audio) fadeTo(0.7, 400);
        });
      } else {
        fadeTo(0.7, 900);
      }
    } else {
      synthStart();
    }
    return true;
  }

  function pause() {
    if (!isPlaying()) return false;
    if (audio && useFile()) {
      audio.pause();
      clearInterval(fadeTimer);
      audio.volume = 0.7;
    } else {
      synthStop(false);
    }
    return true;
  }

  function stop() {
    if (audio && useFile()) {
      audio.pause();
      clearInterval(fadeTimer);
      audio.currentTime = 0;
      audio.volume = 0;
    }
    if (synthPlaying) synthStop(true);
    return true;
  }

  function next() {
    loadTrack(trackIdx + 1, true);
    return trackIdx;
  }
  function prev() {
    loadTrack(trackIdx - 1, true);
    return trackIdx;
  }

  return {
    play,
    pause,
    stop,
    next,
    prev,
    toggle: () => (isPlaying() ? pause() : play()),
    get playing() {
      return isPlaying();
    },
    get time() {
      return audio && useFile() ? audio.currentTime : 0;
    },
    get duration() {
      return audio && useFile() && isFinite(audio.duration) ? audio.duration : 0;
    },
    get usingFile() {
      return useFile();
    },
    get track() {
      return list[trackIdx];
    },
    get trackIndex() {
      return trackIdx;
    },
    get trackCount() {
      return list.length;
    },
  };
}
