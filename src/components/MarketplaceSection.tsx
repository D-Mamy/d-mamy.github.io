import React, { useState } from 'react';
import { MapPin, MessageCircle, Search, ShoppingBag, Star, X } from 'lucide-react';
import { CURRENCIES, formatMoney, haversineKm, type CurrencyCode } from '../data/sukabumi';
import type { AppSettings, Merchant, Product, Review } from '../types/app';
import { SmartImage } from './SmartImage';

interface MarketplaceSectionProps {
  products: Product[];
  merchants: Merchant[];
  reviews: Review[];
  settings: AppSettings;
  userLat: number;
  userLng: number;
  maxRadiusKm: number;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  onAddToCart: (product: Product, quantity: number, customNotes: string) => void;
  onSubmitReview: (
    productId: string,
    merchantId: string,
    rating: number,
    comment: string
  ) => Promise<void>;
  isSignedIn: boolean;
}

export const MarketplaceSection: React.FC<MarketplaceSectionProps> = ({
  products,
  merchants,
  reviews,
  settings,
  userLat,
  userLng,
  maxRadiusKm,
  currency,
  onCurrencyChange,
  onAddToCart,
  onSubmitReview,
  isSignedIn,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<'semua' | 'fase1_rajut' | 'fase2_umkm'>('semua');
  const [onlyCustomPreOrder, setOnlyCustomPreOrder] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<(Product & { distanceKm: number }) | null>(
    null
  );
  const [orderQty, setOrderQty] = useState(1);
  const [customNotes, setCustomNotes] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const enrichedProducts = products
    .filter((p) => p.active)
    .filter((p) => (settings.enableMultiUmkmPhase2 ? true : p.phase === 'fase1_rajut'))
    .map((p) => ({
      ...p,
      distanceKm: haversineKm(userLat, userLng, p.lat, p.lng),
    }))
    .filter((p) => (settings.enableGeoRadius25km ? p.distanceKm <= maxRadiusKm : true))
    .filter((p) => (phaseFilter === 'semua' ? true : p.phase === phaseFilter))
    .filter((p) => (onlyCustomPreOrder ? p.isCustomPreOrder : true))
    .filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        p.kecamatan.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const selectedMerchant = selectedProduct
    ? merchants.find((m) => m.id === selectedProduct.merchantId)
    : undefined;

  const productReviews = selectedProduct
    ? reviews.filter((r) => r.productId === selectedProduct.id)
    : [];

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await onSubmitReview(
        selectedProduct.id,
        selectedProduct.merchantId,
        reviewRating,
        reviewComment.trim()
      );
      setReviewComment('');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#6D438E] tracking-wide">
              {settings.enableMultiUmkmPhase2
                ? "Marketplace D'mamy & Mitra Multi-UMKM Sukabumi"
                : "Marketplace Resmi Anggota Komunitas D'mamy Crochet"}
              {settings.enableGeoRadius25km ? ` · Radius Maksimal ${maxRadiusKm} km` : ''}
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1A1421]">
              {settings.enableMultiUmkmPhase2
                ? 'Katalog Rajut & Produk UMKM Sukabumi'
                : 'Katalog Karya Rajut Anggota'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F1ECF5] rounded-lg">
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onCurrencyChange(c)}
                  className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                    currency === c
                      ? 'bg-white text-[#1A1421] shadow-sm'
                      : 'text-neutral-600 hover:text-[#1A1421]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2 border-t border-neutral-100">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari tas rajut, cardigan, amigurumi, nama perajut..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6D438E]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {settings.enableMultiUmkmPhase2 && (
              <div className="flex items-center gap-1 p-1 bg-[#F1ECF5] rounded-lg">
                <button
                  type="button"
                  onClick={() => setPhaseFilter('semua')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    phaseFilter === 'semua' ? 'bg-white text-[#1A1421] shadow-sm' : 'text-neutral-600'
                  }`}
                >
                  Semua Mitra
                </button>
                <button
                  type="button"
                  onClick={() => setPhaseFilter('fase1_rajut')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    phaseFilter === 'fase1_rajut'
                      ? 'bg-white text-[#1A1421] shadow-sm'
                      : 'text-neutral-600'
                  }`}
                >
                  Anggota Rajut
                </button>
                <button
                  type="button"
                  onClick={() => setPhaseFilter('fase2_umkm')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    phaseFilter === 'fase2_umkm'
                      ? 'bg-white text-[#1A1421] shadow-sm'
                      : 'text-neutral-600'
                  }`}
                >
                  UMKM Sukabumi
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setOnlyCustomPreOrder((v) => !v)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                onlyCustomPreOrder
                  ? 'bg-[#6D438E] text-white border-[#6D438E]'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
            >
              Custom / Pre-Order
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {enrichedProducts.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5EFF9] text-[#6D438E] flex items-center justify-center">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <p className="font-display text-xl font-semibold text-[#1A1421]">
            Katalog Marketplace Masih Kosong
          </p>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">
            {products.length === 0
              ? "Belum ada produk rajut yang diunggah oleh anggota D'mamy Crochet."
              : `Tidak ada produk yang cocok dengan filter${
                  settings.enableGeoRadius25km ? ` dalam radius ${maxRadiusKm} km` : ''
                }.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {enrichedProducts.map((product) => {
            const lowStock = product.stock <= product.minStockAlert;
            const prodMerchant = merchants.find((m) => m.id === product.merchantId);
            return (
              <div
                key={product.id}
                onClick={() => {
                  setSelectedProduct(product);
                  setOrderQty(1);
                  setCustomNotes('');
                }}
                className="group bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:border-[#6D438E]/40 hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="aspect-[4/3] bg-neutral-100 overflow-hidden">
                  {product.imageUrl && !imgErrors[product.id] ? (
                    <SmartImage
                      src={product.imageUrl}
                      alt={product.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((prev) => ({ ...prev, [product.id]: true }))}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F5EFF9] text-[#6D438E] p-6 text-center">
                      <ShoppingBag className="w-8 h-8 mb-2 opacity-75" />
                      <span className="text-xs font-medium">{product.category}</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                    <span className="truncate">
                      {product.category} · {product.kecamatan}
                    </span>
                    {settings.enableGeoRadius25km && (
                      <span className="font-mono text-[#6D438E] font-medium shrink-0 tabular-nums">
                        {product.distanceKm.toFixed(1)} km
                      </span>
                    )}
                  </div>

                  <h3 className="mt-1.5 text-base font-semibold text-[#1A1421] leading-snug group-hover:text-[#6D438E] transition-colors">
                    {product.title}
                  </h3>

                  <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
                    {prodMerchant?.logoUrl ? (
                      <img
                        src={prodMerchant.logoUrl}
                        alt={product.merchantName}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 rounded-full object-cover border border-neutral-200 shrink-0"
                      />
                    ) : (
                      <span className="w-5 h-5 rounded-full bg-[#F1ECF5] text-[#6D438E] text-[10px] font-semibold flex items-center justify-center shrink-0">
                        {product.merchantName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="truncate">{product.merchantName}</span>
                  </div>

                  <div className="mt-3 flex items-center gap-2 text-xs text-neutral-600">
                    <span className="flex items-center gap-1 font-mono tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {(product.ratingAvg ?? 5.0).toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={lowStock ? 'text-amber-700 font-medium' : ''}>
                      Stok {product.stock}
                    </span>
                    {product.isCustomPreOrder && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>PO {product.preOrderDays || 3} hr</span>
                      </>
                    )}
                  </div>

                  <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-neutral-100">
                    <span className="font-mono text-base font-semibold text-[#1A1421] tabular-nums">
                      {formatMoney(product.priceIdr, currency)}
                    </span>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToCart(product, 1, '');
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#6D438E] text-white text-xs font-medium hover:bg-[#593575] disabled:bg-neutral-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {product.stock > 0 ? '+ Keranjang' : 'Habis'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Detail & Reviews Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-neutral-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="aspect-[4/3] md:aspect-auto bg-neutral-100">
                {selectedProduct.imageUrl && !imgErrors[selectedProduct.id] ? (
                  <SmartImage
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[260px] flex items-center justify-center bg-[#F5EFF9] text-[#6D438E]">
                    <ShoppingBag className="w-12 h-12 opacity-60" />
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8 flex flex-col">
                <div className="flex items-start justify-between gap-4">
                  <div className="text-xs text-neutral-500">
                    <span>{selectedProduct.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="inline-flex items-center gap-1 text-[#6D438E] font-mono">
                      <MapPin className="w-3 h-3" />
                      {selectedProduct.kecamatan}
                      {settings.enableGeoRadius25km
                        ? ` (${selectedProduct.distanceKm.toFixed(1)} km)`
                        : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-neutral-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h2 className="mt-2 font-display text-2xl font-semibold text-[#1A1421]">
                  {selectedProduct.title}
                </h2>
                <div className="mt-1.5 flex items-center gap-2 text-sm text-neutral-600">
                  {selectedMerchant?.logoUrl && (
                    <img
                      src={selectedMerchant.logoUrl}
                      alt={selectedProduct.merchantName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover border border-neutral-200"
                    />
                  )}
                  <span>{selectedProduct.merchantName}</span>
                </div>

                <p className="mt-4 font-mono text-2xl font-semibold text-[#6D438E] tabular-nums">
                  {formatMoney(selectedProduct.priceIdr, currency)}
                </p>

                <p className="mt-4 text-sm text-neutral-700 leading-relaxed">
                  {selectedProduct.description}
                </p>

                <div className="mt-4 py-3 border-y border-neutral-200 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-neutral-500 block">Ketersediaan</span>
                    <span className="font-semibold text-[#1A1421] tabular-nums">
                      {selectedProduct.stock} unit
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Berat Paket</span>
                    <span className="font-semibold text-[#1A1421] tabular-nums">
                      {selectedProduct.weightGram} gram
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Custom / PO</span>
                    <span className="font-semibold text-[#1A1421]">
                      {selectedProduct.isCustomPreOrder
                        ? `${selectedProduct.preOrderDays || 3} hari kerja`
                        : 'Ready Stock'}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Catatan Custom Warna / Ukuran / Pre-Order (Opsional)
                    </label>
                    <input
                      type="text"
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="Contoh: Warna benang lilac, tambah furing resleting"
                      className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center border border-neutral-300 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setOrderQty((q) => Math.max(1, q - 1))}
                        className="min-h-[44px] px-3 text-base font-medium cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-3 font-mono text-sm tabular-nums">{orderQty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setOrderQty((q) => Math.min(Math.max(1, selectedProduct.stock), q + 1))
                        }
                        className="min-h-[44px] px-3 text-base font-medium cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={selectedProduct.stock <= 0}
                      onClick={() => {
                        onAddToCart(selectedProduct, orderQty, customNotes);
                        setSelectedProduct(null);
                      }}
                      className="flex-1 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] disabled:bg-neutral-300 transition-colors cursor-pointer"
                    >
                      Masukkan Keranjang
                    </button>
                  </div>

                  {selectedMerchant && (
                    <a
                      href={`https://wa.me/${selectedMerchant.whatsapp}?text=${encodeURIComponent(
                        `Halo ${selectedMerchant.name}, saya tertarik dengan produk "${selectedProduct.title}" di D'mamy Crochet.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] w-full px-4 py-2 rounded-lg border border-neutral-300 text-sm font-medium text-[#1A1421] hover:bg-neutral-50 flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4 text-[#6D438E]" />
                      <span>Chat WhatsApp Perajin ({selectedMerchant.kecamatan})</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Reviews */}
            <div className="p-6 sm:p-8 border-t border-neutral-200 bg-[#FAF8FB]">
              <h3 className="font-display text-lg font-semibold text-[#1A1421]">
                Ulasan Pelanggan ({productReviews.length})
              </h3>

              <div className="mt-4 space-y-3">
                {productReviews.length === 0 ? (
                  <p className="text-sm text-neutral-500">
                    Belum ada ulasan untuk produk ini. Jadilah pembeli pertama yang mengulas!
                  </p>
                ) : (
                  productReviews.map((rev) => (
                    <div key={rev.id} className="bg-white border border-neutral-200 rounded-xl p-4">
                      <div className="flex items-center justify-between text-xs text-neutral-500">
                        <span className="font-semibold text-[#1A1421]">{rev.userName}</span>
                        <span className="font-mono flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {rev.rating}/5
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-neutral-700">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>

              {isSignedIn ? (
                <form onSubmit={handleReviewSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="min-h-[44px] px-3 rounded-lg border border-neutral-300 bg-white text-sm"
                  >
                    <option value={5}>5 Bintang</option>
                    <option value={4}>4 Bintang</option>
                    <option value={3}>3 Bintang</option>
                    <option value={2}>2 Bintang</option>
                    <option value={1}>1 Bintang</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Tulis ulasan kualitas rajutan & pengiriman..."
                    className="flex-1 min-h-[44px] px-3 rounded-lg border border-neutral-300 bg-white text-sm"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="min-h-[44px] px-5 rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] cursor-pointer"
                  >
                    {submittingReview ? 'Mengirim...' : 'Kirim Ulasan'}
                  </button>
                </form>
              ) : (
                <p className="mt-4 text-xs text-neutral-500">
                  Masuk dengan akun Google Anda untuk menulis ulasan terverifikasi.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
