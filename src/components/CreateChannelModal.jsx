import { Hash, Plus, Save, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

export default function CreateChannelModal({ isOpen, onClose, onSaved, editData }) {
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [charAName, setCharAName] = useState("Rizal");
  const [charAColor, setCharAColor] = useState("#5865F2");
  const [charBName, setCharBName] = useState("Kenji");
  const [charBColor, setCharBColor] = useState("#23A55A");
  const [rawScript, setRawScript] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const isEditMode = Boolean(editData?.conversation);

  // Isi form otomatis saat mode Edit, atau reset saat mode Buat Baru
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");

    if (editData?.conversation) {
      const { conversation, dialogues } = editData;
      setSlug(conversation.slug || "");
      setDescription(conversation.description || "");
      setCharAName(conversation.char_a_name || "Rizal");
      setCharAColor(conversation.char_a_color || "#5865F2");
      setCharBName(conversation.char_b_name || "Kenji");
      setCharBColor(conversation.char_b_color || "#23A55A");

      const formattedScript = (dialogues || []).map((d) => `${d.sender}: ${d.message}${d.sub_text ? ` | ${d.sub_text}` : ""}`).join("\n");
      setRawScript(formattedScript);
    } else {
      setSlug("");
      setDescription("");
      setCharAName("Rizal");
      setCharAColor("#5865F2");
      setCharBName("Kenji");
      setCharBColor("#23A55A");
      setRawScript("A: Halo, sudah siap mulai?\nB: Siap! Langsung gas aja.");
    }
  }, [isOpen, editData]);

  // Parser mengubah teks "A: pesan | catatan" menjadi array objek
  const parsedDialogues = useMemo(() => {
    return rawScript
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const match = line.match(/^([ABab])\s*[:\-]\s*(.+)$/);
        if (!match) return null;

        const sender = match[1].toUpperCase();
        const [mainText, subText] = match[2].split("|").map((s) => s.trim());

        if (!mainText) return null;
        return {
          step_order: idx + 1,
          sender,
          message: mainText,
          sub_text: subText || null,
        };
      })
      .filter(Boolean);
  }, [rawScript]);

  if (!isOpen) return null;

  const formatSlug = (val) =>
    val
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-_]/g, "");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanSlug = formatSlug(slug);
    if (!cleanSlug) {
      setErrorMsg("Nama channel wajib diisi.");
      return;
    }
    if (parsedDialogues.length === 0) {
      setErrorMsg('Minimal tulis 1 baris dialog dengan format "A: teks" atau "B: teks".');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        slug: cleanSlug,
        description: description.trim() || null,
        char_a_name: charAName.trim() || "Person A",
        char_a_color: charAColor,
        char_b_name: charBName.trim() || "Person B",
        char_b_color: charBColor,
      };

      let savedConv;

      if (isEditMode) {
        // 1A. Update metadata channel
        const { data: updatedConv, error: updateError } = await supabase.from("conversations").update(payload).eq("id", editData.conversation.id).select().single();

        if (updateError) throw updateError;
        savedConv = updatedConv;

        // 2A. Hapus dialog lama lalu ganti dengan naskah terbaru
        const { error: delError } = await supabase.from("dialogues").delete().eq("conversation_id", savedConv.id);

        if (delError) throw delError;
      } else {
        // 1B. Insert channel baru
        const { data: insertedConv, error: insertError } = await supabase.from("conversations").insert([payload]).select().single();

        if (insertError) throw insertError;
        savedConv = insertedConv;
      }

      // 3. Simpan seluruh baris naskah ke tabel dialogues
      const rowsToInsert = parsedDialogues.map((item, index) => ({
        conversation_id: savedConv.id,
        step_order: index + 1,
        sender: item.sender,
        message: item.message,
        sub_text: item.sub_text,
      }));

      const { error: diagError } = await supabase.from("dialogues").insert(rowsToInsert);

      if (diagError) throw diagError;

      onSaved(savedConv, isEditMode);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Gagal menyimpan percakapan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div onClick={(e) => e.stopPropagation()} className="bg-[#313338] text-[#dbdee1] w-full max-w-2xl rounded-lg shadow-2xl border border-[#1f2023] flex flex-col max-h-[90vh]">
        {/* Header Modal */}
        <div className="px-6 py-4 border-b border-[#232428] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">{isEditMode ? `Edit #${editData.conversation.slug}` : "Create Text Channel"}</h2>
            <p className="text-xs text-[#949ba4]">{isEditMode ? "Perbarui nama channel, karakter, atau naskah dialog" : "Buat skenario percakapan baru langsung ke database"}</p>
          </div>
          <button onClick={onClose} className="text-[#949ba4] hover:text-white p-1 rounded">
            <X size={20} />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {errorMsg && <div className="bg-red-500/15 border border-red-500/40 text-red-300 text-xs px-3 py-2 rounded">{errorMsg}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-[#b5bac1] mb-1.5">Channel Name</label>
              <div className="flex items-center bg-[#1e1f22] rounded px-3 py-2">
                <Hash size={16} className="text-[#949ba4] mr-1.5 shrink-0" />
                <input type="text" placeholder="ngopi-di-shibuya" value={slug} onChange={(e) => setSlug(formatSlug(e.target.value))} className="bg-transparent text-sm text-white focus:outline-none w-full" required />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#b5bac1] mb-1.5">Topik / Deskripsi Singkat</label>
              <input type="text" placeholder="Misal: Kaiwa memesan kopi" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full bg-[#1e1f22] rounded px-3 py-2 text-sm text-white focus:outline-none" />
            </div>
          </div>

          {/* Pengaturan Karakter A & B */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#2b2d31] p-3 rounded-md">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#949ba4] mb-1">Karakter A (Kode: A:)</label>
              <div className="flex items-center gap-2">
                <input type="color" value={charAColor} onChange={(e) => setCharAColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer bg-transparent border-0" />
                <input type="text" value={charAName} onChange={(e) => setCharAName(e.target.value)} className="w-full bg-[#1e1f22] rounded px-2.5 py-1.5 text-sm text-white focus:outline-none" required />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#949ba4] mb-1">Karakter B (Kode: B:)</label>
              <div className="flex items-center gap-2">
                <input type="color" value={charBColor} onChange={(e) => setCharBColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer bg-transparent border-0" />
                <input type="text" value={charBName} onChange={(e) => setCharBName(e.target.value)} className="w-full bg-[#1e1f22] rounded px-2.5 py-1.5 text-sm text-white focus:outline-none" required />
              </div>
            </div>
          </div>

          {/* Editor Naskah Dialog */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase text-[#b5bac1]">Naskah Percakapan ({parsedDialogues.length} baris terbaca)</label>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setRawScript((prev) => `${prev ? prev + "\n" : ""}A: `)} className="text-[11px] bg-[#2b2d31] hover:bg-[#404249] px-2 py-0.5 rounded text-[#dbdee1]">
                  + Baris A
                </button>
                <button type="button" onClick={() => setRawScript((prev) => `${prev ? prev + "\n" : ""}B: `)} className="text-[11px] bg-[#2b2d31] hover:bg-[#404249] px-2 py-0.5 rounded text-[#dbdee1]">
                  + Baris B
                </button>
              </div>
            </div>

            <textarea
              rows={6}
              value={rawScript}
              onChange={(e) => setRawScript(e.target.value)}
              placeholder={`Format per baris:\nA: Teks dialog karakter A | Terjemahan/catatan (opsional)\nB: Teks balasan karakter B`}
              className="w-full bg-[#1e1f22] rounded p-3 text-sm font-mono text-[#dbdee1] focus:outline-none leading-relaxed"
            />
            <p className="text-[11px] text-[#949ba4] mt-1">
              Awali tiap baris dengan <code className="text-white">A:</code> atau <code className="text-white">B:</code>. Gunakan <code className="text-white">|</code> untuk menambahkan terjemahan/sub-teks.
            </p>
          </div>

          {/* Live Preview */}
          {parsedDialogues.length > 0 && (
            <div className="bg-[#2b2d31] rounded p-3 max-h-36 overflow-y-auto space-y-1.5 border border-[#1f2023]">
              <div className="text-[11px] font-bold uppercase text-[#949ba4] flex items-center gap-1">
                <Sparkles size={12} className="text-[#5865F2]" /> Preview Urutan Chat
              </div>
              {parsedDialogues.map((d, i) => (
                <div key={i} className="text-xs flex gap-2">
                  <span style={{ color: d.sender === "A" ? charAColor : charBColor }} className="font-semibold shrink-0">
                    {d.sender === "A" ? charAName : charBName}:
                  </span>
                  <span className="text-[#dbdee1] truncate">
                    {d.message} {d.sub_text && <span className="text-[#949ba4] italic">({d.sub_text})</span>}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Footer Action */}
          <div className="pt-2 flex justify-end gap-3 border-t border-[#232428]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[#dbdee1] hover:underline">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="flex items-center gap-1.5 bg-[#5865F2] hover:bg-[#4752c4] disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded transition">
              {isEditMode ? <Save size={16} /> : <Plus size={16} />}
              {submitting ? "Menyimpan..." : isEditMode ? "Simpan Perubahan" : "Buat Channel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
