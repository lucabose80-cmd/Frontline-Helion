import { buildingName } from '../game/buildings.js';
import { slowedBy } from '../game/swarm.js';
import { useLook } from './look.js';

/** Schwarm: Reichen die freien Drohnen für die Baustelle nicht, steht hier, was dafür langsamer läuft. */
export function Slowed({ state }) {
  const look = useLook();
  const slow = slowedBy(state);
  if (!slow.length) return null;
  const names = [...new Set(slow.map((job) => (job.type === 'station' ? 'Station' : buildingName(job.type, look))))];
  return (
    <p data-testid="slowed">
      <small>Zieht Drohnen ab, langsamer läuft dann: {names.join(', ')}.</small>
    </p>
  );
}
