import KidButton from "./KidButton.jsx";

// Standard number keypad order. It never changes, so children learn where each number is.
const KEYS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "clear", "0", "backspace"];
// Same drawing as the Math Speed Trainer's backspace key.
const BACKSPACE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ff-key-icon">
    <path d="M9 5h12v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" />
  </svg>
);
const FACE = { clear: "Clear", backspace: BACKSPACE };
const LABEL = { clear: "Clear", backspace: "Backspace" };

export default function Keypad({ onKey, disabled }) {
  return (
    <div role="group" aria-label="Number keypad" className="ff-keypad">
      {KEYS.map((key) => (
        // "up" lets a finger slide a little without losing the tap
        <KidButton key={key} on="up" disabled={disabled} onPress={() => onKey(key)}
          onMouseDown={(e) => e.preventDefault()} // keep focus off the keys, so Enter still means "next"
          aria-label={LABEL[key] ?? key} className={`ff-key ff-key-${key}`}>
          {FACE[key] ?? key}
        </KidButton>
      ))}
    </div>
  );
}
