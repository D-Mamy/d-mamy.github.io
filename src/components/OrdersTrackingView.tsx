import React from 'react';
import { Award, Bell, CheckCircle2, MessageCircle, PackageCheck, Truck } from 'lucide-react';
import { formatMoney, type CurrencyCode } from '../data/sukabumi';
import type { AppNotification, Merchant, Order } from '../types/app';
import { triggerLocalPushNotification } from '../hooks/usePWAInstall';

interface OrdersTrackingViewProps {
  orders: Order[];
  merchants: Merchant[];
  notifications: AppNotification[];
  userPoints: number;
  currency: CurrencyCode;
  onConfirmDelivered: (orderId: string) => Promise<void>;
  onMarkNotifRead: (id: string) => void;
}

const TIMELINE_STEPS: { key: Order['orderStatus']; label: string }[] = [
  { key: 'menunggu_pembayaran', label: 'Menunggu Bayar' },
  { key: 'diproses_rajut', label: 'Dirajut / Dikemas' },
  { key: 'siap_kirim', label: 'Siap Kirim' },
  { key: 'dalam_pengiriman', label: 'Kurir Menuju Lokasi' },
  { key: 'selesai', label: 'Diterima' },
];

export const OrdersTrackingView: React.FC<OrdersTrackingViewProps> = ({
  orders,
  merchants,
  notifications,
  userPoints,
  currency,
  onConfirmDelivered,
  onMarkNotifRead,
}) => {
  const handleEnablePush = async () => {
    await triggerLocalPushNotification(
      "Notifikasi D'mamy Crochet Aktif",
      'Anda akan menerima pembaruan status rajutan, kurir lokal, dan info komunitas.'
    );
  };

  return (
    <div className="space-y-8">
      {/* Top Loyalty & Push Notification Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-neutral-200 rounded-2xl p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#6D438E]">Program Loyalitas Komunitas</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#1A1421] tabular-nums">
              {userPoints} Poin Rajut
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              Nilai tukar aktif: {formatMoney(userPoints * 100, currency)} untuk potongan pesanan berikutnya.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#F5EFF9] text-[#6D438E] flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#2B3A67]">Notifikasi Push &amp; Pembaruan Pesanan</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#1A1421]">
              Pantau Status Real-Time
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              Aktifkan notifikasi perangkat untuk promo kupon &amp; posisi kurir lokal Sukabumi.
            </p>
          </div>
          <button
            type="button"
            onClick={handleEnablePush}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs font-medium hover:bg-[#593575] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            <span>Aktifkan Push</span>
          </button>
        </div>
      </div>

      {/* Live Order Tracking List */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#1A1421]">
          Pelacakan Pesanan Langsung ({orders.length})
        </h2>

        {orders.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center">
            <p className="text-sm text-neutral-600">Belum ada riwayat pesanan di akun ini.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const stepIdx = TIMELINE_STEPS.findIndex((s) => s.key === order.orderStatus);
              const merchant = merchants.find((m) => m.id === order.merchantId);

              return (
                <div
                  key={order.id}
                  className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                        <span className="font-mono font-semibold text-[#1A1421]">{order.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.merchantName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{order.distanceKm.toFixed(1)} km</span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-[#1A1421]">
                        {order.productTitle} ({order.quantity}x)
                      </h3>
                      {order.customNotes && (
                        <p className="mt-1 text-xs text-neutral-600">Catatan: {order.customNotes}</p>
                      )}
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="font-mono text-base font-semibold text-[#6D438E] tabular-nums">
                        {formatMoney(order.totalIdr, currency)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {order.paymentMethod} · {order.paymentStatus === 'paid' ? 'Lunas' : 'Menunggu Bayar'}
                      </p>
                    </div>
                  </div>

                  {/* Stepper */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {TIMELINE_STEPS.map((step, i) => {
                      const done = stepIdx >= i;
                      return (
                        <div
                          key={step.key}
                          className={`p-3 rounded-xl border text-xs ${
                            done
                              ? 'border-[#6D438E] bg-[#F5EFF9] text-[#6D438E] font-medium'
                              : 'border-neutral-200 text-neutral-400'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{step.label}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2 text-xs text-neutral-600">
                      <Truck className="w-4 h-4 text-[#6D438E]" />
                      <span>Kurir: {order.courierName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Tujuan: {order.customerAddress || 'Sukabumi'}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {merchant && (
                        <a
                          href={`https://wa.me/${merchant.whatsapp}?text=${encodeURIComponent(
                            `Halo ${merchant.name}, saya ingin menanyakan progres pesanan ${order.id} (${order.productTitle}).`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-medium text-[#1A1421] hover:bg-neutral-50 flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-4 h-4 text-[#6D438E]" />
                          <span>WhatsApp Toko</span>
                        </a>
                      )}

                      {order.orderStatus !== 'selesai' && order.orderStatus !== 'dibatalkan' && (
                        <button
                          type="button"
                          onClick={() => onConfirmDelivered(order.id)}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs font-medium hover:bg-[#593575] flex items-center gap-1.5 cursor-pointer"
                        >
                          <PackageCheck className="w-4 h-4" />
                          <span>Pesanan Diterima</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Notifications Center */}
      <section className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#1A1421]">
          Kotak Masuk Notifikasi &amp; Promo ({notifications.length})
        </h3>
        <div className="divide-y divide-neutral-200">
          {notifications.map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#1A1421]">
                  {n.title}{' '}
                  {!n.read && (
                    <span className="text-xs font-normal text-[#2B3A67]">· Baru</span>
                  )}
                </p>
                <p className="text-xs text-neutral-600 mt-0.5">{n.body}</p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => onMarkNotifRead(n.id)}
                  className="text-xs text-[#6D438E] font-medium hover:underline shrink-0 cursor-pointer"
                >
                  Tandai dibaca
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
