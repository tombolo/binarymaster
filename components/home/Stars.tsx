export function Stars({ n }: { n: number }) {
  return (
    <span className="stars">
      {"★".repeat(n)}
      {"☆".repeat(5 - n)}
    </span>
  );
}
