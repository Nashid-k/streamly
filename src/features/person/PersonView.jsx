import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, Calendar, Film, MapPin, RotateCw, Sparkles } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import useFeedSentinel from "../../hooks/useFeedSentinel";
import { movieService } from "../../api/movieService";
import { buildTitlePath } from "../../tvos/streamlyBridge";
import { ROUTES } from "../../constants/routes";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  fadeUpItem,
  staggerFast,
} from "../../design-system/motion";
import { Badge, Button, MediaCard, Shelf, SkeletonPersonLedger } from "../../ui";
import { logEmptyData, reportQueryError } from "../../utils/debugLogger";
import SEO from "../../components/SEO";

const BIO_PREVIEW = 560;
const CREDITS_PAGE_SIZE = 36;

function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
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

function toCardItem(movie) {
  const mediaType = movie.mediaType || (movie.isSeries ? "tv" : "movie");
  return {
    id: `tmdb-${mediaType}-${movie.tmdbId ?? movie.id}`,
    tmdbId: movie.tmdbId,
    mediaType,
    title: movie.title,
    subtitle: movie.overview || movie.description || "",
    category: mediaType === "tv" ? "Series" : "Movie",
    year: movie.year || "",
    voteAverage: Number(movie.imdbRating) || 0,
    posterUrl: movie.posterUrl,
    backdropUrl: movie.backdropUrl,
  };
}

