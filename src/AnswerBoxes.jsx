const Boxes = ({ look, count, shown, cursor, className = "" }) => (
  <span className={`ff-boxes ff-${look} ${className}`}>
    {Array.from({ length: count }, (_, i) => (
      <span key={i} className="ff-box">
        {shown[i]}
        {cursor === i && <span aria-hidden="true" className="ff-cursor" />}
      </span>
    ))}
  </span>
);

// One box per digit: what's typed, or the answer once the card is revealed.
// A wrong answer stays in red, with the right one in green above it.
export default function AnswerBoxes({ answer, entry, status, revealed }) {
  const digits = String(answer);
  const look = status ?? (revealed ? "revealed" : "typing");
  return (
    <span className="ff-answer">
      {look === "wrong" && <Boxes look="correct" className="ff-above" count={digits.length} shown={digits} />}
      <Boxes look={look} count={digits.length} shown={look === "revealed" ? digits : entry}
        cursor={look === "typing" ? entry.length : null} />
    </span>
  );
}
