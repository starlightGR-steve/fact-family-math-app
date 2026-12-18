import { useState } from "react";

const EMPTY = { cardId: null, entry: "", status: null };

// What the child has typed for the current card. Nothing is checked until submit, which
// marks it "correct" or "wrong" and leaves it on the card.
export default function useTypedAnswer({ cardId, answer, locked, onSubmit }) {
  // Kept with its card, so a new card never shows the last card's typing, even for a frame
  const [typed, setTyped] = useState(EMPTY);
  const { entry, status } = typed.cardId === cardId ? typed : EMPTY; // status: null | "correct" | "wrong"

  const press = (key) => {
    if (locked || status) return;
    const next = key === "clear" ? "" : key === "backspace" ? entry.slice(0, -1) : entry + key;
    if (next.length <= String(answer).length) setTyped({ cardId, entry: next, status: null });
  };

  const submit = () => {
    if (locked || status || !entry) return;
    const correct = Number(entry) === answer;
    setTyped({ cardId, entry, status: correct ? "correct" : "wrong" });
    onSubmit(entry, correct);
  };

  return { entry, status, press, submit, reset: () => setTyped(EMPTY) };
}
