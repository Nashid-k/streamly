import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, MapPin, RotateCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import useFeedSentinel from "../../hooks/useFeedSentinel";
import { movieService } from "../../api/movieService";
import { buildTitlePath } from "../../tvos/streamlyBridge";
import { ROUTES } from "../../constants/routes";
import { Badge, Button, MediaCard, Shelf, SkeletonGrid } from "../../ui";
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

  const openTitle = (item) => {
    const { path, state } = buildTitlePath(item);
    navigate(path, { state });
  };

  if (loading) {
    return (
      <div className="st-page-container">
        <SEO title="Person" noindex />
        <SkeletonGrid count={10} />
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
    <div className="st-page-container" tabIndex={-1}>
      <SEO title={person.name} description={`${person.name} — filmography and biography on Streamly.`} />

      <button
        type="button"
        className="st-provider-back"
        onClick={goBack}
        style={{ background: "none", border: "none", cursor: "pointer", padding: 0, marginBottom: 28 }}
      >
        <ArrowLeft size={15} />
        <span>Back</span>
      </button>

      <header
        style={{
          display: "grid",
          gridTemplateColumns: "220px minmax(0, 1fr)",
          gap: 36,
          alignItems: "start",
          marginBottom: 48,
          paddingBottom: 36,
          borderBottom: "1px solid var(--st-border)",
        }}
      >
        <div
          style={{
            width: 220,
            aspectRatio: "2 / 3",
            borderRadius: "var(--st-radius-md)",
            overflow: "hidden",
            background: "var(--st-surface-2)",
            border: "1px solid var(--st-border-strong)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {person.profileUrl && !portraitFailed ? (
            <img
              src={person.profileUrl}
              alt={person.name}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
              onError={() => setPortraitFailed(true)}
            />
          ) : (
            <span style={{ fontSize: 40, fontWeight: 700, color: "var(--st-ink-muted)" }}>
              {initialsFor(person.name)}
            </span>
          )}
        </div>

        <div>
          <span className="st-eyebrow">{knownFor} · Filmography</span>
          <h1 className="st-page-title">{person.name}</h1>

          <div className="st-chip-row" style={{ marginTop: 16 }}>
            <Badge variant="accent">{knownFor}</Badge>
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
            <Badge>{allCredits.length} credits</Badge>
          </div>

          {biography && (
            <div style={{ marginTop: 22, maxWidth: "70ch" }}>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.65, color: "var(--st-ink-secondary)" }}>
                {visibleBio}
              </p>
              {biography.length > BIO_PREVIEW && (
                <button
                  type="button"
                  className="st-btn st-btn-quiet st-btn-sm"
                  style={{ marginTop: 8, paddingLeft: 0 }}
                  onClick={() => setBioExpanded((v) => !v)}
                >
                  {bioExpanded ? "Show less" : "Read more"}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {topCredits.length > 0 && (
        <div style={{ marginBottom: 48 }}>
          <Shelf title="Known For" subtitle="Most popular credits">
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
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 24 }}>
          <div>
            <h2 className="st-shelf-title">Full Filmography</h2>
            <p className="st-shelf-subtitle">{activeCredits.length} credits</p>
          </div>
          {hasMultipleRoles && (
            <div className="st-mode-tabs" role="group" aria-label="Filter credits by role">
              {[
                { id: "all", label: `All (${allCredits.length})` },
                { id: "acting", label: `Acting (${person.castCredits?.length || 0})` },
                { id: "directing", label: `Crew (${person.crewCredits?.length || 0})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`st-mode-tab${roleTab === tab.id ? " is-active" : ""}`}
                  aria-pressed={roleTab === tab.id}
                  onClick={() => {
                    setRoleTab(tab.id);
                    setVisibleCount(CREDITS_PAGE_SIZE);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeCredits.length > 0 ? (
          <>
            <div className="st-media-grid">
              {activeCredits.slice(0, visibleCount).map((movie) => {
                const cardItem = toCardItem(movie);
                return (
                  <MediaCard
                    key={`credit-${roleTab}-${creditKey(movie)}`}
                    item={cardItem}
                    variant="poster"
                    onSelect={openTitle}
                  />
                );
              })}
            </div>
            <div ref={creditsEndRef} style={{ height: 1 }} aria-hidden="true" />
          </>
        ) : (
          <div className="st-empty-state" style={{ margin: "24px 0" }}>
            <p style={{ margin: 0 }}>No movies or series are listed for this person yet.</p>
          </div>
        )}
      </section>
    </div>
  );
}
