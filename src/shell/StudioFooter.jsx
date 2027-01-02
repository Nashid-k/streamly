import React from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "../constants/routes";
import { BrandMark } from "../ui";

export function StudioFooter() {
  return (
    <footer className="st-footer">
      <div className="st-container st-footer-grid">
        <div>
          <Link to={ROUTES.HOME} className="st-brand" style={{ fontSize: 15 }}>
            <BrandMark size={22} />
            <span>Streamly</span>
          </Link>
          <p style={{ margin: "10px 0 0", maxWidth: 320, lineHeight: 1.5 }}>
            Editorial cinema discovery across every streaming catalog.
          </p>
        </div>

        <nav className="st-footer-links" aria-label="Footer">
          <Link to={ROUTES.DISCOVER} className="st-footer-link">Discover</Link>
          <Link to={ROUTES.MOVIES} className="st-footer-link">Movies</Link>
          <Link to={ROUTES.SERIES} className="st-footer-link">Series</Link>
          <Link to={ROUTES.PROVIDERS} className="st-footer-link">Providers</Link>
          <Link to={ROUTES.WATCHLIST} className="st-footer-link">Watchlist</Link>
          <Link to={ROUTES.HISTORY} className="st-footer-link">History</Link>
          <Link to={ROUTES.SETTINGS} className="st-footer-link">Settings</Link>
        </nav>
      </div>
    </footer>
  );
}
