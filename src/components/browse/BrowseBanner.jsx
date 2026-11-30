import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Info, Play, Plus } from "lucide-react";
import slugify from "slugify";
import { DURATION_2, EASE_2 } from "../../constants/motion";
import { CdnImageAdapter } from "../../api/cdnImageAdapter";
import { useAppAuth } from "../../context/auth";
import useDetailView, { isDetailRestoring } from "../../hooks/useDetailView";
import HeroTitleLogo, { HeroTokenContext } from "../HeroTitleLogo";
import { useI18n } from "../../i18n/index.jsx";
import { getBannerMemory, setBannerMemory } from "../../utils/bannerMemory";
import { hasLoadedMediaUrl, markMediaUrlLoaded } from "../../utils/posterCache";

/**
 * 2.0 hero banner for Movies, Series, and My List — mirrors HomePage's `.hero`
 * visual language, Ken Burns + scroll parallax, white/glass CTAs, 3-line
 * Read more, 9s dot progress, and A->B->C hero detail morphing, while keeping
 * cross-route banner carry on Movies/Series.
 */

const BROWSE_DWELL_MS = 9000;
const HERO_LIMIT = 5;
const SWIPE_THRESHOLD_PX = 45;

const SCENE_HUES = {
  movies: [20, 350],
  series: [265, 320],
  list: [165, 210],
};

