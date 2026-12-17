import React, { useEffect, useState } from 'react';
import { SmartImage } from './SmartImage';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  Check,
  Clock,
  Database,
  Download,
  ImagePlus,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatMoney, SUKABUMI_LOCATIONS, type CurrencyCode } from '../data/sukabumi';
import type {
  AppSettings,
  Coupon,
  Merchant,
  Order,
  Payout,
  Product,
  Review,
  UserProfile,
} from '../types/app';
import { triggerLocalPushNotification } from '../hooks/usePWAInstall';
import { compressAndUploadImage } from '../utils/imageUpload';

interface AdminMerchantDashboardProps {
  isAdmin: boolean;
  isSignedIn: boolean;
  settings: AppSettings;
  onSaveSettings: (next: Omit<AppSettings, 'updatedAt'>) => Promise<void>;
  merchants: Merchant[];
  members: UserProfile[];
  products: Product[];
  orders: Order[];
  payouts: Payout[];
  coupons: Coupon[];
  reviews: Review[];
  currency: CurrencyCode;
  onMemberApproval: (uid: string, status: 'approved' | 'rejected') => Promise<void>;
  onVerifyMerchant: (merchantId: string, verified: boolean) => Promise<void>;
  onRegisterMerchant: (
    merchant: Omit<
      Merchant,
      'id' | 'ownerId' | 'verified' | 'balanceAvailable' | 'totalRevenue' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<void>;
  onAddProduct: (
    product: Omit<Product, 'id' | 'ownerId' | 'ratingAvg' | 'reviewCount' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onRestockProduct: (productId: string, addQty: number) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: Order['orderStatus']) => Promise<void>;
  onProcessPayout: (payoutId: string, status: Payout['status']) => Promise<void>;
  onRequestPayout: (
    merchantId: string,
    amountIdr: number,
    bankName: string,
    accountNumber: string
  ) => Promise<void>;
  onBroadcastPromo: (title: string, body: string) => Promise<void>;
  onLoadDemoData: () => Promise<void>;
  onSyncSeedToCloud: () => Promise<void>;
  onRequireAuth: () => void;
}

type AdminSubTab = 'modul' | 'analitik' | 'merchant' | 'inventaris' | 'keuangan' | 'promo_apk';

export const AdminMerchantDashboard: React.FC<AdminMerchantDashboardProps> = ({
  isAdmin,
  isSignedIn,
  settings,
  onSaveSettings,
  merchants,
  members,
  products,
  orders,
  payouts,
  coupons,
  reviews,
  currency,
  onMemberApproval,
  onVerifyMerchant,
  onRegisterMerchant,
  onAddProduct,
  onRestockProduct,
  onUpdateOrderStatus,
  onProcessPayout,
  onRequestPayout,
  onBroadcastPromo,
  onLoadDemoData,
  onSyncSeedToCloud,
  onRequireAuth,
}) => {
  const [subTab, setSubTab] = useState<AdminSubTab>(isAdmin ? 'modul' : 'merchant');
  const [savingSettings, setSavingSettings] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [approvingUid, setApprovingUid] = useState<string | null>(null);

  const [promoTitle, setPromoTitle] = useState('');
  const [promoBody, setPromoBody] = useState('');
  const [apkConfig, setApkConfig] = useState<{
    packageId: string;
    buildCommands: string[];
    capacitorConfig: Record<string, unknown>;
  } | null>(null);

  // Add Product form state
  const [newProdTitle, setNewProdTitle] = useState('');
  const [newProdMerchantId, setNewProdMerchantId] = useState(merchants[0]?.id || '');
  const [newProdPrice, setNewProdPrice] = useState(125000);
  const [newProdStock, setNewProdStock] = useState(10);
  const [newProdCategory, setNewProdCategory] = useState('Tas Rajut');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [uploadingProdImg, setUploadingProdImg] = useState(false);

  // Register Merchant form state
  const [newMerchName, setNewMerchName] = useState('');
  const [newMerchLogoUrl, setNewMerchLogoUrl] = useState('');
  const [uploadingMerchLogo, setUploadingMerchLogo] = useState(false);
  const [newMerchKecamatan, setNewMerchKecamatan] = useState('Cikole');
  const [newMerchPhase, setNewMerchPhase] = useState<Merchant['phase']>('fase1_rajut');
  const [newMerchWhatsapp, setNewMerchWhatsapp] = useState('62812');
  const [newMerchCategory, setNewMerchCategory] = useState('Tas & Aksesoris Rajut');

  // Payout request form
  const [payoutMerchantId, setPayoutMerchantId] = useState(merchants[0]?.id || '');
  const [payoutAmount, setPayoutAmount] = useState(250000);
  const [payoutBank, setPayoutBank] = useState('Bank BJB Sukabumi');
  const [payoutAcc, setPayoutAcc] = useState('');

  useEffect(() => {
    if (!newProdMerchantId && merchants[0]?.id) {
      setNewProdMerchantId(merchants[0].id);
    }
    if (!payoutMerchantId && merchants[0]?.id) {
      setPayoutMerchantId(merchants[0].id);
    }
  }, [merchants, newProdMerchantId, payoutMerchantId]);

  const handleToggleModule = async (
    key: keyof Omit<AppSettings, 'id' | 'updatedAt'>
  ) => {
    if (!isAdmin) return;
    setSavingSettings(true);
    try {
      const next: Omit<AppSettings, 'updatedAt'> = {
        id: 'app_config',
        enableMarketplace: settings.enableMarketplace,
        enableMultiUmkmPhase2: settings.enableMultiUmkmPhase2,
        enableGeoRadius25km: settings.enableGeoRadius25km,
        enableOrdersTracking: settings.enableOrdersTracking,
        enableAiChatbot: settings.enableAiChatbot,
        [key]: !settings[key],
      };
      // If marketplace is turned off, also keep Multi-UMKM & Orders cleanly aligned if desired, or let Super Admin toggle independently
      await onSaveSettings(next);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUploadMerchLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMerchLogo(true);
    try {
      const url = await compressAndUploadImage(file, 'logos', 400);
      setNewMerchLogoUrl(url);
    } finally {
      setUploadingMerchLogo(false);
    }
  };

  const handleUploadProductPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProdImg(true);
    try {
      const url = await compressAndUploadImage(file, 'products', 1200);
      setNewProdImageUrl(url);
    } finally {
      setUploadingProdImg(false);
    }
  };

  // Analytics Calculations
  const totalGmvIdr = orders.reduce((s, o) => s + o.totalIdr, 0);
  const totalCommissionIdr = orders.reduce((s, o) => s + o.platformCommissionIdr, 0);
  const totalMerchantNetIdr = orders.reduce((s, o) => s + o.merchantNetIdr, 0);
  const lowStockProducts = products.filter((p) => p.stock <= p.minStockAlert);
  const verifiedCount = merchants.filter((m) => m.verified).length;

  const kecamatanStats = merchants.map((m) => {
    const rev = orders
      .filter((o) => o.merchantId === m.id)
      .reduce((s, o) => s + o.totalIdr, 0);
    return { name: m.kecamatan, store: m.name, value: rev + m.totalRevenue * 0.1 };
  });
  const maxStat = Math.max(1, ...kecamatanStats.map((k) => k.value));

  const handleDownloadCsvReport = () => {
    const headers = [
      'Order_ID',
      'Tanggal',
      'Merchant',
      'Produk',
      'Qty',
      'Subtotal_IDR',
      'Ongkir_IDR',
      'Komisi_Platform_IDR',
      'Pendapatan_Bersih_Merchant_IDR',
      'Status_Pesanan',
    ];
    const rows = orders.map((o) => [
      o.id,
      o.createdAt,
      `"${o.merchantName || o.merchantId}"`,
      `"${o.productTitle}"`,
      o.quantity,
      o.subtotalIdr,
      o.shippingIdr,
      o.platformCommissionIdr,
      o.merchantNetIdr,
      o.orderStatus,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-keuangan-dmamy-crochet-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadApkConfig = async () => {
    const res = await fetch('/api/apk-config');
    const data = await res.json();
    setApkConfig(data);
  };

  const MODULE_TOGGLES: {
    key: keyof Omit<AppSettings, 'id' | 'updatedAt'>;
    title: string;
    description: string;
    phaseLabel: string;
  }[] = [
    {
      key: 'enableMarketplace',
      title: 'Marketplace Komunitas Rajut (Fase 1)',
      description:
        "Menampilkan tab Marketplace & keranjang belanja khusus anggota D'mamy Crochet untuk berjualan karya rajut.",
      phaseLabel: 'Fase 1 · Anggota Rajut',
    },
    {
      key: 'enableMultiUmkmPhase2',
      title: 'Rekrutmen Multi-UMKM Sukabumi (Fase 2 Marketplace)',
      description:
        'Membuka pendaftaran & filter UMKM non-rajut Sukabumi di Marketplace. Blog komunitas tetap eksklusif hanya untuk perajut D’mamy.',
      phaseLabel: 'Fase 2 · Multi-UMKM',
    },
    {
      key: 'enableGeoRadius25km',
      title: 'Radar Geo-Radius 25 km & Kurir Lokal',
      description:
        'Mengaktifkan pemetaan jarak Haversine maks 25 km Kota/Kab. Sukabumi dan pembatasan katalog berdasarkan radius lokasi.',
      phaseLabel: 'Logistik Lokal Sukabumi',
    },
    {
      key: 'enableOrdersTracking',
      title: 'Menu Pesanan, Pelacakan & Poin Loyalitas',
      description:
        'Menampilkan tab Pesanan, timeline progres rajutan, kupon diskon, dan poin loyalitas di navigasi utama.',
      phaseLabel: 'Transaksi & Loyalitas',
    },
    {
      key: 'enableAiChatbot',
      title: 'Asisten AI Komunitas (Ceu Mamy 24/7)',
      description:
        'Menampilkan tombol asisten AI untuk tanya jawab tips rajut, pola, benang, hakpen, dan layanan pelanggan.',
      phaseLabel: 'Layanan Komunitas',
    },
  ];

  const pendingMembersCount = members.filter((m) => m.membershipStatus === 'pending').length;

  const sortedMembers = [...members]
    .filter((m) => m.role !== 'admin')
    .sort((a, b) => {
      const order: Record<string, number> = {
        pending: 0,
        approved: 1,
        unregistered: 2,
        rejected: 3,
      };
      return (order[a.membershipStatus || 'unregistered'] ?? 2) - (order[b.membershipStatus || 'unregistered'] ?? 2);
    });

  const tabs: { id: AdminSubTab; label: string }[] = [
    ...(isAdmin ? [{ id: 'modul' as AdminSubTab, label: 'Kontrol Modul' }] : []),
    { id: 'analitik', label: 'Analitik' },
    {
      id: 'merchant',
      label:
        isAdmin && pendingMembersCount > 0
          ? `Anggota & Merchant (${pendingMembersCount} Baru)`
          : 'Anggota & Merchant',
    },
    { id: 'inventaris', label: 'Produk & Stok' },
    { id: 'keuangan', label: 'Laporan & Payout' },
    { id: 'promo_apk', label: 'Kupon, Push & .APK' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Role Context */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6D438E]">
            Konsol Super Admin &amp; Pengembangan Bertahap D&apos;mamy Crochet
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1A1421]">
            Panel Kendali Komunitas &amp; Mitra
          </h2>
          <p className="mt-1 text-xs text-neutral-600 max-w-2xl">
            {isAdmin
              ? 'Super Admin aktif — Anda memegang kendali penuh untuk memunculkan atau menyembunyikan modul Marketplace, Geo-Radius 25 km, dan Rekrutmen UMKM Fase 2 seiring pertumbuhan komunitas.'
              : isSignedIn
              ? 'Mode Anggota / Mitra — Anda dapat mendaftarkan toko rajut dan mengelola produk Anda.'
              : 'Masuk dengan akun Google Super Admin untuk membuka pengaturan modul aplikasi.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isSignedIn ? (
            <button
              type="button"
              onClick={onRequireAuth}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs font-medium cursor-pointer"
            >
              Masuk Google
            </button>
          ) : (
            isAdmin && (
              <>
                <button
                  type="button"
                  disabled={loadingDemo}
                  onClick={async () => {
                    setLoadingDemo(true);
                    try {
                      await onLoadDemoData();
                    } finally {
                      setLoadingDemo(false);
                    }
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#6D438E] text-[#6D438E] text-xs font-medium hover:bg-[#F5EFF9] flex items-center gap-1.5 cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{loadingDemo ? 'Memuat...' : 'Muat Contoh Data Demo'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSyncSeedToCloud}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-neutral-300 text-xs font-medium text-[#1A1421] hover:bg-neutral-50 cursor-pointer"
                >
                  Simpan Data ke Cloud
                </button>
              </>
            )
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F1ECF5] rounded-xl overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === tab.id
                ? 'bg-white text-[#1A1421] shadow-sm'
                : 'text-neutral-600 hover:text-[#1A1421]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 0. KONTROL MODUL SUPER ADMIN */}
      {subTab === 'modul' && isAdmin && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-neutral-200">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#1A1421] flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[#6D438E]" />
                <span>Pengaturan Visibilitas Menu &amp; Tahapan Aplikasi</span>
              </h3>
              <p className="mt-1 text-xs text-neutral-600">
                Secara bawaan, aplikasi berfokus pada Blog &amp; Galeri Komunitas D&apos;mamy Crochet. Aktifkan sakelar di bawah saat komunitas siap membuka Marketplace, pengiriman radius 25 km, atau merekrut UMKM lain.
              </p>
            </div>
            {savingSettings && (
              <span className="text-xs font-medium text-[#6D438E] shrink-0">Menyimpan...</span>
            )}
          </div>

          <div className="divide-y divide-neutral-200">
            {MODULE_TOGGLES.map((item) => {
              const enabled = settings[item.key];
              return (
                <div
                  key={item.key}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <p className="text-xs font-medium text-[#6D438E]">{item.phaseLabel}</p>
                    <p className="text-sm font-semibold text-[#1A1421]">{item.title}</p>
                    <p className="text-xs text-neutral-600 leading-relaxed">{item.description}</p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    disabled={savingSettings}
                    onClick={() => handleToggleModule(item.key)}
                    className={`min-w-[120px] min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      enabled
                        ? 'bg-[#6D438E] text-white hover:bg-[#593575]'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 border border-neutral-300'
                    }`}
                  >
                    {enabled ? 'Aktif (Tampil)' : 'Disembunyikan'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 1. ANALITIK REAL-TIME */}
      {subTab === 'analitik' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-neutral-200 rounded-2xl p-5">
              <p className="text-xs text-neutral-500">Total GMV Transaksi</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1A1421] tabular-nums">
                {formatMoney(totalGmvIdr, currency)}
              </p>
              <p className="mt-1 text-xs text-neutral-500 tabular-nums">{orders.length} pesanan tercatat</p>
            </div>
            <div className="bg-white border border-neutral-200 rounded-2xl p-5">
              <p className="text-xs text-neutral-500">Komisi Platform (8–10%)</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#6D438E] tabular-nums">
                {formatMoney(totalCommissionIdr, currency)}
              </p>
              <p className="mt-1 text-xs text-neutral-500">Kas komunitas D&apos;mamy</p>
            </div>
            <div className="bg-white border border-neutral-200 rounded-2xl p-5">
              <p className="text-xs text-neutral-500">Netto Perajin / UMKM</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1A1421] tabular-nums">
                {formatMoney(totalMerchantNetIdr, currency)}
              </p>
              <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                {verifiedCount}/{merchants.length} toko terverifikasi
              </p>
            </div>
            <div className="bg-white border border-neutral-200 rounded-2xl p-5">
              <p className="text-xs text-neutral-500">Peringatan Stok Menipis</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                {lowStockProducts.length} SKU
              </p>
              <p className="mt-1 text-xs text-neutral-500">Butuh restock segera</p>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-6">
            <h3 className="font-display text-lg font-semibold text-[#1A1421] flex items-center gap-2 mb-5">
              <BarChart3 className="w-5 h-5 text-[#6D438E]" />
              <span>Performa Penjualan Multi-Vendor per Kecamatan</span>
            </h3>

            {kecamatanStats.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Belum ada merchant terdaftar. Daftarkan toko anggota pertama di tab Merchant &amp; Anggota.
              </p>
            ) : (
              <div className="space-y-4">
                {kecamatanStats.map((k) => (
                  <div key={k.store} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1A1421]">
                        {k.store} <span className="text-neutral-500">({k.name})</span>
                      </span>
                      <span className="font-mono font-semibold text-[#6D438E] tabular-nums">
                        {formatMoney(k.value, currency)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#6D438E] rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(8, (k.value / maxStat) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-6 overflow-x-auto">
            <h3 className="font-display text-lg font-semibold text-[#1A1421] mb-4">
              Antrean Pesanan &amp; Update Status Pengiriman
            </h3>
            {orders.length === 0 ? (
              <p className="text-sm text-neutral-500">Belum ada pesanan masuk.</p>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2.5 pr-4 font-medium">ID Pesanan</th>
                    <th className="py-2.5 pr-4 font-medium">Produk &amp; Pembeli</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Total</th>
                    <th className="py-2.5 pr-4 font-medium">Kurir</th>
                    <th className="py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-neutral-50">
                      <td className="py-3 pr-4 font-mono text-xs">{o.id}</td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#1A1421]">{o.productTitle}</p>
                        <p className="text-xs text-neutral-500">
                          {o.customerName} · {o.merchantName}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">
                        {formatMoney(o.totalIdr, currency)}
                      </td>
                      <td className="py-3 pr-4 text-xs text-neutral-600">
                        {o.courierName} ({o.distanceKm.toFixed(1)} km)
                      </td>
                      <td className="py-3">
                        <select
                          value={o.orderStatus}
                          onChange={(e) =>
                            onUpdateOrderStatus(o.id, e.target.value as Order['orderStatus'])
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs bg-white"
                        >
                          <option value="menunggu_pembayaran">Menunggu Pembayaran</option>
                          <option value="diproses_rajut">Diproses / Dirajut</option>
                          <option value="siap_kirim">Siap Kirim</option>
                          <option value="dalam_pengiriman">Dalam Pengiriman</option>
                          <option value="selesai">Selesai</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 2. PERSETUJUAN ANGGOTA KOMUNITAS & VERIFIKASI MERCHANT */}
      {subTab === 'merchant' && (
        <div className="space-y-6">
          {isAdmin && (
            <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-neutral-200">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#1A1421] flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-[#6D438E]" />
                    <span>Persetujuan Anggota Komunitas D&apos;mamy (Blog &amp; Galeri)</span>
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600">
                    Hanya anggota yang Anda setujui yang dapat menulis artikel blog dan mengunggah karya rajut ke galeri.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#6D438E] shrink-0">
                  {pendingMembersCount} menunggu persetujuan · {sortedMembers.length} pendaftar
                </span>
              </div>

              {sortedMembers.length === 0 ? (
                <p className="text-sm text-neutral-500">
                  Belum ada pendaftar anggota komunitas baru. Pengguna yang masuk dan mengisi formulir di tab Anggota akan muncul di sini.
                </p>
              ) : (
                <div className="divide-y divide-neutral-200">
                  {sortedMembers.map((mem) => {
                    const st = mem.membershipStatus || 'unregistered';
                    const statusLabel =
                      st === 'pending'
                        ? 'Menunggu Persetujuan'
                        : st === 'approved'
                        ? 'Anggota Resmi Disetujui'
                        : st === 'rejected'
                        ? 'Ditolak'
                        : 'Belum Mengajukan';
                    const statusClass =
                      st === 'pending'
                        ? 'text-amber-700 font-semibold'
                        : st === 'approved'
                        ? 'text-[#6D438E] font-semibold'
                        : st === 'rejected'
                        ? 'text-red-700 font-semibold'
                        : 'text-neutral-500';
                    const waNum = (mem.phone || '').replace(/\D/g, '').replace(/^0/, '62');
                    const isBusy = approvingUid === mem.uid;

                    return (
                      <div
                        key={mem.uid}
                        className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {mem.logoUrl ? (
                            <img
                              src={mem.logoUrl}
                              alt={mem.displayName}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-xl object-cover border border-neutral-200 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-[#F5EFF9] text-[#6D438E] font-display font-semibold flex items-center justify-center shrink-0">
                              {(mem.displayName || 'D').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                              <span className={statusClass}>{statusLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>{mem.kecamatan || 'Sukabumi'}</span>
                              {mem.email && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{mem.email}</span>
                                </>
                              )}
                            </div>
                            <p className="text-sm font-semibold text-[#1A1421]">{mem.displayName}</p>
                            {mem.bio && <p className="text-xs text-neutral-600">{mem.bio}</p>}
                            {mem.membershipNote && (
                              <p className="text-xs text-[#6D438E]">
                                Catatan pendaftaran: {mem.membershipNote}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {waNum && (
                            <a
                              href={`https://wa.me/${waNum}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium flex items-center gap-1.5 hover:bg-neutral-50"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#6D438E]" />
                              <span>WA</span>
                            </a>
                          )}

                          {st !== 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setApprovingUid(mem.uid);
                                try {
                                  await onMemberApproval(mem.uid, 'approved');
                                } finally {
                                  setApprovingUid(null);
                                }
                              }}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#6D438E] text-white text-xs font-medium hover:bg-[#593575] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Memproses...' : 'Setujui Anggota'}</span>
                            </button>
                          )}

                          {st === 'pending' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setApprovingUid(mem.uid);
                                try {
                                  await onMemberApproval(mem.uid, 'rejected');
                                } finally {
                                  setApprovingUid(null);
                                }
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-medium hover:bg-red-50 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Tolak</span>
                            </button>
                          )}

                          {st === 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setApprovingUid(mem.uid);
                                try {
                                  await onMemberApproval(mem.uid, 'rejected');
                                } finally {
                                  setApprovingUid(null);
                                }
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-neutral-700 text-xs font-medium hover:bg-neutral-50 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Cabut Akses</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#1A1421]">
                Daftar Mitra Toko &amp; Verifikasi Admin ({merchants.length})
              </h3>
            {merchants.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Belum ada toko terdaftar. Daftarkan anggota perajut D&apos;mamy di formulir sebelah untuk mulai mengisi marketplace.
              </p>
            ) : (
              <div className="divide-y divide-neutral-200">
                {merchants.map((m) => (
                  <div
                    key={m.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      {m.logoUrl ? (
                        <img
                          src={m.logoUrl}
                          alt={m.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover border border-neutral-200 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-[#F5EFF9] text-[#6D438E] font-display font-semibold flex items-center justify-center shrink-0">
                          {m.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 text-xs text-neutral-500">
                          <span>
                            {m.phase === 'fase1_rajut'
                              ? "Anggota D'mamy (Rajut)"
                              : 'Fase 2: Multi-UMKM'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{m.kecamatan}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            Komisi {(m.commissionRate * 100).toFixed(0)}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-[#1A1421]">{m.name}</p>
                        <p className="text-xs text-neutral-600">{m.category}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={`https://wa.me/${m.whatsapp}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium flex items-center gap-1.5 hover:bg-neutral-50"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#6D438E]" />
                        <span>WA</span>
                      </a>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onVerifyMerchant(m.id, !m.verified)}
                          className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                            m.verified
                              ? 'bg-[#F5EFF9] text-[#6D438E] border border-[#DFCFEA]'
                              : 'bg-[#6D438E] text-white'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{m.verified ? 'Terverifikasi' : 'Verifikasi Toko'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const loc =
                SUKABUMI_LOCATIONS.find((l) => l.name === newMerchKecamatan) ||
                SUKABUMI_LOCATIONS[0];
              await onRegisterMerchant({
                name: newMerchName.trim(),
                logoUrl: newMerchLogoUrl || undefined,
                phase: settings.enableMultiUmkmPhase2 ? newMerchPhase : 'fase1_rajut',
                category: newMerchCategory,
                kecamatan: loc.name,
                address: `Kec. ${loc.name}, ${loc.type}`,
                lat: loc.lat,
                lng: loc.lng,
                whatsapp: newMerchWhatsapp.trim(),
                bio: "Mitra komunitas rajut D'mamy Crochet.",
                commissionRate: 0.08,
              });
              setNewMerchName('');
              setNewMerchLogoUrl('');
            }}
            className="lg:col-span-5 bg-white border border-neutral-200 rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-lg font-semibold text-[#1A1421]">
              Daftarkan Toko &amp; Upload Logo Merchant
            </h3>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-[#F5EFF9] border border-neutral-200 overflow-hidden flex items-center justify-center shrink-0">
                {newMerchLogoUrl ? (
                  <img
                    src={newMerchLogoUrl}
                    alt="Preview logo"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-5 h-5 text-[#6D438E]" />
                )}
              </div>
              <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#6D438E] text-[#6D438E] text-xs font-medium hover:bg-[#6D438E] hover:text-white transition-colors cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>{uploadingMerchLogo ? 'Mengunggah...' : 'Upload Logo Toko'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadMerchLogo}
                  className="hidden"
                />
              </label>
            </div>

            <input
              type="text"
              required
              value={newMerchName}
              onChange={(e) => setNewMerchName(e.target.value)}
              placeholder="Nama Toko / Sanggar Rajut Anggota"
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={settings.enableMultiUmkmPhase2 ? newMerchPhase : 'fase1_rajut'}
                onChange={(e) => setNewMerchPhase(e.target.value as Merchant['phase'])}
                className="min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                <option value="fase1_rajut">Anggota D&apos;mamy (Rajut)</option>
                {settings.enableMultiUmkmPhase2 && (
                  <option value="fase2_umkm">Fase 2: Multi-UMKM</option>
                )}
              </select>
              <select
                value={newMerchKecamatan}
                onChange={(e) => setNewMerchKecamatan(e.target.value)}
                className="min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                {SUKABUMI_LOCATIONS.map((loc) => (
                  <option key={loc.name} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              value={newMerchCategory}
              onChange={(e) => setNewMerchCategory(e.target.value)}
              placeholder="Kategori Usaha"
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
            />
            <input
              type="text"
              required
              value={newMerchWhatsapp}
              onChange={(e) => setNewMerchWhatsapp(e.target.value)}
              placeholder="Nomor WhatsApp (62812...)"
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm font-mono"
            />
            <button
              type="submit"
              disabled={uploadingMerchLogo}
              className="w-full min-h-[44px] rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] disabled:opacity-50 cursor-pointer"
            >
              Ajukan Pendaftaran Merchant
            </button>
          </form>
          </div>
        </div>
      )}

      {/* 3. MANAJEMEN INVENTARIS & PRODUK */}
      {subTab === 'inventaris' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#1A1421]">
                Pemantauan Stok &amp; Peringatan Restock Otomatis
              </h3>
              <span className="text-xs font-mono text-amber-700">
                {lowStockProducts.length} perlu restock
              </span>
            </div>

            {products.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Belum ada produk di katalog. Daftarkan toko merchant terlebih dahulu lalu tambahkan produk beserta fotonya di formulir kanan.
              </p>
            ) : (
              <div className="divide-y divide-neutral-200">
                {products.map((p) => {
                  const low = p.stock <= p.minStockAlert;
                  return (
                    <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {p.imageUrl && (
                          <SmartImage
                            src={p.imageUrl}
                            alt={p.title}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1A1421] truncate">{p.title}</p>
                          <div className="flex items-center gap-2 text-xs text-neutral-500">
                            <span>{p.merchantName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatMoney(p.priceIdr, currency)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                low ? 'text-amber-700 font-semibold flex items-center gap-1' : ''
                              }
                            >
                              {low && <AlertTriangle className="w-3 h-3" />}
                              Stok: {p.stock} (Min {p.minStockAlert})
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRestockProduct(p.id, 5)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#6D438E] text-[#6D438E] text-xs font-medium hover:bg-[#6D438E] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        +5 Restock
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const merch = merchants.find((m) => m.id === newProdMerchantId) || merchants[0];
              if (!merch) return;
              await onAddProduct({
                merchantId: merch.id,
                merchantName: merch.name,
                title: newProdTitle.trim(),
                description: `Produk buatan ${merch.name} (${merch.kecamatan}).`,
                category: newProdCategory,
                phase: merch.phase,
                priceIdr: Number(newProdPrice),
                stock: Number(newProdStock),
                minStockAlert: 3,
                isCustomPreOrder: true,
                preOrderDays: 4,
                weightGram: 350,
                imageUrl: newProdImageUrl || undefined,
                kecamatan: merch.kecamatan,
                lat: merch.lat,
                lng: merch.lng,
                active: true,
              });
              setNewProdTitle('');
              setNewProdImageUrl('');
            }}
            className="lg:col-span-4 bg-white border border-neutral-200 rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-lg font-semibold text-[#1A1421] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#6D438E]" />
              <span>Tambah Produk Baru</span>
            </h3>

            <label className="flex items-center gap-3 p-3 rounded-lg border border-dashed border-neutral-300 cursor-pointer hover:border-[#6D438E]">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadProductPhoto}
                className="hidden"
              />
              {newProdImageUrl ? (
                <SmartImage
                  src={newProdImageUrl}
                  alt="Preview produk"
                  className="w-12 h-12 rounded-lg object-cover shrink-0"
                />
              ) : (
                <ImagePlus className="w-5 h-5 text-[#6D438E] shrink-0" />
              )}
              <span className="text-xs text-neutral-700">
                {uploadingProdImg
                  ? 'Mengunggah foto...'
                  : newProdImageUrl
                  ? 'Foto produk terpasang (ketuk untuk ganti)'
                  : 'Upload foto produk rajut'}
              </span>
            </label>

            <select
              value={newProdMerchantId}
              onChange={(e) => setNewProdMerchantId(e.target.value)}
              disabled={merchants.length === 0}
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
            >
              {merchants.length === 0 ? (
                <option value="">Daftarkan merchant dahulu</option>
              ) : (
                merchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.kecamatan})
                  </option>
                ))
              )}
            </select>
            <input
              type="text"
              required
              value={newProdTitle}
              onChange={(e) => setNewProdTitle(e.target.value)}
              placeholder="Nama Produk Rajut / UMKM"
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
            />
            <input
              type="text"
              required
              value={newProdCategory}
              onChange={(e) => setNewProdCategory(e.target.value)}
              placeholder="Kategori"
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-neutral-600">Harga (IDR)</label>
                <input
                  type="number"
                  min={5000}
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-xs text-neutral-600">Stok Awal</label>
                <input
                  type="number"
                  min={1}
                  value={newProdStock}
                  onChange={(e) => setNewProdStock(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={merchants.length === 0 || uploadingProdImg}
              className="w-full min-h-[44px] rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] disabled:opacity-50 cursor-pointer"
            >
              Simpan ke Katalog
            </button>
          </form>
        </div>
      )}

      {/* 4. LAPORAN KEUANGAN OTOMATIS & PENCAIRAN DANA */}
      {subTab === 'keuangan' && (
        <div className="space-y-6">
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1A1421] flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#6D438E]" />
                <span>Laporan Keuangan Otomatis &amp; Split Komisi</span>
              </h3>
              <p className="text-xs text-neutral-600 mt-1">
                Setiap transaksi otomatis dipotong komisi komunitas (8–10%) dan dicatat ke saldo siap cair merchant.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadCsvReport}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs font-medium hover:bg-[#593575] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Laporan CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
              <h4 className="font-semibold text-sm text-[#1A1421]">
                Antrean Pencairan Dana Merchant (Payouts)
              </h4>
              {payouts.length === 0 ? (
                <p className="text-sm text-neutral-500">Belum ada pengajuan pencairan dana.</p>
              ) : (
                <div className="divide-y divide-neutral-200">
                  {payouts.map((pay) => (
                    <div
                      key={pay.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1A1421]">{pay.merchantName}</p>
                        <p className="text-xs text-neutral-500 font-mono">
                          {pay.bankName} · {pay.accountNumber}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-semibold text-[#1A1421] tabular-nums">
                          {formatMoney(pay.amountIdr, currency)}
                        </span>
                        {pay.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => onProcessPayout(pay.id, 'paid')}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#6D438E] text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Cairkan</span>
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-[#6D438E] uppercase">
                            {pay.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onRequestPayout(payoutMerchantId, payoutAmount, payoutBank, payoutAcc);
                setPayoutAcc('');
              }}
              className="lg:col-span-5 bg-white border border-neutral-200 rounded-2xl p-6 space-y-4 h-fit"
            >
              <h4 className="font-semibold text-sm text-[#1A1421]">
                Ajukan Pencairan Dana Merchant
              </h4>
              <select
                value={payoutMerchantId}
                onChange={(e) => setPayoutMerchantId(e.target.value)}
                disabled={merchants.length === 0}
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                {merchants.length === 0 ? (
                  <option value="">Belum ada merchant</option>
                ) : (
                  merchants.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Saldo: {formatMoney(m.balanceAvailable, 'IDR')})
                    </option>
                  ))
                )}
              </select>
              <input
                type="number"
                min={10000}
                required
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(Number(e.target.value))}
                placeholder="Nominal Pencairan (IDR)"
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm font-mono"
              />
              <input
                type="text"
                required
                value={payoutBank}
                onChange={(e) => setPayoutBank(e.target.value)}
                placeholder="Nama Bank / E-Wallet"
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
              />
              <input
                type="text"
                required
                value={payoutAcc}
                onChange={(e) => setPayoutAcc(e.target.value)}
                placeholder="Nomor Rekening"
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm font-mono"
              />
              <button
                type="submit"
                disabled={merchants.length === 0}
                className="w-full min-h-[44px] rounded-lg bg-[#6D438E] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
              >
                Kirim Permintaan Pencairan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5. KUPON, PUSH PROMO, ULASAN & PACKAGING .APK */}
      {subTab === 'promo_apk' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!promoTitle.trim() || !promoBody.trim()) return;
                await onBroadcastPromo(promoTitle.trim(), promoBody.trim());
                await triggerLocalPushNotification(promoTitle.trim(), promoBody.trim());
                setPromoTitle('');
                setPromoBody('');
              }}
              className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-[#1A1421] flex items-center gap-2">
                <Send className="w-4 h-4 text-[#6D438E]" />
                <span>Siaran Push Notification Komunitas</span>
              </h3>
              <input
                type="text"
                required
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                placeholder="Judul (mis. Kopdar Rajut Akhir Pekan D'mamy)"
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
              />
              <textarea
                required
                rows={2}
                value={promoBody}
                onChange={(e) => setPromoBody(e.target.value)}
                placeholder="Isi pesan push notifikasi ke anggota komunitas..."
                className="w-full p-3 rounded-lg border border-neutral-300 text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-lg bg-[#6D438E] text-white text-sm font-medium cursor-pointer"
              >
                Kirim Notifikasi Push Sekarang
              </button>
            </form>

            <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#1A1421]">
                Kupon Diskon ({coupons.length}) &amp; Ulasan ({reviews.length})
              </h3>
              {coupons.length === 0 ? (
                <p className="text-xs text-neutral-500">Belum ada kupon diskon aktif.</p>
              ) : (
                <div className="divide-y divide-neutral-200">
                  {coupons.map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-semibold text-[#6D438E]">{c.code}</span>
                        <span className="text-neutral-500">
                          {' '}
                          · Diskon {c.discountPercent}% (Maks {formatMoney(c.maxDiscountIdr, 'IDR')})
                        </span>
                      </div>
                      <span className="text-[#6D438E] font-medium">
                        {c.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#1A1421] flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-[#6D438E]" />
              <span>Paket Aplikasi Android (.APK) D&apos;mamy Crochet</span>
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Aplikasi sudah berjalan sebagai PWA Android installable (langsung dapat dipasang ke layar utama HP Android) dan dilengkapi konfigurasi Capacitor untuk dikompilasi menjadi file <code className="font-mono">.apk</code>.
            </p>

            <button
              type="button"
              onClick={handleLoadApkConfig}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#6D438E] text-[#6D438E] text-xs font-medium hover:bg-[#6D438E] hover:text-white transition-colors cursor-pointer"
            >
              Tampilkan Konfigurasi Build .APK (Capacitor)
            </button>

            {apkConfig && (
              <div className="space-y-3">
                <p className="text-xs font-mono text-neutral-600">
                  Package ID: {apkConfig.packageId}
                </p>
                <pre className="p-4 rounded-xl bg-[#1A1421] text-neutral-100 text-xs font-mono overflow-x-auto leading-relaxed">
                  {apkConfig.buildCommands.join('\n')}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
