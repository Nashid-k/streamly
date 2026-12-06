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

        />

        <div className="content-page__inner">
          <div>
            <div className="sk" />
          </div>

          <div

          >
            <div
              className="sk"

            />
            <div>
              <div
                className="sk"

              />
              <div

              >
                <div className="sk" />
                <div className="sk" />
                <div className="sk" />
              </div>
              <div className="sk" />
              <div className="sk" />
              <div className="sk" />
              <div className="sk" />
            </div>
          </div>

          <div className="home-rails-section content-grid-section">
            <HomeSkeletonRail cards={4} label="Known For" scene="person" />
          </div>

          <section className="home-rails-section content-grid-section">
            <div className="sh-head">
              <div className="sk" />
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

        >
          {/* Profile Image */}
          <div>
            {person.profileUrl ? (
              <img
                src={person.profileUrl}
                alt={person.name}
                loading="lazy"
                decoding="async"

              />
            ) : (
              <div

              >
                <span>No Image</span>
              </div>
            )}
          </div>

          {/* Person Info */}
          <div>
            <h1 className="ph">
              {person.name}
            </h1>

            <div

            >
              <span

              >
                {person.knownFor || "Acting"}
              </span>
              {person.birthday && (
                <span

                >
                  <Calendar size={15} /> {person.birthday}
                </span>
              )}
              {person.placeOfBirth && (
                <span

                >
                  <MapPin size={15} /> {person.placeOfBirth}
                </span>
              )}
            </div>

            {person.biography && (
              <div>
                <h3

                >
                  Biography
                </h3>
                <p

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

            >
              <h2>Full Filmography</h2>
              {hasMultipleRoles && (
                <div>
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
                  <div
                    key={`${movie.id}-${idx}-${roleTab}`}




                  >
                    <HomeCard
                      movie={movie}
                      index={idx % 20}
                      eager={idx < 12}
                      detailToken={`person-${id}:${roleTab}:${idx}:${movie.id}`}
                    />
                  </div>
                ))}
              </div>
            </ErrorBoundary>
          </section>
        )}
      </div>
    </div>
  );
}
