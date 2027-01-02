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
      className="tvos-app-grid-row tvos-app-dock"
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
