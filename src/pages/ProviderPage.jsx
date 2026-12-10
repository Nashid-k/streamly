import React, { useCallback, useEffect, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { APPS } from "../tvos/data/apps";
import { ProviderApp } from "../tvos/components/ProviderApp";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const VALID_TABS = new Set(["home", "movies", "tv"]);

function ProviderShell() {
  const { providerId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setSystemCallbacks } = useFocusManager();

  const app = useMemo(() => {
    const match = APPS.find(
      (a) =>
        a.tmdbProviderId != null &&
        (a.id === providerId || String(a.tmdbProviderId) === String(providerId)),
    );
    return match || APPS[0];
  }, [providerId]);

  const requestedTab = searchParams.get("tab") || "home";
  const initialTab = VALID_TABS.has(requestedTab) ? requestedTab : "home";

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        if (window.history.length > 1) navigate(-1);
        else navigate(ROUTES.HOME);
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
            initialTab={initialTab}
            onPlayMedia={handlePlayMedia}
            onMoreInfo={handleMoreInfo}
            onOpenSearch={() => navigate(ROUTES.SEARCH)}
            onClose={() => navigate(ROUTES.HOME)}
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
