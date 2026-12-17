import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { Bell, Lock, MessageSquare, Send, Users } from 'lucide-react';
import { db } from '../firebase';
import { initNotifications, notifyNewChatMessage } from '../utils/notifications';

export interface ChatMemberItem {
  uid: string;
  displayName: string;
  kecamatan?: string;
}

interface MemberMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

interface MemberChatSectionProps {
  isSignedIn: boolean;
  currentUserId?: string;
  currentUserName?: string;
  members: ChatMemberItem[];
  onRequireAuth: () => void;
}

function getDmRoomId(uidA: string, uidB: string): string {
  return `dm_${[uidA, uidB].sort().join('_')}`;
}

export const MemberChatSection: React.FC<MemberChatSectionProps> = ({
  isSignedIn,
  currentUserId,
  currentUserName,
  members,
  onRequireAuth,
}) => {
  const [selectedRoom, setSelectedRoom] = useState<string>('community');
  const [messages, setMessages] = useState<MemberMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const initialLoadRef = useRef(true);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isSignedIn || !currentUserId) return;
    initNotifications();

    const q = query(collection(db, 'member_messages'), orderBy('createdAt', 'asc'), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setChatError(null);
        const list: MemberMessage[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
          const msg: MemberMessage = {
            id: d.id,
            roomId: String(data.roomId || 'community'),
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Anggota'),
            text: String(data.text || ''),
            createdAtMs: ts,
          };
          list.push(msg);

          if (!initialLoadRef.current && !seenIdsRef.current.has(msg.id)) {
            const isForMe =
              msg.senderId !== currentUserId &&
              (msg.roomId === 'community' || msg.roomId.includes(currentUserId));
            if (isForMe) {
              notifyNewChatMessage(msg.senderName, msg.text);
            }
          }
          seenIdsRef.current.add(msg.id);
        });
        initialLoadRef.current = false;
        setMessages(list);
      },
      (err) => {
        setChatError(err.message || 'Gagal memuat obrolan. Pastikan Firestore Rules sudah diperbarui.');
      }
    );

    return () => unsub();
  }, [isSignedIn, currentUserId]);

  const roomMessages = useMemo(
    () => messages.filter((m) => m.roomId === selectedRoom),
    [messages, selectedRoom]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomMessages.length, selectedRoom]);

  const otherMembers = useMemo(
    () => members.filter((m) => m.uid !== currentUserId),
    [members, currentUserId]
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !currentUserId || sending) return;
    setSending(true);
    setChatError(null);
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      await setDoc(doc(db, 'member_messages', msgId), {
        id: msgId,
        roomId: selectedRoom,
        senderId: currentUserId,
        senderName: currentUserName || 'Anggota D\'mamy',
        text: inputText.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
      });
      setInputText('');
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#F5EFF9] text-[#6D438E] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[#1A1421]">
            Obrolan Khusus Anggota Komunitas
          </h2>
          <p className="text-sm text-neutral-600">
            Silakan masuk terlebih dahulu untuk mengobrol real-time dengan sesama anggota D&apos;mamy Crochet.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2.5 rounded-xl bg-[#6D438E] hover:bg-[#5b3678] text-white text-sm font-semibold"
          >
            Masuk Anggota
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1A1421]">
            Obrolan Real-Time Anggota
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600">
            Grup komunitas dan pesan pribadi sesama perajin D&apos;mamy dengan notifikasi langsung.
          </p>
        </div>
        <button
          type="button"
          onClick={() => initNotifications()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5EFF9] text-[#6D438E] text-xs font-medium hover:bg-[#ebdff5]"
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Aktifkan Notif</span>
        </button>
      </div>

      {chatError && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {chatError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-200 rounded-2xl p-3 space-y-1.5 max-h-[460px] overflow-y-auto">
          <button
            type="button"
            onClick={() => setSelectedRoom('community')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold transition-colors ${
              selectedRoom === 'community'
                ? 'bg-[#6D438E] text-white'
                : 'hover:bg-neutral-100 text-neutral-800'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Grup Komunitas D&apos;mamy</span>
          </button>

          <p className="px-2 pt-2 text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
            Chat Pribadi Anggota
          </p>
          {otherMembers.length === 0 ? (
            <p className="px-2 py-3 text-xs text-neutral-500">Belum ada anggota lain terdaftar.</p>
          ) : (
            otherMembers.map((m) => {
              const room = getDmRoomId(currentUserId!, m.uid);
              return (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => setSelectedRoom(room)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                    selectedRoom === room
                      ? 'bg-[#6D438E] text-white font-semibold'
                      : 'hover:bg-neutral-100 text-neutral-700'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate">{m.displayName}</p>
                    {m.kecamatan && (
                      <p className={`text-[10px] truncate ${selectedRoom === room ? 'text-purple-100' : 'text-neutral-400'}`}>
                        {m.kecamatan}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="md:col-span-2 bg-white border border-neutral-200 rounded-2xl flex flex-col h-[460px] overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 bg-[#FAF8FB] flex items-center justify-between">
            <p className="text-sm font-semibold text-[#1A1421]">
              {selectedRoom === 'community'
                ? "Grup Komunitas D'mamy Crochet"
                : `Chat dengan ${
                    otherMembers.find((m) => getDmRoomId(currentUserId!, m.uid) === selectedRoom)
                      ?.displayName || 'Anggota'
                  }`}
            </p>
            <span className="text-[11px] text-emerald-600 font-medium">● Real-time</span>
          </div>

          <div className="flex-1 p-4 space-y-2.5 overflow-y-auto bg-[#FAF8FB]">
            {roomMessages.length === 0 ? (
              <p className="text-center text-xs text-neutral-400 mt-10">
                Belum ada pesan. Mulai obrolan sekarang!
              </p>
            ) : (
              roomMessages.map((msg) => {
                const isMine = msg.senderId === currentUserId;
                return (
                  <div
                    key={msg.id}
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                      isMine
                        ? 'ml-auto bg-[#6D438E] text-white'
                        : 'bg-white border border-neutral-200 text-neutral-800'
                    }`}
                  >
                    {!isMine && (
                      <p className="text-[10px] font-semibold text-[#6D438E] mb-0.5">
                        {msg.senderName}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="p-3 border-t border-neutral-200 bg-white flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Tulis pesan ke sesama anggota..."
              className="flex-1 text-xs sm:text-sm px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none focus:border-[#6D438E]"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#6D438E] hover:bg-[#5b3678] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>Kirim</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
