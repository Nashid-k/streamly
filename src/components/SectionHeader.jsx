import { motion } from "framer-motion";
import { DURATION, EASE_OUT } from "../constants/motion";

export default function SectionHeader({
  title,
  subtitle,
  count,
  actions,
  style: overrideStyle,
}) {
  return (
    <div




    >
      <div>
        <h2 className="section-title">
          {title}
        </h2>
        {count !== undefined && (
          <span

          >
            ({count})
          </span>
        )}
        {subtitle && (
          <span

          >
            {subtitle}
          </span>
        )}
      </div>
      {actions && <div>{actions}</div>}
    </div>
  );
}
