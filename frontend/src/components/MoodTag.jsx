export default function MoodTag({ mood }) {
  if (!mood) return null;

  return (
    <span
      className="mood-tag"
      style={{ '--mood-tint': mood.tint }}
    >
      <span aria-hidden="true">{mood.emoji}</span>
      {mood.label}
    </span>
  );
}
