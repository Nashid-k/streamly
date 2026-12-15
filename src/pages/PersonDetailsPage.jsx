import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Calendar, ChevronLeft, MapPin, RotateCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { movieService } from "../api/movieService";
import { CdnImageAdapter } from "../api/cdnImageAdapter";
import { buildTitlePath } from "../tvos/streamlyBridge";
import { ROUTES } from "../constants/routes";
import { SystemSymbol } from "../tvos/components/SystemSymbol";
import PersonSkeleton from "../components/person/PersonSkeleton";
import { logEmptyData, reportQueryError } from "../utils/debugLogger";
import { tmdbPosterSrcSet } from "../utils/artwork";
import SEO from "../components/SEO";
import "../tvos/styles/person.css";

const BIO_PREVIEW = 620;
const CREDITS_PAGE_SIZE = 36;

function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function initialsFor(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function creditKey(movie) {
  return `${movie.mediaType || movie.type || "movie"}-${movie.tmdbId ?? movie.id}`;
}

function sortCredits(list) {
  return [...list].sort((a, b) => {
    const yearDelta = Number(b.year || 0) - Number(a.year || 0);
    if (yearDelta !== 0) return yearDelta;
    return Number(b.popularity || 0) - Number(a.popularity || 0);
  });
}

/* `/person/:id` was left on the retired 1.0 markup when the tvOS shell moved
   in: the page rendered as a raw document (no stage, no spacing, 20px tap
   targets). It now owns the same glass/tvOS surface as the rest of the app,
   while keeping the frozen person query and route contract. */
export default function PersonDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const rootRef = useRef(null);
  const [bioState, setBioState] = useState({ id: null, expanded: false });
  const [roleState, setRoleState] = useState({ id: null, tab: "all" });
  const bioExpanded = bioState.id === id ? bioState.expanded : false;
  const roleTab = roleState.id === id ? roleState.tab : "all";
  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  };
  const setBioExpanded = (updater) =>
    setBioState((prev) => {
      const cur = prev.id === id ? prev.expanded : false;
      const next = typeof updater === "function" ? updater(cur) : updater;
      return { id, expanded: next };
    });
  const setRoleTab = (tab) => setRoleState({ id, tab });

  useEffect(() => {
    window.scrollTo(0, 0);
    if (rootRef.current) {
      rootRef.current.scrollTop = 0;
      rootRef.current.focus({ preventScroll: true });
    }
  }, [id]);

  const {
    data: person,
    isLoading: loading,
    error: personError,
    refetch: refetchPerson,
  } = useQuery({
    queryKey: ["person", id],
    queryFn: () => movieService.getPersonDetails(id),
    enabled: !!id,
  });

  useEffect(() => {
    if (personError) {
      reportQueryError("PersonDetails", ["person", id], personError, { id });
    }
  }, [personError, id]);

  useEffect(() => {
    if (!loading && !personError && id && !person) {
      logEmptyData("PersonDetails", `No person found for id="${id}". Check TMDB person id and /person endpoints.`, { id });
    }
  }, [loading, personError, id, person]);

  const [portraitFailed, setPortraitFailed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(CREDITS_PAGE_SIZE);
  const creditsEndRef = useRef(null);

  useEffect(() => {
    setPortraitFailed(false);
    setVisibleCount(CREDITS_PAGE_SIZE);
  }, [id]);

  useEffect(() => {
    setVisibleCount(CREDITS_PAGE_SIZE);
  }, [roleTab]);

  const allCredits = useMemo(() => {
    if (!person) return [];
    const seen = new Map();
    const combined = [
      ...(person.credits || []),
      ...(person.castCredits || []),
      ...(person.crewCredits || []),
    ];
    for (const movie of combined) {
      const key = creditKey(movie);
      if (!seen.has(key)) seen.set(key, movie);
    }
    return sortCredits([...seen.values()]);
  }, [person]);

  const activeCredits = useMemo(() => {
    if (!person) return [];
    if (roleTab === "all") return allCredits;
    const rawCredits =
      roleTab === "acting" ? person.castCredits || [] : person.crewCredits || [];
    const seen = new Map();
    for (const movie of rawCredits) {
      const key = creditKey(movie);
      if (!seen.has(key)) seen.set(key, movie);
    }
    return sortCredits([...seen.values()]);
  }, [person, roleTab, allCredits]);

  const growCredits = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + CREDITS_PAGE_SIZE, activeCredits.length));
  }, [activeCredits.length]);

  useFeedSentinel({
    endRef: creditsEndRef,
    hasMore: visibleCount < activeCredits.length,
    grow: growCredits,
  });

  const visibleCredits = useMemo(
    () => activeCredits.slice(0, visibleCount),
    [activeCredits, visibleCount],
  );

  const topCredits = useMemo(() => {
    if (!person) return [];
    return [...allCredits]
      .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))
      .slice(0, 12);
  }, [person, allCredits]);

  const openTitle = (movie) => {
    const mediaType = movie.mediaType || (movie.isSeries ? "tv" : "movie");
    const item = {
      id: `tmdb-${mediaType}-${movie.tmdbId ?? movie.id}`,
      tmdbId: movie.tmdbId,
      mediaType,
      title: movie.title,
      subtitle: movie.overview || movie.description || "",
      category: mediaType === "tv" ? "Series" : "Movie",
      posterUrl: movie.posterUrl,
      backdropUrl: movie.backdropUrl,
      gradient: "linear-gradient(120deg, #101826 0%, #1d2f45 50%, #111924 100%)",
      accentColor: "#0a84ff",
    };
    const { path, state } = buildTitlePath(item);
    navigate(path, { state });
  };

  if (loading) {
    return (
      <>
        <SEO title="Person" noindex />
        <PersonSkeleton />
      </>
    );
  }

  // A failed or rate-limited fetch is not "this person does not exist" — that
  // verdict is for a settled, empty response. Surface the outage with a retry.
  if (personError) {
    return (
      <div className="pp-root pp-root--state">
        <SEO title="Couldn't load this person" noindex />
        <div className="pp-state liquid-glass-surface" role="alert">
          <span className="pp-state-icon" aria-hidden="true">
            <SystemSymbol name="info" size={30} />
          </span>
          <h1>Couldn't load this person</h1>
          <p>Streamly couldn't reach the catalog right now. Try again, or come back in a moment.</p>
          <div className="pp-state-actions">
            <button type="button" className="pp-pill pp-pill--primary tv-focusable" onClick={() => refetchPerson()}>
              <RotateCw size={17} />
              Try Again
            </button>
            <button type="button" className="pp-pill tv-focusable" onClick={goBack}>
              <ChevronLeft size={17} />
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!person) {
    return (
      <div className="pp-root pp-root--state">
        <SEO title="Actor not found" noindex />
        <div className="pp-state liquid-glass-surface">
          <span className="pp-state-icon" aria-hidden="true">
            <SystemSymbol name="person" size={30} />
          </span>
          <h1>Actor not found</h1>
          <p>We couldn't find this person. They may have been removed, or the link is out of date.</p>
          <div className="pp-state-actions">
            <button type="button" className="pp-pill pp-pill--primary tv-focusable" onClick={goBack}>
              <ChevronLeft size={17} />
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  const biography = person.biography?.trim() || "";
  const bioTruncated = biography.length > BIO_PREVIEW && !bioExpanded;
  const visibleBio = bioTruncated ? `${biography.slice(0, BIO_PREVIEW).trimEnd()}…` : biography;

  const hasMultipleRoles = Boolean(person.castCredits?.length > 0 && person.crewCredits?.length > 0);
  const activeCount = activeCredits.length;
  const birthday = formatDate(person.birthday);
  const deathday = formatDate(person.deathday);
  const lifeSpan = birthday && deathday ? `${birthday} – ${deathday}` : birthday;
  const knownFor = person.knownFor || person.knownForDepartment || "Acting";

  return (
    <div className="pp-root" ref={rootRef} tabIndex={-1}>
      <SEO
        title={person.name}
        description={`${person.name} — filmography, biography and credits on Streamly.`}
      />

      {person.profileUrl && !portraitFailed && (
        <div
          className="pp-backdrop"
          aria-hidden="true"
          style={{
            backgroundImage: `url("${CdnImageAdapter.getTinyUrl(person.profileUrl, { blur: 28 })}")`,
          }}
        />
      )}

      <div className="pp-inner">
        <button
          type="button"
          className="pp-back tv-focusable"
          onClick={goBack}
          aria-label="Go back"
        >
          <ChevronLeft size={18} strokeWidth={2} />
          <span>Back</span>
        </button>

        <header className="pp-hero">
          <div className="pp-portrait-wrap">
            <div className="pp-portrait">
              {person.profileUrl && !portraitFailed ? (
                <img
                  src={person.profileUrl}
                  alt={person.name}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitFailed(true)}
                />
              ) : (
                <span className="pp-portrait-fallback" aria-hidden="true">
                  {initialsFor(person.name)}
                </span>
              )}
            </div>
          </div>

          <div className="pp-intro">
            <p className="pp-eyebrow">{knownFor} · Filmography</p>
            <h1 className="pp-name">{person.name}</h1>

            <div className="pp-meta">
              <span className="pp-chip">
                <SystemSymbol name="person" size={14} />
                {knownFor}
              </span>
              {lifeSpan && (
                <span className="pp-chip">
                  <Calendar size={14} />
                  {lifeSpan}
                </span>
              )}
              {person.placeOfBirth && (
                <span className="pp-chip">
                  <MapPin size={14} />
                  {person.placeOfBirth}
                </span>
              )}
              <span className="pp-chip pp-chip--count">
                {allCredits.length} credits
              </span>
            </div>

            {biography && (
              <div className="pp-bio liquid-glass-surface">
                <h2>Biography</h2>
                <p>{visibleBio}</p>
                {biography.length > BIO_PREVIEW && (
                  <button
                    type="button"
                    className="pp-bio-toggle tv-focusable"
                    onClick={() => setBioExpanded((value) => !value)}
                    aria-expanded={bioExpanded}
                  >
                    {bioExpanded ? "Show less" : "Read more"}
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {topCredits.length > 0 && (
          <section className="pp-section" aria-label="Known For">
            <div className="pp-section-head">
              <div>
                <h2>Known For</h2>
                <span className="pp-count">Most popular credits</span>
              </div>
            </div>
            <div className="pp-rail no-scrollbar">
              {topCredits.map((movie, index) => (
                <button
                  key={`known-${creditKey(movie)}`}
                  type="button"
                  className="pp-card pp-card--rail tv-focusable"
                  onClick={() => openTitle(movie)}
                  aria-label={`Open ${movie.title}`}
                  style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
                >
                  <span className="pp-card-art">
                    {movie.posterUrl ? (
                      <img
                        src={movie.posterUrl}
                        srcSet={tmdbPosterSrcSet(movie.posterUrl)}
                        sizes="(max-width: 640px) 44vw, 200px"
                        alt=""
                        loading={index < 2 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    ) : (
                      <span className="pp-card-fallback">{movie.title}</span>
                    )}
                    {Number(movie.imdbRating) > 0 && (
                      <span className="pp-card-rating">★ {Number(movie.imdbRating).toFixed(1)}</span>
                    )}
                  </span>
                  <span className="pp-card-title">{movie.title}</span>
                  <span className="pp-card-meta">
                    {[movie.year, movie.mediaType === "tv" || movie.isSeries ? "Series" : "Movie"]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeCount > 0 && (
          <section className="pp-section" aria-label="Full Filmography">
            <div className="pp-section-head pp-section-head--filmography">
              <div>
                <h2>Full Filmography</h2>
                <span className="pp-count">{activeCount} credits</span>
              </div>
              {hasMultipleRoles && (
                <div className="pp-tabs" role="group" aria-label="Filter credits by role">
                  {[
                    { id: "all", label: "All", count: allCredits.length },
                    { id: "acting", label: "Acting", count: person.castCredits?.length || 0 },
                    { id: "directing", label: "Crew", count: person.crewCredits?.length || 0 },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`pp-tab tv-focusable${roleTab === tab.id ? " is-active" : ""}`}
                      aria-pressed={roleTab === tab.id}
                      onClick={() => setRoleTab(tab.id)}
                    >
                      {tab.label} <span>{tab.count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="pp-grid">
              {visibleCredits.map((movie, index) => (
                <button
                  key={`credit-${roleTab}-${creditKey(movie)}`}
                  type="button"
                  className="pp-card tv-focusable"
                  onClick={() => openTitle(movie)}
                  aria-label={`Open ${movie.title}`}
                  style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
                >
                  <span className="pp-card-art">
                    {movie.posterUrl ? (
                      <img
                        src={movie.posterUrl}
                        srcSet={tmdbPosterSrcSet(movie.posterUrl)}
                        sizes="(max-width: 640px) 44vw, 200px"
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="pp-card-fallback">{movie.title}</span>
                    )}
                    {Number(movie.imdbRating) > 0 && (
                      <span className="pp-card-rating">★ {Number(movie.imdbRating).toFixed(1)}</span>
                    )}
                  </span>
                  <span className="pp-card-title">{movie.title}</span>
                  <span className="pp-card-meta">
                    {[movie.year, movie.mediaType === "tv" || movie.isSeries ? "Series" : "Movie"]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              ))}
            </div>
            <div ref={creditsEndRef} style={{ height: 1 }} aria-hidden="true" />
          </section>
        )}

        {activeCount === 0 && (
          <section className="pp-section" aria-label="No credits">
            <div className="pp-bio liquid-glass-surface">
              <p>No movies or series are listed for this person yet.</p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
