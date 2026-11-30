import { useCallback, useLayoutEffect, useRef, useState, memo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { MotionLeaf } from "./MotionLeaf";
import slugify from "slugify";
import { CdnImageAdapter } from "../api/cdnImageAdapter";
import RailArrow from "./RailArrow";

const castContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04, delayChildren: 0.1 },
  },
};

const CastRail = memo(function CastRail({ cast }) {
  const railRef = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  // Inside the component, never at module scope: MotionLeaf reads the motion
  // preference through hooks, which only exist during a render.
  const L = new MotionLeaf();
  const castItemVariants = {
    hidden: { opacity: 0, scale: 0.85, y: 12 },
    show: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: L.Spring.LIFT,
    },
  };

  const updateArrows = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useLayoutEffect(() => {
    updateArrows();
  }, [updateArrows, cast]);

  const scroll = useCallback((dir) => {
    railRef.current?.scrollBy({
      left: dir === "left" ? -400 : 400,
      behavior: "smooth",
    });
  }, []);

  if (!cast || cast.length === 0) return null;

  return (
    <section className="dp-cast sh" aria-label="Cast">
      <div className="dp-cast__head sh-head">
        <h2>Cast</h2>
      </div>
      <div className="dp-cast__track">
        {canLeft && (
          <RailArrow
            dir="left"
            onClick={() => scroll("left")}
            revealOnHover
            hoverClass="group-hover/cast:opacity-100"
            iconSize={36}
            label="Cast"
          />
        )}
        <motion.ul
          ref={railRef}
          variants={castContainerVariants}
          initial="hidden"
          animate="show"
          onScroll={updateArrows}
          className="cast"
        >
          {cast.map((member) => {
            const m =
              typeof member === "string"
                ? { id: null, name: member, character: "", profileUrl: null }
                : member;
            const monogram = (m.name || "?")
              .trim()
              .split(/\s+/)
              .map((word) => word.charAt(0))
              .join("")
              .slice(0, 2)
              .toUpperCase();
            const person = (
              <>
                <span className="face">
                  {m.profileUrl ? (
                    <>
                      <img
                        src={CdnImageAdapter.getAvatarUrl(
                          // profileUrl may be a full URL or a path — extract just the path
                          m.profileUrl.includes("image.tmdb.org")
                            ? m.profileUrl.replace(/.*\/t\/p\/\w+/, "")
                            : m.profileUrl,
                        )}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onLoad={(event) => event.currentTarget.classList.add("ok")}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                          const sibling = event.currentTarget.nextElementSibling;
                          if (sibling) sibling.style.display = "grid";
                        }}
                      />
                      <span className="face-fallback" aria-hidden="true" style={{ display: "none" }}>
                        {monogram}
                      </span>
                    </>
                  ) : (
                    <span className="face-fallback" aria-hidden="true">
                      {monogram}
                    </span>
                  )}
                </span>
                <b>{m.name}</b>
                {m.character ? <small>{m.character}</small> : null}
              </>
            );
            return (
              <motion.li key={m.id || m.name} variants={castItemVariants}>
                {m.id ? (
                  <Link
                    to={`/person/${m.id}/${slugify(m.name, { lower: true, strict: true })}`}
                    className="cast-person"
                  >
                    {person}
                  </Link>
                ) : (
                  person
                )}
              </motion.li>
            );
          })}
        </motion.ul>
        {canRight && (
          <RailArrow
            dir="right"
            onClick={() => scroll("right")}
            revealOnHover
            hoverClass="group-hover/cast:opacity-100"
            iconSize={36}
            label="Cast"
          />
        )}
      </div>
    </section>
  );
});

export default CastRail;
