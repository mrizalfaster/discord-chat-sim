import { BookMarked, Pencil, Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function ChannelKanjiNotesModal({ isOpen, onClose, conversation, onUpdated }) {
  const [notes, setNotes] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen || !conversation) return;
    setNotes(conversation.kanji_notes || "");
    setIsEditing(!conversation.kanji_notes);
    setErrorMsg("");
  }, [isOpen, conversation]);

  if (!isOpen || !conversation) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    try {
      const { data, error } = await supabase.from("conversations").update({ kanji_notes: notes }).eq("id", conversation.id).select().single();

      if (error) throw error;
      onUpdated(data);
      setIsEditing(false);
    } catch (err) {
      setErrorMsg(err.message || "Gagal menyimpan catatan kanji.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div onClick={(e) => e.stopPropagation()} className="bg-[#313338] text-[#dbdee1] w-full max-w-2xl rounded-t-2xl sm:rounded-lg shadow-2xl border border-[#1f2023] flex flex-col max-h-[88dvh]">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#232428] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookMarked size={18} className="text-[#5865F2] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#f2f3f5] truncate">Catatan Kanji — #{conversation.slug}</h2>
              <p className="text-[11px] text-[#949ba4] truncate">Referensi kanji, bacaan, dan pola pengecualian khusus channel ini</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isEditing && (
              <button type="button" onClick={() => setIsEditing(true)} className="flex items-center gap-1 text-xs bg-[#2b2d31] hover:bg-[#383a40] text-[#dbdee1] px-2.5 py-1.5 rounded border border-[#1f2023] transition">
                <Pencil size={12} /> Edit
              </button>
            )}
            <button type="button" onClick={onClose} className="text-[#949ba4] hover:text-white p-1.5 rounded">
              <X size={19} />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {errorMsg && <div className="mb-3 bg-red-500/15 border border-red-500/40 text-red-300 text-xs px-3 py-2 rounded">{errorMsg}</div>}

          {isEditing ? (
            <form onSubmit={handleSave} className="space-y-3 h-full flex flex-col">
              <textarea
                rows={14}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tulis catatan kanji lengkap di sini..."
                className="w-full flex-1 bg-[#1e1f22] rounded p-3 text-xs sm:text-sm font-mono text-[#dbdee1] focus:outline-none leading-relaxed"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-[#232428] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNotes(conversation.kanji_notes || "");
                    setIsEditing(false);
                  }}
                  className="px-3.5 py-1.5 text-xs sm:text-sm text-[#dbdee1] hover:underline"
                >
                  Batal
                </button>
                <button type="submit" disabled={saving} className="flex items-center gap-1.5 bg-[#5865F2] hover:bg-[#4752c4] disabled:opacity-50 text-white text-xs sm:text-sm font-medium px-4 py-1.5 rounded transition">
                  <Save size={14} />
                  {saving ? "Menyimpan..." : "Simpan Catatan"}
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-[#232428] border border-[#1f2023] rounded-md p-3.5 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed text-[#dbdee1] select-text">{notes || "Belum ada catatan kanji untuk obrolan ini."}</div>
          )}
        </div>
      </div>
    </div>
  );
}
