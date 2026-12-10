import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { DURATION, EASE_OUT } from "../constants/motion";
import { Compass } from "lucide-react";
import SEO from "../components/SEO";
import { ROUTES, buildSearchHref } from "../constants/routes";
import AmbientBackground from "../components/AmbientBackground";
import EmptyState from "../components/EmptyState";
import SearchField from "../components/browse/SearchField";

/* Catch-all route. An unmatched <Routes> renders NOTHING, so a stale bookmark
   or a typo'd URL lands on a blank screen with no branding and no way out.
   This gives it the same ambient wash as the rest of the app, an honest 404,
   and the two things a lost visitor actually needs: a way back, and a way to
   search for whatever they were looking for. */
export default function NotFoundPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");

  const goBack = () => {
    // `location.key === "default"` is the only reliable "this is the first
    // entry in this tab" signal; window.history.length survives a refresh and
    // would send the viewer back out of the app.
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  };

  const submit = (event) => {
    event.preventDefault();
    navigate(buildSearchHref(query));
  };

  return (
    <div className="not-found">
      <AmbientBackground fallback />
      <SEO
        title="Page not found"
        description="The page you were looking for doesn't exist or has moved."
        noindex
      />
      <div
        className="not-found__inner"



      >
        <div className="not-found__code" aria-hidden="true">
          404
        </div>
        <EmptyState
          icon={<Compass size={36} strokeWidth={1.5} color="#52525b" />}
          title="This page is off the map"
          description="The link you followed is broken, or we couldn't find what you were looking for. Try a search, or head back home."
          actions={
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate(ROUTES.HOME)}
              >
                Go Home
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={goBack}
              >
                Go Back
              </button>
            </>
          }
        />
        <form className="not-found__search" role="search" onSubmit={submit}>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search movies & TV shows"
          />
          <button type="submit" className="browse-pill glass">
            Search
          </button>
        </form>
      </div>
    </div>
  );
}
