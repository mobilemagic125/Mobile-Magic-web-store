import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAverage } from "@/lib/reviews";

interface StarRatingProps {
  /** 0 to 5. Halves are drawn when the average lands on one. */
  value: number;
  size?: number;
  className?: string;
}

/**
 * The stars a shopper reads. A half star is a clipped full star, so a 4.5 shows
 * four and a half rather than rounding up to five.
 */
const StarRating = ({ value, size = 14, className }: StarRatingProps) => {
  const safe = Math.min(5, Math.max(0, Number.isFinite(value) ? value : 0));
  const rounded = Math.round(safe * 2) / 2;

  return (
    <span
      dir="ltr"
      role="img"
      aria-label={`${formatAverage(safe)} من 5 نجوم`}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = rounded >= star ? 1 : rounded >= star - 0.5 ? 0.5 : 0;
        return (
          <span
            key={star}
            className="relative inline-block shrink-0"
            style={{ width: size, height: size }}
          >
            <Star
              size={size}
              strokeWidth={0}
              fill="currentColor"
              aria-hidden="true"
              className="absolute inset-0 text-border"
            />
            {fill > 0 && (
              <span
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star
                  size={size}
                  strokeWidth={0}
                  fill="currentColor"
                  aria-hidden="true"
                  className="text-amber-400"
                />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
};

interface StarPickerProps {
  value: number;
  onChange: (value: number) => void;
  size?: number;
  className?: string;
}

/** The stars a customer taps. Keyboard and screen readers get the same answer. */
export const StarPicker = ({ value, onChange, size = 34, className }: StarPickerProps) => {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;

  return (
    <div
      dir="ltr"
      role="radiogroup"
      aria-label="عدد النجوم"
      className={cn("inline-flex items-center gap-1", className)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} من 5 نجوم`}
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          onFocus={() => setHovered(star)}
          onBlur={() => setHovered(0)}
          onClick={() => onChange(star)}
          className="p-1 rounded-lg transition hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <Star
            size={size}
            strokeWidth={1.5}
            className={shown >= star ? "text-amber-400" : "text-border"}
            fill={shown >= star ? "currentColor" : "none"}
          />
        </button>
      ))}
    </div>
  );
};

export default StarRating;
