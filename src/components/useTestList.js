import { useEffect, useState } from 'react';
import { TEST_LIST } from '../testList.js';
import { freshNote, numbered } from './testReport.js';

/** Eigener Schlüssel: Haken und Notizen überstehen neue Versionen und eine neue Kolonie. */
const KEY = 'frontline-helion-testliste';
const EMPTY = { marks: {}, general: '', at: null, pinned: false };

/** Der Rauchtest setzt eine eigene Liste ein, damit er nicht an den aktuellen Punkten hängt. */
export const LIST = window.__testliste ?? TEST_LIST;
export const POINTS = numbered(LIST);
const NEWEST = LIST.at(-1)?.version;

function load() {
  try {
    return freshNote({ ...EMPTY, ...JSON.parse(localStorage.getItem(KEY)) }, NEWEST);
  } catch {
    return freshNote(EMPTY, NEWEST);
  }
}

/** Nächster offener Punkt nach diesem, sonst der erste offene, sonst bleibt es dabei. */
function nextOpen(marks, id) {
  const open = POINTS.filter((p) => !marks[p.id]?.status);
  const from = POINTS.findIndex((p) => p.id === id);
  return (open.find((p) => p.nr > from + 1) ?? open[0])?.id ?? id;
}

export function useTestList() {
  const [data, setData] = useState(load);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // Ohne Speicher gelten die Haken nur bis zum Neuladen.
    }
  }, [data]);

  const current = POINTS.find((p) => p.id === data.at) ?? POINTS.find((p) => !data.marks[p.id]?.status) ?? POINTS[0];
  const setMark = (id, change) => setData((d) => ({ ...d, marks: { ...d.marks, [id]: { ...d.marks[id], ...change } } }));

  return {
    ...data,
    open,
    current,
    checked: POINTS.filter((p) => data.marks[p.id]?.status).length,
    setOpen,
    /** Noch einmal dasselbe tippen nimmt den Haken zurück. */
    mark: (id, status) => setMark(id, { status: data.marks[id]?.status === status ? null : status }),
    note: (id, note) => setMark(id, { note }),
    /** In der Leiste geht es nach "Passt" gleich zum nächsten offenen Punkt. */
    pass: (id) => setData((d) => {
      const marks = { ...d.marks, [id]: { ...d.marks[id], status: 'ok' } };
      return { ...d, marks, at: nextOpen(marks, id) };
    }),
    step: (by) => setData((d) => ({ ...d, at: POINTS[(current.nr - 1 + by + POINTS.length) % POINTS.length].id })),
    setGeneral: (general) => setData((d) => ({ ...d, general, generalFor: NEWEST })),
    pin: (pinned, at = current.id) => setData((d) => ({ ...d, pinned, at })),
  };
}
