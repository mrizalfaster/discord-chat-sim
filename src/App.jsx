import { ChevronDown, Gift, Hash, Menu, MessageSquare, Minus, Pause, Pencil, Play, Plus, RotateCcw, Search, ShieldCheck, Smile, Sticker, Trash2, Users, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CreateChannelModal, { getMemberColor } from "./components/CreateChannelModal";
import RichMessageContent from "./components/RichMessageContent";
import { supabase } from "./lib/supabase";
import { playDiscordPing } from "./utils/sound";

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.5, 2];

function formatStepTimestamp(stepOrder) {
  const baseMinutes = 9 * 60 + 45 + Math.floor((stepOrder - 1) / 2);
  const hours24 = Math.floor(baseMinutes / 60) % 24;
  const mins = String(baseMinutes % 60).padStart(2, "0");
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `Hari ini pukul ${hours12}:${mins} ${period}`;
}

function formatShortTime(stepOrder) {
  const baseMinutes = 9 * 60 + 45 + Math.floor((stepOrder - 1) / 2);
  const hours24 = Math.floor(baseMinutes / 60) % 24;
  const mins = String(baseMinutes % 60).padStart(2, "0");
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${mins} ${period}`;
}

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [dialogues, setDialogues] = useState([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showMemberList, setShowMemberList] = useState(true);
  const [channelsExpanded, setChannelsExpanded] = useState(true);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);

  const [isTyping, setIsTyping] = useState(false);
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [autoSpeed, setAutoSpeed] = useState(1);

  const scrollContainerRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const clearTypingTimer = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    setIsTyping(false);
  }, []);

  useEffect(() => {
    const fetchConversations = async () => {
      const { data, error } = await supabase.from("conversations").select("*").order("created_at", { ascending: true });

      if (error) {
        console.error("Gagal memuat conversations:", error.message);
      } else if (data?.length) {
        setConversations(data);
        setActiveConv(data[0]);
      }
      setLoading(false);
    };

    fetchConversations();
  }, []);

  const loadDialoguesForConv = useCallback(async (convId) => {
    const { data, error } = await supabase.from("dialogues").select("*").eq("conversation_id", convId).order("step_order", { ascending: true });

    if (error) {
      console.error("Gagal memuat dialogues:", error.message);
    } else if (data) {
      setDialogues(data);
      setVisibleCount(0);
    }
  }, []);

  useEffect(() => {
    if (!activeConv) return;
    clearTypingTimer();
    setIsAutoPlay(false);
    loadDialoguesForConv(activeConv.id);
  }, [activeConv, clearTypingTimer, loadDialoguesForConv]);

  const revealNextImmediate = useCallback(() => {
    clearTypingTimer();
    setVisibleCount((prev) => {
      if (prev < dialogues.length) {
        playDiscordPing(isMuted);
        return prev + 1;
      }
      return prev;
    });
  }, [clearTypingTimer, dialogues.length, isMuted]);

  const handleNextMessage = useCallback(() => {
    if (isModalOpen || visibleCount >= dialogues.length) return;

    if (isTyping) {
      revealNextImmediate();
      return;
    }

    setIsTyping(true);
    typingTimeoutRef.current = setTimeout(() => {
      revealNextImmediate();
    }, 480);
  }, [isModalOpen, visibleCount, dialogues.length, isTyping, revealNextImmediate]);

  useEffect(() => {
    if (!isAutoPlay || isModalOpen) return;

    if (visibleCount >= dialogues.length) {
      setIsAutoPlay(false);
      clearTypingTimer();
      return;
    }

    const readDelay = (visibleCount === 0 ? 250 : 1200) / autoSpeed;
    const typingDuration = 750 / autoSpeed;

    const startTypingTimer = setTimeout(() => {
      setIsTyping(true);
      typingTimeoutRef.current = setTimeout(() => {
        revealNextImmediate();
      }, typingDuration);
    }, readDelay);

    return () => {
      clearTimeout(startTypingTimer);
      clearTypingTimer();
    };
  }, [isAutoPlay, isModalOpen, visibleCount, dialogues.length, autoSpeed, revealNextImmediate, clearTypingTimer]);

  const handleRestart = (e) => {
    e.stopPropagation();
    clearTypingTimer();
    setIsAutoPlay(false);
    setVisibleCount(0);
  };

  const toggleAutoPlay = (e) => {
    e.stopPropagation();
    if (visibleCount >= dialogues.length) {
      setVisibleCount(0);
      setIsAutoPlay(true);
    } else {
      setIsAutoPlay((prev) => !prev);
    }
  };

  const changeSpeed = (e, delta) => {
    e.stopPropagation();
    setAutoSpeed((prev) => {
      const currentIdx = SPEED_OPTIONS.indexOf(prev);
      const nextIdx = Math.min(SPEED_OPTIONS.length - 1, Math.max(0, currentIdx + delta));
      return SPEED_OPTIONS[nextIdx];
    });
  };

  const handleOpenEdit = async (e, conv) => {
    e.stopPropagation();
    setIsAutoPlay(false);
    clearTypingTimer();

    const { data, error } = await supabase.from("dialogues").select("*").eq("conversation_id", conv.id).order("step_order", { ascending: true });

    if (!error) {
      setEditData({ conversation: conv, dialogues: data || [] });
      setIsModalOpen(true);
    }
  };

  const handleDeleteChannel = async (e, conv) => {
    e.stopPropagation();
    const confirmed = window.confirm(`Hapus grup #${conv.slug} beserta seluruh isi obrolannya?`);
    if (!confirmed) return;

    const { error } = await supabase.from("conversations").delete().eq("id", conv.id);

    if (error) {
      alert("Gagal menghapus channel: " + error.message);
      return;
    }

    const remaining = conversations.filter((c) => c.id !== conv.id);
    setConversations(remaining);

    if (activeConv?.id === conv.id) {
      setActiveConv(remaining[0] || null);
      if (remaining.length === 0) {
        setDialogues([]);
        setVisibleCount(0);
      }
    }
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [visibleCount, isTyping]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (isModalOpen) return;
      if (["Space", "Enter", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
        setIsAutoPlay(false);
        handleNextMessage();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleNextMessage, isModalOpen]);

  // Helper resolusi pengirim (mendukung naskah grup baru maupun data lama A/B)
  const resolveSenderInfo = useCallback(
    (msg) => {
      if (!msg || !activeConv) {
        return { name: "Member", color: "#23A55A", isDev: false };
      }
      const isDev = Boolean(msg.is_dev || msg.sender === "DEV");
      if (isDev) {
        return {
          name: msg.sender_name || activeConv.dev_name || "Developer",
          color: msg.sender_color || activeConv.dev_color || "#5865F2",
          isDev: true,
        };
      }
      if (msg.sender_name) {
        return {
          name: msg.sender_name,
          color: msg.sender_color || getMemberColor(msg.sender_name),
          isDev: false,
        };
      }
      // Kompatibilitas data lama A / B
      const isCharB = msg.sender === "B";
      const name = isCharB ? activeConv.char_b_name || "Member B" : activeConv.char_a_name || "Member A";
      const color = isCharB ? activeConv.char_b_color || "#23A55A" : activeConv.char_a_color || "#F0B232";
      return { name, color, isDev: false };
    },
    [activeConv],
  );

  // Daftar anggota unik di grup untuk sidebar kanan
  const groupMembers = useMemo(() => {
    const map = new Map();
    dialogues.forEach((d) => {
      const info = resolveSenderInfo(d);
      if (!info.isDev && !map.has(info.name)) {
        map.set(info.name, info);
      }
    });
    return Array.from(map.values());
  }, [dialogues, resolveSenderInfo]);

  const visibleMessages = dialogues.slice(0, visibleCount);
  const isFinished = dialogues.length > 0 && visibleCount >= dialogues.length;

  const nextDialogue = dialogues[visibleCount];
  const nextSenderInfo = nextDialogue ? resolveSenderInfo(nextDialogue) : null;

  const speedIndex = SPEED_OPTIONS.indexOf(autoSpeed);
  const todayLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#1e1f22] text-[#dbdee1] select-none">
      {/* TOP WINDOW BAR */}
      <div className="h-7 bg-[#1e1f22] flex items-center justify-center px-3 shrink-0 border-b border-[#18191c]">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#949ba4]">
          <MessageSquare size={13} className="text-[#5865F2]" />
          <span>Scripted Group Chat — Discord Mode</span>
        </div>
      </div>

      {/* MAIN WORKSPACE */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* 1. SERVER RAIL PALING KIRI */}
        <div className="hidden sm:flex flex-col items-center w-[72px] bg-[#1e1f22] py-2.5 gap-2 shrink-0">
          <div className="relative flex items-center justify-center w-full">
            <span className="absolute left-0 w-1 h-10 bg-white rounded-r-full" />
            <div className="w-12 h-12 rounded-[16px] bg-[#5865F2] flex items-center justify-center text-white shadow-md cursor-pointer">
              <MessageSquare size={22} className="fill-white" />
            </div>
          </div>

          <div className="w-8 h-[2px] bg-[#35363c] rounded-full my-0.5" />

          <button
            onClick={() => {
              setEditData(null);
              setIsModalOpen(true);
            }}
            title="Buat Grup Chat Baru"
            className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-[#313338] hover:bg-[#23a55a] text-[#23a55a] hover:text-white flex items-center justify-center transition-all duration-200"
          >
            <Plus size={22} />
          </button>
        </div>

        {/* 2. SIDEBAR CHANNEL LIST */}
        <aside className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 fixed md:static z-30 w-60 h-full bg-[#2b2d31] md:rounded-tl-[8px] flex flex-col transition-transform duration-200 shrink-0 overflow-hidden`}>
          <div className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] hover:bg-[#35373c] transition-colors cursor-pointer shrink-0">
            <span className="font-semibold text-[#f2f3f5] text-[15px] truncate">Scripted Community</span>
            <button onClick={() => setSidebarOpen(false)} className="md:hidden text-[#949ba4] hover:text-[#dbdee1]">
              <X size={20} />
            </button>
            <ChevronDown size={18} className="hidden md:block text-[#b5bac1]" />
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
            <div className="px-1.5 pb-1 flex items-center justify-between text-[11px] font-bold tracking-[0.02em] text-[#949ba4] hover:text-[#dbdee1] uppercase">
              <button onClick={() => setChannelsExpanded((prev) => !prev)} className="flex items-center gap-0.5 uppercase">
                <ChevronDown size={12} className={`transition-transform duration-150 ${channelsExpanded ? "" : "-rotate-90"}`} />
                <span>Group Channels</span>
              </button>

              <button
                onClick={() => {
                  setEditData(null);
                  setIsModalOpen(true);
                }}
                title="Buat Grup Baru"
                className="text-[#949ba4] hover:text-[#f2f3f5] transition p-0.5"
              >
                <Plus size={15} />
              </button>
            </div>

            {channelsExpanded && (
              <>
                {loading ? (
                  <p className="px-2 text-xs text-[#949ba4]">Memuat channel...</p>
                ) : conversations.length === 0 ? (
                  <p className="px-2 text-xs text-[#949ba4]">Belum ada grup. Klik + di atas.</p>
                ) : (
                  conversations.map((conv) => {
                    const isSelected = activeConv?.id === conv.id;
                    return (
                      <div
                        key={conv.id}
                        onClick={() => {
                          setActiveConv(conv);
                          setSidebarOpen(false);
                        }}
                        className={`group w-full flex items-center justify-between px-2 py-[6px] rounded-[4px] cursor-pointer transition-colors duration-75 ${
                          isSelected ? "bg-[#404249] text-[#f2f3f5] font-medium" : "text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Hash size={18} className={`shrink-0 ${isSelected ? "text-[#dbdee1]" : "text-[#80848e]"}`} />
                          <span className="truncate text-[15px] leading-5">{conv.slug}</span>
                        </div>

                        <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                          <button onClick={(e) => handleOpenEdit(e, conv)} title="Edit Grup" className="p-1 rounded hover:bg-[#2b2d31] text-[#b5bac1] hover:text-[#f2f3f5]">
                            <Pencil size={13} />
                          </button>
                          <button onClick={(e) => handleDeleteChannel(e, conv)} title="Hapus Grup" className="p-1 rounded hover:bg-[#2b2d31] text-[#b5bac1] hover:text-[#f23f43]">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>

          {/* User Status Panel (Developer) */}
          <div className="h-[52px] bg-[#232428] px-2 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-[#35373c] cursor-pointer min-w-0">
              <div className="relative shrink-0">
                <div style={{ backgroundColor: activeConv?.dev_color || "#5865F2" }} className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white">
                  {(activeConv?.dev_name || "DEV").slice(0, 2).toUpperCase()}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#23a55a] border-[2.5px] border-[#232428] rounded-full" />
              </div>
              <div className="leading-tight truncate">
                <div className="text-[13px] font-semibold text-[#f2f3f5] truncate">{activeConv?.dev_name || "Developer"}</div>
                <div className="text-[11px] text-[#949ba4]">Developer • Online</div>
              </div>
            </div>

            <button onClick={() => setIsMuted(!isMuted)} title={isMuted ? "Nyalakan Suara Ping" : "Matikan Suara Ping"} className="p-1.5 rounded hover:bg-[#35373c] text-[#b5bac1] hover:text-[#f2f3f5] transition">
              {isMuted ? <VolumeX size={18} className="text-[#f23f43]" /> : <Volume2 size={18} />}
            </button>
          </div>
        </aside>

        {/* 3. AREA CHAT GRUP UTAMA */}
        <main
          onClick={() => {
            if (isAutoPlay) setIsAutoPlay(false);
            handleNextMessage();
          }}
          className="flex-1 flex flex-col h-full bg-[#313338] cursor-pointer relative min-w-0"
        >
          {/* Header Channel */}
          <header className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] shrink-0 bg-[#313338]">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSidebarOpen(true);
                }}
                className="md:hidden mr-1 text-[#b5bac1] hover:text-[#f2f3f5]"
              >
                <Menu size={22} />
              </button>
              <Hash size={22} className="text-[#80848e] shrink-0" />
              <h1 className="font-semibold text-[#f2f3f5] text-[15px] truncate">{activeConv?.slug || "general"}</h1>
              {activeConv?.description && (
                <>
                  <span className="hidden xl:inline-block w-[1px] h-4 bg-[#3f4147] mx-1" />
                  <span className="hidden xl:inline text-[13px] text-[#949ba4] truncate">{activeConv.description}</span>
                </>
              )}
            </div>

            {/* Kontrol Auto-Play, Kecepatan, Progress, Restart & Toggle Member List */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-[#2b2d31] rounded-[4px] overflow-hidden border border-[#1f2023]">
                <button
                  onClick={toggleAutoPlay}
                  disabled={dialogues.length === 0}
                  title={isAutoPlay ? "Jeda Auto-Play" : "Putar Otomatis"}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${isAutoPlay ? "bg-[#23a55a] text-white" : "hover:bg-[#35373c] text-[#dbdee1]"}`}
                >
                  {isAutoPlay ? <Pause size={12} /> : <Play size={12} />}
                  <span>{isAutoPlay ? "Auto ON" : "Auto"}</span>
                </button>

                <button
                  onClick={(e) => changeSpeed(e, -1)}
                  disabled={speedIndex === 0}
                  title="Perlambat"
                  className="px-1.5 py-1 border-l border-[#1f2023] text-[#b5bac1] hover:text-[#f2f3f5] hover:bg-[#35373c] disabled:opacity-30 transition"
                >
                  <Minus size={12} />
                </button>

                <span className="px-1.5 py-1 text-xs font-mono text-[#dbdee1] min-w-[38px] text-center">{autoSpeed}x</span>

                <button
                  onClick={(e) => changeSpeed(e, 1)}
                  disabled={speedIndex === SPEED_OPTIONS.length - 1}
                  title="Percepat"
                  className="px-1.5 py-1 border-l border-[#1f2023] text-[#b5bac1] hover:text-[#f2f3f5] hover:bg-[#35373c] disabled:opacity-30 transition"
                >
                  <Plus size={12} />
                </button>
              </div>

              <span className="text-xs font-mono bg-[#2b2d31] border border-[#1f2023] px-2.5 py-1 rounded-[4px] text-[#b5bac1]">
                {visibleCount}/{dialogues.length}
              </span>

              <button onClick={handleRestart} title="Ulangi dari awal" className="p-1.5 rounded-[4px] hover:bg-[#35373c] text-[#b5bac1] hover:text-[#f2f3f5] transition">
                <RotateCcw size={16} />
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMemberList((prev) => !prev);
                }}
                title="Tampilkan / Sembunyikan Member Grup"
                className={`hidden lg:flex p-1.5 rounded-[4px] transition ${showMemberList ? "text-[#f2f3f5] bg-[#35373c]" : "text-[#949ba4] hover:text-[#dbdee1]"}`}
              >
                <Users size={17} />
              </button>

              <div onClick={(e) => e.stopPropagation()} className="hidden xl:flex items-center justify-between w-32 bg-[#1e1f22] text-[#949ba4] text-xs px-2 py-1 rounded-[4px]">
                <span>Search</span>
                <Search size={13} />
              </div>
            </div>
          </header>

          {/* FEED PESAN GRUP (Member di Kiri, Developer di Kanan) */}
          <div ref={scrollContainerRef} className="chat-scroll-area flex-1 overflow-y-auto pt-5 pb-3">
            {activeConv && (
              <div className="px-4 mb-4">
                <div className="w-[68px] h-[68px] rounded-full bg-[#41434a] flex items-center justify-center mb-3">
                  <Hash size={40} className="text-white" />
                </div>
                <h2 className="text-[28px] font-bold text-[#f2f3f5] leading-tight">Welcome to #{activeConv.slug}!</h2>
                <p className="text-[14.5px] text-[#949ba4] mt-1 max-w-[75ch]">
                  Ini adalah awal obrolan grup <span className="text-[#dbdee1] font-medium">#{activeConv.slug}</span> bersama{" "}
                  <span style={{ color: activeConv.dev_color || "#5865F2" }} className="font-semibold">
                    {activeConv.dev_name || "Developer"}
                  </span>{" "}
                  dan {groupMembers.length} anggota lainnya. Klik di mana saja untuk memunculkan pesan.
                </p>

                <div className="flex items-center gap-2 mt-5">
                  <div className="flex-1 h-[1px] bg-[#3f4147]" />
                  <span className="text-[11px] font-semibold text-[#949ba4] px-1">{todayLabel}</span>
                  <div className="flex-1 h-[1px] bg-[#3f4147]" />
                </div>
              </div>
            )}

            {/* Daftar Baris Pesan */}
            <div className="flex flex-col">
              {visibleMessages.map((msg, index) => {
                const senderInfo = resolveSenderInfo(msg);
                const prevMsg = visibleMessages[index - 1];
                const prevInfo = prevMsg ? resolveSenderInfo(prevMsg) : null;
                const isGrouped = prevInfo && prevInfo.name === senderInfo.name && prevInfo.isDev === senderInfo.isDev;

                // SISI KANAN: OBROLAN DEVELOPER
                if (senderInfo.isDev) {
                  return (
                    <div key={msg.id} className={`animate-discord-msg group flex justify-end px-4 py-[2px] hover:bg-[#2e3035] ${isGrouped ? "mt-[1px]" : "mt-[17px] pt-[2px]"}`}>
                      <div className="flex items-start flex-row-reverse gap-3.5 max-w-[85%] sm:max-w-[72%]">
                        {isGrouped ? (
                          <div className="w-10 shrink-0 flex items-center justify-start pl-0.5 pt-[3px]">
                            <span className="text-[10px] text-transparent group-hover:text-[#949ba4] select-none whitespace-nowrap">{formatShortTime(msg.step_order)}</span>
                          </div>
                        ) : (
                          <div style={{ backgroundColor: senderInfo.color }} className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0 mt-0.5">
                            {senderInfo.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}

                        <div className="flex flex-col items-end min-w-0">
                          {!isGrouped && (
                            <div className="flex items-center flex-row-reverse gap-2 leading-[1.375rem] mb-0.5">
                              <span style={{ color: senderInfo.color }} className="font-semibold text-[15px] hover:underline">
                                {senderInfo.name}
                              </span>
                              <span className="inline-flex items-center gap-0.5 bg-[#5865F2] text-white text-[10px] font-bold px-1.5 py-[1px] rounded-[3px] tracking-wide">DEV</span>
                              <span className="text-[11px] text-[#949ba4]">{formatStepTimestamp(msg.step_order)}</span>
                            </div>
                          )}

                          {/* Konten pesan kanan dengan aksen halus khas Discord */}
                          <div className={`${(msg.msg_type || "text") === "text" ? "bg-[#5865F2]/15 border border-[#5865F2]/30 px-3.5 py-2 rounded-2xl rounded-tr-sm" : ""}`}>
                            <RichMessageContent msg={msg} isDev={true} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // SISI KIRI: OBROLAN MEMBER GRUP (FLAT DISCORD STYLE)
                return (
                  <div key={msg.id} className={`animate-discord-msg group relative flex items-start gap-4 px-4 py-[2px] hover:bg-[#2e3035] ${isGrouped ? "mt-[1px]" : "mt-[17px] pt-[2px]"}`}>
                    {isGrouped ? (
                      <div className="w-10 shrink-0 flex items-center justify-end pr-0.5 pt-[3px]">
                        <span className="text-[10px] text-transparent group-hover:text-[#949ba4] select-none whitespace-nowrap">{formatShortTime(msg.step_order)}</span>
                      </div>
                    ) : (
                      <div style={{ backgroundColor: senderInfo.color }} className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0 mt-0.5">
                        {senderInfo.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      {!isGrouped && (
                        <div className="flex items-baseline gap-2 leading-[1.375rem]">
                          <span style={{ color: senderInfo.color }} className="font-medium text-[15px] hover:underline">
                            {senderInfo.name}
                          </span>
                          <span className="text-[11px] text-[#949ba4]">{formatStepTimestamp(msg.step_order)}</span>
                        </div>
                      )}

                      <RichMessageContent msg={msg} isDev={false} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Indikator Mengetik (Otomatis Kanan untuk DEV, Kiri untuk Member) */}
          <div className={`h-6 px-4 flex items-center shrink-0 ${nextSenderInfo?.isDev ? "justify-end" : "justify-start"}`}>
            {isTyping && nextSenderInfo && (
              <div className={`animate-discord-msg flex items-center gap-2 text-xs text-[#dbdee1] ${nextSenderInfo.isDev ? "flex-row-reverse" : "flex-row"}`}>
                <span className="flex items-center gap-[3px] pt-0.5">
                  <span className="w-1.5 h-1.5 bg-[#f2f3f5] rounded-full animate-discord-dot" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 bg-[#f2f3f5] rounded-full animate-discord-dot" style={{ animationDelay: "180ms" }} />
                  <span className="w-1.5 h-1.5 bg-[#f2f3f5] rounded-full animate-discord-dot" style={{ animationDelay: "360ms" }} />
                </span>
                <span>
                  <strong style={{ color: nextSenderInfo.color }} className="font-semibold">
                    {nextSenderInfo.name}
                  </strong>{" "}
                  is typing...
                </span>
              </div>
            )}
          </div>

          {/* Bottom Message Input Bar */}
          <div className="px-4 pb-5 pt-0.5 shrink-0">
            <div className="bg-[#383a40] rounded-[8px] px-4 py-2.5 flex items-center justify-between text-[15px] text-[#80848e]">
              {isFinished ? (
                <div className="flex items-center justify-between w-full">
                  <span className="text-[#23a55a] text-sm font-medium">✓ Semua obrolan grup di #{activeConv?.slug} sudah tampil.</span>
                  <button onClick={handleRestart} className="bg-[#5865F2] hover:bg-[#4752c4] text-white px-3 py-1 rounded-[4px] text-xs font-medium transition">
                    Baca Ulang
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-[#b5bac1] text-[#313338] flex items-center justify-center shrink-0">
                      <Plus size={15} strokeWidth={3} />
                    </div>
                    <span className="truncate text-[#80848e] text-[14.5px]">
                      {isAutoPlay ? `Auto-Play ${autoSpeed}x aktif di #${activeConv?.slug || "general"}...` : `Klik di mana saja untuk pesan berikutnya di #${activeConv?.slug || "general"}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[#b5bac1] shrink-0 ml-2">
                    <span className="text-[11px] font-mono bg-[#2b2d31] px-2 py-0.5 rounded-[4px] text-[#949ba4]">{isAutoPlay ? `AUTO ${autoSpeed}x` : "SPACE / TAP"}</span>
                    <Gift size={20} className="hidden sm:block hover:text-[#dbdee1]" />
                    <Sticker size={20} className="hidden sm:block hover:text-[#dbdee1]" />
                    <Smile size={20} className="hidden sm:block hover:text-[#dbdee1]" />
                  </div>
                </>
              )}
            </div>
          </div>
        </main>

        {/* 4. PANEL KANAN: DAFTAR ANGGOTA GRUP KHAS DISCORD (#2b2d31) */}
        {showMemberList && activeConv && (
          <aside className="hidden lg:flex flex-col w-60 bg-[#2b2d31] border-l border-[#1f2023] p-4 overflow-y-auto shrink-0">
            {/* Bagian Developer */}
            <div className="mb-5">
              <h3 className="text-[11px] font-bold tracking-[0.02em] text-[#949ba4] uppercase mb-2 px-2">Developer — 1</h3>
              <div className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-[#35373c] cursor-pointer">
                <div className="relative shrink-0">
                  <div style={{ backgroundColor: activeConv.dev_color || "#5865F2" }} className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs">
                    {(activeConv.dev_name || "DEV").slice(0, 2).toUpperCase()}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#23a55a] border-[2.5px] border-[#2b2d31] rounded-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span style={{ color: activeConv.dev_color || "#5865F2" }} className="text-sm font-medium truncate">
                      {activeConv.dev_name || "Developer"}
                    </span>
                    <ShieldCheck size={14} className="text-[#5865F2] shrink-0" />
                  </div>
                  <div className="text-[11px] text-[#949ba4] truncate">Sisi Kanan • Admin</div>
                </div>
              </div>
            </div>

            {/* Bagian Member Grup */}
            <div>
              <h3 className="text-[11px] font-bold tracking-[0.02em] text-[#949ba4] uppercase mb-2 px-2">Members — {groupMembers.length}</h3>
              <div className="space-y-1">
                {groupMembers.map((member) => (
                  <div key={member.name} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-[#35373c] cursor-pointer">
                    <div className="relative shrink-0">
                      <div style={{ backgroundColor: member.color }} className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs">
                        {member.name.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#23a55a] border-[2.5px] border-[#2b2d31] rounded-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div style={{ color: member.color }} className="text-sm font-medium truncate">
                        {member.name}
                      </div>
                      <div className="text-[11px] text-[#949ba4] truncate">Sisi Kiri • Online</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Modal Input & Edit Grup */}
      <CreateChannelModal
        isOpen={isModalOpen}
        editData={editData}
        onClose={() => {
          setIsModalOpen(false);
          setEditData(null);
        }}
        onSaved={(savedConv, isEdit) => {
          if (isEdit) {
            setConversations((prev) => prev.map((c) => (c.id === savedConv.id ? savedConv : c)));
            setActiveConv(savedConv);
            loadDialoguesForConv(savedConv.id);
          } else {
            setConversations((prev) => [...prev, savedConv]);
            setActiveConv(savedConv);
          }
        }}
      />
    </div>
  );
}
