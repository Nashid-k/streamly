import React, { useEffect } from 'react';
import type { AppDefinition, TopShelfHeroItem } from '../types/tvos';
import { useFocusable } from '../focus/FocusManager';
import { SystemSymbol } from './SystemSymbol';
import { TopShelfPreview } from './TopShelfPreview';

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

  const targetHeight = isGridScrolledDown ? '0px' : 'clamp(400px, 60vh, 660px)';

  // Rotate through live titles from the selected provider. Pause while focused
  // or collapsed so remote interaction remains predictable.
  useEffect(() => {
    if (items.length < 2 || isTopShelfFocused || isGridScrolledDown) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      onSelectCarouselIndex((safeIdx + 1) % items.length);
    }, 7500);
    return () => window.clearInterval(timer);
  }, [activeApp.id, items.length, safeIdx, isTopShelfFocused, isGridScrolledDown, onSelectCarouselIndex]);


  return (
    <section
      aria-label={`${activeApp.name} Top Shelf`}
      style={{
        position: 'relative',
        width: '100%',
        height: targetHeight,
        opacity: isGridScrolledDown ? 0 : 1,
        transition:
          'height 560ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease',
        overflow: 'hidden',
        flexShrink: 0,
        pointerEvents: isGridScrolledDown ? 'none' : 'auto',
      }}
    >
      <TopShelfPreview key={currentItem.id} item={currentItem} expanded={isTopShelfFocused} />

      <div
        style={{
          position: 'relative',
          zIndex: 4,
          height: '100%',
          padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal) clamp(24px, 3.8vh, 46px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        {currentItem.badge && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '18px',
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'rgba(255, 255, 255, 0.88)',
              marginBottom: '12px',
            }}
          >
            <span>{currentItem.badge}</span>
            <span style={{ opacity: 0.45 }}>•</span>
            <span style={{ opacity: 0.82 }}>{currentItem.category}</span>
          </div>
        )}

        <h1
          style={{
            fontFamily: 'var(--tvos-font-display)',
            fontSize: isTopShelfFocused ? 'clamp(30px, 4.4vw, 78px)' : 'clamp(28px, 3.8vw, 68px)',
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.025em',
            color: '#ffffff',
            textShadow: '0 6px 28px rgba(0, 0, 0, 0.55)',
            maxWidth: '960px',
            marginBottom: '14px',
            transition: 'font-size 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {currentItem.title}
        </h1>

        <p
          style={{
            fontFamily: 'var(--tvos-font-text)',
            fontSize: 'calc(22px * var(--tvos-text-scale, 1))',
            lineHeight: 1.4,
            color: 'rgba(255, 255, 255, 0.86)',
            maxWidth: '780px',
            marginBottom: '14px',
            textShadow: '0 2px 14px rgba(0, 0, 0, 0.6)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {currentItem.subtitle}
        </p>

        {currentItem.rating && (
          <div
            style={{
              fontSize: '18px',
              fontWeight: 500,
              color: 'rgba(255, 255, 255, 0.72)',
              marginBottom: '26px',
            }}
          >
            {currentItem.rating}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <TopShelfActionButton
            id="topshelf-play"
            label="Play"
            icon="play"
            nextDown={dockReturnFocusId}
            nextRight="topshelf-info"
            onActivate={() => onPlayItem(currentItem)}
          />
          <TopShelfActionButton
            id="topshelf-info"
            label="More Info"
            icon="info"
            nextDown={dockReturnFocusId}
            nextLeft="topshelf-play"
            nextRight={items.length > 1 ? 'topshelf-next' : undefined}
            onActivate={() => onMoreInfo(currentItem)}
          />

          {items.length > 1 && (
            <div className="topshelf-carousel-controls" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginLeft: '16px' }}>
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
              <span
                style={{
                  marginLeft: '8px',
                  fontSize: '16px',
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.72)',
                }}
              >
                {safeIdx + 1} / {items.length}
              </span>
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
  nextDown: string;
  nextLeft?: string;
  nextRight?: string;
  onActivate: () => void;
}> = ({ id, label, icon, nextDown, nextLeft, nextRight, onActivate }) => {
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
      className="tv-focusable liquid-glass-pill"
      style={{
        height: 'var(--tvos-btn-h)',
        padding: '0 var(--tvos-space-4)',
        fontSize: 'var(--tvos-text-lg)',
        fontWeight: 600,
        letterSpacing: '-0.01em',
      }}
    >
      <SystemSymbol name={icon} size={30} />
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
      className="tv-focusable liquid-glass-pill topshelf-arrow-button"
      style={{
        width: '66px',
        minWidth: '66px',
        height: '66px',
        padding: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
        border: '1px solid rgba(255,255,255,0.3)',
        borderRadius: '50%',
        color: '#fff',
        background: 'rgba(18,22,32,0.58)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.22)',
        backdropFilter: 'blur(18px) saturate(1.45)',
        WebkitBackdropFilter: 'blur(18px) saturate(1.45)',
      }}
    >
      <SystemSymbol name={icon} size={20} />
    </button>
  );
};
