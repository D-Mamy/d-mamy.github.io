import React, { useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatbotWidgetProps {
  selectedKecamatan: string;
  maxRadiusKm: number;
}

export const ChatbotWidget: React.FC<ChatbotWidgetProps> = ({
  selectedKecamatan,
  maxRadiusKm,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: "Halo sahabat rajut! Saya Ceu Mamy, asisten 24/7 Komunitas D'mamy Crochet. Mau tanya seputar pola rajut, ukuran hakpen, pilihan benang, atau kegiatan komunitas?",
    },
  ]);

  const sendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;
    const userMsg: ChatMessage = { role: 'user', text: textToSend.trim() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg.text,
          history: updated.slice(-6),
          context: { selectedKecamatan, maxRadiusKm },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.error || 'Maaf, asisten sedang sibuk. Coba sesaat lagi.' },
        ]);
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Koneksi ke server asisten terputus. Periksa jaringan Anda.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Buka Chatbot CS 24/7"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 min-h-[48px] px-4 py-2.5 rounded-full bg-[#6D438E] text-white shadow-lg hover:bg-[#593575] transition-colors flex items-center gap-2 text-xs sm:text-sm font-medium cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Tanya Ceu Mamy (24/7)</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm bg-white border border-neutral-200 rounded-2xl shadow-xl flex flex-col max-h-[70vh]">
          <div className="px-4 py-3.5 border-b border-neutral-200 flex items-center justify-between bg-[#6D438E] text-white rounded-t-2xl">
            <div>
              <p className="text-sm font-semibold">Ceu Mamy · CS AI 24/7</p>
            <p className="text-[11px] text-neutral-200">Komunitas D&apos;mamy Crochet</p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 flex-1 overflow-y-auto space-y-3 bg-[#FAF8FB]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#6D438E] text-white'
                      : 'bg-white border border-neutral-200 text-[#1A1421]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-neutral-500">Ceu Mamy sedang mengetik...</div>
            )}
          </div>

          <div className="px-3 pt-2 pb-1 border-t border-neutral-100 flex gap-1.5 overflow-x-auto bg-white">
            {[
              'Hakpen untuk benang katun?',
              'Tips pola tas rajut',
              'Cara upload karya di galeri',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 text-[11px] text-neutral-700 hover:bg-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 border-t border-neutral-200 flex items-center gap-2 bg-white rounded-b-2xl"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan Anda..."
              className="flex-1 min-h-[40px] px-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6D438E]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#6D438E] text-white disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
