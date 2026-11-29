import { Plus, Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const ICON_PRESETS = ["🇯🇵", "📖", "💬", "🎬", "💻", "🎮", "🌌", "🔥", "🎵", "🧠"];
const COLOR_PRESETS = ["#5865F2", "#23A55A", "#EB459E", "#F0B232", "#ED4245", "#1ABC9C"];

export default function CreateServerModal({ isOpen, onClose, onSaved, editServer }) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🇯🇵");
  const [color, setColor] = useState("#5865F2");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const isEdit = Boolean(editServer);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");
    if (editServer) {
      setName(editServer.name || "");
      setIcon(editServer.icon || "💬");
      setColor(editServer.color || "#5865F2");
    } else {
      setName("");
      setIcon("🇯🇵");
      setColor("#5865F2");
    }
  }, [isOpen, editServer]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg("Nama grup wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: cleanName,
        icon: icon.trim() || cleanName.slice(0, 2).toUpperCase(),
        color,
      };

      if (isEdit) {
        const { data, error } = await supabase.from("servers").update(payload).eq("id", editServer.id).select().single();

        if (error) throw error;
        onSaved(data, true);
      } else {
        const { data, error } = await supabase.from("servers").insert([payload]).select().single();

        if (error) throw error;
        onSaved(data, false);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Gagal menyimpan grup.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div onClick={(e) => e.stopPropagation()} className="bg-[#313338] text-[#dbdee1] w-full max-w-md rounded-t-2xl sm:rounded-lg shadow-2xl border border-[#1f2023] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232428] flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#f2f3f5]">{isEdit ? "Edit Grup Server" : "Buat Grup Server Baru"}</h2>
            <p className="text-xs text-[#949ba4]">Grup ini akan muncul sebagai ikon bulat di pojok kiri</p>
          </div>
          <button onClick={onClose} className="text-[#949ba4] hover:text-white p-1">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-500/15 border border-red-500/40 text-red-300 text-xs px-3 py-2 rounded">{errorMsg}</div>}

          {/* Preview Ikon Bulat */}
          <div className="flex flex-col items-center justify-center py-2">
            <div style={{ backgroundColor: color }} className="w-16 h-16 rounded-[20px] flex items-center justify-center text-3xl text-white font-bold shadow-lg transition-all">
              {icon || "💬"}
            </div>
            <span className="text-xs text-[#949ba4] mt-2">{name.trim() || "Nama Grup Baru"}</span>
          </div>

          {/* Nama Grup */}
          <div>
            <label className="block text-xs font-bold uppercase text-[#b5bac1] mb-1.5">Nama Grup</label>
            <input
              type="text"
              placeholder="Misal: Grup Jepang N4, Cerita Horor, dll."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#1e1f22] rounded px-3 py-2 text-sm text-white focus:outline-none"
              required
            />
          </div>

          {/* Pilih Ikon / Emoji */}
          <div>
            <label className="block text-xs font-bold uppercase text-[#b5bac1] mb-1.5">Ikon Grup (Emoji atau 2 Huruf)</label>
            <div className="flex items-center gap-2 mb-2">
              <input type="text" maxLength={4} value={icon} onChange={(e) => setIcon(e.target.value)} className="w-20 bg-[#1e1f22] rounded px-3 py-1.5 text-center text-base text-white focus:outline-none" />
              <div className="flex flex-wrap gap-1.5">
                {ICON_PRESETS.map((em) => (
                  <button key={em} type="button" onClick={() => setIcon(em)} className={`w-8 h-8 rounded bg-[#2b2d31] hover:bg-[#404249] flex items-center justify-center text-base ${icon === em ? "ring-2 ring-[#5865F2]" : ""}`}>
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Pilih Warna */}
          <div>
            <label className="block text-xs font-bold uppercase text-[#b5bac1] mb-1.5">Warna Latar Ikon</label>
            <div className="flex items-center gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 rounded-full transition-transform ${color === c ? "scale-110 ring-2 ring-white" : "opacity-80 hover:opacity-100"}`}
                />
              ))}
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-7 h-7 rounded cursor-pointer bg-transparent border-0" />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-3 border-t border-[#232428]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[#dbdee1] hover:underline">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="flex items-center gap-1.5 bg-[#5865F2] hover:bg-[#4752c4] disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded transition">
              {isEdit ? <Save size={15} /> : <Plus size={15} />}
              {submitting ? "Menyimpan..." : isEdit ? "Simpan Grup" : "Buat Grup"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
