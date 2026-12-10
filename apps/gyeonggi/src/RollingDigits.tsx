// Animated rolling clock digits (triggers GPU slide-spring whenever a digit changes)
export function RollingDigits({
  value,
  className = '',
}: {
  value: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex overflow-hidden ${className}`}>
      {value.split('').map((ch, idx) => (
        <span key={`${idx}-${ch}`} className="digit-roll">
          {ch}
        </span>
      ))}
    </span>
  );
}
