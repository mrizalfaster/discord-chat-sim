import { Mic, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Koleksi Stiker Normal Khas Discord (Clean Flat Sticker Card)
export const STICKER_PRESETS = {
  "wumpus-wave": {
    emoji: "👋",
    character: "Wumpus",
    caption: "Halo semua!",
    accent: "#5865F2",
  },
  gg: {
    emoji: "🏆",
    character: "Clyde",
    caption: "GG WP!",
    accent: "#F0B232",
  },
  ngakak: {
    emoji: "😂",
    character: "Nelly",
    caption: "Wkwkwk",
    accent: "#EB459E",
  },
  kaget: {
    emoji: "😲",
    character: "Wumpus",
    caption: "Seriusan?!",
    accent: "#ED4245",
  },
  mantap: {
    emoji: "👍",
    character: "Clyde",
    caption: "Mantap!",
    accent: "#23A55A",
  },
  panik: {
    emoji: "😅",
    character: "Nelly",
    caption: "Waduh...",
    accent: "#E67E22",
  },
};

// Koleksi GIF Animasi Bawaan
export const GIF_PRESETS = {
  "coding-ngebut": {
    title: "DEV MODE: ON",
    subtitle: "Ngoding santai tanpa error...",
    emojis: ["💻", "⚡", "🚀"],
    gradient: "from-[#1e1f22] to-[#2b2d31]",
  },
  "party-time": {
    title: "RAME BANGET!",
    subtitle: "Obrolan grup makin seru!",
    emojis: ["🎉", "🥳", "🎊"],
    gradient: "from-[#2b2d31] to-[#35373c]",
  },
  "mind-blown": {
    title: "MIND BLOWN",
    subtitle: "Baru tahu fakta ini...",
    emojis: ["🤯", "🌌", "✨"],
    gradient: "from-[#1e1f22] to-[#313338]",
  },
  "ocean-deep": {
    title: "DEEP OCEAN",
    subtitle: "Menyelam ke palung terdalam...",
    emojis: ["🌊", "🐋", "🦑"],
    gradient: "from-[#1e1f22] to-[#26282c]",
  },
};

// Deteksi apakah pesan hanya berisi 1-3 emoji (diperbesar seperti di Discord)
function isEmojiOnly(text) {
  if (!text) return false;
  const trimmed = text.trim();
  const emojiRegex = /^(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}|\uFE0F|\u200D|\s){1,3}$/u;
  return emojiRegex.test(trimmed) && !/[a-zA-Z0-9]/.test(trimmed);
}

