import fs from 'fs';
import path from 'path';
import { SEED_MERCHANTS, SEED_POSTS, SEED_PRODUCTS } from '../src/data/seedData';
import firebaseConfig from '../firebase-applet-config.json';

const BASE_FIRESTORE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
const SITE_URL = 'https://d-mamy.github.io';

function decodeValue(val: Record<string, unknown> | null | undefined): unknown {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    const arr = val.arrayValue as { values?: Record<string, unknown>[] };
    return (arr.values || []).map(decodeValue);
  }
  if ('mapValue' in val) {
    const map = val.mapValue as { fields?: Record<string, Record<string, unknown>> };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(map.fields || {})) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return null;
}

async function fetchCollection(name: string): Promise<Record<string, unknown>[]> {
  try {
    const res = await fetch(`${BASE_FIRESTORE}/${name}?pageSize=100&key=${firebaseConfig.apiKey}`, {
      headers: { Referer: `${SITE_URL}/` },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      documents?: { name?: string; fields?: Record<string, Record<string, unknown>> }[];
    };
    return (data.documents || []).map((doc) => {
      const obj: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(doc.fields || {})) {
        obj[k] = decodeValue(v);
      }
      if (!obj.id && doc.name) {
        obj.id = doc.name.split('/').pop();
      }
      return obj;
    });
  } catch {
    return [];
  }
}

function escapeXml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteUrl(url: unknown): string {
  if (typeof url !== 'string' || !url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  if (url.startsWith('/')) return `${SITE_URL}${url}`;
  return `${SITE_URL}/${url}`;
}

async function main() {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ folder not found. Run vite build first.');
  }

  const [liveMerchants, liveProducts, livePosts, liveGallery] = await Promise.all([
    fetchCollection('merchants'),
    fetchCollection('products'),
    fetchCollection('posts'),
    fetchCollection('gallery'),
  ]);

  const merchants = liveMerchants.length > 0 ? liveMerchants : (SEED_MERCHANTS as unknown as Record<string, unknown>[]);
  const products = liveProducts.length > 0 ? liveProducts : (SEED_PRODUCTS as unknown as Record<string, unknown>[]);
  const posts = livePosts.length > 0 ? livePosts : (SEED_POSTS as unknown as Record<string, unknown>[]);
  const gallery = liveGallery;

  const catalog = {
    site: {
      name: "D'mamy Crochet — Komunitas Rajut & UMKM Sukabumi",
      url: SITE_URL,
      center: { name: 'Alun-Alun Kota Sukabumi', lat: -6.9218, lng: 106.9261, maxRadiusKm: 25 },
    },
    generatedAt: new Date().toISOString(),
    source: liveProducts.length > 0 ? 'firestore_live' : 'seed_fallback',
    counts: {
      merchants: merchants.length,
      products: products.length,
      posts: posts.length,
      gallery: gallery.length,
    },
    merchants,
    products: products.map((p) => ({ ...p, imageUrl: toAbsoluteUrl(p.imageUrl) })),
    posts: posts.map((p) => ({ ...p, coverImage: toAbsoluteUrl(p.coverImage) })),
    gallery: gallery.map((g) => ({ ...g, imageUrl: toAbsoluteUrl(g.imageUrl) })),
  };

  fs.writeFileSync(path.join(distDir, 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf-8');

  const rssItems = [
    ...posts.map((p) => ({
      title: `[Blog - ${p.category || 'Komunitas'}] ${p.title || ''}`,
      link: `${SITE_URL}/?tab=beranda&post=${encodeURIComponent(String(p.id || ''))}`,
      guid: `post-${p.id}`,
      description: p.excerpt || p.content || '',
      pubDate: new Date(String(p.createdAt || Date.now())).toUTCString(),
    })),
    ...products.map((p) => ({
      title: `[Produk - Rp ${Number(p.priceIdr || 0).toLocaleString('id-ID')}] ${p.title || ''}`,
      link: `${SITE_URL}/?tab=katalog&product=${encodeURIComponent(String(p.id || ''))}`,
      guid: `product-${p.id}`,
      description: `${p.merchantName || ''} (${p.kecamatan || 'Sukabumi'}) — ${p.description || ''}`,
      pubDate: new Date(String(p.createdAt || Date.now())).toUTCString(),
    })),
  ];

  const rssXml = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
  <channel>
    <title>${escapeXml("D'mamy Crochet — Komunitas Rajut & UMKM Sukabumi")}</title>
    <link>${SITE_URL}/</link>
    <description>${escapeXml('Feed blog komunitas rajut, galeri karya, dan katalog UMKM Sukabumi radius 25 km.')}</description>
    <language>id-ID</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItems
  .map(
    (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="false">${escapeXml(item.guid)}</guid>
      <description>${escapeXml(item.description)}</description>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
    </item>`
  )
  .join('\n')}
  </channel>
</rss>
`;

  fs.writeFileSync(path.join(distDir, 'feed.xml'), rssXml, 'utf-8');
  console.log(
    `Generated catalog.json & feed.xml (source=${catalog.source}, merchants=${merchants.length}, products=${products.length}, posts=${posts.length}, gallery=${gallery.length})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
