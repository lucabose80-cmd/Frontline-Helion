// Reihenfolge = Reihenfolge in der Ressourcenleiste.
export const RESOURCES = [
  { id: 'food', name: 'Nahrung' },
  { id: 'water', name: 'Wasser' },
  { id: 'crystal', name: 'Kristall' },
  { id: 'alloy', name: 'Legierung' },
  { id: 'energy', name: 'Energie' },
  { id: 'credits', name: 'Credits' },
  { id: 'data', name: 'Daten' },
  // Gibt es nur draußen.
  { id: 'titan', name: 'Titan' },
  { id: 'helium', name: 'Helium-3' },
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

/** Kosten sind ein Objekt je Rohstoff, z. B. { alloy: 2000, titan: 100 }. Was fehlt, je Rohstoff. */
export function lacking(res, cost) {
  return Object.fromEntries(
    Object.entries(cost)
      .filter(([id, amount]) => res[id] < amount)
      .map(([id, amount]) => [id, amount - res[id]]),
  );
}

export const canPay = (res, cost) => Object.keys(lacking(res, cost)).length === 0;

/** Vorräte nach dem Bezahlen; sign -1 gibt zurück. */
export function charge(res, cost, sign = 1) {
  const next = { ...res };
  for (const [id, amount] of Object.entries(cost)) next[id] -= sign * amount;
  return next;
}
