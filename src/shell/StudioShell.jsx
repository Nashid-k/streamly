import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import OfflineBanner from "../components/OfflineBanner";
import { pageVariants } from "../design-system/motion";
import { CommandPalette } from "./CommandPalette";
import { StudioFooter } from "./StudioFooter";
import { TopNav } from "./TopNav";

export function StudioShell({ children, mainRef }) {
  const { pathname } = useLocation();
  const shellRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const handleScroll = useCallback((e) => {
    setScrolled(e.currentTarget.scrollTop > 28);
  }, []);

  useEffect(() => {
    if (shellRef.current) {
      if (typeof shellRef.current.scrollTo === "function") {
        shellRef.current.scrollTo({ top: 0, behavior: "auto" });
      } else {
        shellRef.current.scrollTop = 0;
      }
    }
    setScrolled(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div ref={shellRef} className="st-shell" onScroll={handleScroll}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <TopNav scrolled={scrolled} onOpenPalette={() => setPaletteOpen(true)} />
      <OfflineBanner />
      <main ref={mainRef} id="main-content" tabIndex={-1} className="st-main">
        <motion.div
          key={pathname}
          variants={pageVariants}
          initial="initial"
          animate="animate"
        >
          {children}
        </motion.div>
      </main>
      <StudioFooter />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
