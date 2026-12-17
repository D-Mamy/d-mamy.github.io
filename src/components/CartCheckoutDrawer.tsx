import React, { useEffect, useState } from 'react';
import { CreditCard, MapPin, ShieldCheck, Ticket, Truck, X } from 'lucide-react';
import { formatMoney, type CurrencyCode } from '../data/sukabumi';
import type { CartItem, Coupon, Merchant, Order, ShippingOption } from '../types/app';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onRemoveItem: (productId: string) => void;
  onUpdateQty: (productId: string, qty: number) => void;
  merchants: Merchant[];
  coupons: Coupon[];
  currency: CurrencyCode;
  userLat: number;
  userLng: number;
  selectedKecamatan: string;
  userPoints: number;
  userName: string;
  isSignedIn: boolean;
  enableGeoRadius25km?: boolean;
  onRequireAuth: () => void;
  onCompleteOrder: (params: {
    item: CartItem;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    shipping: ShippingOption;
    distanceKm: number;
    couponCode: string;
    discountIdr: number;
    pointsUsed: number;
    totalIdr: number;
    platformCommissionIdr: number;
    merchantNetIdr: number;
    earnedPoints: number;
    paymentMethod: string;
    paymentStatus: Order['paymentStatus'];
  }) => Promise<void>;
}

