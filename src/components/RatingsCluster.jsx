import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Popcorn, RefreshCw } from "lucide-react";
import { ratingService } from "../api/ratingService";
import { hasOmdbKey } from "../api/omdbClient";
import { logDebug, reportQueryError } from "../utils/debugLogger";

const IMDB_LOGO =
  "https://upload.wikimedia.org/wikipedia/commons/6/69/IMDB_Logo_2016.svg";
const RT_LOGO =
  "https://upload.wikimedia.org/wikipedia/commons/5/5b/Rotten_Tomatoes.svg";

/**
 * RatingsCluster — real rating badges for a title.
 *
 * • IMDb + Rotten Tomatoes come from OMDb (real third-party data) — only when
 *   OMDb has the title (key is hardcoded in src/api/omdbClient.js).
 * • The trailing badge is the TMDB community score (vote_average) — labeled
 *   honestly, rendered with a popcorn glyph.
 * Shows nothing if none of the three are available.
 */
export default function RatingsCluster({
  movie,
  size = "md",
  itemClassName = "",
  showTmdb = true,
}) {
  const queryClient = useQueryClient();
  const { data: real, error: ratingsError } = useQuery({
    queryKey: ["realRatings", movie?.id],
    queryFn: () => ratingService.getRealRatings(movie),
    enabled: !!movie?.id && hasOmdbKey(),
    staleTime: 1000 * 60 * 60 * 24,
    gcTime: 1000 * 60 * 60 * 24,
    retry: 0,
    refetchOnWindowFocus: false, // OMDb is 1,000 req/day — don't burn quota
  });

  useEffect(() => {
    if (ratingsError) {
      reportQueryError("RatingsCluster", ["realRatings", movie?.id], ratingsError, { id: movie?.id });
    }
  }, [ratingsError, movie?.id]);

  useEffect(() => {
    if (!ratingsError && movie?.id && real !== undefined && real?.imdb == null && real?.rt == null) {
      logDebug("RatingsCluster", `No IMDb/RT scores for "${movie?.title}" — TMDB score shown alone is intentional.`, { id: movie?.id });
    }
  }, [ratingsError, movie?.id, movie?.title, real]);

  // User-initiated refresh: clears the 24h cache entry and refetches once.
  const refresh = () => {
    if (!movie?.id) return;
    ratingService.clearCache(movie.id);
    queryClient.invalidateQueries({ queryKey: ["realRatings", movie.id] });
  };

  const imdbH = size === "sm" ? 10 : 14;
  const rtH = size === "sm" ? 12 : 16;
  const popcornSize = size === "sm" ? 11 : 15;
  const boldText = size === "lg" ? "" : "font-bold";

  return (
    <>
      {real?.imdb != null && real.imdb > 0 && (
        <span
          title="IMDb Rating"
          className={`ratings-badge ${itemClassName}`.trim()}
        >
          <img
            src={IMDB_LOGO}
            alt="IMDb"
            height={imdbH}
            style={{ height: imdbH, width: "auto" }}
          />
          <span className={boldText}>{real.imdb.toFixed(1)}</span>
        </span>
      )}
      {real?.rt != null && real.rt > 0 && (
        <span
          title="Rotten Tomatoes"
          className={`ratings-badge ${itemClassName}`.trim()}
        >
          <img
            src={RT_LOGO}
            alt="Rotten Tomatoes"
            height={rtH}
            style={{ height: rtH, width: "auto" }}
          />
          <span className={boldText}>{Math.round(real.rt)}%</span>
        </span>
      )}
      {showTmdb && movie?.imdbRating > 0 && (
        <span
          title="TMDB Community Score"
          className={`ratings-badge ${itemClassName}`.trim()}
        >
          <Popcorn
            size={popcornSize}
            fill="currentColor"
            stroke="none"
            aria-hidden="true"
          />
          <span className={boldText}>{movie.imdbRating.toFixed(1)}</span>
        </span>
      )}
      {movie?.id && hasOmdbKey() && (
        <button
          type="button"
          onClick={refresh}
          aria-label="Refresh ratings"
          title="Refresh ratings"
          className="ratings-refresh"
        >
          <RefreshCw size={11} strokeWidth={2.25} />
        </button>
      )}
    </>
  );
}