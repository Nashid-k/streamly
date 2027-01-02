import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Compass, Search } from "lucide-react";
import SEO from "../components/SEO";
import { ROUTES, buildSearchHref } from "../constants/routes";
import { Button } from "../ui";

export default function NotFoundPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");

  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  };

  const submit = (event) => {
    event.preventDefault();
    navigate(buildSearchHref(query));
  };

  return (
    <div className="st-page-container" style={{ minHeight: "75vh", display: "grid", placeItems: "center" }}>
      <SEO
        title="Page not found"
        description="The page you were looking for doesn't exist or has moved."
        noindex
      />
      <div className="st-empty-state" style={{ margin: "0 auto", maxWidth: 560, width: "100%" }}>
        <span className="st-eyebrow" style={{ fontSize: 13 }}>Error 404</span>
        <Compass size={34} style={{ color: "var(--st-accent)" }} strokeWidth={1.5} aria-hidden="true" />
        <h1 className="st-page-title" style={{ fontSize: 30, textAlign: "center" }}>
          This page is off the map
        </h1>
        <p style={{ maxWidth: "42ch", textAlign: "center" }}>
          The link you followed is broken, or we couldn&apos;t find what you were looking for. Try a search, or head back home.
        </p>

        <form
          onSubmit={submit}
          className="st-search-form"
          style={{ width: "100%", height: 46, marginTop: 8, marginBottom: 8 }}
          role="search"
        >
          <Search size={16} style={{ color: "var(--st-ink-muted)" }} aria-hidden="true" />
          <input
            type="search"
            className="st-search-input"
            style={{ fontSize: 14 }}
            placeholder="Search movies, shows, or people..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search titles"
          />
        </form>

        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
          <Button variant="primary" onClick={() => navigate(ROUTES.HOME)}>
            Go Home
          </Button>
          <Button variant="ghost" onClick={goBack}>
            <ArrowLeft size={15} />
            Go Back
          </Button>
        </div>
      </div>
    </div>
  );
}
