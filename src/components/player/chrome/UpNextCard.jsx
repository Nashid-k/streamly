// Up Next post-roll card matching player v4:
// - .nxt container with dark obsidian styling (#0d1219, border, shadow)
// - <small>Up next in <span id="nxc">{seconds}</span>s</small>
// - <b id="nxl">{epLabel}</b>
// - Hairline countdown indicator
// - .nxt-a action buttons: .nxb (Play now) and .nxb.sec (Cancel)
export default function UpNextCard({ upNext, upNextMs, onPlayNow, onCancel }) {
  const seconds = Math.max(1, Math.round((Number(upNextMs) || 0) / 1000));
  const epLabel = upNext?.title
    ? `E${upNext.number} · ${upNext.title}`
    : `Episode ${upNext?.number}`;

  return (
    <>
      {upNext && (
        <div
          key="np-upnext"
          id="nxt"
          className="nxt np-upnext"
          role="complementary"
          aria-label={`Up Next: playing in ${seconds} seconds`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="np-upnext-copy">
            <small>
              Up next in <span id="nxc">{seconds}</span>s
            </small>
            <b id="nxl" className="np-upnext-title">
              {epLabel}
            </b>
          </div>

          <div className="np-upnext-bar" aria-hidden="true">
            <div
              className="np-upnext-countdown"
              style={{ animationDuration: `${Math.max(0, Number(upNextMs) || 0)}ms` }}
            />
          </div>

          <div className="nxt-a">
            <button
              type="button"
              className="nxb"
              id="nxgo"
              onClick={() => onPlayNow(upNext.number)}
            >
              Play now
            </button>
            <button type="button" className="nxb sec" id="nxno" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
