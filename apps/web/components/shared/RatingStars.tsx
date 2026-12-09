import { Star } from "lucide-react";

export default function RatingStars({ value = 0, size = 12 }) {
    const rounded = Math.round(Number(value || 0) * 2) / 2;
    return (
        <span className="inline-flex items-center gap-0.5" aria-label={`Rated ${value} out of 5`}>
            {[1, 2, 3, 4, 5].map((n) => (
                <Star
                    key={n}
                    style={{ width: size, height: size }}
                    className={
                        rounded >= n
                            ? "fill-accent text-accent"
                            : rounded >= n - 0.5
                                ? "fill-accent/50 text-accent"
                                : "fill-transparent text-border"
                    }
                />
            ))}
        </span>
    );
}