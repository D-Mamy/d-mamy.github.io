import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

export async function compressAndUploadImage(
  file: File,
  folder: 'gallery' | 'logos' | 'posts' | 'products',
  maxDimension = 1000
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const ratio = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * ratio));
        const height = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let output = canvas.toDataURL('image/jpeg', 0.82);
        for (const q of [0.68, 0.54, 0.42, 0.3]) {
          if (output.length <= 450000) break;
          output = canvas.toDataURL('image/jpeg', q);
        }
        resolve(output);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  // Save image in Firestore /media/{id} and return short /api/media/{id} (<500 chars to satisfy firestore.rules)
  const currentUser = auth.currentUser;
  if (currentUser && currentUser.emailVerified && dataUrl.length <= 680000) {
    const mediaId = `med_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await setDoc(doc(db, 'media', mediaId), {
      id: mediaId,
      ownerId: currentUser.uid,
      folder,
      dataUrl,
      createdAt: serverTimestamp(),
    });
    return `/api/media/${mediaId}`;
  }

  throw new Error('Silakan login terlebih dahulu atau gunakan gambar berukuran lebih kecil.');
}
