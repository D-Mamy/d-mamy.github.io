import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { doc, getDoc, getFirestore, type Firestore } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '4mb' }));

let serverDb: Firestore | null = null;
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const firebaseCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as FirebaseOptions & {
      firestoreDatabaseId?: string;
    };
    const fbApp = initializeApp(firebaseCfg, 'server-media-reader');
    serverDb = firebaseCfg.firestoreDatabaseId
      ? getFirestore(fbApp, firebaseCfg.firestoreDatabaseId)
      : getFirestore(fbApp);
  }
} catch (err) {
  console.warn('Firestore server reader init skipped:', err);
}

const mediaCache = new Map<string, { contentType: string; buffer: Buffer }>();

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
app.use('/uploads', express.static(UPLOADS_DIR));

// Haversine utility (server authoritative)
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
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

const CURRENCY_RATES: Record<string, { rate: number; symbol: string; decimals: number }> = {
  IDR: { rate: 1, symbol: 'Rp', decimals: 0 },
  USD: { rate: 1 / 16200, symbol: '$', decimals: 2 },
  SGD: { rate: 1 / 12050, symbol: 'S$', decimals: 2 },
  MYR: { rate: 1 / 3650, symbol: 'RM', decimals: 2 },
};

// Shared Gemini client (server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// 1. Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'dmamy-crochet-community-api',
    maxRadiusKm: 25,
    currencies: Object.keys(CURRENCY_RATES),
    timestamp: new Date().toISOString(),
  });
});

