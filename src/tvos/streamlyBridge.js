import slugify from "slugify";

export function toStreamlyMovie(item) {
  if (!item) return null;
  const mediaType = item.mediaType === "tv" ? "tv" : "movie";
  const id = item.tmdbId ? `tmdb-${mediaType}-${item.tmdbId}` : String(item.id || "");
  return {
    id,
    title: item.title || "Untitled",
    description: item.subtitle || "",
    overview: item.subtitle || "",
    backdropUrl: item.backdropUrl || "",
    posterUrl: item.posterUrl || "",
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
  const numericId = Number(String(m.id || "").replace(/^tmdb-(?:tv|movie)-/, "")) || undefined;
  return {
    id: String(m.id),
    tmdbId: numericId,
    mediaType: isTv ? "tv" : "movie",
    title: m.title || "Untitled",
    subtitle: m.description || m.overview || "",
    badge: "Up Next",
    category: isTv ? "Series" : "Movie",
    rating: m.imdbRating ? `★ ${Number(m.imdbRating).toFixed(1)}  •  4K HDR` : "4K HDR",
    gradient: "linear-gradient(120deg, #101826 0%, #1d2f45 50%, #111924 100%)",
    accentColor: "#0a84ff",
    backdropUrl: m.backdropUrl,
    posterUrl: m.posterUrl,
  };
}

export function buildWatchPath(item) {
  const movie = item?.tmdbId || item?.mediaType ? toStreamlyMovie(item) : item;
  const slug = slugify(movie?.title || "title", { lower: true, strict: true }) || "title";
  return {
    path: `/watch/${movie.id}/${slug}`,
    state: { item, movie, autoPlay: true },
  };
}

export function buildTitlePath(item) {
  const movie = item?.tmdbId || item?.mediaType ? toStreamlyMovie(item) : item;
  const slug = slugify(movie?.title || "title", { lower: true, strict: true }) || "title";
  return {
    path: `/watch/${movie.id}/${slug}`,
    state: { item, movie },
  };
}
