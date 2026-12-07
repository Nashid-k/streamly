import React from 'react';
import type { AppDefinition, AppId } from '../types/tvos';
import { AppIcon } from './AppIcon';

interface AppDockProps {
  apps: AppDefinition[];
  receded: boolean;
  onFocusApp: (app: AppDefinition) => void;
  onOpenApp: (id: AppId, focusId?: string) => void;
}

export const AppDock: React.FC<AppDockProps> = ({
  apps,
  receded,
  onFocusApp,
  onOpenApp,
}) => {
  return (
    <div
      aria-label="Apple TV Dock"
      style={{
        padding: '18px var(--tvos-safe-horizontal) 42px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(var(--tvos-icon-width), 100%), 1fr))',
        gap: 'var(--tvos-icon-gap)',
        transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease',
        transform: receded ? 'translateY(34px)' : 'translateY(0)',
      }}
    >
      {apps.map((app) => (
        <AppIcon
          key={app.id}
          app={app}
          focusId={`dock-${app.id}`}
          scope="home"
          receded={receded}
          nextUp={app.topShelfType === 'carousel' ? 'topshelf-play' : undefined}
          onFocus={() => onFocusApp(app)}
          onActivate={() => onOpenApp(app.id, `dock-${app.id}`)}
        />
      ))}
    </div>
  );
};
