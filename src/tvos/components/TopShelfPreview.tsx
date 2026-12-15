import React from 'react';
import { tmdbBackdropSrcSet } from '../../utils/artwork';
import type { TopShelfHeroItem } from '../types/tvos';

interface TopShelfPreviewProps {
  item: TopShelfHeroItem;
  expanded: boolean;
}

export const TopShelfPreview: React.FC<TopShelfPreviewProps> = ({ item, expanded }) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  return (
    <div
      className="tvos-top-shelf-preview"
      style={{
        position: 'absolute',
        inset: 0,
        background: item.gradient,
        transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
        transform: expanded ? 'scale(1.03)' : 'scale(1)',
        overflow: 'hidden',
      }}
    >
      {item.backdropUrl && !imgFailed && (
        <img
          src={item.backdropUrl}
          srcSet={tmdbBackdropSrcSet(item.backdropUrl)}
          sizes="100vw"
          alt={item.title}
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 22%',
            opacity: 0.92,
            transition: 'opacity 350ms ease',
          }}
        />
      )}

      {/* Left & bottom cinematic readability scrim */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(90deg, rgba(8,10,14,0.92) 0%, rgba(8,10,14,0.62) 42%, rgba(8,10,14,0.12) 100%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: expanded
            ? 'linear-gradient(180deg, rgba(8,10,14,0.12) 0%, rgba(8,10,14,0.18) 55%, rgba(8,10,14,0.88) 100%)'
            : 'linear-gradient(180deg, rgba(8,10,14,0.1) 0%, rgba(8,10,14,0.24) 55%, rgba(11,13,19,0.98) 96%)',
        }}
      />
    </div>
  );
};
