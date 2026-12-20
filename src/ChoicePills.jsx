// A row of pills where one is chosen. "inline" leaves the label to screen readers.
export default function ChoicePills({ label, options, value, onChange, face, inline = false }) {
  return (
    <div role="group" aria-label={label}>
      {!inline && <div className="font-bold mb-1">{label}</div>}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option ?? 'all'} type="button" aria-pressed={value === option} onClick={() => onChange(option)}
            className={`ff-pill min-w-[56px] ${value === option
              ? 'bg-teal-light border-ps-blue text-ps-blue' : 'bg-white border-ps-border text-ps-neutral hover:bg-teal-ultra-light'}`}>
            {face(option)}
          </button>
        ))}
      </div>
    </div>
  );
}
