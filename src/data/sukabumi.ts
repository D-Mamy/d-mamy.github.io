export interface SukabumiLocation {
  name: string;
  type: 'Kota Sukabumi' | 'Kabupaten Sukabumi';
  lat: number;
  lng: number;
}

export type CurrencyCode = 'IDR' | 'USD' | 'SGD' | 'MYR';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  rateFromIdr: number;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  IDR: { code: 'IDR', symbol: 'Rp', rateFromIdr: 1, decimals: 0 },
  USD: { code: 'USD', symbol: '$', rateFromIdr: 1 / 16200, decimals: 2 },
  SGD: { code: 'SGD', symbol: 'S$', rateFromIdr: 1 / 12050, decimals: 2 },
  MYR: { code: 'MYR', symbol: 'RM', rateFromIdr: 1 / 3650, decimals: 2 },
};

export function formatMoney(amountIdr: number, currency: CurrencyCode = 'IDR'): string {
  const cfg = CURRENCIES[currency];
  const converted = amountIdr * cfg.rateFromIdr;
  if (currency === 'IDR') {
    return `Rp ${Math.round(converted).toLocaleString('id-ID')}`;
  }
  return `${cfg.symbol} ${converted.toLocaleString('en-US', {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  })}`;
}

// Center reference: Alun-Alun Kota Sukabumi (-6.9219, 106.9261)
export const SUKABUMI_CENTER = {
  name: 'Cikole (Pusat Kota Sukabumi)',
  lat: -6.9219,
  lng: 106.9261,
};

export const SUKABUMI_LOCATIONS: SukabumiLocation[] = [
  { name: 'Cikole', type: 'Kota Sukabumi', lat: -6.9181, lng: 106.9296 },
  { name: 'Citamiang', type: 'Kota Sukabumi', lat: -6.9324, lng: 106.9268 },
  { name: 'Warudoyong', type: 'Kota Sukabumi', lat: -6.9242, lng: 106.9114 },
  { name: 'Gunungpuyuh', type: 'Kota Sukabumi', lat: -6.9094, lng: 106.9147 },
  { name: 'Baros', type: 'Kota Sukabumi', lat: -6.9531, lng: 106.9394 },
  { name: 'Lembursitu', type: 'Kota Sukabumi', lat: -6.9478, lng: 106.8958 },
  { name: 'Cibeureum', type: 'Kota Sukabumi', lat: -6.9355, lng: 106.9599 },
  { name: 'Cisaat', type: 'Kabupaten Sukabumi', lat: -6.9061, lng: 106.8924 },
  { name: 'Sukaraja', type: 'Kabupaten Sukabumi', lat: -6.9206, lng: 106.9685 },
  { name: 'Kadudampit', type: 'Kabupaten Sukabumi', lat: -6.8462, lng: 106.9089 },
  { name: 'Gunungguruh', type: 'Kabupaten Sukabumi', lat: -6.9498, lng: 106.8745 },
  { name: 'Kebonpedes', type: 'Kabupaten Sukabumi', lat: -6.9522, lng: 106.9708 },
  { name: 'Cireunghas', type: 'Kabupaten Sukabumi', lat: -6.9718, lng: 106.9992 },
  { name: 'Sukalarang', type: 'Kabupaten Sukabumi', lat: -6.9073, lng: 107.0319 },
  { name: 'Cibadak', type: 'Kabupaten Sukabumi', lat: -6.8891, lng: 106.7798 },
  { name: 'Cicantayan', type: 'Kabupaten Sukabumi', lat: -6.9092, lng: 106.8415 },
  { name: 'Nagrak', type: 'Kabupaten Sukabumi', lat: -6.8548, lng: 106.8091 },
  { name: 'Gegerbitung', type: 'Kabupaten Sukabumi', lat: -6.9854, lng: 107.0156 },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export const DMAMY_LOGO = '/assets/aistudio/WhatsApp_Image_2026-12-16_at_08.20.54_ba2130c6.jpeg';

export const GENERATED_ASSETS = {
  logo: DMAMY_LOGO,
  hero: '/src/assets/images/hero_sukabumi_crochet_1797434189537.jpg',
  tote: '/src/assets/images/product_tote_rajut_1797434188323.jpg',
  cardigan: '/src/assets/images/product_cardigan_rajut_1797434189432.jpg',
  amigurumi: '/src/assets/images/product_amigurumi_panda_1797434188975.jpg',
  kopi: '/src/assets/images/product_kopi_umkm_1797434190630.jpg',
  workshop: '/src/assets/images/blog_workshop_rajut_1797434192271.jpg',
};
