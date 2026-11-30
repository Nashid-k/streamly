import HomeCard from "../home/HomeCard";

/* ── Details-page title rail ──────────────────────────────────────────────
   One horizontal strip of HomeCards for the two context rails the details
   page adds beside "You Might Also Like": a franchise's parts ("Part of …")
   and a studio's catalogue ("More from …").

   It exists so those two rows share ONE geometry with home: the canonical
   `.cw > .cd > .po` card, capped six-card stagger, delayed play affordance
   and the same A → B → C poster morph on click. `currentId` marks the title
   the viewer is already on; its frosted "You're here" chip keeps it from
   being mistaken for another unwatched part. */
export default function DetailTitleRail({
  titles,
  currentId = null,
  badgeLabel = "You're here",
  ariaLabel,
  railKey = "detail",
}) {
  if (!Array.isArray(titles) || titles.length === 0) return null;
  const label = ariaLabel || `Titles in ${railKey}`;
  return (
    <div className="detail-rail rail" role="list" aria-label={label} data-detail-rail={label}>
      {titles.map((title, idx) => {
        const isCurrent = currentId != null && String(title.id) === String(currentId);
        return (
          <HomeCard
            key={title.id}
            movie={title}
            detailToken={`${railKey}:${idx}:${title.id}`}
            index={idx}
            cardRole="listitem"
            badgeLabel={isCurrent ? badgeLabel : undefined}
          />
        );
      })}
    </div>
  );
}
