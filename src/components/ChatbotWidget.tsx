import React, { useRef, useState } from 'react';
import { MessageCircle, MessageSquare, Send, X } from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatbotWidgetProps {
  selectedKecamatan: string;
  maxRadiusKm: number;
}

const ADMIN_WHATSAPP = '6285210494548';

const FAQ_ANSWERS: { label: string; reply: string }[] = [
  {
    label: 'Cara gabung anggota & pamer karya',
    reply:
      'Klik tombol "Masuk" di kanan atas menggunakan akun Google, lalu daftar sebagai anggota komunitas. Setelah disetujui Admin, Anda bisa menulis artikel blog, pamer karya di Galeri, dan membuka toko rajut sendiri!',
  },
  {
    label: 'Wilayah & radius 25 km Sukabumi',
    reply:
      'Komunitas & Marketplace D\'mamy mencakup seluruh Kota Sukabumi (7 kecamatan) dan Kabupaten Sukabumi dalam radius maksimal 25 km dari Alun-Alun Kota Sukabumi.',
  },
  {
    label: 'Cara pesan & Custom Pre-Order',
    reply:
      'Pilih produk di Katalog, atur jumlah & catatan custom (warna/ukuran) di keranjang, lalu pilih Pickup atau Kurir Lokal. Anda juga bisa langsung chat Admin/Penjual via WhatsApp.',
  },
];

export const ChatbotWidget: React.FC<ChatbotWidgetProps> = ({
  selectedKecamatan,
  maxRadiusKm,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: "Halo sahabat rajut! Pilih pertanyaan cepat di bawah atau ketik pesan untuk langsung chat Admin D'mamy via WhatsApp.",
    },
  ]);

  const handleQuickFaq = (label: string, reply: string) => {
    setMessages((prev) => [...prev, { role: 'user', text: label }, { role: 'assistant', text: reply }]);
  };

  const openWhatsApp = (customText?: string) => {
    const text =
      (customText || input).trim() ||
      `Halo Admin D'mamy Crochet, saya ingin bertanya (Area: ${selectedKecamatan}, Radius: ${maxRadiusKm} km).`;
    const url = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    if (customText === undefined && input.trim()) {
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: input.trim() },
        { role: 'assistant', text: "Mengarahkan ke WhatsApp Admin D'mamy (0852-1049-4548)..." },
      ]);
      setInput('');
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragRef.current.moved = true;
    }
    setOffset({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
  };

  const onPointerUp = () => {
    const wasMoved = dragRef.current?.moved;
    dragRef.current = null;
    if (!wasMoved) {
      setIsOpen(true);
    }
  };

  return (
    <div className="fixed bottom-20 right-4 sm:bottom-5 sm:right-5 z-40">
      {isOpen ? (
        <div className="w-[320px] sm:w-[370px] bg-white border border-neutral-200 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[70vh]">
          <div className="bg-[#6D438E] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              <div>
                <p className="text-sm font-semibold">Tanya Admin D&apos;mamy</p>
                <p className="text-[11px] text-purple-100">FAQ Instan &amp; Chat WhatsApp</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg hover:bg-white/15"
              aria-label="Tutup chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-2.5 overflow-y-auto flex-1 bg-[#FAF8FB] text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl max-w-[88%] whitespace-pre-line leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto bg-[#6D438E] text-white'
                    : 'bg-white border border-neutral-200 text-neutral-800'
                }`}
              >
                {m.text}
              </div>
            ))}

            <div className="pt-1 space-y-1.5">
              <p className="text-[11px] font-medium text-neutral-500">Pertanyaan cepat:</p>
              <div className="flex flex-wrap gap-1.5">
                {FAQ_ANSWERS.map((faq) => (
                  <button
                    key={faq.label}
                    type="button"
                    onClick={() => handleQuickFaq(faq.label, faq.reply)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-[#6D438E]/30 text-[#6D438E] hover:bg-[#F5EFF9] text-left"
                  >
                    {faq.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-2.5 border-t border-neutral-200 bg-white space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                openWhatsApp();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ketik pesan ke WhatsApp Admin..."
                className="flex-1 text-xs px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-[#6D438E]"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-[#25D366] text-white hover:bg-[#1ebe5d]"
                title="Kirim ke WhatsApp"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <button
              type="button"
              onClick={() => openWhatsApp("Halo Admin D'mamy Crochet, saya butuh bantuan.")}
              className="w-full py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              Chat Langsung WhatsApp (0852-1049-4548)
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`, touchAction: 'none' }}
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#6D438E] text-white shadow-lg hover:bg-[#5b3678] transition-colors text-xs font-semibold cursor-grab active:cursor-grabbing"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Chat Admin</span>
        </button>
      )}
    </div>
  );
};
