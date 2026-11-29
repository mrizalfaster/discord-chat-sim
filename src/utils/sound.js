// src/utils/sound.js
let audioCtx = null;

export const playDiscordPing = (isMuted = false) => {
  if (isMuted) return;

  // Catatan: Jika suatu saat kamu menaruh file MP3 asli di public/sounds/discord-ping.mp3,
  // hapus komentar 3 baris di bawah ini dan hapus blok try-catch Web Audio API:
  // const audio = new Audio('/sounds/discord-ping.mp3');
  // audio.volume = 0.5;
  // return audio.play().catch(() => {});

  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    // Browser modern membutuhkan resume() setelah interaksi klik pertama dari user
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;

    const playTone = (frequency, startTime, duration) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, startTime);

      // Amplop suara (attack cepat, decay halus) menyerupai "pop" notifikasi Discord
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.2, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    // Pola dua nada khas notifikasi pesan masuk Discord: G5 (784 Hz) -> C6 (1046.5 Hz)
    playTone(783.99, now, 0.12);
    playTone(1046.5, now + 0.075, 0.18);
  } catch (error) {
    console.warn("Audio gagal diputar:", error);
  }
};
