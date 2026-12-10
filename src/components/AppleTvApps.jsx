import React from "react";
import { ROUTES, buildProviderHref } from "../constants/routes";

export const APPLETV_APPS = [
  {
    id: "apple-tv",
    name: "Apple TV+",
    inDock: true,
    tmdbProviderId: 350,
    brandColor: "#ffffff",
    brandGradient: "linear-gradient(120deg, #0b1924 0%, #103244 46%, #1f4d5e 100%)",
    to: buildProviderHref("apple-tv"),
  },
  {
    id: "netflix",
    name: "Netflix",
    inDock: true,
    tmdbProviderId: 8,
    brandColor: "#e50914",
    brandGradient: "linear-gradient(120deg, #1a0608 0%, #4d090f 52%, #7a0f18 100%)",
    to: buildProviderHref("netflix"),
  },
  {
    id: "disney-plus",
    name: "Disney+",
    inDock: true,
    tmdbProviderId: 337,
    brandColor: "#113ccf",
    brandGradient: "linear-gradient(120deg, #061233 0%, #0d2b6b 52%, #14499e 100%)",
    to: buildProviderHref("disney-plus"),
  },
  {
    id: "prime-video",
    name: "Prime Video",
    inDock: true,
    tmdbProviderId: 9,
    brandColor: "#00a8e1",
    brandGradient: "linear-gradient(120deg, #061826 0%, #0b3c5e 52%, #0d6294 100%)",
    to: buildProviderHref("prime-video"),
  },
  {
    id: "max",
    name: "Max",
    inDock: true,
    tmdbProviderId: 1899,
    brandColor: "#002be7",
    brandGradient: "linear-gradient(120deg, #070b29 0%, #131f6b 52%, #24389c 100%)",
    to: buildProviderHref("max"),
  },
  {
    id: "hulu",
    name: "Hulu",
    inDock: true,
    tmdbProviderId: 15,
    brandColor: "#1ce783",
    brandGradient: "linear-gradient(120deg, #071f14 0%, #0e4a2f 52%, #167a4d 100%)",
    to: buildProviderHref("hulu"),
  },
  {
    id: "paramount-plus",
    name: "Paramount+",
    inDock: false,
    tmdbProviderId: 531,
    brandColor: "#0064ff",
    brandGradient: "linear-gradient(120deg, #06142e 0%, #0d3273 52%, #1754b8 100%)",
    to: buildProviderHref("paramount-plus"),
  },
  {
    id: "peacock",
    name: "Peacock",
    inDock: false,
    tmdbProviderId: 386,
    brandColor: "#ffca00",
    brandGradient: "linear-gradient(120deg, #17171a 0%, #2d2d36 55%, #42424f 100%)",
    to: buildProviderHref("peacock"),
  },
  {
    id: "crunchyroll",
    name: "Crunchyroll",
    inDock: false,
    tmdbProviderId: 283,
    brandColor: "#f47521",
    brandGradient: "linear-gradient(120deg, #241106 0%, #6b2e0b 52%, #a84812 100%)",
    to: buildProviderHref("crunchyroll"),
  },
  {
    id: "mubi",
    name: "MUBI",
    inDock: false,
    tmdbProviderId: 11,
    brandColor: "#2d37ff",
    brandGradient: "linear-gradient(120deg, #0a0d26 0%, #161d5c 52%, #273299 100%)",
    to: buildProviderHref("mubi"),
  },
  {
    id: "apple-music",
    name: "Music",
    inDock: false,
    brandColor: "#ff375f",
    to: ROUTES.MUSIC,
  },
  {
    id: "youtube-premium",
    name: "YouTube Premium",
    inDock: false,
    tmdbProviderId: 188,
    brandColor: "#ff0033",
    brandGradient: "linear-gradient(120deg, #1f0509 0%, #5c0a17 52%, #a31026 100%)",
    to: buildProviderHref("youtube-premium"),
  },
  {
    id: "settings",
    name: "Settings",
    inDock: false,
    brandColor: "#8e8e93",
    to: ROUTES.SETTINGS,
  },
];

