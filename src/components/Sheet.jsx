import { useEffect, useId, useRef, useState } from 'react';

function isOutside(event, dialog) {
  const r = dialog.getBoundingClientRect();
  return (
    event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom
  );
}

/** Bottom-Sheet, das von außen über "open" gesteuert wird. */
export function Sheet({ open, onClose, title, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Safari kennt closedby nicht: Tippen neben das Sheet dort selbst behandeln.
  useEffect(() => {
    if ('closedBy' in HTMLDialogElement.prototype) return undefined;
    const dialog = ref.current;
    let pressedOutside = false;
    const down = (e) => {
      pressedOutside = isOutside(e, dialog);
    };
    const up = (e) => {
      if (pressedOutside && isOutside(e, dialog)) dialog.close();
    };
    dialog.addEventListener('pointerdown', down);
    dialog.addEventListener('pointerup', up);
    return () => {
      dialog.removeEventListener('pointerdown', down);
      dialog.removeEventListener('pointerup', up);
    };
  }, []);

  return (
    // React meldet auch das Schließen eines Sheets, das aus diesem heraus geöffnet wurde.
    <dialog ref={ref} className="sheet" closedby="any" aria-labelledby={titleId} onClose={(e) => e.target === e.currentTarget && onClose()}>
      <header className="sheet__head">
        <h1 id={titleId}>{title}</h1>
        <button type="button" className="chip" onClick={() => ref.current.close()}>
          Schließen
        </button>
      </header>
      {children}
    </dialog>
  );
}

/** Chip, der ein Bottom-Sheet öffnet. Grundbaustein für alle neuen Panels. */
export function ChipSheet({ label, title, className = '', children }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`chip ${className}`} onClick={() => setOpen(true)}>
        {label}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        {children}
      </Sheet>
    </>
  );
}