// 1b. Media Upload Endpoint (Photos & Member/Merchant Logos)
app.post('/api/upload', (req, res) => {
  const { dataUrl, folder = 'general' } = req.body ?? {};
  if (typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'File gambar tidak valid.' });
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Format gambar harus JPEG, PNG, atau WebP.' });
  }

  const mime = match[1];
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const safeFolder = ['gallery', 'logos', 'posts', 'products'].includes(folder) ? folder : 'general';
  const targetDir = path.join(UPLOADS_DIR, safeFolder);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 2.5 * 1024 * 1024) {
    return res.status(413).json({ error: 'Ukuran gambar maksimal 2.5 MB.' });
  }

  const filename = `${safeFolder}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  fs.writeFileSync(path.join(targetDir, filename), buffer);

  return res.json({
    url: `/uploads/${safeFolder}/${filename}`,
    sizeBytes: buffer.length,
  });
});

// 1c. Persistent Media Serving Endpoint (Reads from Firestore /media/{id})
app.get('/api/media/:id', async (req, res) => {
  const { id } = req.params;
  if (!id || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    return res.status(400).send('ID media tidak valid.');
  }

  const cached = mediaCache.get(id);
  if (cached) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(cached.buffer);
  }

  if (!serverDb) {
    return res.status(404).send('Media tidak ditemukan.');
  }

  try {
    const snap = await getDoc(doc(serverDb, 'media', id));
    if (!snap.exists()) {
      return res.status(404).send('Media tidak ditemukan.');
    }
    const dataUrl = snap.data()?.dataUrl;
    if (typeof dataUrl !== 'string') {
      return res.status(404).send('Format media tidak valid.');
    }
    const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(404).send('Media rusak.');
    }
    const contentType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (mediaCache.size > 200) {
      const oldestKey = mediaCache.keys().next().value;
      if (oldestKey) mediaCache.delete(oldestKey);
    }
    mediaCache.set(id, { contentType, buffer });
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(buffer);
  } catch (err) {
    console.error('Error serving media:', err);
    return res.status(500).send('Gagal memuat media.');
  }
});

// 2. Android APK / Capacitor & TWA Packaging Config Endpoint
app.get('/api/apk-config', (_req, res) => {
  const appUrl = process.env.APP_URL || 'https://dmamycrochet.sukabumi.id';
  res.json({
    packageId: 'id.sukabumi.dmamycrochet.app',
    appName: "D'mamy Crochet",
    versionName: '1.0.0',
    versionCode: 1,
    minSdkVersion: 24,
    targetSdkVersion: 35,
    pwaStartUrl: appUrl,
    capacitorConfig: {
      appId: 'id.sukabumi.dmamycrochet.app',
      appName: "D'mamy Crochet",
      webDir: 'dist',
      server: {
        androidScheme: 'https',
        url: appUrl,
      },
    },
    buildCommands: [
      'npm run build',
      'npm install @capacitor/core @capacitor/cli @capacitor/android',
      'npx cap init "D\'mamy Crochet" "id.sukabumi.dmamycrochet.app" --web-dir=dist',
      'npx cap add android',
      'npx cap sync android',
      'cd android && ./gradlew assembleRelease',
    ],
  });
});

// 3. Geo-Radius Haversine Filter (<= 25 km)
app.post('/api/geo/nearby', (req, res) => {
  const { userLat, userLng, maxRadiusKm = 25, items = [] } = req.body ?? {};
  if (typeof userLat !== 'number' || typeof userLng !== 'number' || !Array.isArray(items)) {
    return res.status(400).json({ error: 'userLat, userLng, dan array items wajib valid.' });
  }
  const cappedRadius = Math.min(25, Math.max(1, Number(maxRadiusKm) || 25));
  const filtered = items
    .map((item: { lat?: number; lng?: number; [key: string]: unknown }) => {
      if (typeof item.lat !== 'number' || typeof item.lng !== 'number') return null;
      const distanceKm = haversineKm(userLat, userLng, item.lat, item.lng);
      return { ...item, distanceKm };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null && item.distanceKm <= cappedRadius)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return res.json({
    radiusKm: cappedRadius,
    count: filtered.length,
    items: filtered,
  });
});

// 4. Local Courier Partnership Real-Time Shipping Estimate
app.post('/api/shipping/estimate', (req, res) => {
  const { userLat, userLng, merchantLat, merchantLng, weightGram = 350 } = req.body ?? {};
  if (
    typeof userLat !== 'number' ||
    typeof userLng !== 'number' ||
    typeof merchantLat !== 'number' ||
    typeof merchantLng !== 'number'
  ) {
    return res.status(400).json({ error: 'Koordinat asal dan tujuan wajib diisi.' });
  }

  const distanceKm = haversineKm(userLat, userLng, merchantLat, merchantLng);
  const weightKg = Math.max(1, Math.ceil(Number(weightGram) / 1000));
  const outOfRadius = distanceKm > 25;

  const options = [
    {
      id: 'pickup',
      courierName: 'Ambil di Workshop (Pickup)',
      partner: 'Komunitas Rajut Sukabumi',
      etaText: 'Siap sesuai jadwal rajut',
      costIdr: 0,
      available: !outOfRadius,
      description: 'Ambil langsung di studio perajin tanpa ongkos kirim.',
    },
    {
      id: 'kurir_komunitas',
      courierName: 'Kurir Komunitas Rajut',
      partner: 'Koperasi Kurir Sukabumi',
      etaText: distanceKm <= 8 ? 'Same-day (3–5 jam)' : 'Besok sampai (1 hari)',
      costIdr: Math.round((5000 + distanceKm * 1200) * (1 + (weightKg - 1) * 0.25)),
      available: !outOfRadius,
      description: 'Pengantaran ramah paket kerajinan di Kota & Kab. Sukabumi.',
    },
    {
      id: 'ojek_umkm',
      courierName: 'Ojek Express UMKM Lokal',
      partner: 'Mitra Ojek Sukabumi (SiCepat-Lokal)',
      etaText: distanceKm <= 10 ? 'Kilat 45–90 menit' : 'Kilat 2–3 jam',
      costIdr: Math.round((8000 + distanceKm * 2200) * (1 + (weightKg - 1) * 0.3)),
      available: !outOfRadius,
      description: 'Pelacakan langsung kurir lokal dengan perlindungan paket.',
    },
    {
      id: 'priangan_reguler',
      courierName: 'Kurir Reguler Priangan',
      partner: 'JNE / J&T Cabang Sukabumi',
      etaText: '1–2 hari kerja',
      costIdr: Math.round(9000 + weightKg * 3000 + distanceKm * 400),
      available: !outOfRadius,
      description: 'Alternatif tarif datar untuk kecamatan pinggiran radius 25 km.',
    },
  ];

  return res.json({
    distanceKm,
    withinMaxRadius: !outOfRadius,
    maxRadiusKm: 25,
    options,
  });
});

// 5. Multi-Currency Checkout, Coupon & Commission Calculator
app.post('/api/checkout/calculate', (req, res) => {
  const {
    unitPriceIdr = 0,
    quantity = 1,
    shippingIdr = 0,
    couponDiscountPercent = 0,
    couponMaxDiscountIdr = 0,
    couponMinOrderIdr = 0,
    pointsToRedeem = 0,
    commissionRate = 0.08,
    currency = 'IDR',
  } = req.body ?? {};

  const subtotalIdr = Math.max(0, Number(unitPriceIdr) * Math.max(1, Number(quantity)));
  let couponDiscountIdr = 0;
  if (couponDiscountPercent > 0 && subtotalIdr >= couponMinOrderIdr) {
    couponDiscountIdr = Math.min(
      Math.round((subtotalIdr * couponDiscountPercent) / 100),
      couponMaxDiscountIdr || Infinity
    );
  }

  // 1 point = Rp 100
  const maxPointsValue = Math.max(0, subtotalIdr - couponDiscountIdr);
  const pointsValueIdr = Math.min(Math.max(0, Number(pointsToRedeem)) * 100, maxPointsValue);
  const actualPointsUsed = Math.floor(pointsValueIdr / 100);
  const discountIdr = couponDiscountIdr + pointsValueIdr;
  const totalIdr = Math.max(0, subtotalIdr - discountIdr + Math.max(0, Number(shippingIdr)));

  const netProductBasis = Math.max(0, subtotalIdr - discountIdr);
  const safeCommRate = Math.min(0.3, Math.max(0, Number(commissionRate) || 0.08));
  const platformCommissionIdr = Math.round(netProductBasis * safeCommRate);
  const merchantNetIdr = Math.max(0, netProductBasis - platformCommissionIdr);
  const earnedPoints = Math.max(5, Math.floor(totalIdr / 10000));

  const currCfg = CURRENCY_RATES[currency] || CURRENCY_RATES.IDR;
  const convertedTotal = Number((totalIdr * currCfg.rate).toFixed(currCfg.decimals));

  return res.json({
    subtotalIdr,
    shippingIdr: Math.max(0, Number(shippingIdr)),
    couponDiscountIdr,
    pointsValueIdr,
    actualPointsUsed,
    discountIdr,
    totalIdr,
    currency: CURRENCY_RATES[currency] ? currency : 'IDR',
    convertedTotal,
    platformCommissionIdr,
    merchantNetIdr,
    earnedPoints,
  });
});

// 6. Payment Gateway Intent Generator
app.post('/api/payment/create-intent', (req, res) => {
  const { method = 'QRIS Dinamis', amountIdr = 0, currency = 'IDR', customerName = 'Pelanggan' } = req.body ?? {};
  const referenceId = `PAY-SMI-${Date.now().toString(36).toUpperCase()}`;
  const currCfg = CURRENCY_RATES[currency] || CURRENCY_RATES.IDR;
  const convertedAmount = Number((Number(amountIdr) * currCfg.rate).toFixed(currCfg.decimals));

  return res.json({
    referenceId,
    gateway: 'Midtrans-Xendit Multi-Currency Adapter',
    method,
    currency: CURRENCY_RATES[currency] ? currency : 'IDR',
    amountIdr,
    convertedAmount,
    status: method === 'COD Lokal Sukabumi' ? 'pending' : 'paid',
    virtualAccount: method.includes('Virtual Account') ? `88019${Math.floor(100000000 + Math.random() * 899999999)}` : null,
    qrisPayload: method.includes('QRIS') ? `00020101021226680016ID.SUKABUMI.BENANGBUMI520459775406${Math.round(amountIdr)}5802ID` : null,
    customerName,
    createdAt: new Date().toISOString(),
  });
});

// 7. 24/7 AI Customer Service Chatbot using @google/genai Interactions API
app.post('/api/chat', async (req, res) => {
  const { message, history = [], context = {} } = req.body ?? {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY belum terkonfigurasi di Settings > Secrets panel.',
    });
  }

  const systemInstruction = `Kamu adalah Ceu Mamy, asisten ramah 24/7 untuk komunitas rajut "D'mamy Crochet — Crochet Community" (berbasis di Kota & Kabupaten Sukabumi, dengan rencana ekspansi marketplace radius maksimal 25 km).
