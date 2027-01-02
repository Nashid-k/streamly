import React from "react";
import { MediaCard } from "./MediaCard";

export function TopTenCard({ rank, item, onSelect, onPlay }) {
  return (
    <div className="st-top10-card">
      <span className="st-top10-rank" aria-hidden="true">
        {rank}
      </span>
      <MediaCard item={item} variant="poster" onSelect={onSelect} onPlay={onPlay} />
    </div>
  );
}
