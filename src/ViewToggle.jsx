import { CreditCard, LayoutGrid } from 'lucide-react';

const VIEWS = [
  { id: 'card', label: 'Cards', Icon: CreditCard },
  { id: 'sheet', label: 'All facts', Icon: LayoutGrid },
];

// Gray tray with a raised white tab, like Lesson / My Turn in Math Lab.
export default function ViewToggle({ value, onChange }) {
  return (
    <div role="group" aria-label="View" className="ff-toggle">
      {VIEWS.map(({ id, label, Icon }) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={`inline-flex items-center justify-center gap-1.5 font-bold whitespace-nowrap transition-colors ${value === id
            ? 'bg-white text-ps-blue shadow-sm' : 'text-ps-neutral hover:text-ps-blue'}`}>
          <Icon size={20} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
