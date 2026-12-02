export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let isMuted = false;
  let lastShot = -Infinity;

  // Call directly from the application's pointerdown or keydown handler.
  function unlock() {
    try {
      if (!ctx) {
        const AudioContextClass =
          globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioContextClass) return false;
        ctx = new AudioContextClass();
      }
      if (!master) {
        master = ctx.createGain();
        master.gain.value = isMuted ? 0 : 0.55;
        master.connect(ctx.destination);
      }
      if (!noiseBuffer) {
        noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.6),
          ctx.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        let seed = 0x73a91e25;
        for (let i = 0; i < samples.length; i += 1) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          samples[i] = seed / 2147483648 - 1;
        }
      }
      if (ctx.state === 'suspended') {
        const resume = ctx.resume();
        if (resume && typeof resume.catch === 'function') {
          resume.catch(() => {});
        }
      }
      return ctx.state !== 'closed';
    } catch {
      return false;
    }
  }

  function setMuted(value) {
    isMuted = Boolean(value);
    try {
      if (!ctx || !master || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(isMuted ? 0 : 0.55, now, 0.008);
    } catch {
      // Audio availability must never interrupt the game.
    }
  }

  function ready() {
    return Boolean(ctx && master && !isMuted && ctx.state === 'running');
  }

  function guarded(effect) {
    return (...args) => {
      try {
        if (ready()) effect(...args);
      } catch {
        // Browsers may revoke audio access at any time.
      }
    };
  }

  function tone(frequency, endFrequency, duration, volume,
    type = 'sine', delay = 0) {
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, endFrequency), start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, volume), start + Math.min(0.004, duration / 4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.onended = () => {
      try {
        oscillator.disconnect();
        envelope.disconnect();
      } catch {}
    };
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  }

  function noise(duration, volume, cutoff = 1800, delay = 0) {
    if (!noiseBuffer) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const envelope = ctx.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(80, cutoff * 0.15), start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(master);
    source.onended = () => {
      try {
        source.disconnect();
        filter.disconnect();
        envelope.disconnect();
      } catch {}
    };
    source.start(start);
    source.stop(start + duration + 0.01);
  }

  function arpeggio(notes, spacing, duration, volume, type = 'sine') {
    notes.forEach((frequency, index) => {
      tone(frequency, frequency * 0.99, duration, volume,
        type, index * spacing);
    });
  }

  const shoot = guarded(() => {
    if (ctx.currentTime - lastShot < 0.04) return;
    lastShot = ctx.currentTime;
    tone(880, 440, 0.06, 0.035, 'square');
  });

  const enemyDie = guarded((size = 16) => {
    const weight = Math.max(0.5, Math.min(3, Number(size) / 16 || 1));
    noise(0.07 + weight * 0.035, 0.065, 2200);
    tone(170 / Math.sqrt(weight), 42, 0.12 + weight * 0.025, 0.08);
  });

  const playerHit = guarded(() => {
    noise(0.24, 0.18, 3200);
    tone(220, 38, 0.35, 0.15, 'sawtooth');
  });

  const pickup = guarded(() => {
    tone(660, 990, 0.085, 0.065);
  });

  const forge = guarded(() => {
    arpeggio([330, 440, 554.37, 880], 0.065, 0.18, 0.095, 'triangle');
    tone(110, 220, 0.3, 0.065);
  });

  const waveClear = guarded(() => {
    arpeggio([392, 523.25, 659.25, 1046.5], 0.09, 0.24, 0.075);
  });

  const bossAlarm = guarded(() => {
    tone(146.83, 146.83, 0.26, 0.09, 'sawtooth');
    tone(207.65, 207.65, 0.26, 0.09, 'sawtooth', 0.31);
    tone(146.83, 146.83, 0.3, 0.075, 'sawtooth', 0.62);
  });

  const gameOver = guarded(() => {
    arpeggio([440, 349.23, 293.66, 220, 146.83],
      0.16, 0.32, 0.1, 'triangle');
  });

  const uiClick = guarded(() => {
    tone(520, 780, 0.045, 0.05, 'triangle');
  });

  const bomb = guarded(() => {
    noise(0.52, 0.22, 4000);
    tone(150, 25, 0.6, 0.22, 'sine');
    tone(740, 100, 0.25, 0.06, 'triangle');
  });

  return {
    unlock,
    setMuted,
    muted: () => isMuted,
    shoot,
    enemyDie,
    playerHit,
    pickup,
    forge,
    waveClear,
    bossAlarm,
    gameOver,
    uiClick,
    bomb
  };
}
