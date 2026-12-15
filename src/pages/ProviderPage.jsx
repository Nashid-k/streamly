import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import NotFoundPage from "./NotFoundPage";
import { ROUTES } from "../constants/routes";
import { APPS } from "../tvos/data/apps";
import { ProviderApp } from "../tvos/components/ProviderApp";
import { FocusProvider, useFocusActions } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const VALID_TABS = new Set(["home", "movies", "tv"]);

function ProviderShell() {
  const { providerId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [animateEntrance] = useState(() => location.key !== "default");
  const navigate = useNavigate();
  const { setSystemCallbacks } = useFocusActions();

  // `/providers` with no slug is the provider hub (Apple TV+ leads it); an
  // explicit slug must resolve to a real provider, or the URL is a lie and the
  // visitor gets a truthful 404 instead of some other provider's catalogue.
  const app = useMemo(() => {
    if (!providerId) return APPS[0];
    return (
      APPS.find(
        (a) =>
          a.tmdbProviderId != null &&
          (a.id === providerId || String(a.tmdbProviderId) === String(providerId)),
      ) || null
    );
  }, [providerId]);

  const requestedTab = searchParams.get("tab") || "home";
  const initialTab = VALID_TABS.has(requestedTab) ? requestedTab : "home";

  const handleTabChange = useCallback(
    (tab) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (tab === "home") next.delete("tab");
          else next.set("tab", tab);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (!app) return undefined;
    setSystemCallbacks({
      onBack: () => {
        if (location.key !== "default") navigate(-1);
        else navigate(ROUTES.HOME);
        return true;
      },
    });
  }, [app, location.key, navigate, setSystemCallbacks]);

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

  if (!app) return <NotFoundPage />;

  return (
    <>
      <SEO title={app.name} />
      <div className="tvos-stage">
        <div className="tvos-app-transition" data-anim={animateEntrance ? "entering" : undefined}>
          <ProviderApp
            app={app}
            initialTab={initialTab}
            catalogMode="provider"
            onTabChange={handleTabChange}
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
