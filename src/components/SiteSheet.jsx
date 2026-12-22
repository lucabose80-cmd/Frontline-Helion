import { distanceTo, TRAVEL_SECONDS_PER_TILE } from '../game/routes.js';
import { formatTravel } from './format.js';
import { Sheet } from './Sheet.jsx';

export const SITE_INFO = {
  ruins: { name: 'Ruinenstadt', text: 'Verlassene Häuserblocks, in denen noch Brauchbares liegt.', stage: 4 },
  nest: { name: 'Nest', text: 'Hier brüten Kreaturen, die nachts ausschwärmen.', stage: 4 },
  wreck: { name: 'Wrack', text: 'Ein abgestürzter Frachter mit Resten seiner Ladung.', stage: 4 },
  position: { name: 'Stellung', text: 'Ein befestigter Punkt, den man halten kann.', stage: 6 },
  spot: { name: 'Baupunkt', text: 'Fester Untergrund für einen Außenposten.', stage: null },
  boss: { name: 'Boss', text: 'Ein riesiges Wesen, das diesen Sektor beherrscht.', stage: 4 },
  ai: { name: 'KI-Basis', text: 'Eine vom Computer geführte Kolonie, kein echter Spieler.', stage: null },
};

/** Sheet zu einem Ziel oder einer fremden Basis: nur ansehen. */
export function SiteSheet({ world, home, site, onClose }) {
  const info = site && SITE_INFO[site.kind];
  const tiles = site && distanceTo(world, home.node, site.x, site.y);
  return (
    <Sheet open={site !== null} onClose={onClose} title={info?.name ?? ''}>
      {site && (
        <>
          <p>{info.text}</p>
          <p>
            Entfernung: <strong>{tiles} Kacheln</strong>, Reisezeit {formatTravel(tiles * TRAVEL_SECONDS_PER_TILE)}
          </p>
          {info.stage && <p className="muted">Kommt in Etappe {info.stage}</p>}
          {site.kind === 'spot' && <p className="muted">Außenposten kommen mit dem nächsten Stand.</p>}
        </>
      )}
    </Sheet>
  );
}