export function PersonView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [bioExpanded, setBioExpanded] = useState(false);
  const [roleTab, setRoleTab] = useState("all");
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(CREDITS_PAGE_SIZE);
  const creditsEndRef = useRef(null);

  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  };

  useEffect(() => {
    setBioExpanded(false);
    setRoleTab("all");
    setPortraitFailed(false);
    setVisibleCount(CREDITS_PAGE_SIZE);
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
    if (personError) reportQueryError("PersonDetails", ["person", id], personError, { id });
  }, [personError, id]);

  useEffect(() => {
    if (!loading && !personError && id && !person) {
      logEmptyData("PersonDetails", `No person found for id="${id}".`, { id });
    }
  }, [loading, personError, id, person]);

  const allCredits = useMemo(() => {
    if (!person) return [];
    const seen = new Map();
    for (const movie of [
      ...(person.credits || []),
      ...(person.castCredits || []),
      ...(person.crewCredits || []),
    ]) {
      const key = creditKey(movie);
      if (!seen.has(key)) seen.set(key, movie);
    }
    return sortCredits([...seen.values()]);
  }, [person]);

  const activeCredits = useMemo(() => {
    if (!person) return [];
    if (roleTab === "all") return allCredits;
    const raw = roleTab === "acting" ? person.castCredits || [] : person.crewCredits || [];
    const seen = new Map();
    for (const m of raw) {
      const key = creditKey(m);
      if (!seen.has(key)) seen.set(key, m);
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

  const topCredits = useMemo(
    () =>
      [...allCredits]
        .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))
        .slice(0, 12),
    [allCredits],
  );

  const heroBackdrop = useMemo(
    () => topCredits.find((c) => c?.backdropUrl)?.backdropUrl || "",
    [topCredits],
  );

  const openTitle = (item) => {
    const { path, state } = buildTitlePath(item);
    navigate(path, { state });
  };

  if (loading) {
    return (
      <div className="st-page-container" tabIndex={-1}>
        <SEO title="Person" noindex />
        <SkeletonPersonLedger count={8} />
      </div>
    );
  }

  if (personError) {
    return (
      <div className="st-page-container">
        <SEO title="Couldn't load this person" noindex />
        <div className="st-empty-state" role="alert">
          <h2>Couldn&apos;t load this person</h2>
          <p>Streamly couldn&apos;t reach the catalog right now. Try again in a moment.</p>
          <div style={{ display: "flex", gap: 10 }}>
            <Button variant="primary" onClick={() => refetchPerson()}>
              <RotateCw size={15} />
              Try Again
            </Button>
            <Button variant="ghost" onClick={goBack}>
              Go Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!person) {
    return (
      <div className="st-page-container">
        <SEO title="Actor not found" noindex />
        <div className="st-empty-state">
          <h2>Actor not found</h2>
          <p>We couldn&apos;t find this person. The link may be out of date.</p>
          <Button variant="primary" onClick={goBack}>
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  const biography = person.biography?.trim() || "";
  const bioTruncated = biography.length > BIO_PREVIEW && !bioExpanded;
  const visibleBio = bioTruncated ? `${biography.slice(0, BIO_PREVIEW).trimEnd()}…` : biography;
  const hasMultipleRoles = Boolean(person.castCredits?.length > 0 && person.crewCredits?.length > 0);
  const birthday = formatDate(person.birthday);
  const deathday = formatDate(person.deathday);
  const lifeSpan = birthday && deathday ? `${birthday} – ${deathday}` : birthday;
  const knownFor = person.knownFor || person.knownForDepartment || "Acting";

  return (
    <div className="st-page-container st-person-page" tabIndex={-1}>
      <SEO title={person.name} description={`${person.name} — filmography and biography on Streamly.`} />

      {/* ── Editorial Cinema Banner Hero ─────────────────────────────────── */}
      <section className="st-person-banner" aria-label={person.name}>
        <div className="st-person-banner-media" aria-hidden="true">
          {heroBackdrop && (
            <img src={heroBackdrop} alt="" className="st-person-banner-bg" />
          )}
          <div className="st-person-banner-grid" />
          <div className="st-person-banner-scrim-left" />
          <div className="st-person-banner-scrim-bottom" />
        </div>

        <div className="st-person-banner-inner">
          <button
            type="button"
            className="st-td-back-btn st-person-back-btn"
            onClick={goBack}
            aria-label="Go back"
          >
            <span className="st-td-back-arrow" aria-hidden="true">
              <ArrowLeft size={14} />
            </span>
            <span>Back</span>
          </button>

          <header className="st-person-hero">
            <motion.div
              className="st-person-portrait"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.48, ease: EASE_EDITORIAL }}
            >
              {person.profileUrl && !portraitFailed ? (
                <img
                  src={person.profileUrl}
                  alt={person.name}
                  onError={() => setPortraitFailed(true)}
                />
              ) : (
                <span className="st-person-initials">{initialsFor(person.name)}</span>
              )}
            </motion.div>

            <motion.div
              className="st-person-copy"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.44, delay: 0.06, ease: EASE_EDITORIAL }}
            >
              <span className="st-eyebrow">
                <Sparkles size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
                {knownFor} · Filmography
              </span>
              <h1 className="st-person-name">{person.name}</h1>

              <div className="st-chip-row" style={{ marginTop: 14 }}>
                <Badge accent>{knownFor}</Badge>
                {lifeSpan && (
                  <Badge>
                    <Calendar size={12} />
                    {lifeSpan}
                  </Badge>
                )}
                {person.placeOfBirth && (
                  <Badge>
                    <MapPin size={12} />
                    {person.placeOfBirth}
                  </Badge>
                )}
                <Badge>
                  <Film size={12} />
                  {allCredits.length} credits
                </Badge>
              </div>

              {biography && (
                <div className="st-person-bio">
                  <p>{visibleBio}</p>
                  {biography.length > BIO_PREVIEW && (
                    <button
                      type="button"
                      className="st-td-text-btn st-mono"
                      onClick={() => setBioExpanded((v) => !v)}
                    >
                      {bioExpanded ? "Show less" : "Read full biography"}
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </header>
        </div>
      </section>

      <div className="st-page-body">
        {topCredits.length > 0 && (
          <div style={{ marginBottom: 48 }}>
            <Shelf title="Known For" subtitle="Most acclaimed and popular credits">
              {topCredits.map((movie) => {
                const cardItem = toCardItem(movie);
                return (
                  <MediaCard
                    key={`known-${creditKey(movie)}`}
                    item={cardItem}
                    variant="poster"
                    onSelect={openTitle}
                  />
                );
              })}
            </Shelf>
          </div>
        )}

        <section aria-label="Full Filmography">
          <div className="st-wl-section-head">
            <div>
              <span className="st-eyebrow">Complete Works</span>
              <h2 className="st-shelf-title" style={{ marginTop: 4 }}>Full Filmography</h2>
              <p className="st-shelf-subtitle">{activeCredits.length} credits</p>
            </div>
            {hasMultipleRoles && (
              <div className="st-wl-tabs" role="group" aria-label="Filter credits by role">
                {[
                  { id: "all", label: "All", count: allCredits.length },
                  { id: "acting", label: "Acting", count: person.castCredits?.length || 0 },
                  { id: "directing", label: "Crew", count: person.crewCredits?.length || 0 },
                ].map((tab) => {
                  const active = roleTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      className={`st-wl-tab${active ? " is-active" : ""}`}
                      onClick={() => {
                        setRoleTab(tab.id);
                        setVisibleCount(CREDITS_PAGE_SIZE);
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="st-person-role-pill"
                          transition={SPRING_SNAPPY}
                          className="st-wl-tab-bg"
                        />
                      )}
                      <span className="st-wl-tab-label">{tab.label}</span>
                      <span className="st-wl-tab-count st-mono">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {activeCredits.length > 0 ? (
            <>
              <motion.div
                key={`credits-${roleTab}`}
                className="st-person-ledger"
                variants={staggerFast}
                initial="hidden"
                animate="show"
              >
                {activeCredits.slice(0, visibleCount).map((movie) => {
                  const cardItem = toCardItem(movie);
                  const roleDetail = movie.character || movie.job || "";
                  return (
                    <motion.article
                      key={`credit-${roleTab}-${creditKey(movie)}`}
                      variants={fadeUpItem}
                      className="st-person-row"
                      role="button"
                      tabIndex={0}
                      aria-label={cardItem.title}
                      onClick={() => openTitle(cardItem)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openTitle(cardItem);
                        }
                      }}
                    >
                      <span className="st-person-row-year st-mono">
                        {cardItem.year || "TBA"}
                      </span>
                      <div className="st-person-row-thumb" aria-hidden="true">
                        {cardItem.posterUrl && (
                          <img src={cardItem.posterUrl} alt="" loading="lazy" />
                        )}
                      </div>
                      <div className="st-person-row-main">
                        <span className="st-person-row-title">{cardItem.title}</span>
                        <div className="st-person-row-sub">
                          <span className="st-mono" style={{ textTransform: "uppercase", fontSize: 10.5 }}>
                            {cardItem.category}
                          </span>
                          {roleDetail && <span>· {roleDetail}</span>}
                        </div>
                      </div>
                      <div className="st-person-row-end">
                        {cardItem.voteAverage > 0 && (
                          <span className="st-person-row-rating st-mono">
                            ★ {cardItem.voteAverage.toFixed(1)}
                          </span>
                        )}
                        <ArrowUpRight size={15} className="st-person-row-arrow" aria-hidden="true" />
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
              <div ref={creditsEndRef} style={{ height: 1 }} aria-hidden="true" />
            </>
          ) : (
            <div className="st-empty-state" style={{ margin: "24px 0" }}>
              <p style={{ margin: 0 }}>No movies or series are listed for this person yet.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}