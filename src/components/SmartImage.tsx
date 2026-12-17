import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

const mediaCache = new Map<string, string>();

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({ src, ...rest }) => {
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (src.startsWith('/api/media/') && mediaCache.has(src)) {
      return mediaCache.get(src)!;
    }
    return src;
  });

  useEffect(() => {
    let active = true;
    if (!src.startsWith('/api/media/')) {
      setResolvedSrc(src);
      return;
    }

    if (mediaCache.has(src)) {
      setResolvedSrc(mediaCache.get(src)!);
      return;
    }

    const mediaId = src.replace('/api/media/', '').trim();
    if (!mediaId) return;

    getDoc(doc(db, 'media', mediaId))
      .then((snap) => {
        if (!active) return;
        const dataUrl = snap.data()?.dataUrl;
        if (typeof dataUrl === 'string' && dataUrl.length > 0) {
          mediaCache.set(src, dataUrl);
          setResolvedSrc(dataUrl);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [src]);

  return <img src={resolvedSrc} {...rest} />;
};
