import React, { createContext, useContext, useState } from 'react';
import { artworkKey, recordImage } from './catalog.js';

export const ArtworkContext = createContext({});

function artworkAtSize(source, size) {
  return /^https:\/\/[^/]+\.mzstatic\.com\//i.test(source)
    ? source.replace(/\/100x100bb\./, `/${size}x${size}bb.`)
    : source;
}

export default function Artwork({ record, className = '', size = 600, loading, fallback }) {
  const catalog = useContext(ArtworkContext);
  const [failed, setFailed] = useState([]);
  const originals = [catalog[artworkKey(record)], recordImage(record)].filter(Boolean);
  const src = originals.flatMap((original) => [artworkAtSize(original, size), original]).find((url) => !failed.includes(url));

  if (src) {
    return <img key={src} src={src} className={className} alt="" draggable="false" decoding="async"
      loading={loading} onError={() => setFailed((current) => current.includes(src) ? current : [...current, src])} />;
  }

  return fallback ?? <span className={`artwork-placeholder ${className}`} aria-hidden="true" style={{ backgroundColor: record.color }}>♪</span>;
}
