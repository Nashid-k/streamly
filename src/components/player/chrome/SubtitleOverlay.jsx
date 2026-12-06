// The active subtitle line matching player v4:
// - .capw wrapper with lift calculation above controls (--lift)
// - .cap container with font size calc(1.35em * var(--cz, 1)) and colour var(--cc, var(--white))
// - .cl caption line with text shadow, box, or outline based on data-cb
export default function SubtitleOverlay({
  text,
  controlsVisible,
  size: _size = 1,
  background: _background = 1,
  subBgStyle,
  fontFamily,
  color,
  scale = 100,
}) {
  const cbMode = subBgStyle || (_background === 2 ? "box" : _background === 3 ? "outline" : "shadow");
  const sizeScale = (Number(scale) || 100) / 100;
  // If a custom scale is provided outside default 100%, adjust font size
  const customFontSize =
    sizeScale !== 1 ? `calc(1.35em * var(--cz, 1) * ${sizeScale.toFixed(2)})` : undefined;

  return (
    <div
      className={["capw", controlsVisible ? "lifted" : ""].filter(Boolean).join(" ")}
      data-cb={cbMode}
      aria-hidden="true"
    >
      <div
        className="cap np-subtitle"
        id="cap"
        data-cb={cbMode}
        style={{
          fontFamily: fontFamily || undefined,
          color: color || undefined,
          fontSize: customFontSize,
        }}
      >
        {text ? (
          <div key={text} className="cl" data-cb={cbMode}>
            {text}
          </div>
        ) : null}
      </div>
    </div>
  );
}
