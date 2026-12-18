import { useState } from 'react';
import { OPS, listSets } from './operations.js';

const CARD = 'bg-white rounded-3xl border-2 border-ps-border shadow-sm p-4';
const BIG = 'flex-1 min-h-[60px] px-3 rounded-[10px] text-[18px] sm:text-[22px] font-bold whitespace-nowrap';
const HELP = { tap: 'Tapped to see', picture: 'Used the picture' };

const formatTime = (ms) => {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = ((tenths % 600) / 10).toFixed(1);
  return minutes > 0 ? `${minutes}:${seconds.padStart(4, '0')}` : `${seconds}s`;
};
const perQuestion = (ms, count) => {
  const seconds = ms / 1000 / count;
  const shown = seconds < 10 ? Math.round(seconds * 10) / 10 : Math.round(seconds);
  return `About ${shown} ${shown === 1 ? 'second' : 'seconds'} per question`;
};
// Right digits, wrong order: 41 for 14.
const isFlipped = (typed, answer) => typed !== null && typed !== String(answer)
  && [...typed].sort().join() === [...String(answer)].sort().join();

// results: [{ card, ms, wrong, help }]. wrong is the wrong answer submitted, or null.
// help is how the answer was shown before it was typed ('tap' or 'picture'), or null.
export default function TestSummary({ results, sets, upTo, missedRound, onRetryMissed, onRetry, onDone }) {
  const [copied, setCopied] = useState(null); // null | 'done' | 'failed'
  const total = results.length;
  const totalMs = results.reduce((sum, r) => sum + r.ms, 0);
  const missed = results.filter((r) => r.wrong !== null || r.help)
    .map((r) => ({ ...r, flipped: isFlipped(r.wrong, r.card.a) }));
  const flippedCount = missed.filter((r) => r.flipped).length;
  const right = total - missed.length;
  // 100% always means nothing was missed
  const accuracy = missed.length === 0 ? 100 : Math.min(99, Math.round((right / total) * 100));
  const ring = 2 * Math.PI * 52;
  const what = missedRound ? 'Missed questions' : `${listSets(sets)} (1–${upTo})`;
  const questions = `${total} ${total === 1 ? 'question' : 'questions'}`;

  // Plain text, for pasting into a note on the student's profile.
  const copyResults = async () => {
    const text = [
      `Fact Families test - ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
      what,
      `Time: ${formatTime(totalMs)} for ${questions}`,
      perQuestion(totalMs, total),
      `Accuracy: ${accuracy}% (${right} of ${total} correct)`,
      missed.length === 0 ? 'Missed: none' : 'Missed:',
      ...missed.map(({ card, wrong, help, flipped }) =>
        `${card.q} = ${card.a} (${wrong !== null ? `typed ${wrong}${flipped ? ', flipped digits' : ''}` : HELP[help].toLowerCase()})`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied('done');
    } catch { setCopied('failed'); }
  };

  return (
    <div className="ff-stack">
      <div className="ff-scroll">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="text-[32px] sm:text-[40px] font-bold text-ps-blue leading-tight">Nice work!</h2>
          <button type="button" onClick={copyResults} aria-live="polite"
            className="rounded-[6px] bg-white border-2 border-ps-blue text-ps-blue min-h-[44px] px-4 font-bold">
            {copied === 'done' ? 'Copied!' : copied === 'failed' ? "Couldn't copy. Try again" : 'Copy results'}
          </button>
        </div>
        <p className="text-[18px] text-ps-neutral mb-4">{what} · {questions}</p>

        <div className="grid grid-cols-2 gap-3 sm:gap-5 mb-5">
          <div className={`${CARD} flex flex-col items-center justify-center text-center gap-2`}>
            <div className="font-bold text-ps-neutral">Time</div>
            <div data-testid="time" className="text-[36px] sm:text-[64px] font-bold leading-none text-ps-blue">{formatTime(totalMs)}</div>
            <div className="text-[14px] sm:text-[18px] text-ps-neutral">{perQuestion(totalMs, total)}</div>
          </div>
          <div className={`${CARD} flex flex-col items-center justify-center text-center gap-2`}>
            <div className="font-bold text-ps-neutral">Accuracy</div>
            <div className="relative w-[122px] h-[122px] flex items-center justify-center">
              <svg viewBox="0 0 122 122" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="14" aria-hidden="true">
                <circle cx="61" cy="61" r="52" stroke="var(--ps-border)" />
                {right > 0 && <circle cx="61" cy="61" r="52" stroke="var(--ps-green)" strokeLinecap="round" strokeDasharray={`${(ring * accuracy) / 100} ${ring}`} />}
              </svg>
              <span data-testid="accuracy" className="text-[32px] font-bold">{accuracy}%</span>
            </div>
            <div className="text-[14px] sm:text-[18px] text-ps-neutral">{right} of {total} correct</div>
          </div>
        </div>

        <div className={CARD}>
          {missed.length === 0 ? (
            <h3 className="text-[20px] sm:text-[24px] font-bold">You got every one right!</h3>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 mb-3">
                <h3 className="text-[20px] sm:text-[24px] font-bold">Let's practice these</h3>
                <span className="text-ps-neutral">{missed.length} to try again{flippedCount > 0 && ` · ${flippedCount} flipped`}</span>
              </div>
              <ul data-testid="missed" className="flex flex-col gap-3">
                {missed.map(({ card, wrong, help, flipped }) => (
                  <li key={card.id} className="flex items-center gap-4 sm:gap-10 rounded-2xl bg-surface-tint px-4 sm:px-6 py-3">
                    <div className="flex-1 flex flex-wrap items-center gap-x-5 gap-y-1">
                      <span className={`text-[22px] sm:text-[36px] font-bold whitespace-nowrap ${OPS[card.visual.type].text}`}>{card.q}</span>
                      {flipped && <span className="px-3 py-1 rounded-full bg-orange-light text-accent-semi-dark text-[14px] font-bold">Flipped digits</span>}
                    </div>
                    <span className="text-right text-[14px] text-ps-neutral">
                      {wrong !== null ? <>You typed<br /><strong className="text-[24px] text-ps-text leading-tight">{wrong}</strong></> : HELP[help]}
                    </span>
                    <span className="text-right text-[14px] text-ps-neutral">Answer<br /><strong className="text-[24px] text-success-text leading-tight">{card.a}</strong></span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {missed.length > 0 && (
          <button type="button" onClick={() => onRetryMissed(missed.map((r) => r.card))} className={`${BIG} bg-ps-teal text-white`}>Retry missed ({missed.length})</button>
        )}
        <button type="button" onClick={onRetry} className={`${BIG} bg-ps-green text-white`}>Retry sets</button>
        <button type="button" onClick={onDone} className={`${BIG} bg-white border-2 border-ps-blue text-ps-blue`}>Done</button>
      </div>
    </div>
  );
}
