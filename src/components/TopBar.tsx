import React from 'react';
import { BookOpen, Image, MessageCircle, Package, Shield, ShoppingBag, Store, User } from 'lucide-react';
import { DMAMY_LOGO } from '../data/sukabumi';
import type { AppSettings } from '../types/app';

export type ActiveTab = 'beranda' | 'galeri' | 'obrolan' | 'katalog' | 'pesanan' | 'anggota' | 'admin';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  settings: AppSettings;
  isAdmin: boolean;
  isSignedIn: boolean;
  isApprovedMember: boolean;
  cartCount: number;
  onOpenCart: () => void;
  onRequireAuth: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  settings,
  isAdmin,
  isSignedIn,
  isApprovedMember,
  cartCount,
  onOpenCart,
  onRequireAuth,
}) => {
  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'beranda', label: 'Blog & Beranda' },
    { id: 'galeri', label: 'Galeri Karya' },
    { id: 'obrolan', label: 'Obrolan' },
    ...(settings.enableMarketplace ? [{ id: 'katalog' as ActiveTab, label: 'Marketplace' }] : []),
    ...(settings.enableOrdersTracking ? [{ id: 'pesanan' as ActiveTab, label: 'Pesanan' }] : []),
    { id: 'anggota', label: 'Anggota' },
    ...(isAdmin ? [{ id: 'admin' as ActiveTab, label: 'Super Admin' }] : []),
  ];

  // Mobile bottom tabs capped cleanly at 4–5 slots
  const mobileTabs: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'beranda', label: 'Blog', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'galeri', label: 'Galeri', icon: <Image className="w-5 h-5" /> },
    { id: 'obrolan', label: 'Obrolan', icon: <MessageCircle className="w-5 h-5" /> },
    ...(settings.enableMarketplace
      ? [{ id: 'katalog' as ActiveTab, label: 'Toko', icon: <Store className="w-5 h-5" /> }]
      : []),
    ...(settings.enableOrdersTracking
      ? [{ id: 'pesanan' as ActiveTab, label: 'Pesanan', icon: <Package className="w-5 h-5" /> }]
      : []),
    { id: 'anggota', label: 'Anggota', icon: <User className="w-5 h-5" /> },
    ...(isAdmin
      ? [{ id: 'admin' as ActiveTab, label: 'Admin', icon: <Shield className="w-5 h-5" /> }]
      : []),
  ];

  return (
    <>
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-neutral-200">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onSelectTab('beranda')}
            className="flex items-center gap-2.5 font-display text-lg sm:text-xl font-semibold tracking-tight text-[#6D438E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={DMAMY_LOGO}
              alt="Logo D'mamy Crochet"
              className="w-8 h-8 rounded-lg object-cover bg-[#1A1221]"
            />
            <span>D&apos;mamy Crochet</span>
          </button>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#6D438E] border-[#6D438E] font-semibold'
                      : 'border-transparent hover:text-[#1A1421] hover:border-neutral-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {settings.enableMarketplace ? (
              <button
                type="button"
                onClick={onOpenCart}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs sm:text-sm font-medium hover:bg-[#593575] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Keranjang ({cartCount})</span>
              </button>
            ) : isSignedIn ? (
              <button
                type="button"
                onClick={() => onSelectTab(isApprovedMember ? 'galeri' : 'anggota')}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs sm:text-sm font-medium hover:bg-[#593575] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isApprovedMember ? 'Bagikan Karya' : 'Daftar Anggota'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequireAuth}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs sm:text-sm font-medium hover:bg-[#593575] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk Anggota
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb Navigation */}
      <nav
        aria-label="Navigasi mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-neutral-200 pb-safe"
      >
        <div
          className="grid h-full items-center"
          style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` }}
        >
          {mobileTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                activeTab === tab.id ? 'text-[#6D438E] font-semibold' : 'text-neutral-500'
              }`}
            >
              {tab.icon}
              <span className="text-[11px] whitespace-nowrap">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
};
