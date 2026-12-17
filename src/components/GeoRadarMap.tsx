import React, { useState } from 'react';
import { Compass, LocateFixed, MapPin } from 'lucide-react';
import { haversineKm, SUKABUMI_LOCATIONS } from '../data/sukabumi';
import type { Merchant } from '../types/app';

interface GeoRadarMapProps {
  userLat: number;
  userLng: number;
  selectedKecamatan: string;
  maxRadiusKm: number;
  merchants: Merchant[];
  onLocationChange: (kecamatan: string, lat: number, lng: number) => void;
  onRadiusChange: (km: number) => void;
}

export const GeoRadarMap: React.FC<GeoRadarMapProps> = ({
  userLat,
  userLng,
  selectedKecamatan,
  maxRadiusKm,
  merchants,
  onLocationChange,
  onRadiusChange,
}) => {
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Perangkat tidak mendukung GPS browser.');
      return;
    }
    setGpsStatus('Mencari koordinat Sukabumi...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        // Find nearest Sukabumi kecamatan label
        let nearest = SUKABUMI_LOCATIONS[0];
        let bestDist = Infinity;
        for (const loc of SUKABUMI_LOCATIONS) {
          const d = haversineKm(latitude, longitude, loc.lat, loc.lng);
          if (d < bestDist) {
            bestDist = d;
            nearest = loc;
          }
        }
        onLocationChange(`GPS (~${nearest.name})`, latitude, longitude);
        setGpsStatus(`Titik aktif diperbarui (${latitude.toFixed(4)}, ${longitude.toFixed(4)}).`);
      },
      () => {
        setGpsStatus('Izin lokasi ditolak; menggunakan titik kecamatan terpilih.');
      },
      { timeout: 6000 }
    );
  };

  // Compute merchants with Haversine distance
  const merchantsWithDist = merchants
    .map((m) => ({
      ...m,
      distanceKm: haversineKm(userLat, userLng, m.lat, m.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const inRadiusMerchants = merchantsWithDist.filter((m) => m.distanceKm <= maxRadiusKm);

  // Convert lat/lng delta into SVG radar space (center 160,160; radius 135 = 25km)
  const projectPoint = (lat: number, lng: number) => {
    const kmPerDegLat = 111.32;
    const kmPerDegLng = 111.32 * Math.cos((userLat * Math.PI) / 180);
    const dyKm = (lat - userLat) * kmPerDegLat;
    const dxKm = (lng - userLng) * kmPerDegLng;
    const scale = 135 / 25; // 25km max outer ring
    const x = 160 + dxKm * scale;
    const y = 160 - dyKm * scale;
    const clampedDist = Math.hypot(x - 160, y - 160);
    if (clampedDist > 135) {
      const ratio = 135 / clampedDist;
      return { x: 160 + (x - 160) * ratio, y: 160 + (y - 160) * ratio, outside: true };
    }
    return { x, y, outside: false };
  };

  return (
    <section className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-neutral-200">
        <div>
          <p className="text-xs font-medium text-[#2B3A67] tracking-wide">
            Pemetaan Geo-Radius Haversine · Kota &amp; Kabupaten Sukabumi
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1A1421]">
            Jangkauan UMKM Maksimal {maxRadiusKm} km
          </h2>
          <p className="mt-1 text-sm text-neutral-600 max-w-2xl">
            Menghubungkan perajin rajut (Fase 1) dan UMKM lokal Sukabumi (Fase 2) terdekat dari titik acuan Anda untuk ongkos kirim lokal super hemat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Pilih kecamatan Sukabumi"
            value={selectedKecamatan}
            onChange={(e) => {
              const found = SUKABUMI_LOCATIONS.find((l) => l.name === e.target.value);
              if (found) {
                onLocationChange(found.name, found.lat, found.lng);
                setGpsStatus(null);
              }
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-sm text-[#1A1421] focus:outline-none focus:ring-2 focus:ring-[#6D438E]"
          >
            {SUKABUMI_LOCATIONS.map((loc) => (
              <option key={loc.name} value={loc.name}>
                {loc.name} — {loc.type}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleUseBrowserGps}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#6D438E] text-[#6D438E] text-sm font-medium hover:bg-[#6D438E] hover:text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LocateFixed className="w-4 h-4" />
            <span>Gunakan GPS Saya</span>
          </button>
        </div>
      </div>

      {gpsStatus && (
        <p className="mt-3 text-xs text-neutral-600 font-mono">{gpsStatus}</p>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* SVG Radar Visualization */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 320 320"
            className="w-full max-w-[300px] aspect-square"
            role="img"
            aria-label="Radar radius 25 km Sukabumi"
          >
            <circle cx="160" cy="160" r="135" fill="#FAF8FB" stroke="#DFCFEA" strokeWidth="1.5" />
            <circle cx="160" cy="160" r="81" fill="none" stroke="#DFCFEA" strokeDasharray="4 4" strokeWidth="1" />
            <circle cx="160" cy="160" r="27" fill="none" stroke="#DFCFEA" strokeDasharray="4 4" strokeWidth="1" />

            {/* Active user radius boundary */}
            <circle
              cx="160"
              cy="160"
              r={(maxRadiusKm / 25) * 135}
              fill="rgba(109, 67, 142, 0.08)"
              stroke="#6D438E"
              strokeWidth="1.5"
            />

            {/* Crosshairs */}
            <line x1="25" y1="160" x2="295" y2="160" stroke="#DCE3DE" strokeWidth="1" />
            <line x1="160" y1="25" x2="160" y2="295" stroke="#DCE3DE" strokeWidth="1" />

            {/* Distance Labels */}
            <text x="165" y="138" fontSize="9" fill="#52605B" fontFamily="JetBrains Mono, monospace">5 km</text>
            <text x="165" y="84" fontSize="9" fill="#52605B" fontFamily="JetBrains Mono, monospace">15 km</text>
            <text x="165" y="34" fontSize="9" fill="#52605B" fontFamily="JetBrains Mono, monospace">25 km</text>

            {/* User Center */}
            <circle cx="160" cy="160" r="6" fill="#6D438E" />
            <circle cx="160" cy="160" r="11" fill="none" stroke="#6D438E" strokeWidth="1.5" />

            {/* Merchant Markers */}
            {merchantsWithDist.map((m) => {
              const pt = projectPoint(m.lat, m.lng);
              const inside = m.distanceKm <= maxRadiusKm;
              return (
                <g key={m.id}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={inside ? 6.5 : 5}
                    fill={inside ? (m.phase === 'fase1_rajut' ? '#6D438E' : '#2B3A67') : '#9CA3AF'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              );
            })}
          </svg>

          <div className="mt-4 w-full max-w-[300px]">
            <div className="flex items-center justify-between text-xs text-neutral-600 mb-1.5">
              <span>Batas Radius Pencarian</span>
              <span className="font-mono font-semibold text-[#6D438E] tabular-nums">{maxRadiusKm} km</span>
            </div>
            <input
              type="range"
              min={5}
              max={25}
              step={1}
              value={maxRadiusKm}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              className="w-full accent-[#6D438E] cursor-pointer"
            />
            <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-500 font-mono">
              <span>5 km (Dalam Kota)</span>
              <span>25 km (Maks. Kab.)</span>
            </div>
          </div>
        </div>

        {/* Nearby Merchant List */}
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#1A1421] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#6D438E]" />
              <span>{inRadiusMerchants.length} Workshop &amp; UMKM Aktif Dalam Radius {maxRadiusKm} km</span>
            </h3>
            <span className="text-xs text-neutral-500 font-mono tabular-nums">
              Titik: {selectedKecamatan}
            </span>
          </div>

          <div className="divide-y divide-neutral-200 border-t border-b border-neutral-200">
            {merchantsWithDist.length === 0 ? (
              <p className="py-6 text-xs text-neutral-500">
                Belum ada workshop atau UMKM terdaftar di area Sukabumi saat ini.
              </p>
            ) : (
              merchantsWithDist.map((m) => {
                const within = m.distanceKm <= maxRadiusKm;
                return (
                  <div
                    key={m.id}
                    className={`py-3.5 flex items-center justify-between gap-4 ${
                      within ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-neutral-500">
                        <span>{m.phase === 'fase1_rajut' ? "D'mamy Rajut" : 'Fase 2 · Multi-UMKM'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.kecamatan}</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.verified ? 'Terverifikasi' : 'Menunggu Verifikasi'}</span>
                      </div>
                      <p className="mt-0.5 text-sm font-semibold text-[#1A1421] truncate">
                        {m.name}
                      </p>
                      <p className="text-xs text-neutral-600 truncate">{m.category}</p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold text-[#6D438E] tabular-nums flex items-center justify-end gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{m.distanceKm.toFixed(1)} km</span>
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {within ? 'Terjangkau kurir lokal' : 'Di luar radius filter'}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