export default function BrowseBanner({ pool = [], loading = false, mediaType = null, scene = null }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { isInList, toggleMyList } = useAppAuth();
  const { openDetails, modalHost } = useDetailView();
  const [restoredFromDetail] = useState(() => isDetailRestoring());

  const resolvedScene = scene || (mediaType === "tv" ? "series" : "movies");
  const [hueA, hueB] = SCENE_HUES[resolvedScene] || [212, 265];

  /* Cross-route carry: only active when `mediaType` is set (/movies or /series). */
  const carried = useMemo(() => {
    if (!mediaType) return null;
    const m = getBannerMemory();
    if (!m || m.mediaType !== mediaType || m.id == null) return null;
    if (!m.backdropUrl && !m.posterUrl) return null;
    return m;
  }, [mediaType]);

  const effectivePool = useMemo(() => {
    const list = Array.isArray(pool) ? pool : [];
    const base = carried
      ? [carried, ...list.filter((m) => m && String(m.id) !== String(carried.id))]
      : list;
    return base.slice(0, HERO_LIMIT);
  }, [carried, pool]);

  const total = effectivePool.length;
  const [index, setIndex] = useState(0);
  const active = total > 0 ? effectivePool[index % total] : null;
  const description =
    active?.description || active?.longDescription || active?.overview || null;
  const hasMultiple = total > 1;

  const heroScope = mediaType || resolvedScene || "browse";
  const heroIndex = total > 0 ? index % total : 0;
  const heroToken = active ? `hero:${heroScope}:${heroIndex}:${active.id}` : null;

  const heroMeta = useMemo(() => {
    if (!active) return "";
    const parts = [];
    const rating = Number(active.imdbRating);
    if (rating > 0) parts.push(`${rating.toFixed(1)} ★`);
    const year = String(active.releaseYear || active.year || "").substring(0, 4);
    if (year) parts.push(year);
    const duration = active.duration;
    if (duration && !/^\d{4}-\d{2}-\d{2}$/.test(duration)) parts.push(duration);
    if (active.genres?.[0]) parts.push(active.genres[0]);
    else if (active.maturityRating) parts.push(active.maturityRating);
    return parts.join("  ·  ");
  }, [active]);

  const descWrapRef = useRef(null);
  const descRef = useRef(null);
  const [descOverflow, setDescOverflow] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);

  useEffect(() => {
    setDescExpanded(false);
  }, [active?.id]);

  useEffect(() => {
    const wrap = descWrapRef.current;
    const el = descRef.current;
    if (!wrap || !el) {
      setDescOverflow(false);
      return undefined;
    }
    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 27;
      const full = el.scrollHeight;
      wrap.style.setProperty("--hdmax", `${full}px`);
      setDescOverflow(full > lineHeight * 3 + 2);
    };
    const raf = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(raf);
  }, [description, active?.id]);

  const heroSectionRef = useRef(null);
  const heroHbdRef = useRef(null);
  const heroHxRef = useRef(null);
  const heroBgImgRef = useRef(null);

  const heroArtSrc =
    active?.backdropUrl || active?.posterUrl || active?.poster || null;
  const heroArtUrl = heroArtSrc ? CdnImageAdapter.getBackdropUrl(heroArtSrc) : null;

  const [heroArtReady, setHeroArtReady] = useState(() => hasLoadedMediaUrl(heroArtUrl));
  useLayoutEffect(() => {
    const img = heroBgImgRef.current;
    if (heroArtUrl && (hasLoadedMediaUrl(heroArtUrl) || (img?.complete && img?.naturalWidth > 0))) {
      markMediaUrlLoaded(heroArtUrl);
      setHeroArtReady(true);
    } else {
      setHeroArtReady(false);
    }
  }, [heroArtUrl]);

  /* Scroll-driven parallax & fade matching HomePage. */
  useLayoutEffect(() => {
    const resetHero = () => {
      const hx = heroHxRef.current;
      const hbd = heroHbdRef.current;
      const heroEl = heroSectionRef.current;
      if (hx) {
        hx.style.transform = "";
        hx.style.removeProperty("--o");
      }
      if (hbd) hbd.style.backgroundPosition = "";
      if (heroEl) heroEl.classList.remove("hero--offscreen", "hx-swap");
    };
    if (reduceMotion) {
      resetHero();
      return undefined;
    }
    const applyScroll = () => {
      if (document.documentElement.dataset.detailDirection === "forward") return;
      const y = window.scrollY;
      const hx = heroHxRef.current;
      const hbd = heroHbdRef.current;
      const heroEl = heroSectionRef.current;
      const isOffscreen = y > window.innerHeight * 0.85;
      if (heroEl) {
        heroEl.classList.toggle("hero--offscreen", isOffscreen);
        if (y > 4) heroEl.classList.remove("hx-swap");
      }
      if (!isOffscreen) {
        if (hx) {
          hx.style.transform = `translateY(${y * 0.08}px)`;
          hx.style.setProperty("--o", String(Math.max(0, 1 - y / 340)));
        }
        if (hbd) {
          hbd.style.backgroundPosition = `center ${Math.min(92, 50 + y * 0.02)}%`;
        }
      }
    };
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        applyScroll();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    applyScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [reduceMotion, active?.id]);

  const [swapping, setSwapping] = useState(false);
  const firstSlideRef = useRef(true);
  useEffect(() => {
    if (reduceMotion || firstSlideRef.current) {
      firstSlideRef.current = false;
      return undefined;
    }
    const heroEl = heroSectionRef.current;
    heroEl?.classList.add("hx-swap");
    setSwapping(true);
    let swapDoneTimer;
    const raf = window.requestAnimationFrame(() => {
      setSwapping(false);
      swapDoneTimer = window.setTimeout(() => {
        heroEl?.classList.remove("hx-swap");
      }, 460);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      if (swapDoneTimer) clearTimeout(swapDoneTimer);
      heroEl?.classList.remove("hx-swap");
    };
  }, [index, reduceMotion]);

  const poolIdentity = `${effectivePool[0]?.id || ""}:${total}`;
  const lastPoolIdentity = useRef(poolIdentity);
  useEffect(() => {
    if (lastPoolIdentity.current !== poolIdentity) {
      lastPoolIdentity.current = poolIdentity;
      setIndex(0);
    }
  }, [poolIdentity]);

  const totalRef = useRef(total);
  useEffect(() => {
    totalRef.current = total;
  });
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    if (!mediaType || !active) return;
    setBannerMemory({ ...active, mediaType });
  }, [active, mediaType]);

  const pausedRef = useRef(false);
  const heroTimerRef = useRef(null);
  const armHeroRotation = useCallback(
    function scheduleRotation() {
      if (heroTimerRef.current) clearTimeout(heroTimerRef.current);
      heroTimerRef.current = null;
      if (reduceMotion || totalRef.current <= 1) return;
      heroTimerRef.current = setTimeout(() => {
        heroTimerRef.current = null;
        if (pausedRef.current || document.hidden || window.scrollY > window.innerHeight) {
          scheduleRotation();
          return;
        }
        setIndex((prev) => (prev + 1) % totalRef.current);
      }, BROWSE_DWELL_MS);
    },
    [reduceMotion],
  );

  const goToSlide = useCallback(
    (next) => {
      const tf = totalRef.current;
      if (tf <= 1) return;
      setIndex(((next % tf) + tf) % tf);
      armHeroRotation();
    },
    [armHeroRotation],
  );

  useEffect(() => {
    armHeroRotation();
    return () => {
      if (heroTimerRef.current) clearTimeout(heroTimerRef.current);
      heroTimerRef.current = null;
    };
  }, [armHeroRotation, index, total]);

  const preloadedArtRef = useRef(new Set());
  useEffect(() => {
    effectivePool.forEach((movie) => {
      const src = movie?.backdropUrl || movie?.posterUrl || movie?.poster;
      if (!src || preloadedArtRef.current.has(src)) return;
      preloadedArtRef.current.add(src);
      const url = CdnImageAdapter.getBackdropUrl(src);
      const img = new window.Image();
      img.fetchPriority = "low";
      img.onload = () => markMediaUrlLoaded(url);
      img.src = url;
      if (img.complete && img.naturalWidth > 0) markMediaUrlLoaded(url);
    });
  }, [effectivePool]);

  const touchStartRef = useRef({ x: 0, y: 0 });
  const handleTouchStart = (e) => {
    pausedRef.current = true;
    if (!e.touches || e.touches.length === 0) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };
  const handleTouchEnd = (e) => {
    pausedRef.current = false;
    const start = touchStartRef.current;
    const touch = e.changedTouches && e.changedTouches[0];
    if (!touch || (start.x === 0 && start.y === 0)) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    touchStartRef.current = { x: 0, y: 0 };
    if (Math.abs(dx) > SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      goToSlide(indexRef.current + (dx < 0 ? 1 : -1));
    }
  };

  if (loading && !carried) {
    return (
      <section
        className="hero sk-hero hero-container hero-container--browse skeleton-hero"
        data-sk-scene={resolvedScene}
        aria-hidden="true"
      >
        <div className="hbd sk sk-hbd" />
        <div className="hx">
          <div className="hh"><span className="sk sk-ht" /></div>
          <p className="hm"><span className="sk sk-hm" /></p>
          <div className="hdw">
            <p className="hd sk-hd">
              <span className="sk sk-line" />
              <span className="sk sk-line" />
              <span className="sk sk-line short" />
            </p>
          </div>
          <div className="btns">
            <span className="btn p sk sk-btn" />
            <span className="btn g sk sk-btn sm" />
            <span className="btn g sk sk-btn lg" />
          </div>
        </div>
        <div className="dots glass sk-dots">
          {Array.from({ length: HERO_LIMIT }, (_, i) => (
            <button key={i} type="button" tabIndex={-1} disabled>
              <span className={`sk sk-dot${i ? " dot-idle" : ""}`} />
            </button>
          ))}
        </div>
      </section>
    );
  }
  if (!active) return null;

  return (
    <>
      <motion.section
        ref={heroSectionRef}
        key="browse-hero"
        className={`hero hero-container hero-container--browse${swapping ? " sw" : ""}`}
        data-hero-token={heroToken || undefined}
        data-hero-index={heroIndex}
        role="region"
        aria-label={`Featured ${active.title}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={restoredFromDetail ? { duration: 0 } : { duration: DURATION_2.REVEAL, ease: EASE_2.UI }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseEnter={() => {
          pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
        }}
        onFocus={() => {
          pausedRef.current = true;
        }}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          pausedRef.current = false;
        }}
      >
        <div
          ref={heroHbdRef}
          className="hbd"
          data-art-ready={heroArtReady ? "true" : undefined}
          data-vt={heroToken || undefined}
          style={{
            "--a": hueA,
            "--b": hueB,
            "--hero-art": heroArtUrl ? `url("${heroArtUrl}")` : "none",
          }}
          aria-hidden="true"
        >
          {heroArtUrl ? (
            <span
              className="hbd-art"
              style={{ backgroundImage: `url("${heroArtUrl}")` }}
            />
          ) : null}
        </div>

        {/* Compatibility + preload image; CSS keeps `.hero .hero-bg` hidden while `.hbd-art` paints. */}
        <img
          ref={heroBgImgRef}
          src={heroArtUrl}
          srcSet={CdnImageAdapter.getSrcSet(heroArtSrc, "backdrop")}
          sizes={CdnImageAdapter.getSizes("backdrop")}
          alt={active.title}
          className="hero-bg"
          fetchPriority={index === 0 ? "high" : "auto"}
          loading="eager"
          decoding="async"
          onLoad={() => {
            markMediaUrlLoaded(heroArtUrl);
            setHeroArtReady(true);
          }}
        />

        <div ref={heroHxRef} className="hx">
          <HeroTokenContext.Provider value={heroToken}>
            <div className="hh">
              <HeroTitleLogo movie={active} fetchPriority={index === 0 ? "high" : "auto"} />
            </div>

            {heroMeta && <p className="hm">{heroMeta}</p>}

            {description && (
              <div ref={descWrapRef} className={`hdw${descExpanded ? " exp" : ""}`}>
                <p ref={descRef} id="browse-hero-desc" className="hd">
                  {description}
                </p>
                <button
                  type="button"
                  className="rm"
                  aria-expanded={descExpanded}
                  aria-controls="browse-hero-desc"
                  hidden={!descOverflow}
                  onClick={(event) => {
                    event.stopPropagation();
                    setDescExpanded((prev) => !prev);
                  }}
                >
                  {descExpanded ? "Read less" : "Read more"}
                </button>
              </div>
            )}

            <div className="btns">
              <button
                type="button"
                className="btn p"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(
                    `/watch/${active.id}/${slugify(active.title, { lower: true, strict: true })}`,
                    { state: { movie: active, autoPlay: true } },
                  );
                }}
              >
                <Play size={20} fill="currentColor" stroke="none" aria-hidden="true" />
                {t("home.hero.play")}
              </button>

              <button
                type="button"
                className="btn g"
                data-focus={heroToken || undefined}
                aria-label={t("home.hero.moreInfo")}
                title={t("home.hero.moreInfo")}
                onClick={(e) => {
                  e.stopPropagation();
                  openDetails(active, {
                    sourceElement: heroHbdRef.current,
                    detailToken: heroToken,
                    heroIndex,
                  });
                }}
              >
                <Info size={18} aria-hidden="true" />
                <span>{t("home.hero.details", "Details")}</span>
              </button>

              <button
                type="button"
                className="btn g"
                aria-pressed={isInList(active?.id)}
                aria-label={
                  isInList(active?.id) ? t("home.hero.removeMyList") : t("home.hero.addMyList")
                }
                title={
                  isInList(active?.id) ? t("home.hero.removeMyList") : t("home.hero.addMyList")
                }
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMyList(active);
                }}
              >
                {isInList(active?.id) ? (
                  <>
                    <Check size={18} aria-hidden="true" />
                    <span>{t("home.hero.inMyList", "In My List")}</span>
                  </>
                ) : (
                  <>
                    <Plus size={18} aria-hidden="true" />
                    <span>{t("home.hero.addMyList", "Add to My List")}</span>
                  </>
                )}
              </button>
            </div>
          </HeroTokenContext.Provider>
        </div>

        {hasMultiple && (
          <>
            <div
              className="dots glass hero-dots hero-dots--apple hero-nav"
              role="group"
              aria-label="Featured titles"
            >
              {effectivePool.map((movie, i) => {
                const isActive = i === index % total;
                return (
                  <button
                    type="button"
                    key={movie.id || i}
                    aria-current={isActive ? "true" : undefined}
                    aria-label={`Show ${movie.title}`}
                    className={`hero-dot${isActive ? " hero-dot--active" : ""}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      goToSlide(i);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") event.stopPropagation();
                    }}
                  />
                );
              })}
            </div>
            <p className="hero-live" aria-live="polite" aria-atomic="true">
              {`${active.title}, featured title ${(index % total) + 1} of ${total}`}
            </p>
          </>
        )}
      </motion.section>
      {modalHost}
    </>
  );
}