Panduan jawaban:
- Jawab dengan bahasa Indonesia yang hangat, akrab, dan sangat membantu bagi para perajut pemula maupun mahir.
- Bantu anggota komunitas seputar:
  1. Teknik dasar crochet (tusuk rantai/ch, single crochet/sc, half double crochet/hdc, double crochet/dc, magic ring), pemilihan ukuran hakpen (2.0mm–5.0mm), serta jenis benang (katun susu/milk cotton, polyester, katun bali, t-shirt yarn).
  2. Cara membagikan karya ke Galeri Komunitas, menulis artikel/tips di Blog D'mamy Crochet, serta mengunggah foto & logo anggota.
  3. Jika modul Marketplace/Kurir 25 km diaktifkan oleh Super Admin, bantu jelaskan produk anggota komunitas, custom/pre-order, dan jangkauan kurir lokal Sukabumi radius 25 km.
- Konteks aplikasi saat ini: ${JSON.stringify(context)}.`;

  try {
    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'Pengguna' : 'Ceu Mamy'}: ${m.text || ''}`)
          .join('\n')
      : '';

    const fullPrompt = recentHistory
      ? `Riwayat percakapan:\n${recentHistory}\n\nPertanyaan terbaru pengguna: ${message}`
      : message;

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: fullPrompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim() || 'Maaf, saya belum dapat memproses pertanyaan itu. Silakan coba lagi.';
    return res.json({ reply });
  } catch (error) {
    console.error('Gemini chat error:', error);
    const errMsg = error instanceof Error ? error.message : 'Gagal menghubungi layanan AI.';
    return res.status(502).json({
      error: `Layanan AI sedang mengalami kendala: ${errMsg}`,
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // Prevent Vite 8 @vite/client from opening an HMR WebSocket when HMR/WS is disabled
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const patched = result.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });'
          );
          res.type('application/javascript').send(patched);
          return;
        }
      } catch {
        // Fallback to Vite middleware
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output tidak ditemukan.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Benang Bumi server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
