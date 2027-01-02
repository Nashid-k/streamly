import React from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Bookmark, Clock, Play, Search, Settings } from "lucide-react";
import { ROUTES } from "../constants/routes";
import { SPRING_SNAPPY } from "../design-system/motion";
import { IconButton, Kbd } from "../ui";

const NAV_LINKS = [
  { label: "Home", to: ROUTES.HOME, match: (p) => p === "/" },
  { label: "Discover", to: ROUTES.DISCOVER, match: (p) => p.startsWith("/discover") },
  { label: "Movies", to: ROUTES.MOVIES, match: (p) => p.startsWith("/movies") },
  { label: "Series", to: ROUTES.SERIES, match: (p) => p.startsWith("/series") || p.startsWith("/shows") },
  { label: "Providers", to: ROUTES.PROVIDERS, match: (p) => p.startsWith("/providers") || p.startsWith("/provider") },
];

export function TopNav({ scrolled = false, onOpenPalette }) {
  const { pathname } = useLocation();

  return (
    <header className="st-nav" data-scrolled={scrolled ? "true" : "false"}>
      <div className="st-nav-inner">
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Link to={ROUTES.HOME} className="st-brand" aria-label="Streamly Home">
            <span className="st-brand-mark" aria-hidden="true">
              <Play size={12} fill="currentColor" strokeWidth={0} />
            </span>
            <span>Streamly</span>
          </Link>

          <nav className="st-nav-links" aria-label="Primary">
            {NAV_LINKS.map((link) => {
              const active = link.match(pathname);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className="st-nav-link"
                  data-active={active ? "true" : "false"}
                >
                  {link.label}
                  {active && (
                    <motion.span
                      layoutId="st-nav-active-underline"
                      className="st-nav-underline"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="st-nav-actions">
          <button
            type="button"
            className="st-search-trigger"
            onClick={onOpenPalette}
            aria-label="Search titles, providers, and routes"
          >
            <Search size={14} aria-hidden="true" />
            <span className="st-search-trigger-label">Search Streamly...</span>
            <Kbd>⌘K</Kbd>
          </button>

          <Link to={ROUTES.WATCHLIST} aria-label="Watchlist">
            <IconButton label="Watchlist">
              <Bookmark size={17} />
            </IconButton>
          </Link>

          <Link to={ROUTES.HISTORY} aria-label="History">
            <IconButton label="History">
              <Clock size={17} />
            </IconButton>
          </Link>

          <Link to={ROUTES.SETTINGS} aria-label="Settings">
            <IconButton label="Settings">
              <Settings size={17} />
            </IconButton>
          </Link>
        </div>
      </div>
    </header>
  );
}
