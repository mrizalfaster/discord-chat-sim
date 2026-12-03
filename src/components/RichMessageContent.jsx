import { BookOpen, ChevronUp, Eye, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const STICKER_MAP = {
  "wumpus-wave": { emoji: "👋✨", label: "Halo Semua!", bg: "from-[#5865F2] to-[#3b44a8]" },
  mantap: { emoji: "🔥👍", label: "Sugoi / Mantap!", bg: "from-[#23A55A] to-[#166d3b]" },
  ngakak: { emoji: "🤣💀", label: "Wkwkwk!", bg: "from-[#F0B232] to-[#b58118]" },
  kaget: { emoji: "😱⚡", label: "Nani?!", bg: "from-[#ED4245] to-[#9e2224]" },
  semangat: { emoji: "💪🎌", label: "Ganbatte!", bg: "from-[#EB459E] to-[#9c2363]" },
};

const GIF_MAP = {
  "party-time": { emoji: "🎉🥳🕺", tag: "GIF • PARTY" },
  thinking: { emoji: "🤔💭🧐", tag: "GIF • HMMM" },
  "mind-blown": { emoji: "🤯💥🌌", tag: "GIF • MIND BLOWN" },
  "typing-fast": { emoji: "⌨️🔥⚡", tag: "GIF • CODING" },
};

function isOnlyEmoji(str = "") {
  const cleaned = str.trim();
  if (!cleaned) return false;
  const withoutEmoji = cleaned.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]/gu, "");
  return withoutEmoji.length === 0;
}

// Parser format breakdown: "今日(kyou)=hari ini; の(no)=partikel kepemilikan"
function parseWordBreakdown(raw = "") {
  if (!raw) return [];
  return raw
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const eqIdx = item.indexOf("=");
      if (eqIdx === -1) return { term: item, meaning: "" };
      return {
        term: item.slice(0, eqIdx).trim(),
        meaning: item.slice(eqIdx + 1).trim(),
      };
    });
}

