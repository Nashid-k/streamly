import React from 'react';
import type { AppDefinition, AppId } from '../types/tvos';
import { AppIcon } from './AppIcon';

interface AppGridProps {
  apps: AppDefinition[];
  onFocusGridApp: () => void;
  onOpenApp: (id: AppId, focusId?: string) => void;
}

export const AppGrid: React.FC<AppGridProps> = ({
  apps,
  onFocusGridApp,
  onOpenApp,
}) => {
  return (
    <div
      aria-label="Applications"
      className="tvos-app-grid-row tvos-app-grid"
      style={{
        padding: '14px var(--tvos-safe-horizontal) var(--tvos-safe-vertical)',
        columnGap: 'var(--tvos-icon-gap)',
        rowGap: 'clamp(24px, 4vw, 56px)',
      }}
    >
      {apps.map((app) => (
        <AppIcon
          key={app.id}
          app={app}
          focusId={`grid-${app.id}`}
          scope="home"
          onFocus={onFocusGridApp}
          onActivate={() => onOpenApp(app.id, `grid-${app.id}`)}
        />
      ))}
    </div>
  );
};
