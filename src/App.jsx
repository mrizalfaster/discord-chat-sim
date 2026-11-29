import { Hash, Menu, Play, Plus, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import CreateChannelModal from "./components/CreateChannelModal";
import { supabase } from "./lib/supabase";
import { playDiscordPing } from "./utils/sound";

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [dialogues, setDialogues] = useState([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const chatEndRef = useRef(null);

  // 1. Ambil daftar percakapan (Text Channels) dari Supabase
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

  // 2. Ambil baris naskah dialog setiap kali channel aktif berubah
  useEffect(() => {
    if (!activeConv) return;

    const fetchDialogues = async () => {
      const { data, error } = await supabase.from("dialogues").select("*").eq("conversation_id", activeConv.id).order("step_order", { ascending: true });

      if (error) {
        console.error("Gagal memuat dialogues:", error.message);
      } else if (data) {
        setDialogues(data);
        setVisibleCount(0);
      }
    };

    fetchDialogues();
  }, [activeConv]);

  // 3. Munculkan dialog berikutnya + bunyikan ping Discord
  const handleNextMessage = useCallback(() => {
    if (isModalOpen) return;
    if (visibleCount < dialogues.length) {
      setVisibleCount((prev) => prev + 1);
      playDiscordPing(isMuted);
    }
  }, [visibleCount, dialogues.length, isMuted, isModalOpen]);

  const handleRestart = (e) => {
    e.stopPropagation();
    setVisibleCount(0);
  };

  // Auto-scroll ke pesan paling bawah
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visibleCount]);

  // Kontrol keyboard: Spasi, Enter, atau Panah Kanan untuk lanjut dialog (nonaktif saat modal terbuka)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (isModalOpen) return;
      if (["Space", "Enter", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
        handleNextMessage();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleNextMessage, isModalOpen]);

  const visibleMessages = dialogues.slice(0, visibleCount);
  const isFinished = dialogues.length > 0 && visibleCount >= dialogues.length;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#313338] text-[#dbdee1] select-none font-sans">
      {/* SERVER RAIL (Bilah paling kiri khas Discord) */}
      <div className="hidden sm:flex flex-col items-center w-[72px] bg-[#1e1f22] py-3 gap-3 shrink-0">
        <div className="w-12 h-12 rounded-2xl bg-[#5865F2] flex items-center justify-center text-white font-bold text-lg shadow-md">DC</div>
        <div className="w-8 h-[2px] bg-[#35363c] rounded-full" />
      </div>

      {/* SIDEBAR CHANNEL LIST */}
      <aside className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 fixed md:static z-30 w-64 h-full bg-[#2b2d31] flex flex-col transition-transform duration-200 shrink-0`}>
        <div className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] shadow-sm font-semibold text-white">
          <span>Scripted Chat</span>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-[#949ba4] hover:text-white">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <div className="px-2 pt-3 pb-1 flex items-center justify-between text-xs font-bold tracking-wider text-[#949ba4] uppercase">
            <span>Text Channels</span>
            <button onClick={() => setIsModalOpen(true)} title="Buat Channel Percakapan Baru" className="text-[#949ba4] hover:text-white transition p-0.5 rounded">
              <Plus size={16} />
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
                <button
                  key={conv.id}
                  onClick={() => {
                    setActiveConv(conv);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left transition-colors ${isSelected ? "bg-[#404249] text-white font-medium" : "text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]"}`}
                >
                  <Hash size={18} className="shrink-0 text-[#80848e]" />
                  <span className="truncate text-sm">{conv.slug}</span>
                </button>
              );
            })
          )}
        </div>

        {/* User Status & Kontrol Suara di Pojok Kiri Bawah */}
        <div className="h-14 bg-[#232428] px-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center text-xs font-bold text-white">U1</div>
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#23a55a] border-2 border-[#232428] rounded-full" />
            </div>
            <div className="leading-tight">
              <div className="text-xs font-semibold text-white">Reader Mode</div>
              <div className="text-[11px] text-[#949ba4]">Online</div>
            </div>
          </div>

          <button onClick={() => setIsMuted(!isMuted)} title={isMuted ? "Nyalakan Suara Ping" : "Matikan Suara Ping"} className="p-1.5 rounded hover:bg-[#35373c] text-[#b5bac1] hover:text-white transition">
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </aside>

      {/* AREA CHAT UTAMA (Klik di mana saja untuk memunculkan pesan berikutnya) */}
      <main onClick={handleNextMessage} className="flex-1 flex flex-col h-full bg-[#313338] cursor-pointer relative">
        {/* Header Channel */}
        <header className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] shadow-sm shrink-0 bg-[#313338]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSidebarOpen(true);
              }}
              className="md:hidden mr-1 text-[#b5bac1] hover:text-white"
            >
              <Menu size={22} />
            </button>
            <Hash size={22} className="text-[#80848e] shrink-0" />
            <h1 className="font-semibold text-white truncate">{activeConv?.slug || "pilih-channel"}</h1>
            {activeConv?.description && <span className="hidden lg:inline text-xs text-[#949ba4] border-l border-[#3f4147] pl-3 ml-1 truncate">{activeConv.description}</span>}
          </div>

          {/* Indikator Progress & Tombol Ulang */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono bg-[#2b2d31] px-2.5 py-1 rounded text-[#949ba4]">
              {visibleCount} / {dialogues.length}
            </span>
            <button onClick={handleRestart} title="Ulangi percakapan dari awal" className="p-1.5 rounded hover:bg-[#404249] text-[#b5bac1] hover:text-white transition">
              <RotateCcw size={17} />
            </button>
          </div>
        </header>

        {/* Daftar Pesan */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-1">
          {activeConv && (
            <div className="mb-6 pb-4 border-b border-[#3f4147]">
              <div className="w-14 h-14 rounded-full bg-[#41434a] flex items-center justify-center mb-3">
                <Hash size={32} className="text-white" />
              </div>
              <h2 className="text-2xl font-bold text-white">Selamat datang di #{activeConv.slug}!</h2>
              <p className="text-sm text-[#949ba4] mt-1">
                Percakapan antara <strong style={{ color: activeConv.char_a_color }}>{activeConv.char_a_name}</strong> dan <strong style={{ color: activeConv.char_b_color }}>{activeConv.char_b_name}</strong>. Klik di mana saja untuk
                memunculkan pesan.
              </p>
            </div>
          )}

          {visibleMessages.map((msg, index) => {
            const prevMsg = visibleMessages[index - 1];
            const isGrouped = prevMsg && prevMsg.sender === msg.sender;
            const isCharA = msg.sender === "A";
            const senderName = isCharA ? activeConv.char_a_name : activeConv.char_b_name;
            const senderColor = isCharA ? activeConv.char_a_color : activeConv.char_b_color;

            return (
              <div key={msg.id} className={`group flex items-start gap-4 px-2 py-0.5 rounded hover:bg-[#2e3035] transition-colors ${isGrouped ? "mt-0" : "mt-4 pt-1"}`}>
                {/* Avatar atau nomor urut tersembunyi jika pesan dari pengirim yang sama */}
                {isGrouped ? (
                  <div className="w-10 shrink-0 text-[10px] text-transparent group-hover:text-[#949ba4] text-right pt-1">#{msg.step_order}</div>
                ) : (
                  <div style={{ backgroundColor: senderColor }} className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0 mt-0.5">
                    {senderName.slice(0, 2).toUpperCase()}
                  </div>
                )}

                {/* Isi Teks Pesan */}
                <div className="flex-1 min-w-0">
                  {!isGrouped && (
                    <div className="flex items-baseline gap-2">
                      <span style={{ color: senderColor }} className="font-medium text-[15px] hover:underline">
                        {senderName}
                      </span>
                      <span className="text-[11px] text-[#949ba4]">#{msg.step_order}</span>
                    </div>
                  )}
                  <p className="text-[#dbdee1] text-[15px] leading-relaxed break-words">{msg.message}</p>
                  {msg.sub_text && <p className="text-xs text-[#949ba4] italic mt-0.5">{msg.sub_text}</p>}
                </div>
              </div>
            );
          })}

          <div ref={chatEndRef} />
        </div>

        {/* Bilah Bawah (Prompt Klik / Selesai) */}
        <div className="px-4 pb-5 pt-2 shrink-0">
          <div className="bg-[#383a40] rounded-lg px-4 py-3 flex items-center justify-between text-sm text-[#949ba4]">
            {isFinished ? (
              <div className="flex items-center justify-between w-full">
                <span className="text-[#23a55a] font-medium">✓ Percakapan selesai.</span>
                <button onClick={handleRestart} className="bg-[#5865F2] hover:bg-[#4752c4] text-white px-3 py-1 rounded text-xs font-medium transition">
                  Baca Ulang
                </button>
              </div>
            ) : (
              <>
                <span className="flex items-center gap-2">
                  <Play size={14} className="text-[#5865F2] fill-[#5865F2]" />
                  Klik di mana saja (atau tekan Spasi) untuk pesan berikutnya...
                </span>
                <span className="text-xs bg-[#2b2d31] px-2 py-0.5 rounded">Tap</span>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Modal Input Percakapan Baru */}
      <CreateChannelModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={(newConv) => {
          setConversations((prev) => [...prev, newConv]);
          setActiveConv(newConv);
        }}
      />
    </div>
  );
}
