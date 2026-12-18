import { useEffect, useRef } from 'react';

// Asks before a stray tap can throw away a test.
export default function ConfirmDialog({ title, confirmLabel, onConfirm, onCancel }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby="confirm-title"
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
      style={{ width: 'min(440px, calc(100vw - 2rem))' }}
      className="m-auto bg-white text-ps-text rounded-3xl border-2 border-ps-border p-6 text-center backdrop:bg-black/40">
      <h2 id="confirm-title" className="text-[24px] font-bold mb-5">{title}</h2>
      <div className="flex flex-col gap-4">
        <button type="button" onClick={onCancel} className="bg-ps-teal text-white rounded-[10px] p-5 text-[20px] font-bold">Keep going</button>
        <button type="button" onClick={onConfirm} className="bg-ps-border text-ps-text rounded-[6px] p-4 font-bold">{confirmLabel}</button>
      </div>
    </dialog>
  );
}
