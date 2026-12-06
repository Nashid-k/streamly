import React, { useCallback, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import SEO from "../components/SEO";
import { APPS } from "../tvos/data/apps";
import { ProviderApp } from "../tvos/components/ProviderApp";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

function ProviderShell() {
  const { providerId } = useParams();
  const navigate = useNavigate();
  const { setSystemCallbacks } = useFocusManager();

  const app = useMemo(() => {
    const match = APPS.find(
      (a) => a.id === providerId || String(a.tmdbProviderId) === String(providerId),
    );
    return match || APPS[0];
  }, [providerId]);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        navigate("/");
        return true;
      },
    });
  }, [navigate, setSystemCallbacks]);

  const handlePlayMedia = useCallback(
    (item) => {
      const { path, state } = buildWatchPath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const handleMoreInfo = useCallback(
    (item) => {
      const { path, state } = buildTitlePath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  return (
    <>
      <SEO title={app.name} />
      <div className="tvos-stage">
        <div className="tvos-app-transition" data-anim="entering">
          <ProviderApp
            app={app}
            onPlayMedia={handlePlayMedia}
            onMoreInfo={handleMoreInfo}
            onOpenSearch={() => navigate("/search")}
            onClose={() => navigate("/")}
          />
        </div>
      </div>
    </>
  );
}

export default function ProviderPage() {
  return (
    <FocusProvider initialScope="app-provider">
      <ProviderShell />
    </FocusProvider>
  );
}
