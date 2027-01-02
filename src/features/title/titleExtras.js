import tmdb from "../../api/tmdbClient";
import { logWarn } from "../../utils/debugLogger";

const IMG_BACKDROP_LG = "https://image.tmdb.org/t/p/w1280";
const IMG_BACKDROP_ORIG = "https://image.tmdb.org/t/p/original";
const IMG_LOGO = "https://image.tmdb.org/t/p/w300";

const MAX_CACHE = 80;
const extrasCache = new Map();

function rankVideo(video) {
  const type = String(video?.type || "");
  if (type === "Trailer" && video?.official) return 0;
  if (type === "Trailer") return 1;
  if (type === "Teaser" && video?.official) return 2;
  if (type === "Teaser") return 3;
  if (type === "Featurette") return 4;
  if (type === "Behind the Scenes") return 5;
  if (type === "Clip") return 6;
  return 7;
}

function cacheSet(key, val) {
  if (extrasCache.has(key)) extrasCache.delete(key);
  else if (extrasCache.size >= MAX_CACHE) {
    const oldest = extrasCache.keys().next().value;
    if (oldest !== undefined) extrasCache.delete(oldest);
  }
  extrasCache.set(key, val);
}

/**
 * Fetches supplementary editorial metadata for the Title Details page
 * (multiple videos, backdrop stills, budget/revenue, networks, original title).
 * Always fails gracefully so the main detail view never breaks.
 */
export async function fetchTitleExtras(tmdbId, mediaType = "movie") {
  const id = Number(tmdbId);
  if (!id) return null;
  const kind = mediaType === "tv" ? "tv" : "movie";
  const key = `${kind}:${id}`;
  if (extrasCache.has(key)) return extrasCache.get(key);

  try {
    const raw = await tmdb(`/${kind}/${id}`, {
      append_to_response: "videos,images",
      include_image_language: "en,null",
    });

    const videos = (raw?.videos?.results || [])
      .filter((v) => v?.key && (!v.site || v.site === "YouTube"))
      .sort((a, b) => rankVideo(a) - rankVideo(b))
      .slice(0, 12)
      .map((v) => ({
        id: v.id || v.key,
        key: v.key,
        name: v.name || "Video",
        type: v.type || "Clip",
        official: Boolean(v.official),
        publishedAt: v.published_at || "",
        thumbUrl: `https://img.youtube.com/vi/${v.key}/hqdefault.jpg`,
      }));

    const seenBackdrops = new Set();
    const backdrops = (raw?.images?.backdrops || [])
      .filter((img) => {
        if (!img?.file_path || seenBackdrops.has(img.file_path)) return false;
        seenBackdrops.add(img.file_path);
        return true;
      })
      .sort((a, b) => {
        const langDiff = Number(!a.iso_639_1) - Number(!b.iso_639_1);
        if (langDiff !== 0) return langDiff;
        return (b.vote_average || 0) - (a.vote_average || 0);
      })
      .slice(0, 12)
      .map((img) => ({
        path: img.file_path,
        url: `${IMG_BACKDROP_LG}${img.file_path}`,
        fullUrl: `${IMG_BACKDROP_ORIG}${img.file_path}`,
        width: img.width || 0,
        height: img.height || 0,
      }));

    const networks = (raw?.networks || [])
      .filter((n) => n?.id && n?.name)
      .map((n) => ({
        id: n.id,
        name: n.name,
        logoUrl: n.logo_path ? `${IMG_LOGO}${n.logo_path}` : null,
      }));

    const extras = {
      budget: typeof raw?.budget === "number" && raw.budget > 0 ? raw.budget : 0,
      revenue: typeof raw?.revenue === "number" && raw.revenue > 0 ? raw.revenue : 0,
      originalTitle: raw?.original_title || raw?.original_name || "",
      homepage: raw?.homepage || "",
      inProduction: Boolean(raw?.in_production),
      popularity: typeof raw?.popularity === "number" ? Math.round(raw.popularity) : 0,
      networks,
      videos,
      backdrops,
    };

    cacheSet(key, extras);
    return extras;
  } catch (error) {
    logWarn("title-extras", "Failed to load supplementary title data", {
      id,
      mediaType: kind,
      message: error?.message,
    });
    return null;
  }
}

export function formatCurrency(amount) {
  if (!amount || amount <= 0) return "";
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (amount >= 1_000) return `$${Math.round(amount / 1_000)}K`;
  return `$${amount.toLocaleString()}`;
}
