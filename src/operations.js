// Each operation's name and signature color (kit --math-* tokens), keyed by a card's visual.type.
// A card follows its OWN operation, not the active tab, so a subtraction question
// reads math-mix-addsub in every tab and mode.
export const OPS = {
  add: { label: 'Addition', symbol: '+', border: 'border-math-add', text: 'text-math-add', bg: 'bg-math-add',
    tint: 'bg-[color:color-mix(in_srgb,var(--math-add)_8%,white)] border-[color:color-mix(in_srgb,var(--math-add)_40%,white)]' },
  sub: { label: 'Subtraction', symbol: '−', border: 'border-math-mix-addsub', text: 'text-math-mix-addsub', bg: 'bg-math-mix-addsub',
    tint: 'bg-[color:color-mix(in_srgb,var(--math-mix-addsub)_8%,white)] border-[color:color-mix(in_srgb,var(--math-mix-addsub)_40%,white)]' },
  mult: { label: 'Multiplication', symbol: '×', border: 'border-math-mult', text: 'text-math-mult', bg: 'bg-math-mult',
    tint: 'bg-[color:color-mix(in_srgb,var(--math-mult)_8%,white)] border-[color:color-mix(in_srgb,var(--math-mult)_40%,white)]' },
  div: { label: 'Division', symbol: '÷', border: 'border-math-mix-multdiv', text: 'text-math-mix-multdiv', bg: 'bg-math-mix-multdiv',
    tint: 'bg-[color:color-mix(in_srgb,var(--math-mix-multdiv)_8%,white)] border-[color:color-mix(in_srgb,var(--math-mix-multdiv)_40%,white)]' },
};

export const SET_NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
export const UP_TO = [5, 10, 15, 20]; // numbers 1–5, 1–10…
export const DEFAULT_UP_TO = 10;
export const TEST_LENGTHS = [10, 20, 30, 40, 50, null]; // null: every question in the chosen sets

const setName = ({ op, n }) => `${OPS[op].symbol}${n}`;
export const listSets = (sets) => {
  const shown = sets.slice(0, 8).map(setName).join(', ');
  return sets.length > 8 ? `${shown} and ${sets.length - 8} more` : shown;
};
