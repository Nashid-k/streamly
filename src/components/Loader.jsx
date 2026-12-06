import { StreamlyLoader } from "./StreamlyLoader";

/* 2.0 Loading adapter — global floating spinners are gone (never in 2.0);
   button/inline states use either compact monochrome arcs or 2.0 skeletal
   surfaces matching streamly_2.0.html. */

export default function Loader({ variant = "page", size }) {
  if (variant === "global") return null;

  if (variant === "button") {
    const dimensions = size || 16;
    return (
      <span>
        <StreamlyLoader size={dimensions} label="" />
      </span>
    );
  }

  if (variant === "inline") {
    return (
      <div
        className="sk"
        aria-hidden="true"

      />
    );
  }

  return (
    <div

      aria-busy="true"
    >
      <div className="sk" />
      <div

      >
        {Array.from({ length: 8 }, (_, idx) => (
          <div key={idx}>
            <div className="sk" />
            <div className="sk" />
          </div>
        ))}
      </div>
    </div>
  );
}
