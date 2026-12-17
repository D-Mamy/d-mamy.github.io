import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[44px] px-4 py-2 rounded-lg border border-[#6D438E] text-[#6D438E] text-sm font-medium hover:bg-[#6D438E] hover:text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>Pasang Aplikasi (Android/PWA)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-neutral-300 text-sm font-medium text-[#141918] hover:bg-neutral-50 flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4" />
          <span>Pasang di iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white p-6 border border-neutral-200"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-lg font-semibold text-[#1A1421]">
                Pasang D&apos;mamy Crochet di iOS
              </h3>
              <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                1. Ketuk tombol <strong>Bagikan (Share)</strong> di Safari.<br />
                2. Gulir ke bawah dan pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-lg bg-[#6D438E] text-white text-sm font-medium cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowAndroidGuide(true)}
        className="min-h-[44px] px-4 py-2 rounded-lg border border-neutral-300 text-sm font-medium text-[#1A1421] hover:bg-neutral-50 flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="w-4 h-4 text-[#6D438E]" />
        <span>Mode Aplikasi Android</span>
      </button>

      {showAndroidGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowAndroidGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 border border-neutral-200 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-semibold text-[#1A1421]">
              Pasang di Android atau Build .APK
            </h3>
            <p className="text-sm text-neutral-600 leading-relaxed">
              1. Di Chrome Android, ketuk menu <strong>titik tiga (⋮)</strong> lalu pilih <strong>Install app / Tambahkan ke Layar Utama</strong> untuk memasang langsung tanpa Play Store.<br />
              2. Untuk kompilasi file biner <code className="font-mono">.apk</code> menggunakan Capacitor, buka menu <strong>Super Admin → Kupon, Push &amp; .APK</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowAndroidGuide(false)}
              className="w-full min-h-[44px] rounded-lg bg-[#6D438E] text-white text-sm font-medium cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-4 h-4" />
      <span>Mode Offline — Menampilkan data tersimpan lokal.</span>
    </div>
  );
};
