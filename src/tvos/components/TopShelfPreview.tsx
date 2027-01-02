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
      className="tvos-top-shelf-preview hm-hero__backdrop"
      data-expanded={expanded ? 'true' : 'false'}
      style={{
        background: item.gradient,
        ['--hm-accent' as string]: item.accentColor || '#0a84ff',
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
          className="hm-hero__img"
        />
      )}

      <div className="hm-hero__glow" aria-hidden="true" />
      <div className="hm-hero__scrim-left" aria-hidden="true" />
      <div className="hm-hero__scrim-bottom" aria-hidden="true" />
    </div>
  );
};