export default function RichMessageContent({ msg, isRight, langMode = "all" }) {
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const timerRef = useRef(null);

  const type = msg.msg_type || "text";
  const media = (msg.media_content || "").trim();
  const wordList = parseWordBreakdown(msg.word_breakdown);

  useEffect(() => {
    setRevealed(false);
  }, [langMode, msg.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (type === "sticker") {
    const key = media.toLowerCase();
    const sticker = STICKER_MAP[key] || {
      emoji: "🌟😄",
      label: media || "Sticker",
      bg: "from-[#5865F2] to-[#4752c4]",
    };

    return (
      <div className={`mt-1 inline-flex flex-col items-center justify-center w-32 h-32 rounded-2xl bg-gradient-to-br ${sticker.bg} p-3 shadow-md select-none`}>
        <span className="text-4xl mb-1.5 drop-shadow">{sticker.emoji}</span>
        <span className="text-[11px] font-bold text-white/95 bg-black/25 px-2.5 py-0.5 rounded-full text-center leading-tight">{sticker.label}</span>
      </div>
    );
  }

  if (type === "gif") {
    const key = media.toLowerCase();
    const gif = GIF_MAP[key] || { emoji: "🎬✨🔥", tag: `GIF • ${media.toUpperCase() || "REACTION"}` };

    return (
      <div className="mt-1 w-56 rounded-lg overflow-hidden bg-[#2b2d31] border border-[#1f2023] shadow-sm">
        <div className="h-28 bg-gradient-to-tr from-[#1e1f22] via-[#313338] to-[#5865F2]/30 flex items-center justify-center relative">
          <span className="text-4xl tracking-widest animate-bounce">{gif.emoji}</span>
          <span className="absolute top-2 left-2 bg-black/70 text-[10px] font-extrabold text-white px-1.5 py-0.5 rounded">{gif.tag}</span>
        </div>
      </div>
    );
  }

  if (type === "voice") {
    const [duration = "0:04", transcript = "Pesan suara"] = media.split("|");

    const toggleVoice = (e) => {
      e.stopPropagation();
      if (isPlayingVoice) {
        setIsPlayingVoice(false);
        if (timerRef.current) clearTimeout(timerRef.current);
      } else {
        setIsPlayingVoice(true);
        timerRef.current = setTimeout(() => setIsPlayingVoice(false), 3000);
      }
    };

    return (
      <div onClick={toggleVoice} className={`mt-1 inline-flex flex-col gap-1.5 bg-[#2b2d31] border border-[#1f2023] rounded-xl px-3 py-2.5 max-w-xs cursor-pointer hover:bg-[#35373c] transition ${isRight ? "items-end" : "items-start"}`}>
        <div className="flex items-center gap-2.5 w-full">
          <button type="button" className="w-8 h-8 rounded-full bg-[#5865F2] text-white flex items-center justify-center shrink-0">
            {isPlayingVoice ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
          </button>

          <div className="flex items-center gap-[3px] h-5 flex-1">
            {[45, 80, 60, 100, 70, 40, 90, 65, 50, 85, 55, 75, 45, 60].map((h, i) => (
              <span key={i} style={{ height: `${h}%` }} className={`w-1 rounded-full transition-all duration-200 ${isPlayingVoice ? "bg-[#5865F2] animate-pulse" : "bg-[#80848e]"}`} />
            ))}
          </div>

          <span className="text-[11px] font-mono text-[#b5bac1] shrink-0">{duration}</span>
        </div>

        {transcript && <p className="text-[11px] text-[#949ba4] italic leading-tight">“{transcript.trim()}”</p>}
      </div>
    );
  }

  if (isOnlyEmoji(msg.message)) {
    return <p className={`text-4xl leading-snug mt-0.5 select-text ${isRight ? "text-right" : "text-left"}`}>{msg.message}</p>;
  }

  const renderBreakdownSection = () => {
    if (wordList.length === 0) return null;
    return (
      <div className={`mt-1.5 flex flex-col ${isRight ? "items-end" : "items-start"}`}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowBreakdown((prev) => !prev);
          }}
          className="inline-flex items-center gap-1 text-[11px] bg-[#2b2d31] hover:bg-[#383a40] text-[#949ba4] hover:text-[#f2f3f5] px-2 py-0.5 rounded border border-[#1f2023] transition"
        >
          {showBreakdown ? <ChevronUp size={11} /> : <BookOpen size={11} className="text-[#5865F2]" />}
          <span>{showBreakdown ? "Tutup Bedah Kata" : `Bedah Per Kata (${wordList.length})`}</span>
        </button>

        {showBreakdown && (
          <div onClick={(e) => e.stopPropagation()} className="mt-1.5 bg-[#232428] border border-[#1f2023] rounded-md p-2.5 flex flex-wrap gap-1.5 max-w-[68ch] text-left cursor-default">
            {wordList.map((w, idx) => (
              <div key={idx} className="bg-[#2b2d31] border border-[#35373c] rounded px-2 py-1 text-[11.5px] leading-snug">
                <div className="font-semibold text-[#f2f3f5] select-text">{w.term}</div>
                {w.meaning && <div className="text-[#949ba4] text-[10.5px] select-text">{w.meaning}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (langMode === "romaji-only") {
    return (
      <div className={`mt-0.5 flex flex-col max-w-[68ch] ${isRight ? "items-end text-right" : "items-start text-left"}`}>
        <p className="text-[15.5px] leading-[1.45] text-[#f2f3f5] whitespace-pre-wrap break-words select-text font-normal">{msg.romaji || msg.message}</p>
        {renderBreakdownSection()}
      </div>
    );
  }

  if (langMode === "id-only") {
    return (
      <div className={`mt-0.5 flex flex-col max-w-[68ch] ${isRight ? "items-end text-right" : "items-start text-left"}`}>
        <p className="text-[15.5px] leading-[1.45] text-[#f2f3f5] whitespace-pre-wrap break-words select-text font-normal">{msg.sub_text || msg.message}</p>
        {renderBreakdownSection()}
      </div>
    );
  }

  if (langMode === "en-only") {
    return (
      <div className={`mt-0.5 flex flex-col max-w-[68ch] ${isRight ? "items-end text-right" : "items-start text-left"}`}>
        <p className="text-[15.5px] leading-[1.45] text-[#f2f3f5] whitespace-pre-wrap break-words select-text font-normal">{msg.en_text || msg.sub_text || msg.message}</p>
        {renderBreakdownSection()}
      </div>
    );
  }

  const hasMultiLayer = Boolean(msg.romaji || msg.sub_text || msg.en_text);
  const showRomaji = langMode !== "jp-only" && Boolean(msg.romaji);
  const showTranslations = (langMode === "all" || (langMode === "spoiler" && revealed)) && Boolean(msg.sub_text || msg.en_text);

  return (
    <div className={`mt-0.5 flex flex-col max-w-[68ch] ${isRight ? "items-end text-right" : "items-start text-left"}`}>
      <p className="text-[15.5px] leading-[1.45] text-[#f2f3f5] whitespace-pre-wrap break-words select-text font-normal">{msg.message}</p>

      {showRomaji && <p className="text-[12.5px] leading-[1.35] text-[#949ba4] mt-0.5 select-text">{msg.romaji}</p>}

      {showTranslations && (
        <div className={`mt-1.5 pt-1.5 border-t border-[#3f4147]/80 flex flex-col gap-0.5 text-[12.5px] leading-[1.4] ${isRight ? "items-end" : "items-start"}`}>
          {msg.sub_text && (
            <div className="flex items-baseline gap-1.5 text-[#dbdee1]">
              <span className="text-[10px] font-bold px-1 py-0.2 rounded bg-[#2b2d31] text-[#949ba4] shrink-0">ID</span>
              <span className="select-text">{msg.sub_text}</span>
            </div>
          )}
          {msg.en_text && (
            <div className="flex items-baseline gap-1.5 text-[#b5bac1]">
              <span className="text-[10px] font-bold px-1 py-0.2 rounded bg-[#2b2d31] text-[#80848e] shrink-0">EN</span>
              <span className="select-text">{msg.en_text}</span>
            </div>
          )}
        </div>
      )}

      {langMode === "spoiler" && hasMultiLayer && !revealed && (msg.sub_text || msg.en_text) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setRevealed(true);
          }}
          className="mt-1 inline-flex items-center gap-1 text-[11px] bg-[#2b2d31] hover:bg-[#383a40] text-[#b5bac1] px-2 py-0.5 rounded border border-[#1f2023] transition"
        >
          <Eye size={11} /> Lihat Arti
        </button>
      )}

      {renderBreakdownSection()}
    </div>
  );
}
