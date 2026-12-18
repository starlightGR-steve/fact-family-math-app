import ChoicePills from './ChoicePills.jsx';
import { OPS, SET_NUMBERS, TEST_LENGTHS, UP_TO, listSets } from './operations.js';

const countSets = (count) => `${count} ${count === 1 ? 'set' : 'sets'} chosen`;
const CARD = 'bg-white rounded-3xl border-2 border-ps-border shadow-sm p-4';
const UTILITY = 'rounded-[6px] bg-ps-border text-ps-text font-bold min-h-[44px] px-4 text-[14px]';

// Pick the sets (an operation plus a number 1–20), how high they go, and how many questions.
export default function TestSetup({ picked, onPick, upTo, onUpTo, length, onLength, onStart }) {
  const has = (op, n) => picked.some((s) => s.op === op && s.n === n);
  const without = (op) => picked.filter((s) => s.op !== op);
  const toggle = (op, n) => onPick(has(op, n)
    ? picked.filter((s) => s.op !== op || s.n !== n)
    : [...picked, { op, n }]);

  return (
    <div className="ff-stack">
      <div className="ff-scroll">
        <h2 className="text-[20px] sm:text-[24px] font-bold leading-tight mb-1">Test Yourself</h2>
        <p className="text-[18px] text-ps-neutral mb-4">Tap any sets to add them to your test. You can mix operations.</p>
        <div className="flex flex-col gap-4">
          {Object.entries(OPS).map(([op, m]) => (
            <section key={op} aria-label={m.label} className={CARD}>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span aria-hidden="true" className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-[30px] leading-none font-bold ${m.bg}`}>{m.symbol}</span>
                <div className="flex-1">
                  <h3 className="text-[20px] sm:text-[22px] font-bold leading-tight">{m.label}</h3>
                  <div className="text-[14px] text-ps-neutral">{countSets(picked.filter((s) => s.op === op).length)}</div>
                </div>
                <div className="flex gap-2">
                  <button type="button" aria-label={`Select all ${m.label}`} className={UTILITY}
                    onClick={() => onPick([...without(op), ...SET_NUMBERS.map((n) => ({ op, n }))])}>Select all</button>
                  <button type="button" aria-label={`Clear ${m.label}`} className={UTILITY} onClick={() => onPick(without(op))}>Clear</button>
                </div>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {SET_NUMBERS.map((n) => (
                  <button key={n} type="button" aria-pressed={has(op, n)} aria-label={`${m.label} ${n}`} onClick={() => toggle(op, n)}
                    className={`h-[52px] rounded-xl border-2 text-[18px] font-bold ${has(op, n) ? `${m.bg} ${m.border} text-white` : `${m.tint} ${m.text}`}`}>
                    {m.symbol}{n}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className={`${CARD} flex flex-col landscape:md:flex-row landscape:md:items-center gap-x-8 gap-y-3`}>
        <div>
          <div aria-live="polite">
            <strong>{countSets(picked.length)}</strong>{picked.length > 0 && <span className="text-ps-neutral">: {listSets(picked)}</span>}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 mt-2">
            <ChoicePills label="Which problems?" options={UP_TO} value={upTo} onChange={onUpTo} face={(max) => `1–${max}`} />
            <ChoicePills label="How many questions?" options={TEST_LENGTHS} value={length} onChange={onLength}
              face={(n) => n ?? (picked.length > 0 ? `All (${picked.length * upTo})` : 'All')} />
          </div>
        </div>
        <button type="button" aria-disabled={picked.length === 0} onClick={() => { if (picked.length > 0) onStart(); }}
          className="flex-1 min-h-[64px] px-4 whitespace-nowrap rounded-[10px] bg-ps-green text-white text-[24px] font-bold aria-disabled:bg-ps-border aria-disabled:text-ps-neutral">
          Start test
        </button>
      </div>
    </div>
  );
}
