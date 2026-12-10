/* Single source of truth for navigation — feeds the 2.0 bottom pill at every
   width. Keep the four ids, destinations and match functions frozen. */

import { Home, Clapperboard, Tv, Bookmark } from "lucide-react";
import { ROUTES } from "./routes";

// Kind of the title behind a details/watch page (`/title/<id>` or `/watch/<id>`)
// so the nav pill can light up correctly: `tv-*` / `tmdb-tv-*` ids are series.
const navWatchKind = (path) => {
  const m = path.match(/^\/(?:title|watch)\/([^/]+)/);
  if (!m) return null;
  const id = m[1];
  return id.startsWith("tmdb-tv-") || id.startsWith("tv-") || id.includes("-tv-")
    ? "series"
    : "movie";
};

export const NAV_ITEMS = [
  { id: "home", label: "Home", to: ROUTES.HOME, icon: Home, home: true, match: (p) => p === ROUTES.HOME },
  { id: "movies", label: "Movies", to: ROUTES.MOVIES, icon: Clapperboard, match: (p) => p.startsWith(ROUTES.MOVIES) || navWatchKind(p) === "movie" },
  { id: "shows", label: "Shows", to: ROUTES.SERIES, icon: Tv, match: (p) => p.startsWith(ROUTES.SERIES) || navWatchKind(p) === "series" },
  { id: "myList", label: "My List", to: ROUTES.WATCHLIST, icon: Bookmark, match: (p) => p === ROUTES.WATCHLIST },
];