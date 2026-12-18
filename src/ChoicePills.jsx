// A labelled row of pills where one is chosen.
export default function ChoicePills({ label, options, value, onChange, face }) {
  return (
    <div role="group" aria-label={label}>
      <div className="font-bold mb-1">{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option ?? 'all'} type="button" aria-pressed={value === option} onClick={() => onChange(option)}
            className={`min-h-[44px] min-w-[56px] px-4 rounded-full border-2 text-[18px] font-bold ${value === option
              ? 'bg-ps-blue border-ps-blue text-white' : 'bg-white border-blue-light text-ps-text'}`}>
            {face(option)}
          </button>
        ))}
      </div>
    </div>
  );
}