export function LayeredProviderArtwork({ id }) {
  switch (id) {
    case "apple-tv":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(165deg, #22252c 0%, #090a0d 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <defs>
              <radialGradient id="atvGlow" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="rgba(140, 180, 255, 0.22)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
            </defs>
            <rect width="400" height="240" fill="url(#atvGlow)" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <g transform="translate(120, 74)" fill="#FFFFFF">
              <path
                d="M40.5 23.2c-.1-8.5 6.9-12.6 7.2-12.8-3.9-5.8-10.1-6.5-12.2-6.6-5.2-.5-10.2 3.1-12.8 3.1-2.7 0-6.8-3-11.2-2.9-5.7.1-11 3.3-13.9 8.5-6 10.4-1.5 25.8 4.2 34.2 2.8 4.1 6.2 8.7 10.6 8.5 4.3-.2 5.9-2.8 11.1-2.8 5.2 0 6.6 2.8 11.2 2.7 4.6-.1 7.5-4.2 10.3-8.3 3.3-4.8 4.6-9.4 4.7-9.7-.1-.1-9.1-3.5-9.2-13.9zM32.1 4.1c2.3-2.8 3.9-6.7 3.5-10.6-3.4.1-7.5 2.3-9.9 5.1-2.2 2.5-4.1 6.5-3.6 10.3 3.8.3 7.7-1.9 10-4.8z"
                transform="translate(0, 14)"
              />
              <text
                x="62"
                y="68"
                fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
                fontSize="66"
                fontWeight="600"
                letterSpacing="-2"
              >
                tv+
              </text>
            </g>
          </svg>
        </>
      );

    case "netflix":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(180deg, #121214 0%, #000000 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <defs>
              <radialGradient id="nfGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(229, 9, 20, 0.25)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
            </defs>
            <rect width="400" height="240" fill="url(#nfGlow)" />
            <path d="M156 44h27v152c-9-2-18-3-27-3V44z" fill="#b1060f" />
            <path d="M217 44h27v149c-9 0-18 1-27 3V44z" fill="#b1060f" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <path d="M156 44h27l61 149c-9 0-18 1-27 3L156 44z" fill="#e50914" />
          </svg>
        </>
      );

    case "disney-plus":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{
              background: "radial-gradient(ellipse at 50% 20%, #113ccf 0%, #06185c 58%, #020824 100%)",
            }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <defs>
              <linearGradient id="dArc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00d4ff" stopOpacity="0" />
                <stop offset="50%" stopColor="#80eaff" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.9" />
              </linearGradient>
            </defs>
            <path
              d="M104 114c44-52 138-52 186-2"
              fill="none"
              stroke="url(#dArc)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <text
              x="190"
              y="148"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Georgia, 'Times New Roman', serif"
              fontSize="48"
              fontWeight="700"
              fontStyle="italic"
            >
              Disney
            </text>
            <path d="M286 118v24M274 130h24" stroke="#80eaff" strokeWidth="5.5" strokeLinecap="round" />
          </svg>
        </>
      );

    case "prime-video":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(165deg, #00a8e1 0%, #06639e 58%, #032c4f 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <circle cx="200" cy="120" r="92" fill="rgba(255,255,255,0.08)" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <text
              x="200"
              y="122"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
              fontSize="50"
              fontWeight="700"
              letterSpacing="-1.2"
            >
              prime
            </text>
            <path d="M142 146c36 22 80 22 114 0" fill="none" stroke="#FFFFFF" strokeWidth="6.5" strokeLinecap="round" />
            <path
              d="M248 139l12 7-6 12"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </>
      );

    case "max":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{
              background: "radial-gradient(circle at 50% 45%, #0038ff 0%, #001899 58%, #000a47 100%)",
            }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <circle cx="200" cy="120" r="88" fill="rgba(120, 175, 255, 0.14)" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <text
              x="200"
              y="142"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
              fontSize="72"
              fontWeight="800"
              letterSpacing="-3"
            >
              max
            </text>
            <circle cx="204" cy="126" r="6" fill="#0038ff" />
          </svg>
        </>
      );

    case "hulu":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(160deg, #1ce783 0%, #10b865 55%, #096b3a 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <circle cx="200" cy="120" r="88" fill="rgba(255,255,255,0.1)" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <text
              x="200"
              y="142"
              textAnchor="middle"
              fill="#041f12"
              fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
              fontSize="68"
              fontWeight="800"
              letterSpacing="-2.5"
            >
              hulu
            </text>
          </svg>
        </>
      );

    case "paramount-plus":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(165deg, #0064ff 0%, #0038a8 58%, #00185c 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <path d="M148 164l52-70 52 70H148z" fill="rgba(255,255,255,0.2)" />
            {[-50, -34, -18, 0, 18, 34, 50].map((deg) => (
              <circle
                key={deg}
                cx={200 + Math.sin((deg * Math.PI) / 180) * 66}
                cy={124 - Math.cos((deg * Math.PI) / 180) * 62}
                r="3.2"
                fill="#FFFFFF"
              />
            ))}
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <path d="M158 162l42-58 42 58H158z" fill="#FFFFFF" />
            <path d="M276 92v26M263 105h26" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </>
      );

    case "peacock":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(165deg, #1b1b21 0%, #08080a 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            {[
              { cx: 258, cy: 76, fill: "#ffd200" },
              { cx: 276, cy: 94, fill: "#ff7300" },
              { cx: 282, cy: 118, fill: "#e51937" },
              { cx: 276, cy: 142, fill: "#9b36b8" },
              { cx: 258, cy: 160, fill: "#0095ff" },
              { cx: 236, cy: 168, fill: "#00c853" },
            ].map((d) => (
              <circle key={d.fill} cx={d.cx} cy={d.cy} r="9.5" fill={d.fill} />
            ))}
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <text
              x="172"
              y="138"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
              fontSize="38"
              fontWeight="700"
              letterSpacing="-1"
            >
              peacock
            </text>
          </svg>
        </>
      );

    case "crunchyroll":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(165deg, #ff8829 0%, #f47521 55%, #bf4304 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <circle cx="200" cy="120" r="64" fill="#FFFFFF" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <circle cx="212" cy="120" r="42" fill="#f47521" />
            <circle cx="228" cy="108" r="14" fill="#FFFFFF" />
          </svg>
        </>
      );

    case "mubi":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(165deg, #001489 0%, #000a47 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <circle cx="136" cy="96" r="9.5" fill="#FFFFFF" />
            <circle cx="136" cy="120" r="9.5" fill="#FFFFFF" />
            <circle cx="136" cy="144" r="9.5" fill="#FFFFFF" />
            <circle cx="160" cy="108" r="9.5" fill="#FFFFFF" />
            <circle cx="160" cy="132" r="9.5" fill="#FFFFFF" />
            <circle cx="184" cy="120" r="9.5" fill="#FFFFFF" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <text
              x="252"
              y="132"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
              fontSize="34"
              fontWeight="700"
              letterSpacing="2"
            >
              MUBI
            </text>
          </svg>
        </>
      );

    case "apple-music":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{ background: "linear-gradient(165deg, #fc5c73 0%, #fa243c 54%, #c91230 100%)" }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <circle cx="200" cy="120" r="88" fill="rgba(255,255,255,0.08)" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <path
              d="M242 56l-70 15.5c-3.5.8-6 3.9-6 7.5v74.2c-4.4-2.1-9.6-2.9-15-1.9-11.2 2-19.1 11.4-17.6 20.9 1.5 9.6 11.8 15.7 23 13.7 10.2-1.8 17.6-9.8 17.6-18.5V101l60-13.2v52.4c-4.4-2.1-9.6-2.9-15-1.9-11.2 2-19.1 11.4-17.6 20.9 1.5 9.6 11.8 15.7 23 13.7 10.2-1.8 17.6-9.8 17.6-18.5V63.4c0-4.7-4.4-8.4-10-7.4z"
              fill="#FFFFFF"
            />
          </svg>
        </>
      );

    case "youtube-premium":
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{
              background:
                "radial-gradient(circle at 50% 35%, #2b0910 0%, #140609 62%, #090305 100%)",
            }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <circle cx="200" cy="106" r="78" fill="rgba(255, 0, 51, 0.16)" />
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <rect x="132" y="64" width="136" height="90" rx="24" fill="#ff0033" />
            <path d="M186 91l40 18-40 18V91z" fill="#FFFFFF" />
            <text
              x="200"
              y="186"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
              fontSize="24"
              fontWeight="700"
              letterSpacing="-0.3"
            >
              YouTube Premium
            </text>
          </svg>
        </>
      );

    case "settings": {
      const teeth = Array.from({ length: 12 }, (_, i) => i * 30);
      const outerTicks = Array.from({ length: 24 }, (_, i) => i * 15);
      return (
        <>
          <div
            className="tv-icon-layer tv-icon-layer--bg"
            style={{
              background:
                "radial-gradient(circle at 28% 20%, rgba(255,255,255,0.45) 0%, transparent 52%), linear-gradient(165deg, #cfd4dc 0%, #8f95a0 48%, #525761 100%)",
            }}
          />
          <svg className="tv-icon-layer tv-icon-layer--mid" viewBox="0 0 400 240">
            <defs>
              <radialGradient id="tvos27Well" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#2b2f38" />
                <stop offset="72%" stopColor="#181a20" />
                <stop offset="100%" stopColor="#101216" />
              </radialGradient>
            </defs>
            <circle
              cx="200"
              cy="120"
              r="82"
              fill="url(#tvos27Well)"
              stroke="rgba(255,255,255,0.42)"
              strokeWidth="2.5"
            />
            <circle
              cx="200"
              cy="120"
              r="73"
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1.5"
            />
            {outerTicks.map((deg) => (
              <rect
                key={deg}
                x="198.5"
                y="43"
                width="3"
                height="7"
                rx="1.2"
                fill="rgba(255,255,255,0.28)"
                transform={`rotate(${deg} 200 120)`}
              />
            ))}
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--depth" viewBox="0 0 400 240">
            <defs>
              <linearGradient id="tvos27GearMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="48%" stopColor="#cdd3dd" />
                <stop offset="100%" stopColor="#848b97" />
              </linearGradient>
              <linearGradient id="tvos27GearInner" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#262932" />
                <stop offset="100%" stopColor="#15171c" />
              </linearGradient>
            </defs>
            <g fill="url(#tvos27GearMetal)">
              {teeth.map((deg) => (
                <path
                  key={deg}
                  d="M191 52h18l3 16h-24z"
                  transform={`rotate(${deg} 200 120)`}
                />
              ))}
              <circle cx="200" cy="120" r="56" />
            </g>
            <circle
              cx="200"
              cy="120"
              r="41"
              fill="url(#tvos27GearInner)"
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1.5"
            />
            {[0, 120, 240].map((deg) => (
              <rect
                key={deg}
                x="194"
                y="78"
                width="12"
                height="36"
                rx="4"
                fill="url(#tvos27GearMetal)"
                transform={`rotate(${deg} 200 120)`}
              />
            ))}
          </svg>
          <svg className="tv-icon-layer tv-icon-layer--fg" viewBox="0 0 400 240">
            <defs>
              <linearGradient id="tvos27GlassCap" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#d4dae4" />
                <stop offset="100%" stopColor="#9aa1ae" />
              </linearGradient>
            </defs>
            <circle
              cx="200"
              cy="120"
              r="24"
              fill="url(#tvos27GlassCap)"
              stroke="rgba(255,255,255,0.75)"
              strokeWidth="1.5"
            />
            <circle cx="200" cy="120" r="10.5" fill="#1b1e25" />
            <ellipse cx="195" cy="111" rx="9" ry="4.5" fill="rgba(255,255,255,0.55)" />
          </svg>
        </>
      );
    }

    default:
      return null;
  }
}