// Pemutar Voice Note Visual (Tanpa suara AI TTS)
function VoiceMessagePlayer({ duration = "0:06", transcript = "" }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef(null);

  const bars = [35, 65, 90, 45, 80, 100, 60, 40, 85, 95, 50, 70, 90, 40, 60, 85, 50, 35, 75, 45];

  const stopPlayback = () => {
    setIsPlaying(false);
    setProgress(0);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  useEffect(() => {
    return () => stopPlayback();
  }, []);

  const togglePlay = (e) => {
    e.stopPropagation();

    if (isPlaying) {
      stopPlayback();
      return;
    }

    setIsPlaying(true);
    setProgress(0);

    const totalMs = 3500;
    const stepMs = 70;
    let elapsed = 0;

    timerRef.current = setInterval(() => {
      elapsed += stepMs;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        stopPlayback();
      }
    }, stepMs);
  };

  return (
    <div onClick={(e) => e.stopPropagation()} className="mt-1 inline-flex flex-col gap-1.5 bg-[#2b2d31] border border-[#3f4147] rounded-xl px-3 py-2.5 max-w-[310px] cursor-default">
      <div className="flex items-center gap-3">
        <button onClick={togglePlay} className="w-8 h-8 rounded-full bg-[#5865F2] hover:bg-[#4752c4] text-white flex items-center justify-center shrink-0 transition">
          {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
        </button>

        {/* Waveform Bars */}
        <div className="flex items-center gap-[2.5px] h-7 flex-1">
          {bars.map((height, idx) => {
            const barPct = ((idx + 1) / bars.length) * 100;
            const isActive = isPlaying && barPct <= progress;
            return <div key={idx} style={{ height: `${height}%` }} className={`w-[3px] rounded-full transition-colors duration-100 ${isActive ? "bg-[#5865F2]" : "bg-[#80848e]/60"}`} />;
          })}
        </div>

        <span className="text-[11px] font-mono text-[#b5bac1] shrink-0">{duration}</span>
      </div>

      {transcript && (
        <div className="flex items-start gap-1.5 text-[12px] text-[#b5bac1] border-t border-[#3f4147]/70 pt-1.5">
          <Mic size={12} className="shrink-0 mt-0.5 text-[#80848e]" />
          <span className="italic">"{transcript}"</span>
        </div>
      )}
    </div>
  );
}

export default function RichMessageContent({ msg }) {
  const type = msg.msg_type || "text";

  // 1. RENDER STIKER NORMAL KHAS DISCORD
  if (type === "sticker") {
    const key = (msg.media_content || "wumpus-wave").toLowerCase();
    const sticker = STICKER_PRESETS[key] || {
      emoji: "👋",
      character: "Discord",
      caption: key,
      accent: "#5865F2",
    };

    return (
      <div
        title={`Stiker: ${sticker.caption}`}
        className="mt-1 inline-flex flex-col items-center justify-center w-32 h-32 rounded-xl bg-[#2b2d31] border border-[#3f4147]/80 p-2.5 select-none transition-transform duration-150 hover:scale-[1.03]"
      >
        <div style={{ backgroundColor: `${sticker.accent}22` }} className="w-16 h-16 rounded-full flex items-center justify-center mb-1.5">
          <span className="text-4xl leading-none">{sticker.emoji}</span>
        </div>
        <span className="text-[11px] font-semibold text-[#f2f3f5] truncate max-w-full">{sticker.caption}</span>
        <span className="text-[9px] text-[#949ba4] uppercase tracking-wider">{sticker.character}</span>
      </div>
    );
  }

  // 2. RENDER GIF
  if (type === "gif") {
    const content = msg.media_content || "party-time";
    const isUrl = content.startsWith("http://") || content.startsWith("https://");

    if (isUrl) {
      return (
        <div className="mt-1 relative inline-block rounded-lg overflow-hidden border border-[#3f4147] max-w-[280px]">
          <img src={content} alt="Discord GIF" className="w-full h-auto max-h-56 object-cover block" />
          <span className="absolute top-2 left-2 bg-black/75 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">GIF</span>
        </div>
      );
    }

    const gif = GIF_PRESETS[content.toLowerCase()] || GIF_PRESETS["party-time"];
    return (
      <div className={`mt-1 relative w-64 rounded-lg overflow-hidden border border-[#3f4147] bg-gradient-to-br ${gif.gradient} p-3 text-left`}>
        <span className="inline-block bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5 rounded mb-2">GIF</span>
        <div className="flex items-center justify-around text-3xl py-2">
          {gif.emojis.map((em, i) => (
            <span key={i}>{em}</span>
          ))}
        </div>
        <div className="mt-1">
          <div className="text-xs font-bold text-[#f2f3f5]">{gif.title}</div>
          <div className="text-[11px] text-[#949ba4]">{gif.subtitle}</div>
        </div>
      </div>
    );
  }

  // 3. RENDER VOICE NOTE (TANPA SUARA AI)
  if (type === "voice") {
    const [dur, trans] = (msg.media_content || "0:05|").split("|");
    return <VoiceMessagePlayer duration={dur || "0:05"} transcript={trans || msg.message} />;
  }

  // 4. RENDER EMOJI BESAR
  if (isEmojiOnly(msg.message)) {
    return <div className="text-[40px] leading-[1.15] py-0.5 select-none">{msg.message}</div>;
  }

  // 5. RENDER TEKS NORMAL (RATA KIRI SERAGAM)
  return (
    <div>
      <p className="text-[#dbdee1] text-[15px] leading-[1.375rem] break-words max-w-[75ch] font-normal">{msg.message}</p>
      {msg.sub_text && <div className="mt-1 pl-3 border-l-[3px] border-[#4e5058] text-[13.5px] text-[#b5bac1] max-w-[72ch]">{msg.sub_text}</div>}
    </div>
  );
}
