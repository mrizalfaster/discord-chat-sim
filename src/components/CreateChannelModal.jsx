import { Film, Hash, Languages, Mic, Plus, Save, Smile, Sparkles, Sticker, UserCheck, Users, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const DISCORD_MEMBER_COLORS = ["#23A55A", "#F0B232", "#EB459E", "#E67E22", "#1ABC9C", "#E91E63", "#9B59B6", "#3498DB"];

export function getMemberColor(name = "") {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return DISCORD_MEMBER_COLORS[Math.abs(hash) % DISCORD_MEMBER_COLORS.length];
}

const DEFAULT_JP_3LAYER_SCRIPT = `Kenji: [sticker:wumpus-wave]
Kenji: みんな、今日の夜ジムに行かない？ | Minna, kyou no yoru jimu ni ikanai? | Semuanya, malam ini mau pergi ke gym nggak? | Everyone, want to go to the gym tonight?
Aoi: いいね！何時ごろ集合する？ | Ii ne! Nanji goro shuugou suru? | Boleh banget! Kumpul jam berapa? | Sounds good! Around what time should we meet?
Rizal: 7時でどう？仕事が終わってからそのまま向かうよ。 | Shichi-ji de dou? Shigoto ga owatte kara sono mama mukau yo. | Gimana kalau jam 7? Setelah kerja selesai aku langsung ke sana. | How about 7 o'clock? I'll head straight there after finishing work.
Haruka: 賛成！今日は腕と背中のトレーニングをしよう。 | Sansei! Kyou wa ude to senaka no toreeningu o shiyou. | Setuju! Hari ini ayo latihan lengan dan punggung. | Agreed! Let's do arm and back training today.
Rizal: [sticker:mantap]
Kenji: トレーニングのあと、辛い鶏肉料理を食べに行こうよ！ | Toreeningu no ato, karai toriniku ryouri o tabe ni ikou yo! | Setelah latihan, ayo pergi makan masakan ayam pedas! | After the workout, let's go eat spicy chicken!
Aoi: 最高！それが一番の楽しみだね 😂 | Saikou! Sore ga ichiban no tanoshimi da ne 😂 | Mantap banget! Itu yang paling ditunggu-tunggu 😂 | Awesome! That's the best part 😂`;

export default function CreateChannelModal({ isOpen, onClose, onSaved, editData, activeServerId }) {
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [selfName, setSelfName] = useState("Rizal");
  const [selfColor, setSelfColor] = useState("#5865F2");
  const [rawScript, setRawScript] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const isEditMode = Boolean(editData?.conversation);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");

    if (editData?.conversation) {
      const { conversation, dialogues } = editData;
      const resolvedSelf = conversation.dev_name && conversation.dev_name !== "Developer" ? conversation.dev_name : "Rizal";

      setSlug(conversation.slug || "");
      setDescription(conversation.description || "");
      setSelfName(resolvedSelf);
      setSelfColor(conversation.dev_color || "#5865F2");

      const formattedScript = (dialogues || [])
        .map((d) => {
          const isRightSide = d.is_dev || d.sender === "DEV" || d.sender_name?.toUpperCase() === "RIZAL";
          const prefix = isRightSide ? resolvedSelf : d.sender_name || (d.sender === "A" ? conversation.char_a_name : conversation.char_b_name) || "Member";

          if (d.msg_type === "sticker") {
            return `${prefix}: [sticker:${d.media_content || "wumpus-wave"}]`;
          }
          if (d.msg_type === "gif") {
            return `${prefix}: [gif:${d.media_content || "party-time"}]`;
          }
          if (d.msg_type === "voice") {
            return `${prefix}: [voice:${d.media_content || "0:05|Pesan suara"}]`;
          }

          if (d.romaji || d.en_text || d.word_breakdown) {
            const parts = [d.message, d.romaji || "", d.sub_text || "", d.en_text || "", d.word_breakdown || ""];
            while (parts.length > 1 && !parts[parts.length - 1]) {
              parts.pop();
            }
            return `${prefix}: ${parts.join(" | ")}`;
          }

          return `${prefix}: ${d.message}${d.sub_text ? ` | ${d.sub_text}` : ""}`;
        })
        .join("\n");

      setRawScript(formattedScript);
    } else {
      setSlug("");
      setDescription("");
      setSelfName("Rizal");
      setSelfColor("#5865F2");
      setRawScript(DEFAULT_JP_3LAYER_SCRIPT);
    }
  }, [isOpen, editData]);

  const parsedDialogues = useMemo(() => {
    const activeSelf = selfName.trim() || "Rizal";

    return rawScript
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const colonIdx = line.indexOf(":");
        if (colonIdx === -1) return null;

        const rawSender = line.slice(0, colonIdx).trim();
        const rawBody = line.slice(colonIdx + 1).trim();
        if (!rawSender || !rawBody) return null;

        const upper = rawSender.toUpperCase();
        const isRight = upper === activeSelf.toUpperCase() || ["RIZAL", "DEV", "ME", "SAYA"].includes(upper);

        const senderName = isRight ? activeSelf : rawSender;
        const senderColor = isRight ? selfColor : getMemberColor(senderName);

        const stickerMatch = rawBody.match(/^\[sticker:([^\]]+)\]$/i);
        if (stickerMatch) {
          return {
            step_order: idx + 1,
            sender: isRight ? "DEV" : senderName,
            sender_name: senderName,
            sender_color: senderColor,
            is_dev: isRight,
            msg_type: "sticker",
            media_content: stickerMatch[1].trim(),
            message: `[Stiker: ${stickerMatch[1].trim()}]`,
            romaji: null,
            sub_text: null,
            en_text: null,
          };
        }

        const gifMatch = rawBody.match(/^\[gif:([^\]]+)\]$/i);
        if (gifMatch) {
          return {
            step_order: idx + 1,
            sender: isRight ? "DEV" : senderName,
            sender_name: senderName,
            sender_color: senderColor,
            is_dev: isRight,
            msg_type: "gif",
            media_content: gifMatch[1].trim(),
            message: `[GIF: ${gifMatch[1].trim()}]`,
            romaji: null,
            sub_text: null,
            en_text: null,
          };
        }

        const voiceMatch = rawBody.match(/^\[voice:([^\]]+)\]$/i);
        if (voiceMatch) {
          return {
            step_order: idx + 1,
            sender: isRight ? "DEV" : senderName,
            sender_name: senderName,
            sender_color: senderColor,
            is_dev: isRight,
            msg_type: "voice",
            media_content: voiceMatch[1].trim(),
            message: `[Voice Note]`,
            romaji: null,
            sub_text: null,
            en_text: null,
          };
        }

        const parts = rawBody.split("|").map((s) => s.trim());
        const mainText = parts[0];
        if (!mainText) return null;

        let romaji = null;
        let subText = null;
        let enText = null;
        let wordBreakdown = null;

        if (parts.length >= 3) {
          romaji = parts[1] || null;
          subText = parts[2] || null;
          enText = parts[3] || null;
          wordBreakdown = parts[4] || null;
        } else if (parts.length === 2) {
          subText = parts[1] || null;
        }

        return {
          step_order: idx + 1,
          sender: isRight ? "DEV" : senderName,
          sender_name: senderName,
          sender_color: senderColor,
          is_dev: isRight,
          msg_type: "text",
          media_content: null,
          message: mainText,
          romaji,
          sub_text: subText,
          en_text: enText,
          word_breakdown: wordBreakdown,
        };
      })
      .filter(Boolean);
  }, [rawScript, selfName, selfColor]);

  if (!isOpen) return null;

  const formatSlug = (val) =>
    val
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-_]/g, "");

  const appendLine = (snippet) => {
    setRawScript((prev) => `${prev ? prev.trimEnd() + "\n" : ""}${snippet}`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanSlug = formatSlug(slug);
    if (!cleanSlug) {
      setErrorMsg("Nama channel obrolan wajib diisi.");
      return;
    }
    if (parsedDialogues.length === 0) {
      setErrorMsg('Minimal tulis 1 baris dialog dengan format "Nama: pesan".');
      return;
    }

    setSubmitting(true);
    try {
      const activeSelf = selfName.trim() || "Rizal";
      const firstMember = parsedDialogues.find((d) => !d.is_dev);
      const payload = {
        server_id: editData?.conversation?.server_id || activeServerId || null,
        slug: cleanSlug,
        description: description.trim() || null,
        dev_name: activeSelf,
        dev_color: selfColor,
        char_a_name: firstMember?.sender_name || "Member 1",
        char_a_color: firstMember?.sender_color || "#23A55A",
        char_b_name: activeSelf,
        char_b_color: selfColor,
      };

      let savedConv;

      if (isEditMode) {
        const { data: updatedConv, error: updateError } = await supabase.from("conversations").update(payload).eq("id", editData.conversation.id).select().single();

        if (updateError) throw updateError;
        savedConv = updatedConv;

        const { error: delError } = await supabase.from("dialogues").delete().eq("conversation_id", savedConv.id);

        if (delError) throw delError;
      } else {
        const { data: insertedConv, error: insertError } = await supabase.from("conversations").insert([payload]).select().single();

        if (insertError) throw insertError;
        savedConv = insertedConv;
      }

      const rowsToInsert = parsedDialogues.map((item, index) => ({
        conversation_id: savedConv.id,
        step_order: index + 1,
        sender: item.sender,
        sender_name: item.sender_name,
        sender_color: item.sender_color,
        is_dev: item.is_dev,
        msg_type: item.msg_type,
        media_content: item.media_content,
        message: item.message,
        romaji: item.romaji,
        sub_text: item.sub_text,
        en_text: item.en_text,
        word_breakdown: item.word_breakdown,
      }));

      const { error: diagError } = await supabase.from("dialogues").insert(rowsToInsert);

      if (diagError) throw diagError;

      onSaved(savedConv, isEditMode);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Gagal menyimpan obrolan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div onClick={(e) => e.stopPropagation()} className="bg-[#313338] text-[#dbdee1] w-full max-w-2xl rounded-t-2xl sm:rounded-lg shadow-2xl border border-[#1f2023] flex flex-col max-h-[92dvh]">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#232428] flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-[#f2f3f5] truncate">{isEditMode ? `Edit Obrolan #${editData.conversation.slug}` : "Buat Obrolan Baru"}</h2>
            <p className="text-[11px] sm:text-xs text-[#949ba4] truncate">
              Format 3 Lapis: <code className="text-white">Nama: Jepang | Romaji | Indo | Inggris</code>
            </p>
          </div>
          <button onClick={onClose} className="text-[#949ba4] hover:text-white p-1.5 rounded shrink-0">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {errorMsg && <div className="bg-red-500/15 border border-red-500/40 text-red-300 text-xs px-3 py-2 rounded">{errorMsg}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-[#b5bac1] mb-1.5">Nama Channel Obrolan</label>
              <div className="flex items-center bg-[#1e1f22] rounded px-3 py-2">
                <Hash size={16} className="text-[#949ba4] mr-1.5 shrink-0" />
                <input type="text" placeholder="nihongo-chat-group" value={slug} onChange={(e) => setSlug(formatSlug(e.target.value))} className="bg-transparent text-sm text-white focus:outline-none w-full" required />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#b5bac1] mb-1.5">Topik Obrolan</label>
              <input
                type="text"
                placeholder="Misal: Latihan percakapan Jepang 3 lapis"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#1e1f22] rounded px-3 py-2 text-sm text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="bg-[#2b2d31] p-3 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#f2f3f5] flex items-center gap-1.5">
                <UserCheck size={14} className="text-[#5865F2]" />
                <span>Identitas Kamu (Muncul di Sisi Kanan)</span>
              </div>
              <p className="text-[11px] text-[#949ba4]">
                Ketik <code className="text-white">{selfName || "Rizal"}: pesan</code> untuk berbicara dari sisi kanan
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input type="color" value={selfColor} onChange={(e) => setSelfColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer bg-transparent border-0" />
              <input type="text" value={selfName} onChange={(e) => setSelfName(e.target.value)} placeholder="Rizal" className="w-full sm:w-36 bg-[#1e1f22] rounded px-2.5 py-1.5 text-sm text-white focus:outline-none" />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-bold uppercase text-[#b5bac1]">Naskah Obrolan ({parsedDialogues.length} pesan)</label>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => appendLine(`${selfName || "Rizal"}: 日本語 | Romaji | Arti Indo | English`)}
                  className="text-[11px] bg-[#5865F2] hover:bg-[#4752c4] px-2.5 py-1 rounded text-white font-medium flex items-center gap-1"
                >
                  <Languages size={11} /> + 3 Lapis JP
                </button>
                <button type="button" onClick={() => appendLine("Kenji: ")} className="text-[11px] bg-[#2b2d31] hover:bg-[#404249] px-2.5 py-1 rounded text-[#dbdee1] flex items-center gap-1">
                  <Users size={11} /> + Member
                </button>
                <button type="button" onClick={() => appendLine(`${selfName || "Rizal"}: [sticker:mantap]`)} className="text-[11px] bg-[#2b2d31] hover:bg-[#404249] px-2.5 py-1 rounded text-[#dbdee1] flex items-center gap-1">
                  <Sticker size={11} /> Stiker
                </button>
                <button type="button" onClick={() => appendLine("Aoi: [gif:party-time]")} className="text-[11px] bg-[#2b2d31] hover:bg-[#404249] px-2.5 py-1 rounded text-[#dbdee1] flex items-center gap-1">
                  <Film size={11} /> GIF
                </button>
                <button type="button" onClick={() => appendLine("Haruka: [voice:0:05|お疲れ様でした！]")} className="text-[11px] bg-[#2b2d31] hover:bg-[#404249] px-2.5 py-1 rounded text-[#dbdee1] flex items-center gap-1">
                  <Mic size={11} /> Voice
                </button>
                <button type="button" onClick={() => appendLine("Kenji: 😂🔥")} className="text-[11px] bg-[#2b2d31] hover:bg-[#404249] px-2.5 py-1 rounded text-[#dbdee1] flex items-center gap-1">
                  <Smile size={11} /> Emot
                </button>
              </div>
            </div>

            <textarea rows={6} value={rawScript} onChange={(e) => setRawScript(e.target.value)} className="w-full bg-[#1e1f22] rounded p-3 text-xs sm:text-sm font-mono text-[#dbdee1] focus:outline-none leading-relaxed" />
          </div>

          {parsedDialogues.length > 0 && (
            <div className="bg-[#2b2d31] rounded p-3 max-h-36 overflow-y-auto space-y-2 border border-[#1f2023]">
              <div className="text-[11px] font-bold uppercase text-[#949ba4] flex items-center gap-1">
                <Sparkles size={12} className="text-[#5865F2]" /> Preview 3 Lapis
              </div>
              {parsedDialogues.map((d, i) => (
                <div key={i} className={`text-xs flex flex-col ${d.is_dev ? "items-end text-right" : "items-start text-left"}`}>
                  <div>
                    <span style={{ color: d.sender_color }} className="font-semibold mr-1.5">
                      {d.sender_name}:
                    </span>
                    <span className="text-[#f2f3f5]">{d.message}</span>
                  </div>
                  {d.romaji && <span className="text-[11px] text-[#949ba4]">{d.romaji}</span>}
                  {(d.sub_text || d.en_text) && <span className="text-[11px] text-[#b5bac1]">{[d.sub_text, d.en_text].filter(Boolean).join(" • ")}</span>}
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-3 border-t border-[#232428]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[#dbdee1] hover:underline">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="flex items-center gap-1.5 bg-[#5865F2] hover:bg-[#4752c4] disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded transition">
              {isEditMode ? <Save size={16} /> : <Plus size={16} />}
              {submitting ? "Menyimpan..." : isEditMode ? "Simpan Perubahan" : "Buat Obrolan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