const PAYMENT_METHODS = [
  'QRIS Dinamis (Multi-Bank & E-Wallet)',
  'Virtual Account BCA / BRI / BJB',
  'GoPay / OVO / DANA',
  'Kartu Kredit / Debit Internasional (USD/SGD/MYR)',
  'COD Lokal Sukabumi',
];

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onRemoveItem,
  onUpdateQty,
  merchants,
  coupons,
  currency,
  userLat,
  userLng,
  selectedKecamatan,
  userPoints,
  userName,
  isSignedIn,
  enableGeoRadius25km = false,
  onRequireAuth,
  onCompleteOrder,
}) => {
  const [customerName, setCustomerName] = useState(userName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);
  const [usePoints, setUsePoints] = useState(false);
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [selectedCourierId, setSelectedCourierId] = useState<string>('kurir_komunitas');
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [calcSummary, setCalcSummary] = useState({
    subtotalIdr: 0,
    shippingIdr: 0,
    discountIdr: 0,
    actualPointsUsed: 0,
    totalIdr: 0,
    platformCommissionIdr: 0,
    merchantNetIdr: 0,
    earnedPoints: 0,
  });
  const [submitting, setSubmitting] = useState(false);
  const [paymentReceipt, setPaymentReceipt] = useState<{
    referenceId: string;
    method: string;
    virtualAccount?: string | null;
  } | null>(null);

  useEffect(() => {
    if (userName && !customerName) {
      setCustomerName(userName);
    }
  }, [userName, customerName]);

  const primaryItem = cart[0];
  const primaryMerchant = primaryItem
    ? merchants.find((m) => m.id === primaryItem.product.merchantId)
    : undefined;

  // Fetch real-time shipping estimate from REST API
  useEffect(() => {
    if (!isOpen || !primaryItem) return;
    const totalWeight = cart.reduce((sum, i) => sum + i.product.weightGram * i.quantity, 0);

    fetch('/api/shipping/estimate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userLat,
        userLng,
        merchantLat: primaryItem.product.lat,
        merchantLng: primaryItem.product.lng,
        weightGram: totalWeight,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.options)) {
          setShippingOptions(data.options);
          setDistanceKm(data.distanceKm ?? 0);
        }
      })
      .catch(() => {});
  }, [isOpen, primaryItem, cart, userLat, userLng]);

  const selectedShipping =
    shippingOptions.find((o) => o.id === selectedCourierId) || shippingOptions[0];

  // Recalculate totals + commission split via REST API
  useEffect(() => {
    if (!isOpen || cart.length === 0) return;
    const subtotal = cart.reduce((sum, i) => sum + i.product.priceIdr * i.quantity, 0);
    const shippingCost = selectedShipping?.costIdr ?? 0;

    fetch('/api/checkout/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        unitPriceIdr: subtotal,
        quantity: 1,
        shippingIdr: shippingCost,
        couponDiscountPercent: appliedCoupon?.discountPercent || 0,
        couponMaxDiscountIdr: appliedCoupon?.maxDiscountIdr || 0,
        couponMinOrderIdr: appliedCoupon?.minOrderIdr || 0,
        pointsToRedeem: usePoints ? userPoints : 0,
        commissionRate: primaryMerchant?.commissionRate ?? 0.08,
        currency,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.totalIdr === 'number') {
          setCalcSummary(data);
        }
      })
      .catch(() => {});
  }, [isOpen, cart, selectedShipping, appliedCoupon, usePoints, userPoints, primaryMerchant, currency]);

  if (!isOpen) return null;

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const found = coupons.find((c) => c.active && c.code.toUpperCase() === code);
    if (!found) {
      setAppliedCoupon(null);
      setCouponFeedback('Kupon tidak ditemukan atau sudah tidak aktif. Coba: RAJUT10 atau SUKABUMI25');
      return;
    }
    const subtotal = cart.reduce((sum, i) => sum + i.product.priceIdr * i.quantity, 0);
    if (subtotal < found.minOrderIdr) {
      setAppliedCoupon(null);
      setCouponFeedback(`Minimal belanja kupon ini ${formatMoney(found.minOrderIdr, currency)}.`);
      return;
    }
    setAppliedCoupon(found);
    setCouponFeedback(`Kupon ${found.code} aktif (${found.discountPercent}% potongan).`);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireAuth();
      return;
    }
    if (!primaryItem || !selectedShipping) return;
    if (enableGeoRadius25km && distanceKm > 25) return;

    setSubmitting(true);
    try {
      const intentRes = await fetch('/api/payment/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: paymentMethod,
          amountIdr: calcSummary.totalIdr,
          currency,
          customerName: customerName.trim(),
        }),
      });
      const intentData = await intentRes.json();

      // Process each cart item (for multi-vendor accuracy)
      for (let idx = 0; idx < cart.length; idx++) {
        const item = cart[idx];
        const isFirst = idx === 0;
        const itemSubtotal = item.product.priceIdr * item.quantity;
        const itemShipping = isFirst ? selectedShipping.costIdr : 0;
        const itemDiscount = isFirst ? calcSummary.discountIdr : 0;
        const netBasis = Math.max(0, itemSubtotal - itemDiscount);
        const commRate = merchants.find((m) => m.id === item.product.merchantId)?.commissionRate ?? 0.08;
        const comm = Math.round(netBasis * commRate);
        const netMerchant = Math.max(0, netBasis - comm);

        await onCompleteOrder({
          item,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerAddress: `${customerAddress.trim()} (${selectedKecamatan})`,
          shipping: selectedShipping,
          distanceKm,
          couponCode: isFirst && appliedCoupon ? appliedCoupon.code : '',
          discountIdr: itemDiscount,
          pointsUsed: isFirst ? calcSummary.actualPointsUsed : 0,
          totalIdr: Math.max(0, netBasis + itemShipping),
          platformCommissionIdr: comm,
          merchantNetIdr: netMerchant,
          earnedPoints: isFirst ? calcSummary.earnedPoints : 0,
          paymentMethod,
          paymentStatus: intentData.status === 'paid' ? 'paid' : 'pending',
        });
      }

      setPaymentReceipt({
        referenceId: intentData.referenceId,
        method: paymentMethod,
        virtualAccount: intentData.virtualAccount,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full overflow-y-auto border-l border-neutral-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white border-b border-neutral-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1A1421]">
              Keranjang &amp; Pembayaran
            </h2>
            <p className="text-xs text-neutral-500">
              Titik antar: {selectedKecamatan} · Mata uang {currency}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {paymentReceipt ? (
            <div className="bg-[#F5EFF9] border border-[#DFCFEA] rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#6D438E] font-semibold">
                <ShieldCheck className="w-5 h-5" />
                <span>Pesanan Berhasil Dibuat</span>
              </div>
              <p className="text-sm text-neutral-700">
                Referensi Pembayaran: <span className="font-mono font-semibold">{paymentReceipt.referenceId}</span>
              </p>
              <p className="text-sm text-neutral-700">Metode: {paymentReceipt.method}</p>
              {paymentReceipt.virtualAccount && (
                <p className="text-sm font-mono bg-white px-3 py-2 rounded-lg border border-neutral-200">
                  Nomor VA: {paymentReceipt.virtualAccount}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setPaymentReceipt(null);
                  onClose();
                }}
                className="mt-2 w-full min-h-[44px] rounded-lg bg-[#6D438E] text-white text-sm font-medium cursor-pointer"
              >
                Lihat Pelacakan Pesanan
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-lg font-semibold text-[#1A1421]">
                Keranjang Anda Masih Kosong
              </p>
              <p className="mt-2 text-sm text-neutral-600">
                Pilih karya rajut atau produk UMKM Sukabumi dalam radius 25 km untuk mulai memesan.
              </p>
            </div>
          ) : (
            <form onSubmit={handleCheckout} className="space-y-6">
              {/* Items */}
              <div className="divide-y divide-neutral-200 border-b border-neutral-200 pb-4">
                {cart.map((item) => (
                  <div key={item.product.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1A1421]">{item.product.title}</p>
                      <p className="text-xs text-neutral-500">
                        {item.product.merchantName} · {item.product.kecamatan}
                      </p>
                      {item.customNotes && (
                        <p className="mt-1 text-xs text-[#2B3A67]">Catatan: {item.customNotes}</p>
                      )}
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.product.id, item.quantity - 1)}
                          className="w-7 h-7 rounded border border-neutral-300 text-xs cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono text-xs tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.product.id, item.quantity + 1)}
                          className="w-7 h-7 rounded border border-neutral-300 text-xs cursor-pointer"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.product.id)}
                          className="ml-2 text-xs text-red-700 hover:underline cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#1A1421] tabular-nums shrink-0">
                      {formatMoney(item.product.priceIdr * item.quantity, currency)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Delivery details */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1A1421] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#6D438E]" />
                  <span>Alamat Pengiriman (Radius Haversine: {distanceKm.toFixed(1)} km)</span>
                </h3>
                {enableGeoRadius25km && distanceKm > 25 && (
                  <p className="text-xs text-red-700 font-medium">
                    Jarak melebihi batas maksimal 25 km Sukabumi. Silakan sesuaikan kecamatan tujuan.
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nama Penerima"
                    className="min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Nomor WhatsApp (08...)"
                    className="min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Alamat lengkap jalan / patokan kelurahan di Sukabumi"
                  className="w-full p-3 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              {/* Local Delivery Partnership */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-[#1A1421] flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#6D438E]" />
                  <span>Pilih Mitra Pengiriman Lokal</span>
                </h3>
                <div className="space-y-2">
                  {shippingOptions.map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex items-start justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        selectedCourierId === opt.id
                          ? 'border-[#6D438E] bg-[#F5EFF9]'
                          : 'border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="courier"
                          checked={selectedCourierId === opt.id}
                          onChange={() => setSelectedCourierId(opt.id)}
                          className="mt-1 accent-[#6D438E]"
                        />
                        <div>
                          <p className="text-sm font-medium text-[#1A1421]">{opt.courierName}</p>
                          <p className="text-xs text-neutral-500">
                            {opt.partner} · {opt.etaText}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#6D438E] tabular-nums shrink-0">
                        {opt.costIdr === 0 ? 'Gratis' : formatMoney(opt.costIdr, currency)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Coupon & Loyalty Points */}
              <div className="space-y-3 pt-2 border-t border-neutral-200">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Ticket className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Kode kupon (mis. RAJUT10)"
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-lg border border-neutral-300 text-sm uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="min-h-[44px] px-4 rounded-lg border border-[#6D438E] text-[#6D438E] text-sm font-medium hover:bg-[#6D438E] hover:text-white transition-colors cursor-pointer"
                  >
                    Pakai
                  </button>
                </div>
                {couponFeedback && (
                  <p className="text-xs text-neutral-600">{couponFeedback}</p>
                )}

                {userPoints > 0 && (
                  <label className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 cursor-pointer">
                    <div>
                      <p className="text-sm font-medium text-[#1A1421]">
                        Tukar Poin Loyalitas ({userPoints} poin)
                      </p>
                      <p className="text-xs text-neutral-500">
                        Setara potongan hingga {formatMoney(userPoints * 100, currency)}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={usePoints}
                      onChange={(e) => setUsePoints(e.target.checked)}
                      className="w-4 h-4 accent-[#6D438E]"
                    />
                  </label>
                )}
              </div>

              {/* Payment Gateway */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-[#1A1421] flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#6D438E]" />
                  <span>Gateway Pembayaran Aman ({currency})</span>
                </h3>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>

              {/* Totals */}
              <div className="bg-[#FAF8FB] border border-neutral-200 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal Produk</span>
                  <span className="font-mono tabular-nums">{formatMoney(calcSummary.subtotalIdr, currency)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Ongkos Kirim Lokal ({distanceKm.toFixed(1)} km)</span>
                  <span className="font-mono tabular-nums">{formatMoney(calcSummary.shippingIdr, currency)}</span>
                </div>
                {calcSummary.discountIdr > 0 && (
                  <div className="flex justify-between text-[#6D438E]">
                    <span>Diskon Kupon &amp; Poin</span>
                    <span className="font-mono tabular-nums">-{formatMoney(calcSummary.discountIdr, currency)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-neutral-200 flex justify-between font-semibold text-base text-[#1A1421]">
                  <span>Total Bayar</span>
                  <span className="font-mono tabular-nums">{formatMoney(calcSummary.totalIdr, currency)}</span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Anda akan mendapatkan +{calcSummary.earnedPoints} poin loyalitas dari transaksi ini.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting || (enableGeoRadius25km && distanceKm > 25)}
                className="w-full min-h-[48px] rounded-xl bg-[#6D438E] text-white text-sm font-semibold hover:bg-[#593575] disabled:bg-neutral-300 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Memproses Pembayaran...'
                  : isSignedIn
                  ? `Bayar & Pesan (${formatMoney(calcSummary.totalIdr, currency)})`
                  : 'Masuk Google untuk Melanjutkan Pembayaran'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
