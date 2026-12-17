import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

const mediaCache = new Map<string, string>();

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({ src, className, onError, ...rest }) => {
  const isFirestoreMedia = src.startsWith('/api/media/');
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => {
    if (!isFirestoreMedia) return src;
    return mediaCache.get(src) ?? null;
  });

  useEffect(() => {
    let active = true;
    if (!isFirestoreMedia) {
      setResolvedSrc(src);
      return;
    }

    if (mediaCache.has(src)) {
      setResolvedSrc(mediaCache.get(src)!);
      return;
    }

    setResolvedSrc(null);
    const mediaId = src.replace('/api/media/', '').trim();
    if (!mediaId) return;

    getDoc(doc(db, 'media', mediaId))
      .then((snap) => {
        if (!active) return;
        const dataUrl = snap.data()?.dataUrl;
        if (typeof dataUrl === 'string' && dataUrl.length > 0) {
          mediaCache.set(src, dataUrl);
          setResolvedSrc(dataUrl);
        } else if (onError) {
          onError({} as React.SyntheticEvent<HTMLImageElement, Event>);
        }
      })
      .catch(() => {
        if (active && onError) {
          onError({} as React.SyntheticEvent<HTMLImageElement, Event>);
        }
      });

    return () => {
      active = false;
    };
  }, [src, isFirestoreMedia]);

  if (!resolvedSrc) {
    return <div className={`animate-pulse bg-neutral-200 ${className || ''}`} />;
  }

  return <img src={resolvedSrc} className={className} onError={onError} {...rest} />;
};
