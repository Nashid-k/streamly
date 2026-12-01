import { useState, useEffect } from "react";
import { DURATION, EASE_OUT } from "../constants/motion";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Calendar, MapPin, RotateCw } from "lucide-react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { movieService } from "../api/movieService";
import HomeCard from "../components/home/HomeCard";
import HomeRail from "../components/home/HomeRail";
import HomeSkeletonRail from "../components/home/HomeSkeletonRail";
import MovieCardSkeleton from "../components/MovieCardSkeleton";
import EmptyState from "../components/EmptyState";
import Button from "../components/Button";
import ErrorBoundary from "../components/ErrorBoundary";
import PillAction from "../components/browse/PillAction";
import { logEmptyData, reportQueryError } from "../utils/debugLogger";
import { CdnImageAdapter } from "../api/cdnImageAdapter";
import SEO from "../components/SEO";

export default function PersonDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bioExpanded, setBioExpanded] = useState(false);
  const [roleTab, setRoleTab] = useState("all");

  useEffect(() => {
    window.scrollTo(0, 0);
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

  if (loading) {
    return (
      <div className="main-content content-page person-page person-page--loading" aria-busy="true">
        <SEO title="Person" noindex />
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: "0 0 auto 0",
            height: "60vh",
            zIndex: 0,
            pointerEvents: "none",
            background:
              "radial-gradient(66% 85% at 74% 18%, hsl(212 68% 44% / 0.22), transparent 72%), radial-gradient(76% 78% at 12% 72%, hsl(265 58% 24% / 0.26), transparent 72%)",
            maskImage: "linear-gradient(to bottom, #000 40%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, #000 40%, transparent 100%)",
          }}
        />

        <div className="content-page__inner">
          <div>
            <div className="sk" style={{ width: "86px", height: "36px", borderRadius: "999px" }} />
          </div>

          <div
            style={{
              display: "flex",
              gap: "clamp(1.25rem, 4vw, 3rem)",
              flexWrap: "wrap",
              marginBottom: "clamp(1rem, 3vw, 2rem)",
            }}
          >
            <div
              className="sk"
              style={{
                width: "min(220px, 30vw)",
                minWidth: "140px",
                aspectRatio: "2/3",
                borderRadius: "18px",
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: "240px", paddingTop: "0.5rem" }}>
              <div
                className="sk"
                style={{ width: "min(48%, 340px)", height: "clamp(34px, 5vw, 48px)", borderRadius: "12px", marginBottom: "1rem" }}
              />
              <div
                style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginBottom: "1.6rem" }}
              >
                <div className="sk" style={{ width: "86px", height: "32px", borderRadius: "999px" }} />
                <div className="sk" style={{ width: "124px", height: "32px", borderRadius: "999px" }} />
                <div className="sk" style={{ width: "144px", height: "32px", borderRadius: "999px" }} />
              </div>
              <div className="sk" style={{ width: "112px", height: "20px", borderRadius: "6px", marginBottom: "0.75rem" }} />
              <div className="sk" style={{ width: "min(70ch, 100%)", height: "14px", borderRadius: "7px", marginBottom: "0.65rem" }} />
              <div className="sk" style={{ width: "min(62ch, 92%)", height: "14px", borderRadius: "7px", marginBottom: "0.65rem" }} />
              <div className="sk" style={{ width: "min(48ch, 74%)", height: "14px", borderRadius: "7px" }} />
            </div>
          </div>

          <div className="home-rails-section content-grid-section">
            <HomeSkeletonRail cards={4} label="Loading Known For" scene="person" />
          </div>

          <section className="home-rails-section content-grid-section">
            <div className="sh-head">
              <div className="sk" style={{ width: "184px", height: "24px", borderRadius: "8px" }} />
            </div>
            <div className="gr">
              {[...Array(8)].map((_, i) => (
                <MovieCardSkeleton key={i} index={i} showInfo />
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // A failed or rate-limited fetch is not "this person does not exist" — that
  // verdict is for a settled, empty response. Surface the outage with a retry.
  if (personError) {
    return (
      <div
        className="main-content content-page"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
        }}
      >
        <SEO title="Couldn't load this person" noindex />
        <EmptyState
          icon="error"
          title="Couldn't load this person"
          description="Streamly couldn't reach the catalog right now. Try again, or come back in a moment."
          actions={
            <Button
              variant="secondary"
              pill
              icon={RotateCw}
              onClick={() => refetchPerson()}
            >
              Try Again
            </Button>
          }
        />
      </div>
    );
  }

  if (!person) {
    return (
      <div
        className="main-content content-page"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
        }}
      >
        <SEO title="Actor not found" noindex />
        <EmptyState
          icon="error"
          title="Actor not found"
          description="We couldn't find this person. They may have been removed, or the link is out of date."
          actions={
            <button type="button" className="lk page-back" onClick={() => navigate(-1)}>
              <ChevronLeft size={16} strokeWidth={2} /> Go Back
            </button>
          }
        />
      </div>
    );
  }

  const topCredits = person.credits
    ? [...person.credits]
        .sort((a, b) => (b.imdbRating || 0) - (a.imdbRating || 0))
        .slice(0, 4)
    : [];

  const hasMultipleRoles = Boolean(person.castCredits?.length > 0 && person.crewCredits?.length > 0);
  const activeCredits =
    roleTab === "acting"
      ? person.castCredits || []
      : roleTab === "directing"
        ? person.crewCredits || []
        : person.credits || [];

  return (
    <div className="main-content content-page person-page">
      <SEO
        title={person.name}
        description={`${person.name} — filmography, biography and credits on Streamly.`}
      />
      {/* CDN-preblurred ambient backdrop — no per-frame GPU blur raster */}
      {person.profileUrl && (
        <div
          className="person-page__backdrop"
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "60vh",
            backgroundImage: `url("${CdnImageAdapter.getTinyUrl(person.profileUrl, { blur: 28 })}")`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.26,
            maskImage: "linear-gradient(to bottom, #000 32%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, #000 32%, transparent 100%)",
            zIndex: -1,
            pointerEvents: "none",
          }}
        />
      )}

      <div className="content-page__inner">
        {/* Navigation Breadcrumb */}
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="lk page-back"
          >
            <ChevronLeft size={16} strokeWidth={2} /> Back
          </button>
        </div>

        <div
          style={{
            display: "flex",
            gap: "clamp(1.25rem, 4vw, 3rem)",
            flexWrap: "wrap",
            marginBottom: "clamp(1rem, 3vw, 2rem)",
          }}
        >
          {/* Profile Image */}
          <div style={{ flexShrink: 0 }}>
            {person.profileUrl ? (
              <img
                src={person.profileUrl}
                alt={person.name}
                loading="lazy"
                decoding="async"
                style={{
                  width: "min(220px, 30vw)",
                  minWidth: "140px",
                  aspectRatio: "2/3",
                  objectFit: "cover",
                  borderRadius: "18px",
                  boxShadow: "0 24px 48px -12px rgba(0, 0, 0, 0.72)",
                  border: "1px solid rgba(255, 255, 255, 0.14)",
                }}
              />
            ) : (
              <div
                style={{
                  width: "min(220px, 30vw)",
                  minWidth: "140px",
                  aspectRatio: "2/3",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  borderRadius: "18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ color: "rgba(255, 255, 255, 0.55)" }}>No Image</span>
              </div>
            )}
          </div>

          {/* Person Info */}
          <div style={{ flex: 1, minWidth: "240px", paddingTop: "0.5rem" }}>
            <h1 className="ph" style={{ marginBottom: "1rem" }}>
              {person.name}
            </h1>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.6rem",
                marginBottom: "1.6rem",
                color: "rgba(255, 255, 255, 0.85)",
                fontSize: "0.84rem",
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "rgba(255, 255, 255, 0.07)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  padding: "6px 13px",
                  borderRadius: "999px",
                }}
              >
                {person.knownFor || "Acting"}
              </span>
              {person.birthday && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    background: "rgba(255, 255, 255, 0.07)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    padding: "6px 13px",
                    borderRadius: "999px",
                  }}
                >
                  <Calendar size={15} /> {person.birthday}
                </span>
              )}
              {person.placeOfBirth && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    background: "rgba(255, 255, 255, 0.07)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    padding: "6px 13px",
                    borderRadius: "999px",
                  }}
                >
                  <MapPin size={15} /> {person.placeOfBirth}
                </span>
              )}
            </div>

            {person.biography && (
              <div>
                <h3
                  style={{
                    fontSize: "1.05rem",
                    fontWeight: 700,
                    marginBottom: "0.65rem",
                    color: "var(--white)",
                  }}
                >
                  Biography
                </h3>
                <p
                  style={{
                    color: "rgba(255, 255, 255, 0.78)",
                    lineHeight: 1.72,
                    fontSize: "0.98rem",
                    whiteSpace: "pre-line",
                    maxWidth: "70ch",
                  }}
                >
                  {person.biography.length > 500 && !bioExpanded
                    ? person.biography.substring(0, 500) + "…"
                    : person.biography}
                </p>
                {person.biography.length > 500 && (
                  <button
                    type="button"
                    onClick={() => setBioExpanded(!bioExpanded)}
                    className="browse-pill glass"
                    style={{ marginTop: "0.85rem" }}
                  >
                    {bioExpanded ? "Show less" : "Read more"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Known For Rail */}
        {topCredits.length > 0 && (
          <div className="home-rails-section content-grid-section">
            <ErrorBoundary>
              <HomeRail
                title="Known For"
                movies={topCredits}
                rowIndex={0}
                renderItem={(movie, idx) => (
                  <HomeCard
                    key={`top-${movie.id}-${idx}`}
                    movie={movie}
                    index={idx}
                    eager={idx < 4}
                    detailToken={`person-top-${id}:${idx}:${movie.id}`}
                  />
                )}
              />
            </ErrorBoundary>
          </div>
        )}

        {/* Full Filmography Grid */}
        {activeCredits && activeCredits.length > 0 && (
          <section className="home-rails-section content-grid-section">
            <div
              className="sh-head"
              style={{
                flexWrap: "wrap",
                gap: "0.85rem",
              }}
            >
              <h2>Full Filmography</h2>
              {hasMultipleRoles && (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {[
                    { id: "all", label: `All (${person.credits?.length || 0})` },
                    { id: "acting", label: `Acting (${person.castCredits?.length || 0})` },
                    { id: "directing", label: `Directing & Crew (${person.crewCredits?.length || 0})` },
                  ].map((tab) => (
                    <PillAction
                      key={tab.id}
                      active={roleTab === tab.id}
                      onClick={() => setRoleTab(tab.id)}
                    >
                      {tab.label}
                    </PillAction>
                  ))}
                </div>
              )}
            </div>
            <ErrorBoundary>
              <div className="gr">
                {activeCredits.map((movie, idx) => (
                  <motion.div
                    key={`${movie.id}-${idx}-${roleTab}`}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{
                      duration: DURATION.MED,
                      delay: Math.min(idx * 0.04, 0.25),
                      ease: EASE_OUT,
                    }}
                  >
                    <HomeCard
                      movie={movie}
                      index={idx % 20}
                      eager={idx < 12}
                      detailToken={`person-${id}:${roleTab}:${idx}:${movie.id}`}
                    />
                  </motion.div>
                ))}
              </div>
            </ErrorBoundary>
          </section>
        )}
      </div>
    </div>
  );
}
