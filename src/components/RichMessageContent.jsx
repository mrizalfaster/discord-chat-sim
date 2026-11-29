import { Mic, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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

export const GIF_PRESETS = {
  "coding-ngebut": {
    title: "CODING MODE: ON",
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

function isEmojiOnly(text) {
  if (!text) return false;
  const trimmed = text.trim();
  const emojiRegex = /^(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}|\uFE0F|\u200D|\s){1,3}$/u;
  return emojiRegex.test(trimmed) && !/[a-zA-Z0-9]/.test(trimmed);
}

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
    <div onClick={(e) => e.stopPropagation()} className="mt-1 inline-flex flex-col gap-1.5 bg-[#2b2d31] border border-[#3f4147] rounded-xl px-3 py-2.5 max-w-[310px] cursor-default text-left">
      <div className="flex items-center gap-3">
        <button onClick={togglePlay} className="w-8 h-8 rounded-full bg-[#5865F2] hover:bg-[#4752c4] text-white flex items-center justify-center shrink-0 transition">
          {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
        </button>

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

export default function RichMessageContent({
  msg,
  isRight = false,
  langMode = "all", // 'all' | 'spoiler' | 'romaji' | 'jp-only'
}) {
  const [revealed, setRevealed] = useState(false);
  const type = msg.msg_type || "text";

  useEffect(() => {
    setRevealed(false);
  }, [langMode, msg.id]);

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

  if (type === "voice") {
    const [dur, trans] = (msg.media_content || "0:05|").split("|");
    return <VoiceMessagePlayer duration={dur || "0:05"} transcript={trans || msg.message} />;
  }

  if (isEmojiOnly(msg.message)) {
    return <div className="text-[40px] leading-[1.15] py-0.5 select-none">{msg.message}</div>;
  }

  const hasRomaji = Boolean(msg.romaji);
  const hasTranslation = Boolean(msg.sub_text || msg.en_text);

  const showRomaji = hasRomaji && (langMode === "all" || langMode === "romaji" || (langMode === "spoiler" && revealed));
  const showTranslations = hasTranslation && (langMode === "all" || langMode === "spoiler");
  const isBlurred = langMode === "spoiler" && !revealed;

  return (
    <div className={isRight ? "text-right" : "text-left"}>
      {/* LAPIS 1: TEKS UTAMA (KANJI / KANA / TEKS ASLI) */}
      <p className="text-[#f2f3f5] text-[15.5px] leading-[1.45] break-words max-w-[70ch] font-normal">{msg.message}</p>

      {/* LAPIS 2: ROMAJI */}
      {showRomaji && <p className="text-[#949ba4] text-[12.5px] leading-[1.35] break-words max-w-[70ch] mt-0.5 tracking-[0.01em]">{msg.romaji}</p>}

      {/* LAPIS 3: TERJEMAHAN INDO & INGGRIS (DISCORD QUOTE BLOCK) */}
      {showTranslations && (
        <div
          onClick={(e) => {
            if (langMode === "spoiler") {
              e.stopPropagation();
              setRevealed((prev) => !prev);
            }
          }}
          title={langMode === "spoiler" ? (isBlurred ? "Klik untuk membuka arti" : "Klik untuk menyembunyikan arti") : undefined}
          className={`mt-1.5 space-y-1 text-[13px] max-w-[68ch] transition-all duration-150 ${isRight ? "pr-3 border-r-[3px] border-[#4e5058] ml-auto" : "pl-3 border-l-[3px] border-[#4e5058]"} ${
            langMode === "spoiler" ? (isBlurred ? "bg-[#1e1f22] rounded px-2.5 py-1 cursor-pointer select-none" : "bg-[#2b2d31]/60 rounded px-2.5 py-1 cursor-pointer") : ""
          }`}
        >
          <div className={`space-y-0.5 transition-all duration-150 ${isBlurred ? "blur-[5px] opacity-40" : "blur-0 opacity-100"}`}>
            {msg.sub_text && (
              <div className={`flex items-baseline gap-1.5 text-[#dbdee1] ${isRight ? "justify-end" : "justify-start"}`}>
                <span className="text-[10px] font-mono font-bold px-1 rounded bg-[#23a55a]/20 text-[#23a55a] shrink-0">ID</span>
                <span>{msg.sub_text}</span>
              </div>
            )}

            {msg.en_text && (
              <div className={`flex items-baseline gap-1.5 text-[#b5bac1] ${isRight ? "justify-end" : "justify-start"}`}>
                <span className="text-[10px] font-mono font-bold px-1 rounded bg-[#5865F2]/20 text-[#8ea1e1] shrink-0">EN</span>
                <span>{msg.en_text}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
