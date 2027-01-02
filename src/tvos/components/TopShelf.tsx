import React, { useEffect, useState } from 'react';
import type { AppDefinition, TopShelfHeroItem } from '../types/tvos';
import { useFocusable } from '../focus/FocusManager';
import { SystemSymbol } from './SystemSymbol';
import { TopShelfPreview } from './TopShelfPreview';

const HERO_ROTATE_MS = 9000;

interface TopShelfProps {
  activeApp: AppDefinition;
  items: TopShelfHeroItem[];
  carouselIndex: number;
  isTopShelfFocused: boolean;
  isGridScrolledDown: boolean;
  dockReturnFocusId: string;
  onSelectCarouselIndex: (idx: number) => void;
  onPlayItem: (item: TopShelfHeroItem) => void;
  onMoreInfo: (item: TopShelfHeroItem) => void;
}

export const TopShelf: React.FC<TopShelfProps> = ({
  activeApp,
  items,
  carouselIndex,
  isTopShelfFocused,
  isGridScrolledDown,
  dockReturnFocusId,
  onSelectCarouselIndex,
  onPlayItem,
  onMoreInfo,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const safeIdx = items.length > 0 ? Math.min(carouselIndex, items.length - 1) : 0;
  const currentItem: TopShelfHeroItem = items[safeIdx] ?? {
    id: `fallback-${activeApp.id}`,
    title: activeApp.name,
    subtitle: `Browse trending movies and series on ${activeApp.name}.`,
    badge: activeApp.name,
    category: 'Streaming',
    gradient: activeApp.brandGradient ?? 'linear-gradient(120deg, #101826, #1f334d)',
    accentColor: activeApp.brandColor ?? '#0a84ff',
  };

  const rotationPaused = isTopShelfFocused || isGridScrolledDown || isHovered;

  // Rotate through live titles from the selected provider. Pause while focused,
  // hovered, or scrolled past so interaction remains predictable.
  useEffect(() => {
    if (items.length < 2 || rotationPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      onSelectCarouselIndex((safeIdx + 1) % items.length);
    }, HERO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [activeApp.id, items.length, safeIdx, rotationPaused, onSelectCarouselIndex]);

  const metaChips = currentItem.rating
    ? currentItem.rating
        .split('•')
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

  return (
    <section
      aria-label={`${activeApp.name} Top Shelf`}
      className="hm-hero"
      style={{ ['--hm-accent' as string]: currentItem.accentColor || activeApp.brandColor || '#0a84ff' }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <TopShelfPreview key={currentItem.id} item={currentItem} expanded={isTopShelfFocused} />

      <div key={`copy-${currentItem.id}`} className="hm-hero__inner">
        <div className="hm-hero__meta">
          {currentItem.badge && (
            <span className="hm-hero__badge">
              <span className="hm-hero__badge-dot" aria-hidden="true" />
              <span>{currentItem.badge}</span>
              {currentItem.category && (
                <>
                  <span style={{ opacity: 0.45 }}>•</span>
                  <span style={{ opacity: 0.82 }}>{currentItem.category}</span>
                </>
              )}
            </span>
          )}
          {metaChips.map((chip, idx) => (
            <span key={`${chip}-${idx}`} className="hm-hero__chip">
              {chip}
            </span>
          ))}
        </div>

        <h1 className="hm-hero__title">{currentItem.title}</h1>

        {currentItem.subtitle && (
          <p className="hm-hero__overview">{currentItem.subtitle}</p>
        )}

        <div className="hm-hero__controls">
          <div className="hm-hero__actions">
            <TopShelfActionButton
              id="topshelf-play"
              label="Play"
              icon="play"
              variant="primary"
              nextDown={dockReturnFocusId}
              nextRight="topshelf-info"
              onActivate={() => onPlayItem(currentItem)}
            />
            <TopShelfActionButton
              id="topshelf-info"
              label="More Info"
              icon="info"
              variant="secondary"
              nextDown={dockReturnFocusId}
              nextLeft="topshelf-play"
              nextRight={items.length > 1 ? 'topshelf-prev' : undefined}
              onActivate={() => onMoreInfo(currentItem)}
            />
          </div>

          {items.length > 1 && (
            <div className="hm-hero__pager topshelf-carousel-controls">
              <div className="hm-hero__dots" role="tablist" aria-label="Featured titles">
                {items.map((item, idx) => {
                  const active = idx === safeIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Show featured title ${idx + 1}: ${item.title}`}
                      className="hm-hero__dot"
                      data-active={active ? 'true' : 'false'}
                      data-paused={rotationPaused ? 'true' : 'false'}
                      onClick={() => onSelectCarouselIndex(idx)}
                    >
                      {active && (
                        <span
                          key={`fill-${currentItem.id}-${safeIdx}`}
                          className="hm-hero__dot-fill"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <TopShelfArrowButton
                id="topshelf-prev"
                icon="chevronLeft"
                label="Previous Featured Item"
                nextDown={dockReturnFocusId}
                nextLeft="topshelf-info"
                nextRight="topshelf-next"
                onActivate={() =>
                  onSelectCarouselIndex((safeIdx - 1 + items.length) % items.length)
                }
              />
              <TopShelfArrowButton
                id="topshelf-next"
                icon="chevronRight"
                label="Next Featured Item"
                nextDown={dockReturnFocusId}
                nextLeft="topshelf-prev"
                onActivate={() => onSelectCarouselIndex((safeIdx + 1) % items.length)}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

const TopShelfActionButton: React.FC<{
  id: string;
  label: string;
  icon: 'play' | 'info';
  variant: 'primary' | 'secondary';
  nextDown: string;
  nextLeft?: string;
  nextRight?: string;
  onActivate: () => void;
}> = ({ id, label, icon, variant, nextDown, nextLeft, nextRight, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'home',
    group: 'top-shelf',
    nextDown,
    nextLeft,
    nextRight,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className={`tv-focusable hm-hero-btn hm-hero-btn--${variant}`}
    >
      <SystemSymbol name={icon} size={18} />
      <span>{label}</span>
    </button>
  );
};

const TopShelfArrowButton: React.FC<{
  id: string;
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  nextDown: string;
  nextLeft?: string;
  nextRight?: string;
  onActivate: () => void;
}> = ({ id, icon, label, nextDown, nextLeft, nextRight, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'home',
    group: 'top-shelf',
    nextDown,
    nextLeft,
    nextRight,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      aria-label={label}
      className="tv-focusable hm-hero__arrow topshelf-arrow-button"
    >
      <SystemSymbol name={icon} size={18} />
    </button>
  );
};
