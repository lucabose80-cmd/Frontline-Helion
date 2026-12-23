import { useEffect, useRef, useState } from 'react';
import { raidWarning } from '../game/raiders.js';
import { warningText } from './Raids.jsx';

const KEY = 'frontline-helion-raid-alarm';

// Am Handy hält der Browser Seiten im Hintergrund an, dort hülfe das nicht. Mit der App (Capacitor)
// können Überfälle vorab als lokale Benachrichtigung geplant werden, auch wenn das Spiel zu ist.
const possible = 'Notification' in window && window.matchMedia('(pointer: fine)').matches;

function stored() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Browser-Benachrichtigung vor einem Überfall, solange das Spiel im Hintergrund offen ist. */
export function useRaidAlarm(state, now) {
  const [on, setOn] = useState(() => possible && stored() && Notification.permission === 'granted');
  const [blocked, setBlocked] = useState(() => possible && Notification.permission === 'denied');
  const told = useRef(null);
  const warning = on ? raidWarning(state, now) : null;
  const key = warning && `${warning.raid.nest}/${warning.start}`;

  useEffect(() => {
    if (!key || told.current === key || !document.hidden) return;
    told.current = key;
    const note = new Notification('Frontline Helion', { body: warningText(state, warning, now), tag: 'raid' });
    note.onclick = () => {
      window.focus();
      note.close();
    };
  });

  async function toggle() {
    const next = !on && (await Notification.requestPermission()) === 'granted';
    setBlocked(Notification.permission === 'denied');
    setOn(next);
    try {
      localStorage.setItem(KEY, next ? '1' : '0');
    } catch {
      // Ohne Speicher gilt es bis zum Schließen.
    }
  }

  return { possible, on, blocked, toggle };
}
