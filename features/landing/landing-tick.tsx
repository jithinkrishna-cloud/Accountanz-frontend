import { Check } from "lucide-react";

/** The landing page's round tick. An icon, not the ✓ character, so it sits dead centre whatever the font. */
export function LpTick() {
  return (
    <span className="lp-tick" aria-hidden>
      <Check className="lp-tick-icon" strokeWidth={3.25} />
    </span>
  );
}
