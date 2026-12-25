/** Alle Punkte der Testliste hintereinander, durchgehend nummeriert. */
export function numbered(list) {
  return list.flatMap(({ version, title, points }) => points.map((p) => ({ ...p, version, group: title }))).map((p, i) => ({ ...p, nr: i + 1 }));
}

/** Die allgemeine Notiz gehört zu einer Version. Eine ältere stünde sonst in jedem neuen Ergebnis wieder. */
export function freshNote(data, version) {
  return data.generalFor === version ? data : { ...data, general: '', generalFor: version };
}

/** 1, 2, 3, 7 wird zu "1–3, 7". */
function ranges(numbers) {
  const runs = [];
  for (const n of numbers) {
    const last = runs.at(-1);
    if (last?.[1] === n - 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
}

/** Text zum Einfügen im Chat. Ohne die Punkte im Wortlaut wären die Nummern nach der nächsten Version falsch. */
export function testReport(points, { marks, general }, version) {
  const by = (status) => points.filter((p) => marks[p.id]?.status === status);
  const note = (p) => marks[p.id]?.note?.trim();
  const entry = (p) => `${p.nr}. (${p.version}, ${p.group}) ${p.text}${note(p) ? `\n   Notiz: ${note(p)}` : ''}`;
  const [ok, bad] = [by('ok'), by('bad')];
  const open = points.filter((p) => !marks[p.id]?.status);
  const noted = [...ok, ...open].filter(note);
  return [
    `Testergebnis Frontline Helion ${version}: ${ok.length} passen, ${bad.length} passen nicht, ${open.length} offen (von ${points.length})`,
    bad.length && `Passt nicht:\n${bad.map(entry).join('\n')}`,
    noted.length && `Weitere Notizen:\n${noted.map(entry).join('\n')}`,
    general.trim() && `Allgemein: ${general.trim()}`,
    ok.length && `Passt: ${ranges(ok.map((p) => p.nr))}`,
    open.length && `Noch offen: ${ranges(open.map((p) => p.nr))}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
