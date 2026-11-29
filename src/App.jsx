import { Hash, Menu, Minus, Pause, Pencil, Play, Plus, RotateCcw, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import CreateChannelModal from "./components/CreateChannelModal";
import { supabase } from "./lib/supabase";
import { playDiscordPing } from "./utils/sound";

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.5, 2];

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [dialogues, setDialogues] = useState([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);

  const [isTyping, setIsTyping] = useState(false);
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [autoSpeed, setAutoSpeed] = useState(1);

  const chatEndRef = useRef(null);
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
    }, 550);
  }, [isModalOpen, visibleCount, dialogues.length, isTyping, revealNextImmediate]);

  useEffect(() => {
    if (!isAutoPlay || isModalOpen) return;

    if (visibleCount >= dialogues.length) {
      setIsAutoPlay(false);
      clearTypingTimer();
      return;
    }

    const readDelay = (visibleCount === 0 ? 250 : 1200) / autoSpeed;
    const typingDuration = 800 / autoSpeed;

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
    const confirmed = window.confirm(`Hapus channel #${conv.slug} beserta seluruh naskah dialognya?`);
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
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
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

  const visibleMessages = dialogues.slice(0, visibleCount);
  const isFinished = dialogues.length > 0 && visibleCount >= dialogues.length;

  const nextDialogue = dialogues[visibleCount];
  const typingSenderName = nextDialogue && activeConv ? (nextDialogue.sender === "A" ? activeConv.char_a_name : activeConv.char_b_name) : "";
  const typingSenderColor = nextDialogue && activeConv ? (nextDialogue.sender === "A" ? activeConv.char_a_color : activeConv.char_b_color) : "#f2f3f5";

  const speedIndex = SPEED_OPTIONS.indexOf(autoSpeed);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#313338] text-[#dbdee1] select-none">
      {/* SERVER RAIL (Bilah Paling Kiri Khas Discord #1e1f22) */}
      <div className="hidden sm:flex flex-col items-center w-[72px] bg-[#1e1f22] py-3 gap-2 shrink-0">
        {/* Active Server Pill + Icon */}
        <div className="relative flex items-center justify-center w-full">
          <span className="absolute left-0 w-1 h-10 bg-white rounded-r-full" />
          <div className="w-12 h-12 rounded-[16px] bg-[#5865F2] flex items-center justify-center text-white font-bold text-base shadow-md cursor-pointer transition-all duration-200">DC</div>
        </div>
        <div className="w-8 h-[2px] bg-[#35363c] rounded-full my-1" />
        {/* Tombol Tambah Channel Cepat di Rail */}
        <button
          onClick={() => {
            setEditData(null);
            setIsModalOpen(true);
          }}
          title="Tambah Percakapan Baru"
          className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-[#313338] hover:bg-[#23a55a] text-[#23a55a] hover:text-white flex items-center justify-center transition-all duration-200"
        >
          <Plus size={22} />
        </button>
      </div>

      {/* SIDEBAR CHANNEL LIST (#2b2d31) */}
      <aside className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 fixed md:static z-30 w-60 h-full bg-[#2b2d31] flex flex-col transition-transform duration-300 ease-out shrink-0`}>
        <div className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] shadow-[0_1px_2px_rgba(0,0,0,0.2)] font-semibold text-[#f2f3f5] text-[15px]">
          <span className="truncate">Scripted Server</span>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-[#949ba4] hover:text-[#dbdee1] transition">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
          <div className="px-2 pb-1 flex items-center justify-between text-[11px] font-bold tracking-[0.02em] text-[#949ba4] hover:text-[#dbdee1] uppercase">
            <span>Text Channels</span>
            <button
              onClick={() => {
                setEditData(null);
                setIsModalOpen(true);
              }}
              title="Buat Channel"
              className="text-[#949ba4] hover:text-[#f2f3f5] transition p-0.5"
            >
              <Plus size={15} />
            </button>
          </div>

          {loading ? (
            <p className="px-2 text-sm text-[#949ba4]">Memuat channel...</p>
          ) : conversations.length === 0 ? (
            <p className="px-2 text-sm text-[#949ba4]">Belum ada percakapan.</p>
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
                  className={`group w-full flex items-center justify-between px-2 py-1.5 rounded-[4px] cursor-pointer transition-colors duration-100 ${
                    isSelected ? "bg-[#404249] text-[#f2f3f5] font-medium" : "text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Hash size={18} className={`shrink-0 ${isSelected ? "text-[#dbdee1]" : "text-[#80848e]"}`} />
                    <span className="truncate text-[15px] leading-5">{conv.slug}</span>
                  </div>

                  <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                    <button onClick={(e) => handleOpenEdit(e, conv)} title="Edit Channel" className="p-1 rounded hover:bg-[#2b2d31] text-[#b5bac1] hover:text-[#f2f3f5]">
                      <Pencil size={13} />
                    </button>
                    <button onClick={(e) => handleDeleteChannel(e, conv)} title="Hapus Channel" className="p-1 rounded hover:bg-[#2b2d31] text-[#b5bac1] hover:text-[#f23f43]">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* User Panel Bawah (#232428) */}
        <div className="h-[52px] bg-[#232428] px-2 flex items-center justify-between">
          <div className="flex items-center gap-2 px-1 py-1 rounded hover:bg-[#35373c] cursor-pointer min-w-0">
            <div className="relative shrink-0">
              <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center text-xs font-bold text-white">U1</div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#23a55a] border-[2.5px] border-[#232428] rounded-full" />
            </div>
            <div className="leading-tight truncate">
              <div className="text-[13px] font-semibold text-[#f2f3f5] truncate">Reader Mode</div>
              <div className="text-[11px] text-[#949ba4]">Online</div>
            </div>
          </div>

          <button onClick={() => setIsMuted(!isMuted)} title={isMuted ? "Nyalakan Suara Ping" : "Matikan Suara Ping"} className="p-1.5 rounded hover:bg-[#35373c] text-[#b5bac1] hover:text-[#f2f3f5] transition">
            {isMuted ? <VolumeX size={18} className="text-[#f23f43]" /> : <Volume2 size={18} />}
          </button>
        </div>
      </aside>

      {/* AREA CHAT UTAMA (#313338) */}
      <main
        onClick={() => {
          if (isAutoPlay) setIsAutoPlay(false);
          handleNextMessage();
        }}
        className="flex-1 flex flex-col h-full bg-[#313338] cursor-pointer relative min-w-0"
      >
        {/* Top Channel Header */}
        <header className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] shadow-[0_1px_2px_rgba(0,0,0,0.2)] shrink-0 bg-[#313338] z-10">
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
            <h1 className="font-semibold text-[#f2f3f5] text-[15px] truncate">{activeConv?.slug || "pilih-channel"}</h1>
            {activeConv?.description && (
              <>
                <span className="hidden lg:inline-block w-[1px] h-4 bg-[#3f4147] mx-1" />
                <span className="hidden lg:inline text-[13px] text-[#949ba4] truncate">{activeConv.description}</span>
              </>
            )}
          </div>

          {/* Kontrol Auto-Play, Kecepatan, Progress & Restart */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center bg-[#2b2d31] rounded-[4px] overflow-hidden border border-[#1f2023]/60">
              <button
                onClick={toggleAutoPlay}
                disabled={dialogues.length === 0}
                title={isAutoPlay ? "Jeda Auto-Play" : "Putar Otomatis"}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${isAutoPlay ? "bg-[#23a55a] text-white" : "hover:bg-[#35373c] text-[#dbdee1]"}`}
              >
                {isAutoPlay ? <Pause size={13} /> : <Play size={13} />}
                <span>{isAutoPlay ? "Auto ON" : "Auto"}</span>
              </button>

              <button onClick={(e) => changeSpeed(e, -1)} disabled={speedIndex === 0} title="Perlambat" className="px-1.5 py-1 border-l border-[#1f2023] text-[#b5bac1] hover:text-[#f2f3f5] hover:bg-[#35373c] disabled:opacity-30 transition">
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

            <span className="text-xs font-mono bg-[#2b2d31] px-2.5 py-1 rounded-[4px] text-[#949ba4]">
              {visibleCount}/{dialogues.length}
            </span>

            <button onClick={handleRestart} title="Ulangi dari awal" className="p-1.5 rounded-[4px] hover:bg-[#35373c] text-[#b5bac1] hover:text-[#f2f3f5] transition">
              <RotateCcw size={17} />
            </button>
          </div>
        </header>

        {/* FEED PESAN FLAT KHAS DISCORD ASLI (TANPA GELEMBUNG) */}
        <div className="flex-1 overflow-y-auto pt-6 pb-2">
          {/* Welcome Channel Banner Khas Discord */}
          {activeConv && (
            <div className="px-4 mb-5">
              <div className="w-[68px] h-[68px] rounded-full bg-[#41434a] flex items-center justify-center mb-3">
                <Hash size={40} className="text-white" />
              </div>
              <h2 className="text-[30px] font-bold text-[#f2f3f5] leading-tight">Welcome to #{activeConv.slug}!</h2>
              <p className="text-[15px] text-[#949ba4] mt-1.5 max-w-[70ch]">
                Ini adalah awal dari percakapan antara{" "}
                <span style={{ color: activeConv.char_a_color }} className="font-semibold">
                  @{activeConv.char_a_name}
                </span>{" "}
                dan{" "}
                <span style={{ color: activeConv.char_b_color }} className="font-semibold">
                  @{activeConv.char_b_name}
                </span>
                . Klik di mana saja untuk memunculkan pesan berikutnya.
              </p>
              <div className="h-[1px] bg-[#3f4147] mt-5" />
            </div>
          )}

          {/* Daftar Baris Pesan */}
          <div className="flex flex-col">
            {visibleMessages.map((msg, index) => {
              const prevMsg = visibleMessages[index - 1];
              const isGrouped = prevMsg && prevMsg.sender === msg.sender;
              const isCharB = msg.sender === "B";
              const senderName = isCharB ? activeConv.char_b_name : activeConv.char_a_name;
              const senderColor = isCharB ? activeConv.char_b_color : activeConv.char_a_color;

              return (
                <div key={msg.id} className={`animate-discord-msg group relative flex items-start gap-4 px-4 py-[2px] hover:bg-[#2e3035] transition-colors duration-75 ${isGrouped ? "mt-0" : "mt-[17px] pt-[2px]"}`}>
                  {/* Kolom Kiri (40px): Avatar untuk pesan baru, atau nomor step samar saat di-hover untuk pesan beruntun */}
                  {isGrouped ? (
                    <div className="w-10 shrink-0 flex items-center justify-end pr-1 pt-[4px]">
                      <span className="text-[10px] font-mono text-transparent group-hover:text-[#949ba4] select-none">#{msg.step_order}</span>
                    </div>
                  ) : (
                    <div style={{ backgroundColor: senderColor }} className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0 mt-0.5 shadow-sm hover:opacity-90 transition-opacity">
                      {senderName.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  {/* Kolom Konten Teks (Tanpa Bubble, Rata Kiri, Lebar Maksimal 72ch agar nyaman dibaca) */}
                  <div className="flex-1 min-w-0">
                    {!isGrouped && (
                      <div className="flex items-baseline gap-2 leading-[1.375rem]">
                        <span style={{ color: senderColor }} className="font-medium text-[15.5px] hover:underline">
                          {senderName}
                        </span>
                        <span className="text-[11px] text-[#949ba4] font-normal">Dialog #{msg.step_order}</span>
                      </div>
                    )}

                    <p className="text-[#dbdee1] text-[15.5px] leading-[1.45] break-words max-w-[72ch] font-normal">{msg.message}</p>

                    {/* Sub-teks / Terjemahan bergaya Discord Quote Block */}
                    {msg.sub_text && <div className="mt-1 pl-3 border-l-[3px] border-[#4e5058] text-[13.5px] text-[#b5bac1] max-w-[70ch]">{msg.sub_text}</div>}
                  </div>
                </div>
              );
            })}
          </div>

          <div ref={chatEndRef} className="h-3" />
        </div>

        {/* Indikator Sedang Mengetik Khas Discord di Pojok Kiri Bawah */}
        <div className="h-6 px-4 flex items-center shrink-0">
          {isTyping && typingSenderName && (
            <div className="animate-discord-msg flex items-center gap-2 text-xs text-[#dbdee1]">
              <span className="flex items-center gap-[3px] pt-0.5">
                <span className="w-1.5 h-1.5 bg-[#f2f3f5] rounded-full animate-discord-dot" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 bg-[#f2f3f5] rounded-full animate-discord-dot" style={{ animationDelay: "180ms" }} />
                <span className="w-1.5 h-1.5 bg-[#f2f3f5] rounded-full animate-discord-dot" style={{ animationDelay: "360ms" }} />
              </span>
              <span>
                <strong style={{ color: typingSenderColor }} className="font-semibold">
                  {typingSenderName}
                </strong>{" "}
                is typing...
              </span>
            </div>
          )}
        </div>

        {/* Bottom Message Input Bar (#383a40) */}
        <div className="px-4 pb-5 pt-0.5 shrink-0">
          <div className="bg-[#383a40] rounded-[8px] px-4 py-2.5 flex items-center justify-between text-[14px] text-[#80848e]">
            {isFinished ? (
              <div className="flex items-center justify-between w-full">
                <span className="text-[#23a55a] font-medium">✓ Kamu telah membaca seluruh pesan di #{activeConv?.slug}.</span>
                <button onClick={handleRestart} className="bg-[#5865F2] hover:bg-[#4752c4] text-white px-3 py-1 rounded-[4px] text-xs font-medium transition">
                  Baca Ulang
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-5 h-5 rounded-full bg-[#b5bac1] text-[#383a40] flex items-center justify-center shrink-0">
                    <Plus size={14} strokeWidth={3} />
                  </div>
                  <span className="truncate text-[#949ba4]">{isAutoPlay ? `Auto-Play ${autoSpeed}x berjalan di #${activeConv?.slug || "channel"}...` : `Klik di mana saja untuk memunculkan pesan di #${activeConv?.slug || "channel"}`}</span>
                </div>
                <span className="text-[11px] font-mono bg-[#2b2d31] text-[#b5bac1] px-2 py-0.5 rounded-[4px] shrink-0 ml-2">{isAutoPlay ? `AUTO ${autoSpeed}x` : "SPACE / TAP"}</span>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Modal Input & Edit Percakapan */}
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
