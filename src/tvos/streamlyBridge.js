import { buildPersonHref, buildTitleHref, buildWatchHref } from "../constants/routes";

function extractTmdbId(value) {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  const raw = String(value || "").replace(/^tmdb-(?:tv|movie)-/, "");
  const parsed = parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export function normalizeTitleItem(item) {
  if (!item) return null;
  const rawId = String(item.id || "");
  const isTv =
    item.mediaType === "tv" ||
    item.type === "tv" ||
    Boolean(item.isSeries) ||
    rawId.startsWith("tmdb-tv-");
  const mediaType = isTv ? "tv" : "movie";
  const tmdbId = extractTmdbId(item.tmdbId) || extractTmdbId(item.id);
  const canonicalId = tmdbId ? `tmdb-${mediaType}-${tmdbId}` : rawId;
  return {
    ...item,
    id: canonicalId || rawId,
    tmdbId,
    mediaType,
    subtitle: item.subtitle || item.overview || item.description || "",
  };
}

export function toStreamlyMovie(item) {
  if (!item) return null;
  const normalized = normalizeTitleItem(item);
  const mediaType = normalized.mediaType;
  const id = normalized.id;
  return {
    id,
    title: normalized.title || "Untitled",
    description: normalized.subtitle || "",
    overview: normalized.subtitle || "",
    backdropUrl: normalized.backdropUrl || "",
    posterUrl: normalized.posterUrl || "",
    type: mediaType,
    isSeries: mediaType === "tv",
  };
}

export function toTopShelfItem(m) {
  if (!m) return null;
  const isTv =
    Boolean(m.isSeries) ||
    String(m.id || "").startsWith("tmdb-tv-") ||
    m.type === "tv" ||
    m.mediaType === "tv";
  const numericId = parseInt(String(m.id || "").replace(/^tmdb-(?:tv|movie)-/, ""), 10) || undefined;
  return {
    id: String(m.id),
    tmdbId: numericId,
    mediaType: isTv ? "tv" : "movie",
    title: m.title || "Untitled",
    subtitle: m.description || m.overview || "",
    badge: "Streamly",
    category: isTv ? "Series" : "Movie",
    rating: m.imdbRating ? `★ ${Number(m.imdbRating).toFixed(1)}  •  4K HDR` : "4K HDR",
    gradient: "linear-gradient(120deg, #101826 0%, #1d2f45 50%, #111924 100%)",
    accentColor: "#0a84ff",
    backdropUrl: m.backdropUrl,
    posterUrl: m.posterUrl,
  };
}

export function buildWatchPath(item, options) {
  const normalized = normalizeTitleItem(item) || item;
  const movie = normalized?.tmdbId || normalized?.mediaType ? toStreamlyMovie(normalized) : normalized;
  return {
    path: buildWatchHref(movie, options),
    state: { item: normalized, movie, autoPlay: true },
  };
}

export function buildTitlePath(item) {
  const normalized = normalizeTitleItem(item) || item;
  const movie = normalized?.tmdbId || normalized?.mediaType ? toStreamlyMovie(normalized) : normalized;
  return {
    path: buildTitleHref(movie),
    state: { item: normalized, movie },
  };
}

export function buildPersonPath(person) {
  return buildPersonHref(person);
}
