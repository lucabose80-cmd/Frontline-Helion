// Reihenfolge = Reihenfolge in der Ressourcenleiste.
export const RESOURCES = [
  { id: 'food', name: 'Nahrung' },
  { id: 'water', name: 'Wasser' },
  { id: 'crystal', name: 'Kristall' },
  { id: 'alloy', name: 'Legierung' },
  { id: 'energy', name: 'Energie' },
  { id: 'credits', name: 'Credits' },
  { id: 'data', name: 'Daten' },
];

export function createResources() {
  return Object.fromEntries(RESOURCES.map(({ id }) => [id, 0]));
}

/** Verrechnet Änderungen, z. B. { food: 10, water: -5 }. Kein Wert fällt unter 0. */
export function addResources(res, delta) {
  const next = { ...res };
  for (const [id, amount] of Object.entries(delta)) {
    if (!(id in res)) throw new Error(`Unbekannte Ressource: ${id}`);
    if (!Number.isFinite(amount)) throw new Error(`Ungültige Menge für ${id}: ${amount}`);
    next[id] = Math.max(0, res[id] + amount);
  }
  return next;
}
