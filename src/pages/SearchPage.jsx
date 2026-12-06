import React, { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { APPS } from "../tvos/data/apps";
import { SearchInterface } from "../tvos/components/SearchInterface";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

function SearchShell() {
  const navigate = useNavigate();
  const { setSystemCallbacks } = useFocusManager();

  const goBack = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  }, [navigate]);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        goBack();
        return true;
      },
    });
  }, [goBack, setSystemCallbacks]);

  const handleOpenApp = useCallback(
    (appId) => {
      if (appId === "settings") {
        navigate("/settings");
        return;
      }
      const app = APPS.find((a) => a.id === appId);
      if (app?.tmdbProviderId) {
        navigate(`/provider/${app.tmdbProviderId}`);
        return;
      }
      navigate("/discover");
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

  const handlePlayMedia = useCallback(
    (item) => {
      const { path, state } = buildWatchPath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  return (
    <div className="tvos-stage">
      <div className="tvos-modal-transition" data-anim="entering">
        <SearchInterface
          onOpenApp={handleOpenApp}
          onMoreInfo={handleMoreInfo}
          onPlayMedia={handlePlayMedia}
          onClose={goBack}
        />
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <FocusProvider initialScope="search">
      <SEO title="Search" />
      <SearchShell />
    </FocusProvider>
  );
}
