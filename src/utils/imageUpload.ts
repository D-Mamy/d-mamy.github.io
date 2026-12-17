export async function compressAndUploadImage(
  file: File,
  _folder: 'gallery' | 'logos' | 'posts' | 'products',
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

  // Return compressed Data URL directly so images work on GitHub Pages, Capacitor APK, and local dev
  return dataUrl;
}
