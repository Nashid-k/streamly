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
      style={{
        padding: '14px var(--tvos-safe-horizontal) var(--tvos-safe-vertical)',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(var(--tvos-icon-width), 100%), 1fr))',
        columnGap: 'var(--tvos-icon-gap)',
        rowGap: '56px',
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
