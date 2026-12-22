import { useEffect, useId, useRef } from 'react';

function isOutside(event, dialog) {
  const r = dialog.getBoundingClientRect();
  return (
    event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom
  );
}

/** Chip, der ein Bottom-Sheet öffnet. Grundbaustein für alle neuen Panels. */
export function ChipSheet({ label, title, className = '', children }) {
  const ref = useRef(null);
  const titleId = useId();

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
    <>
      <button type="button" className={`chip ${className}`} onClick={() => ref.current.showModal()}>
        {label}
      </button>
      <dialog ref={ref} className="sheet" closedby="any" aria-labelledby={titleId}>
        <header className="sheet__head">
          <h1 id={titleId}>{title}</h1>
          <button type="button" className="chip" onClick={() => ref.current.close()}>
            Schließen
          </button>
        </header>
        {children}
      </dialog>
    </>
  );
}
