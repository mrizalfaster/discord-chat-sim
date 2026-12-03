import { ChevronDown, Gift, Hash, Languages, Menu, MessageSquare, Pause, Pencil, Play, Plus, RotateCcw, Smile, Sticker, Trash2, Users, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChannelKanjiNotesModal from "./components/ChannelKanjiNotesModal";
import CreateChannelModal, { getMemberColor } from "./components/CreateChannelModal";
import CreateServerModal from "./components/CreateServerModal";
import RichMessageContent from "./components/RichMessageContent";
import { supabase } from "./lib/supabase";
import { playDiscordPing } from "./utils/sound";

const LANG_MODES = [
  { id: "all", label: "ALL", title: "Semua (JP + Romaji + ID + EN)" },
  { id: "spoiler", label: "👁️", title: "Mode Spoiler (Sembunyikan Arti)" },
  { id: "romaji", label: "あA", title: "Jepang + Romaji" },
  { id: "jp-only", label: "JP", title: "Jepang Saja (Kanji/Kana)" },
  { id: "romaji-only", label: "RM", title: "Romaji Saja" },
  { id: "id-only", label: "ID", title: "Indonesia Saja" },
  { id: "en-only", label: "EN", title: "Inggris Saja" },
];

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
  const [servers, setServers] = useState([]);
  const [activeServer, setActiveServer] = useState(null);

  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [dialogues, setDialogues] = useState([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false);
  const [desktopMemberList, setDesktopMemberList] = useState(true);
  const [channelsExpanded, setChannelsExpanded] = useState(true);
  const [loading, setLoading] = useState(true);
  const [langMode, setLangMode] = useState("all");
  const [isNotesOpen, setIsNotesOpen] = useState(false);

  // Modal Channel (Obrolan) & Modal Server (Grup Pojok Kiri)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [isServerModalOpen, setIsServerModalOpen] = useState(false);
  const [editServerData, setEditServerData] = useState(null);

  // Kontrol Typing & Auto-Play dalam satuan detik (bebas ketik sendiri)
  const [isTyping, setIsTyping] = useState(false);
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [typingSec, setTypingSec] = useState("0.5");
  const [autoDelaySec, setAutoDelaySec] = useState("1.5");

  const scrollContainerRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Konversi aman string input detik ke milidetik
  const parsedTypingMs = useMemo(() => {
    const val = parseFloat(typingSec);
    if (Number.isNaN(val) || val < 0) return 500;
    return Math.min(60, val) * 1000;
  }, [typingSec]);

  const parsedAutoDelayMs = useMemo(() => {
    const val = parseFloat(autoDelaySec);
    if (Number.isNaN(val) || val < 0) return 1500;
    return Math.min(60, val) * 1000;
  }, [autoDelaySec]);

  const clearTypingTimer = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    setIsTyping(false);
  }, []);

  // Muat daftar Servers & Conversations sekaligus
  useEffect(() => {
    const fetchInitialData = async () => {
      const [srvRes, convRes] = await Promise.all([supabase.from("servers").select("*").order("created_at", { ascending: true }), supabase.from("conversations").select("*").order("created_at", { ascending: true })]);

      const loadedServers = srvRes.data || [];
      const loadedConvs = convRes.data || [];

      setServers(loadedServers);
      setConversations(loadedConvs);

      if (loadedServers.length > 0) {
        const firstSrv = loadedServers[0];
        setActiveServer(firstSrv);
        const firstConvInSrv = loadedConvs.find((c) => c.server_id === firstSrv.id || !c.server_id);
        setActiveConv(firstConvInSrv || null);
      } else if (loadedConvs.length > 0) {
        setActiveConv(loadedConvs[0]);
      }

      setLoading(false);
    };

    fetchInitialData();
  }, []);

  // Filter daftar channel sesuai Grup (Server) yang dipilih di rail pojok kiri
  const filteredConversations = useMemo(() => {
    if (!activeServer) return conversations;
    const isFirstServer = servers[0]?.id === activeServer.id;
    return conversations.filter((c) => c.server_id === activeServer.id || (isFirstServer && !c.server_id));
  }, [conversations, activeServer, servers]);

  // Saat pindah Grup (Server) di rail pojok kiri
  const handleSelectServer = (srv) => {
    setActiveServer(srv);
    const isFirstServer = servers[0]?.id === srv.id;
    const convsInSrv = conversations.filter((c) => c.server_id === srv.id || (isFirstServer && !c.server_id));
    const nextConv = convsInSrv[0] || null;
    setActiveConv(nextConv);
    if (!nextConv) {
      setDialogues([]);
      setVisibleCount(0);
    }
  };

  const handleDeleteServer = async () => {
    if (!activeServer) return;
    if (servers.length <= 1) {
      alert("Minimal harus tersisa 1 grup.");
      return;
    }
    const confirmed = window.confirm(`Hapus grup "${activeServer.name}" beserta seluruh channel obrolan di dalamnya?`);
    if (!confirmed) return;

    const { error } = await supabase.from("servers").delete().eq("id", activeServer.id);

    if (error) {
      alert("Gagal menghapus grup: " + error.message);
      return;
    }

    const remainingServers = servers.filter((s) => s.id !== activeServer.id);
    const remainingConvs = conversations.filter((c) => c.server_id !== activeServer.id);
    setServers(remainingServers);
    setConversations(remainingConvs);

    const nextSrv = remainingServers[0] || null;
    setActiveServer(nextSrv);
    if (nextSrv) {
      const nextConv = remainingConvs.find((c) => c.server_id === nextSrv.id) || null;
      setActiveConv(nextConv);
      if (!nextConv) {
        setDialogues([]);
        setVisibleCount(0);
      }
    }
  };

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
    if (!activeConv) {
      setDialogues([]);
      setVisibleCount(0);
      return;
    }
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
    if (isModalOpen || isServerModalOpen || sidebarOpen || mobileMembersOpen || visibleCount >= dialogues.length) {
      return;
    }

    if (isTyping) {
      revealNextImmediate();
      return;
    }

    if (parsedTypingMs === 0) {
      revealNextImmediate();
      return;
    }

    setIsTyping(true);
    typingTimeoutRef.current = setTimeout(() => {
      revealNextImmediate();
    }, parsedTypingMs);
  }, [isModalOpen, isServerModalOpen, sidebarOpen, mobileMembersOpen, visibleCount, dialogues.length, isTyping, parsedTypingMs, revealNextImmediate]);

  useEffect(() => {
    if (!isAutoPlay || isModalOpen || isServerModalOpen) return;

    if (visibleCount >= dialogues.length) {
      setIsAutoPlay(false);
      clearTypingTimer();
      return;
    }

    const readDelay = visibleCount === 0 ? 250 : parsedAutoDelayMs;

    const startTypingTimer = setTimeout(() => {
      if (parsedTypingMs === 0) {
        revealNextImmediate();
        return;
      }
      setIsTyping(true);
      typingTimeoutRef.current = setTimeout(() => {
        revealNextImmediate();
      }, parsedTypingMs);
    }, readDelay);

    return () => {
      clearTimeout(startTypingTimer);
      clearTypingTimer();
    };
  }, [isAutoPlay, isModalOpen, isServerModalOpen, visibleCount, dialogues.length, parsedAutoDelayMs, parsedTypingMs, revealNextImmediate, clearTypingTimer]);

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

  const handleOpenEdit = async (e, conv) => {
    e.stopPropagation();
    setIsAutoPlay(false);
    clearTypingTimer();
    setSidebarOpen(false);

    const { data, error } = await supabase.from("dialogues").select("*").eq("conversation_id", conv.id).order("step_order", { ascending: true });

    if (!error) {
      setEditData({ conversation: conv, dialogues: data || [] });
      setIsModalOpen(true);
    }
  };

  const handleDeleteChannel = async (e, conv) => {
    e.stopPropagation();
    const confirmed = window.confirm(`Hapus obrolan #${conv.slug} beserta seluruh isinya?`);
    if (!confirmed) return;

    const { error } = await supabase.from("conversations").delete().eq("id", conv.id);

    if (error) {
      alert("Gagal menghapus channel: " + error.message);
      return;
    }

    const remaining = conversations.filter((c) => c.id !== conv.id);
    setConversations(remaining);

    if (activeConv?.id === conv.id) {
      const nextInSameSrv = remaining.find((c) => c.server_id === activeServer?.id);
      setActiveConv(nextInSameSrv || null);
    }
  };

  // Auto-scroll hanya saat pesan baru muncul atau status typing berubah (bukan saat ganti bahasa)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [visibleCount, isTyping]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (isModalOpen || isServerModalOpen) return;
      // Jangan bajak tombol spasi/enter saat pengguna sedang mengetik angka di kotak input detik
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;

      if (["Space", "Enter", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
        setIsAutoPlay(false);
        handleNextMessage();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleNextMessage, isModalOpen, isServerModalOpen]);

  const selfDisplayName = useMemo(() => {
    if (!activeConv?.dev_name || activeConv.dev_name === "Developer") {
      return "Rizal";
    }
    return activeConv.dev_name;
  }, [activeConv]);

  const selfDisplayColor = activeConv?.dev_color || "#5865F2";

  const resolveSenderInfo = useCallback(
    (msg) => {
      if (!msg || !activeConv) {
        return { name: "Member", color: "#23A55A", isRight: false };
      }
      const isRight = Boolean(msg.is_dev || msg.sender === "DEV" || msg.sender_name?.toUpperCase() === "RIZAL");
      if (isRight) {
        const cleanName = msg.sender_name && msg.sender_name !== "Developer" ? msg.sender_name : selfDisplayName;
        return {
          name: cleanName,
          color: msg.sender_color || selfDisplayColor,
          isRight: true,
        };
      }
      if (msg.sender_name) {
        return {
          name: msg.sender_name,
          color: msg.sender_color || getMemberColor(msg.sender_name),
          isRight: false,
        };
      }
      const isCharB = msg.sender === "B";
      const name = isCharB ? activeConv.char_b_name || "Member B" : activeConv.char_a_name || "Member A";
      const color = isCharB ? activeConv.char_b_color || "#23A55A" : activeConv.char_a_color || "#F0B232";
      return { name, color, isRight: false };
    },
    [activeConv, selfDisplayName, selfDisplayColor],
  );

  const groupMembers = useMemo(() => {
    const map = new Map();
    dialogues.forEach((d) => {
      const info = resolveSenderInfo(d);
      if (!info.isRight && !map.has(info.name)) {
        map.set(info.name, info);
      }
    });
    return Array.from(map.values());
  }, [dialogues, resolveSenderInfo]);

  const visibleMessages = dialogues.slice(0, visibleCount);
  const isFinished = dialogues.length > 0 && visibleCount >= dialogues.length;

  const nextDialogue = dialogues[visibleCount];
  const nextSenderInfo = nextDialogue ? resolveSenderInfo(nextDialogue) : null;

  const todayLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const renderMemberItems = () => (
    <div>
      <h3 className="text-[11px] font-bold tracking-[0.02em] text-[#949ba4] uppercase mb-2 px-2">Online — {groupMembers.length + 1}</h3>
      <div className="space-y-1">
        <div className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-[#35373c]">
          <div className="relative shrink-0">
            <div style={{ backgroundColor: selfDisplayColor }} className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs">
              {selfDisplayName.slice(0, 2).toUpperCase()}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#23a55a] border-[2.5px] border-[#2b2d31] rounded-full" />
          </div>
          <div className="min-w-0 flex-1">
            <div style={{ color: selfDisplayColor }} className="text-sm font-medium truncate">
              {selfDisplayName}
            </div>
            <div className="text-[11px] text-[#949ba4] truncate">Online</div>
          </div>
        </div>

        {groupMembers.map((member) => (
          <div key={member.name} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-[#35373c]">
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
              <div className="text-[11px] text-[#949ba4] truncate">Online</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-[100dvh] w-screen overflow-hidden bg-[#1e1f22] text-[#dbdee1] select-none">
      {/* TOP WINDOW BAR */}
      <div className="hidden sm:flex h-7 bg-[#1e1f22] items-center justify-center px-3 shrink-0 border-b border-[#18191c]">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#949ba4]">
          <MessageSquare size={13} className="text-[#5865F2]" />
          <span>{activeServer?.name || "Scripted Chat"} — Discord Mode</span>
        </div>
      </div>

      {/* BACKDROP MOBILE */}
      {(sidebarOpen || mobileMembersOpen) && (
        <div
          onClick={() => {
            setSidebarOpen(false);
            setMobileMembersOpen(false);
          }}
          className="fixed inset-0 z-20 bg-black/60 lg:hidden"
        />
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* 1. RAIL GRUP BULAT DI POJOK KIRI + CHANNEL SIDEBAR */}
        <div className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 fixed md:static inset-y-0 left-0 z-30 flex h-full transition-transform duration-200 shrink-0`}>
          {/* SERVER RAIL: IKON-IKON GRUP BULAT KHAS DISCORD */}
          <div className="flex flex-col items-center w-[68px] sm:w-[72px] bg-[#1e1f22] py-3 gap-2.5 shrink-0 overflow-y-auto">
            {servers.map((srv) => {
              const isSelected = activeServer?.id === srv.id;
              return (
                <div key={srv.id} onClick={() => handleSelectServer(srv)} title={srv.name} className="group relative flex items-center justify-center w-full cursor-pointer">
                  <span className={`absolute left-0 w-1 bg-white rounded-r-full transition-all duration-200 ${isSelected ? "h-10" : "h-0 group-hover:h-5"}`} />
                  <div
                    style={{
                      backgroundColor: isSelected ? srv.color || "#5865F2" : "#313338",
                    }}
                    className={`w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center text-xl text-white font-bold shadow-md transition-all duration-200 ${isSelected ? "rounded-[16px]" : "rounded-[24px] group-hover:rounded-[16px]"}`}
                  >
                    {srv.icon || srv.name.slice(0, 2).toUpperCase()}
                  </div>
                </div>
              );
            })}

            <div className="w-8 h-[2px] bg-[#35363c] rounded-full my-0.5 shrink-0" />

            <button
              onClick={() => {
                setEditServerData(null);
                setIsServerModalOpen(true);
              }}
              title="Tambah Grup Baru (Jepang, Cerita, dll.)"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-[24px] hover:rounded-[16px] bg-[#313338] hover:bg-[#23a55a] text-[#23a55a] hover:text-white flex items-center justify-center transition-all duration-200 shrink-0"
            >
              <Plus size={22} />
            </button>
          </div>

          {/* SIDEBAR DAFTAR CHANNEL DI DALAM GRUP TERPILIH */}
          <aside className="w-60 h-full bg-[#2b2d31] md:rounded-tl-[8px] flex flex-col overflow-hidden">
            <div className="h-12 px-3.5 flex items-center justify-between border-b border-[#1f2023] shrink-0 gap-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-semibold text-[#f2f3f5] text-[15px] truncate">{activeServer?.name || "Pilih Grup"}</span>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {activeServer && (
                  <>
                    <button
                      onClick={() => {
                        setEditServerData(activeServer);
                        setIsServerModalOpen(true);
                      }}
                      title="Edit Nama / Ikon Grup"
                      className="p-1.5 rounded hover:bg-[#35373c] text-[#949ba4] hover:text-[#f2f3f5]"
                    >
                      <Pencil size={13} />
                    </button>
                    {servers.length > 1 && (
                      <button onClick={handleDeleteServer} title="Hapus Grup Ini" className="p-1.5 rounded hover:bg-[#35373c] text-[#949ba4] hover:text-[#f23f43]">
                        <Trash2 size={13} />
                      </button>
                    )}
                  </>
                )}
                <button onClick={() => setSidebarOpen(false)} className="md:hidden text-[#949ba4] hover:text-[#dbdee1] p-1">
                  <X size={19} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
              <div className="px-1.5 pb-1 flex items-center justify-between text-[11px] font-bold tracking-[0.02em] text-[#949ba4] hover:text-[#dbdee1] uppercase">
                <button onClick={() => setChannelsExpanded((prev) => !prev)} className="flex items-center gap-0.5 uppercase">
                  <ChevronDown size={12} className={`transition-transform duration-150 ${channelsExpanded ? "" : "-rotate-90"}`} />
                  <span>Channels ({filteredConversations.length})</span>
                </button>

                <button
                  onClick={() => {
                    setSidebarOpen(false);
                    setEditData(null);
                    setIsModalOpen(true);
                  }}
                  title="Tambah Obrolan di Grup Ini"
                  className="text-[#949ba4] hover:text-[#f2f3f5] transition p-1"
                >
                  <Plus size={16} />
                </button>
              </div>

              {channelsExpanded && (
                <>
                  {loading ? (
                    <p className="px-2 text-xs text-[#949ba4]">Memuat...</p>
                  ) : filteredConversations.length === 0 ? (
                    <div className="px-2 py-3 text-xs text-[#949ba4] space-y-2">
                      <p>Belum ada obrolan di grup ini.</p>
                      <button
                        onClick={() => {
                          setSidebarOpen(false);
                          setEditData(null);
                          setIsModalOpen(true);
                        }}
                        className="w-full py-1.5 px-2.5 bg-[#5865F2] hover:bg-[#4752c4] text-white rounded text-xs font-medium flex items-center justify-center gap-1"
                      >
                        <Plus size={14} /> Tambah Obrolan
                      </button>
                    </div>
                  ) : (
                    filteredConversations.map((conv) => {
                      const isSelected = activeConv?.id === conv.id;
                      return (
                        <div
                          key={conv.id}
                          onClick={() => {
                            setActiveConv(conv);
                            setSidebarOpen(false);
                          }}
                          className={`group w-full flex items-center justify-between px-2 py-2 sm:py-[6px] rounded-[4px] cursor-pointer transition-colors duration-75 ${
                            isSelected ? "bg-[#404249] text-[#f2f3f5] font-medium" : "text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Hash size={18} className={`shrink-0 ${isSelected ? "text-[#dbdee1]" : "text-[#80848e]"}`} />
                            <span className="truncate text-[15px] leading-5">{conv.slug}</span>
                          </div>

                          <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                            <button onClick={(e) => handleOpenEdit(e, conv)} title="Edit Obrolan" className="p-1.5 sm:p-1 rounded hover:bg-[#2b2d31] text-[#b5bac1] hover:text-[#f2f3f5]">
                              <Pencil size={14} />
                            </button>
                            <button onClick={(e) => handleDeleteChannel(e, conv)} title="Hapus Obrolan" className="p-1.5 sm:p-1 rounded hover:bg-[#2b2d31] text-[#b5bac1] hover:text-[#f23f43]">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}
            </div>

            <div className="h-[52px] bg-[#232428] px-2 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-[#35373c] min-w-0">
                <div className="relative shrink-0">
                  <div style={{ backgroundColor: selfDisplayColor }} className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white">
                    {selfDisplayName.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#23a55a] border-[2.5px] border-[#232428] rounded-full" />
                </div>
                <div className="leading-tight truncate">
                  <div className="text-[13px] font-semibold text-[#f2f3f5] truncate">{selfDisplayName}</div>
                  <div className="text-[11px] text-[#949ba4]">Online</div>
                </div>
              </div>

              <button onClick={() => setIsMuted(!isMuted)} title={isMuted ? "Nyalakan Suara Ping" : "Matikan Suara Ping"} className="p-2 rounded hover:bg-[#35373c] text-[#b5bac1] hover:text-[#f2f3f5] transition">
                {isMuted ? <VolumeX size={18} className="text-[#f23f43]" /> : <Volume2 size={18} />}
              </button>
            </div>
          </aside>
        </div>

        {/* 2. AREA CHAT UTAMA */}
        <main
          onClick={() => {
            if (isAutoPlay) setIsAutoPlay(false);
            handleNextMessage();
          }}
          className="flex-1 flex flex-col h-full bg-[#313338] cursor-pointer relative min-w-0"
        >
          {/* Header Channel Utama */}
          <header className="h-12 px-3 sm:px-4 flex items-center justify-between border-b border-[#1f2023] shrink-0 bg-[#313338] gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSidebarOpen(true);
                }}
                aria-label="Buka Daftar Grup & Channel"
                className="md:hidden p-1.5 -ml-1 text-[#b5bac1] hover:text-[#f2f3f5] flex items-center gap-1"
              >
                <Menu size={21} />
                {activeServer?.icon && <span className="text-sm">{activeServer.icon}</span>}
              </button>
              <Hash size={20} className="text-[#80848e] shrink-0" />
              <h1 className="font-semibold text-[#f2f3f5] text-[15px] truncate">{activeConv?.slug || "pilih-obrolan"}</h1>
              {activeConv?.description && (
                <>
                  <span className="hidden 2xl:inline-block w-[1px] h-4 bg-[#3f4147] mx-1" />
                  <span className="hidden 2xl:inline text-[13px] text-[#949ba4] truncate">{activeConv.description}</span>
                </>
              )}
            </div>

            {/* Kontrol Desktop + Tombol Aksi Mobile */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Pilihan Bahasa (Desktop) */}
              <div onClick={(e) => e.stopPropagation()} className="hidden md:flex items-center bg-[#2b2d31] rounded-[4px] p-0.5 border border-[#1f2023]">
                <Languages size={13} className="text-[#949ba4] mx-1.5 shrink-0" />
                {LANG_MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setLangMode(m.id)}
                    title={m.title}
                    className={`px-2 py-0.5 rounded-[3px] text-[11px] font-medium transition-colors ${langMode === m.id ? "bg-[#5865F2] text-white" : "text-[#949ba4] hover:text-[#dbdee1]"}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Input Custom Detik Typing (Desktop) */}
              <div onClick={(e) => e.stopPropagation()} title="Durasi mengetik (dalam detik, bebas ketik angka)" className="hidden sm:flex items-center bg-[#2b2d31] rounded-[4px] px-1.5 py-0.5 border border-[#1f2023] gap-1">
                <span className="text-[11px] text-[#949ba4] select-none">⌨️</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="60"
                  value={typingSec}
                  onChange={(e) => setTypingSec(e.target.value)}
                  onBlur={() => {
                    if (typingSec === "" || Number.isNaN(parseFloat(typingSec))) setTypingSec("0.5");
                  }}
                  aria-label="Durasi typing dalam detik"
                  className="w-11 bg-[#1e1f22] text-center text-[11px] font-mono text-[#f2f3f5] rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#5865F2]"
                />
                <span className="text-[10px] text-[#949ba4] font-mono">s</span>
              </div>

              {/* Tombol Auto-Play + Input Custom Jeda Auto-Play (Desktop) */}
              <div onClick={(e) => e.stopPropagation()} className="hidden sm:flex items-center bg-[#2b2d31] rounded-[4px] overflow-hidden border border-[#1f2023]">
                <button
                  onClick={toggleAutoPlay}
                  disabled={dialogues.length === 0}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${isAutoPlay ? "bg-[#23a55a] text-white" : "hover:bg-[#35373c] text-[#dbdee1]"}`}
                >
                  {isAutoPlay ? <Pause size={12} /> : <Play size={12} />}
                  <span>{isAutoPlay ? "Auto ON" : "Auto"}</span>
                </button>

                <div title="Jeda antar pesan saat Auto-Play (dalam detik)" className="flex items-center gap-1 px-1.5 py-0.5 border-l border-[#1f2023]">
                  <span className="text-[10px] text-[#949ba4]">⏱️</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="60"
                    value={autoDelaySec}
                    onChange={(e) => setAutoDelaySec(e.target.value)}
                    onBlur={() => {
                      if (autoDelaySec === "" || Number.isNaN(parseFloat(autoDelaySec))) setAutoDelaySec("1.5");
                    }}
                    aria-label="Jeda Auto-Play dalam detik"
                    className="w-11 bg-[#1e1f22] text-center text-[11px] font-mono text-[#f2f3f5] rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#5865F2]"
                  />
                  <span className="text-[10px] text-[#949ba4] font-mono">s</span>
                </div>
              </div>

              <span className="hidden sm:inline-block text-xs font-mono bg-[#2b2d31] border border-[#1f2023] px-2 py-1 rounded-[4px] text-[#b5bac1]">
                {visibleCount}/{dialogues.length}
              </span>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEditData(null);
                  setIsModalOpen(true);
                }}
                title="Tambah Obrolan Baru"
                className="md:hidden p-1.5 rounded-[4px] hover:bg-[#35373c] text-[#23a55a]"
              >
                <Plus size={18} />
              </button>

              <button onClick={handleRestart} title="Ulangi dari awal" className="p-1.5 rounded-[4px] hover:bg-[#35373c] text-[#b5bac1] hover:text-[#f2f3f5] transition">
                <RotateCcw size={17} />
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.innerWidth < 1024) {
                    setMobileMembersOpen((prev) => !prev);
                  } else {
                    setDesktopMemberList((prev) => !prev);
                  }
                }}
                title="Anggota Grup"
                className={`p-1.5 rounded-[4px] transition ${desktopMemberList || mobileMembersOpen ? "text-[#f2f3f5] bg-[#35373c]" : "text-[#949ba4] hover:text-[#dbdee1]"}`}
              >
                <Users size={18} />
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (activeConv) setIsNotesOpen(true);
                }}
                disabled={!activeConv}
                title="Catatan Kanji Obrolan Ini"
                className="p-1.5 rounded-[4px] hover:bg-[#35373c] text-[#b5bac1] hover:text-[#f2f3f5] disabled:opacity-40 transition"
              >
                📝
              </button>

              <ChannelKanjiNotesModal
                isOpen={isNotesOpen}
                conversation={activeConv}
                onClose={() => setIsNotesOpen(false)}
                onUpdated={(updatedConv) => {
                  setConversations((prev) => prev.map((c) => (c.id === updatedConv.id ? updatedConv : c)));
                  setActiveConv(updatedConv);
                }}
              />
            </div>
          </header>

          {/* SUB-HEADER KHUSUS HP (< 768px) */}
          <div onClick={(e) => e.stopPropagation()} className="flex md:hidden items-center justify-between gap-2 px-3 py-1.5 bg-[#2b2d31] border-b border-[#1f2023] overflow-x-auto shrink-0">
            <div className="flex items-center bg-[#1e1f22] rounded-[4px] p-0.5 shrink-0">
              {LANG_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setLangMode(m.id)}
                  title={m.title}
                  className={`px-2 py-1 rounded-[3px] text-[11px] font-medium whitespace-nowrap transition-colors ${langMode === m.id ? "bg-[#5865F2] text-white" : "text-[#949ba4]"}`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Input Custom Typing di HP */}
              <div className="flex items-center bg-[#1e1f22] rounded-[4px] px-1.5 py-0.5 gap-1" title="Durasi mengetik (detik)">
                <span className="text-[10px] text-[#949ba4]">⌨️</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="60"
                  value={typingSec}
                  onChange={(e) => setTypingSec(e.target.value)}
                  onBlur={() => {
                    if (typingSec === "" || Number.isNaN(parseFloat(typingSec))) setTypingSec("0.5");
                  }}
                  className="w-10 bg-[#2b2d31] text-center text-[11px] font-mono text-[#f2f3f5] rounded px-0.5 py-0.5 focus:outline-none"
                />
                <span className="text-[10px] text-[#949ba4] font-mono">s</span>
              </div>

              {/* Tombol Auto + Input Custom Jeda Auto di HP */}
              <div className="flex items-center bg-[#1e1f22] rounded-[4px] overflow-hidden">
                <button onClick={toggleAutoPlay} disabled={dialogues.length === 0} className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium ${isAutoPlay ? "bg-[#23a55a] text-white" : "text-[#dbdee1]"}`}>
                  {isAutoPlay ? <Pause size={11} /> : <Play size={11} />}
                  <span>{isAutoPlay ? "ON" : "Auto"}</span>
                </button>
                <div className="flex items-center gap-0.5 px-1 py-0.5 border-l border-[#2b2d31]" title="Jeda Auto-Play (detik)">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="60"
                    value={autoDelaySec}
                    onChange={(e) => setAutoDelaySec(e.target.value)}
                    onBlur={() => {
                      if (autoDelaySec === "" || Number.isNaN(parseFloat(autoDelaySec))) setAutoDelaySec("1.5");
                    }}
                    className="w-10 bg-[#2b2d31] text-center text-[11px] font-mono text-[#f2f3f5] rounded px-0.5 py-0.5 focus:outline-none"
                  />
                  <span className="text-[10px] text-[#949ba4] font-mono">s</span>
                </div>
              </div>

              <span className="text-[11px] font-mono bg-[#1e1f22] px-2 py-1 rounded-[4px] text-[#b5bac1]">
                {visibleCount}/{dialogues.length}
              </span>
            </div>
          </div>

          {/* FEED PESAN GRUP */}
          <div ref={scrollContainerRef} className="chat-scroll-area flex-1 overflow-y-auto pt-4 sm:pt-5 pb-3">
            {activeConv ? (
              <div className="px-3 sm:px-4 mb-4">
                <div className="w-14 h-14 sm:w-[68px] sm:h-[68px] rounded-full bg-[#41434a] flex items-center justify-center mb-3">
                  <Hash size={32} className="text-white sm:w-10 sm:h-10" />
                </div>
                <div className="text-xs font-semibold text-[#5865F2] uppercase tracking-wider mb-1">
                  {activeServer?.icon} {activeServer?.name}
                </div>
                <h2 className="text-2xl sm:text-[28px] font-bold text-[#f2f3f5] leading-tight break-words">Welcome to #{activeConv.slug}!</h2>
                <p className="text-[13.5px] sm:text-[14.5px] text-[#949ba4] mt-1 max-w-[75ch]">
                  Ini adalah awal obrolan <span className="text-[#dbdee1] font-medium">#{activeConv.slug}</span> bersama{" "}
                  <span style={{ color: selfDisplayColor }} className="font-semibold">
                    {selfDisplayName}
                  </span>{" "}
                  dan {groupMembers.length} anggota lainnya. Tap layar untuk memunculkan pesan.
                </p>

                <div className="flex items-center gap-2 mt-4 sm:mt-5">
                  <div className="flex-1 h-[1px] bg-[#3f4147]" />
                  <span className="text-[11px] font-semibold text-[#949ba4] px-1">{todayLabel}</span>
                  <div className="flex-1 h-[1px] bg-[#3f4147]" />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <div className="text-4xl mb-2">{activeServer?.icon || "💬"}</div>
                <h3 className="text-lg font-bold text-[#f2f3f5]">Grup "{activeServer?.name}" Masih Kosong</h3>
                <p className="text-sm text-[#949ba4] mt-1 mb-4 max-w-sm">Belum ada obrolan di grup ini. Buat channel obrolan pertamamu sekarang!</p>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditData(null);
                    setIsModalOpen(true);
                  }}
                  className="bg-[#5865F2] hover:bg-[#4752c4] text-white text-sm font-medium px-4 py-2 rounded transition flex items-center gap-1.5"
                >
                  <Plus size={16} /> Buat Obrolan di Grup Ini
                </button>
              </div>
            )}

            {/* Daftar Baris Pesan */}
            <div className="flex flex-col">
              {visibleMessages.map((msg, index) => {
                const senderInfo = resolveSenderInfo(msg);
                const prevMsg = visibleMessages[index - 1];
                const prevInfo = prevMsg ? resolveSenderInfo(prevMsg) : null;
                const isGrouped = prevInfo && prevInfo.name === senderInfo.name && prevInfo.isRight === senderInfo.isRight;

                if (senderInfo.isRight) {
                  return (
                    <div key={msg.id} className={`animate-discord-msg group flex justify-end px-3 sm:px-4 py-[3px] hover:bg-[#2e3035] ${isGrouped ? "mt-[2px]" : "mt-[16px] pt-[2px]"}`}>
                      <div className="flex items-start flex-row-reverse gap-3 sm:gap-4 max-w-[92%] sm:max-w-[76%]">
                        {isGrouped ? (
                          <div className="w-9 sm:w-10 shrink-0 flex items-center justify-start pl-0.5 pt-[3px]">
                            <span className="text-[10px] text-transparent group-hover:text-[#949ba4] select-none whitespace-nowrap">{formatShortTime(msg.step_order)}</span>
                          </div>
                        ) : (
                          <div style={{ backgroundColor: senderInfo.color }} className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white font-semibold text-xs sm:text-sm shrink-0 mt-0.5">
                            {senderInfo.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}

                        <div className="flex flex-col items-end min-w-0">
                          {!isGrouped && (
                            <div className="flex items-baseline flex-row-reverse gap-2 leading-[1.375rem]">
                              <span style={{ color: senderInfo.color }} className="font-medium text-[15px] hover:underline">
                                {senderInfo.name}
                              </span>
                              <span className="text-[10px] sm:text-[11px] text-[#949ba4]">{formatStepTimestamp(msg.step_order)}</span>
                            </div>
                          )}

                          <RichMessageContent msg={msg} isRight={true} langMode={langMode} />
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className={`animate-discord-msg group relative flex items-start gap-3 sm:gap-4 px-3 sm:px-4 py-[3px] hover:bg-[#2e3035] ${isGrouped ? "mt-[2px]" : "mt-[16px] pt-[2px]"}`}>
                    {isGrouped ? (
                      <div className="w-9 sm:w-10 shrink-0 flex items-center justify-end pr-0.5 pt-[3px]">
                        <span className="text-[10px] text-transparent group-hover:text-[#949ba4] select-none whitespace-nowrap">{formatShortTime(msg.step_order)}</span>
                      </div>
                    ) : (
                      <div style={{ backgroundColor: senderInfo.color }} className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white font-semibold text-xs sm:text-sm shrink-0 mt-0.5">
                        {senderInfo.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      {!isGrouped && (
                        <div className="flex items-baseline gap-2 leading-[1.375rem]">
                          <span style={{ color: senderInfo.color }} className="font-medium text-[15px] hover:underline">
                            {senderInfo.name}
                          </span>
                          <span className="text-[10px] sm:text-[11px] text-[#949ba4]">{formatStepTimestamp(msg.step_order)}</span>
                        </div>
                      )}

                      <RichMessageContent msg={msg} isRight={false} langMode={langMode} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Indikator Mengetik (Tanpa teks angka detik di sebelahnya) */}
          <div className={`h-6 px-3 sm:px-4 flex items-center shrink-0 ${nextSenderInfo?.isRight ? "justify-end" : "justify-start"}`}>
            {isTyping && nextSenderInfo && (
              <div className={`animate-discord-msg flex items-center gap-2 text-xs text-[#dbdee1] ${nextSenderInfo.isRight ? "flex-row-reverse" : "flex-row"}`}>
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
          <div className="px-3 sm:px-4 pb-3 sm:pb-5 pt-0.5 shrink-0">
            <div className="bg-[#383a40] rounded-[8px] px-3 sm:px-4 py-2.5 flex items-center justify-between text-[14px] sm:text-[15px] text-[#80848e]">
              {isFinished ? (
                <div className="flex items-center justify-between w-full gap-2">
                  <span className="text-[#23a55a] text-xs sm:text-sm font-medium truncate">✓ Obrolan di #{activeConv?.slug} selesai.</span>
                  <button onClick={handleRestart} className="bg-[#5865F2] hover:bg-[#4752c4] text-white px-3 py-1 rounded-[4px] text-xs font-medium shrink-0 transition">
                    Baca Ulang
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-[#b5bac1] text-[#313338] flex items-center justify-center shrink-0">
                      <Plus size={15} strokeWidth={3} />
                    </div>
                    <span className="truncate text-[#80848e] text-[13.5px] sm:text-[14.5px]">{isAutoPlay ? `Auto-Play aktif (jeda ${autoDelaySec || 0}s)...` : `Tap layar untuk pesan berikutnya di #${activeConv?.slug || "obrolan"}`}</span>
                  </div>

                  <div className="flex items-center gap-3 text-[#b5bac1] shrink-0 ml-2">
                    <span className="text-[10px] sm:text-[11px] font-mono bg-[#2b2d31] px-2 py-0.5 rounded-[4px] text-[#949ba4]">{isAutoPlay ? `AUTO ${autoDelaySec || 0}s` : "TAP / SPACE"}</span>
                    <Gift size={20} className="hidden sm:block hover:text-[#dbdee1]" />
                    <Sticker size={20} className="hidden sm:block hover:text-[#dbdee1]" />
                    <Smile size={20} className="hidden sm:block hover:text-[#dbdee1]" />
                  </div>
                </>
              )}
            </div>
          </div>
        </main>

        {/* 3. PANEL KANAN DESKTOP */}
        {desktopMemberList && activeConv && <aside className="hidden lg:flex flex-col w-60 bg-[#2b2d31] border-l border-[#1f2023] p-4 overflow-y-auto shrink-0">{renderMemberItems()}</aside>}

        {/* 4. DRAWER KANAN MOBILE & TABLET */}
        {activeConv && (
          <aside className={`${mobileMembersOpen ? "translate-x-0" : "translate-x-full"} lg:hidden fixed inset-y-0 right-0 z-30 w-64 bg-[#2b2d31] border-l border-[#1f2023] flex flex-col transition-transform duration-200`}>
            <div className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] shrink-0">
              <span className="font-semibold text-sm text-[#f2f3f5]">Anggota Grup</span>
              <button onClick={() => setMobileMembersOpen(false)} className="text-[#949ba4] hover:text-white p-1">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">{renderMemberItems()}</div>
          </aside>
        )}
      </div>

      {/* Modal Tambah / Edit Obrolan (Channel) */}
      <CreateChannelModal
        isOpen={isModalOpen}
        editData={editData}
        activeServerId={activeServer?.id}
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

      {/* Modal Tambah / Edit Grup (Ikon Bulat Pojok Kiri) */}
      <CreateServerModal
        isOpen={isServerModalOpen}
        editServer={editServerData}
        onClose={() => {
          setIsServerModalOpen(false);
          setEditServerData(null);
        }}
        onSaved={(savedServer, isEdit) => {
          if (isEdit) {
            setServers((prev) => prev.map((s) => (s.id === savedServer.id ? savedServer : s)));
            setActiveServer(savedServer);
          } else {
            setServers((prev) => [...prev, savedServer]);
            setActiveServer(savedServer);
            setActiveConv(null);
          }
        }}
      />
    </div>
  );
}
