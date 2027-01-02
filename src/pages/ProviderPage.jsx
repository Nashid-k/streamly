import React, { useCallback, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import NotFoundPage from "./NotFoundPage";
import { APPS } from "../tvos/data/apps";
import { ProvidersIndexView } from "../features/providers/ProvidersIndexView";
import { ProviderCatalogView } from "../features/providers/ProviderCatalogView";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const VALID_TABS = new Set(["home", "movies", "tv"]);

export default function ProviderPage() {
  const { providerId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const app = useMemo(() => {
    if (!providerId) return null;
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

  const handlePlayTitle = useCallback(
    (item) => {
      const { path, state } = buildWatchPath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const handleSelectTitle = useCallback(
    (item) => {
      const { path, state } = buildTitlePath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  if (!providerId) {
    return (
      <>
        <SEO title="Providers" />
        <ProvidersIndexView />
      </>
    );
  }

  if (!app) return <NotFoundPage />;

  return (
    <>
      <SEO title={app.name} />
      <ProviderCatalogView
        app={app}
        initialTab={initialTab}
        onTabChange={handleTabChange}
        onSelectTitle={handleSelectTitle}
        onPlayTitle={handlePlayTitle}
      />
    </>
  );
}
