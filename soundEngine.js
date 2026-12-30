// Sound Engine for Teams Sound Stickers
// Supports built-in Web Audio API presets (zero external files) + custom uploaded audio DataURLs.

window.TeamsStickerSoundEngine = (() => {
  let audioCtx = null;

  function getCtx() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playCustomDataUrl(dataUrl, volume = 0.8) {
    return new Promise((resolve, reject) => {
      const audio = new Audio(dataUrl);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.onended = resolve;
      audio.onerror = reject;
      audio.play().catch(reject);
    });
  }

  function playPreset(presetName, volume = 0.8) {
    const ctx = getCtx();
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.value = Math.max(0, Math.min(1, volume));
    masterGain.connect(ctx.destination);

    switch (presetName) {
      case "pop": {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(750, now + 0.08);
        g.gain.setValueAtTime(0.6, now);
        g.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.connect(g).connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }

      case "rimshot": {
        // Ba-dum-tss!
        playDrumHit(ctx, masterGain, now, 180, 0.08);
        playDrumHit(ctx, masterGain, now + 0.16, 150, 0.09);
        playHiHat(ctx, masterGain, now + 0.34, 0.25);
        break;
      }

      case "airhorn": {
        [370, 466, 554].forEach((freq) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.25, now);
          g.gain.setValueAtTime(0.25, now + 0.35);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
          osc.connect(g).connect(masterGain);
          osc.start(now);
          osc.stop(now + 0.56);
        });
        break;
      }

      case "sad": {
        // Wah-wah-wah-waaaah
        const notes = [311.13, 293.66, 277.18, 261.63];
        notes.forEach((freq, idx) => {
          const start = now + idx * 0.28;
          const dur = idx === 3 ? 0.6 : 0.24;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, start);
          if (idx === 3) {
            osc.frequency.linearRampToValueAtTime(freq - 18, start + dur);
          }
          g.gain.setValueAtTime(0.45, start);
          g.gain.exponentialRampToValueAtTime(0.01, start + dur);
          osc.connect(g).connect(masterGain);
          osc.start(start);
          osc.stop(start + dur + 0.02);
        });
        break;
      }

      case "ding": {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now);
        g.gain.setValueAtTime(0.5, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(g).connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.56);
        break;
      }

      case "wow": {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.18);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.36);
        g.gain.setValueAtTime(0.45, now);
        g.gain.exponentialRampToValueAtTime(0.01, now + 0.38);
        osc.connect(g).connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }

      case "applause": {
        for (let i = 0; i < 8; i++) {
          playHiHat(ctx, masterGain, now + i * 0.06, 0.08);
        }
        break;
      }

      case "none":
      default:
        break;
    }
  }

  function playDrumHit(ctx, dest, start, freq, dur) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(55, start + dur);
    g.gain.setValueAtTime(0.7, start);
    g.gain.exponentialRampToValueAtTime(0.01, start + dur);
    osc.connect(g).connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.01);
  }

  function playHiHat(ctx, dest, start, dur) {
    const bufferSize = ctx.sampleRate * dur;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 5000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, start);
    g.gain.exponentialRampToValueAtTime(0.01, start + dur);
    noise.connect(filter).connect(g).connect(dest);
    noise.start(start);
  }

  async function playStickerSound(sticker, volume = 0.8) {
    if (!sticker) return;
    if (sticker.customSoundDataUrl) {
      try {
        await playCustomDataUrl(sticker.customSoundDataUrl, volume);
        return;
      } catch (e) {
        console.warn("Custom sound failed, falling back to preset:", e);
      }
    }
    if (sticker.soundPreset && sticker.soundPreset !== "none") {
      playPreset(sticker.soundPreset, volume);
    }
  }

  return {
    playStickerSound,
    playPreset,
    PRESETS: [
      { id: "pop", label: "Pop" },
      { id: "rimshot", label: "Ba-dum-tss" },
      { id: "airhorn", label: "Airhorn" },
      { id: "sad", label: "Sad Trombone" },
      { id: "ding", label: "Ding!" },
      { id: "wow", label: "Wow" },
      { id: "applause", label: "Applause" },
      { id: "none", label: "Silent" }
    ]
  };
})();
