import { bossesOf, bossSighting } from '../game/boss.js';
import { aiBaseAt } from '../game/ai.js';
import { lastSeen, rectInSight } from '../game/sight.js';
import { buildingName } from '../game/buildings.js';
import { rulesOf } from '../game/factions.js';
import { wrapY } from '../game/ring.js';
import { tilePath, TRAVEL_SECONDS_PER_TILE } from '../game/paths.js';
import { formatCountdown, formatDuration, formatTravel } from './format.js';
import { raidPlan, raidsActive } from '../game/raiders.js';
import { RaidLine } from './Raids.jsx';
import { leftAt, nestFill } from '../game/nests.js';
import { sortieOffer, startSortie } from '../game/sortie.js';
import { NEST_FILL_MS, SORTIE_EVERY_MS, SORTIE_MS } from '../game/balance.js';
import { Sheet } from './Sheet.jsx';

export const SITE_INFO = {
  ruins: { name: 'Ruinenstadt', text: 'Verlassene Häuserblocks, in denen noch Brauchbares liegt.', stage: 4 },
  nest: { name: 'Nest', text: 'Hier brüten Kreaturen. Vor einem Überfall sammelt sich das Rudel am Nest.', stage: 4 },
  wreck: { name: 'Wrack', text: 'Ein abgestürzter Frachter mit Resten seiner Ladung.', stage: 4 },
  position: { name: 'Stellung', text: 'Ein befestigter Punkt, den man halten kann.', stage: 6 },
  boss: { name: 'Boss', text: 'Ein riesiges Wesen, das durch diesen Sektor zieht. Es speit Gift auf Sonden, nur wenn es schläft, nicht. Deinen Bauten geht es aus dem Weg.', stage: 4 },
  lair: { name: 'Bau des Bosses', text: 'Hier schläft der Boss, wenn er nicht durch den Sektor zieht.', stage: 4 },
  ai: { name: 'KI-Basis', text: 'Vom Computer geführt, kein echter Spieler.', stage: null },
};

/** Eine KI-Basis als antippbares Ziel: ihre Mitte in Weltkacheln. */
export function aiSite(other, base, world) {
  const { origin } = other;
  return { kind: 'ai', home: other, x: origin.x + base.w / 2, y: wrapY(world, origin.y + base.h / 2) };
}

/** Was in einer KI-Basis steht und gerade passiert. */
function AiDetails({ layout, look, now, seen }) {
  const { base, job } = aiBaseAt(layout, seen ?? now);
  const busy = base.buildings.find((b) => b.id === job.id);
  const counts = new Map();
  for (const { type } of base.buildings) {
    if (type !== 'core') counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return (
    <>
      {seen === null ? (
        <p>
          Baut gerade: <strong>{buildingName(busy.type, look)}</strong> auf Stufe {busy.lvl + 1}, noch{' '}
          {formatCountdown((job.endsAt - now) / 1000)}
        </p>
      ) : (
        <p>
          <strong>Außer Sicht.</strong> Zuletzt gesehen vor {formatDuration(Math.max(60, (now - seen) / 1000))}, damals im Bau:{' '}
          {buildingName(busy.type, look)} auf Stufe {busy.lvl + 1}.
        </p>
      )}
      <p>
        {buildingName('core', look)} Stufe {base.buildings[0].lvl},{' '}
        {[...counts].map(([type, count]) => `${count} × ${buildingName(type, look)}`).join(', ')}
      </p>
    </>
  );
}

/** Nach einem Aufbruch ist ein Nest leer. Nur wer es kennt, sieht das. */
function NestState({ state, nest, now }) {
  const fill = nestFill(state, nest, now);
  if (fill === 1) return null;
  const full = Math.max(leftAt(state, nest, now), leftAt(state, `home/${nest}`, now)) + NEST_FILL_MS;
  return (
    <p>
      <strong>{fill < 0.25 ? 'Nest leer' : 'Nest geschwächt'}</strong>, voll in {formatDuration(Math.max(60, Math.ceil((full - now) / 60000) * 60))}. Bis dahin sind Angriffe von hier schwächer
      {rulesOf(state).sortie && ', und dein Gegenschlag trifft härter'}.
    </p>
  );
}

/** Gegenschlag der eigenen Wache auf dieses Nest anbieten, oder sagen, was fehlt. */
function Sortie({ state, setState, nest, now }) {
  const offer = sortieOffer(state, nest, now);
  if (!offer) return null;
  const { raid, power, blocker, ready, running } = offer;
  const notes = {
    calm: 'Gegenschlag: Dieses Nest greift dich nicht an. Deine Wache kann nur Nester schwächen, die dich überfallen.',
    unseen: 'Für einen Gegenschlag musst du dieses Nest erst entdecken.',
    done: running && (now < running.start + SORTIE_MS ? `Deine Wache greift das Nest an, fertig in ${formatCountdown((running.start + SORTIE_MS - now) / 1000)}.` : 'Dieser Überfall ist durch deinen Gegenschlag schon geschwächt.'),
    house: 'Gegenschlag: Dafür brauchst du eine Wachstube.',
    late: 'Gegenschlag: zu spät, sie brechen auf, bevor deine Wache da wäre.',
    rest: `Gegenschlag: Deine Wache ruht noch ${formatDuration(Math.ceil((ready - now) / 60000) * 60)}.`,
  };
  if (blocker) return <p className="muted">{notes[blocker]}</p>;
  return (
    <>
      <button type="button" className="wide" onClick={() => setState((s) => startSortie(s, nest, Date.now()))}>
        Gegenschlag · nächster {raid.target.kind === 'base' ? 'Angriff' : 'Überfall'} −{power}
      </button>
      <p className="muted">
        Deine Wache fehlt dann {(2 * SORTIE_MS) / 60000} min zu Hause. Danach ruht sie, bis {SORTIE_EVERY_MS / 3600000} Stunden um sind.
      </p>
    </>
  );
}

/** Was der Boss tut, soweit man ihn sieht. */
function BossDetails({ world, state, allSight, site, now }) {
  const boss = bossesOf(world).find((b) => b.key === site.key);
  const seen = boss && bossSighting(state, world, boss, now, allSight);
  if (!seen) return <p className="muted">Wo er gerade ist, weißt du nicht. Seine Spuren zeigen den Weg.</p>;
  if (!seen.live) return <p className="muted">Außer Sicht, zuletzt gesehen vor {formatDuration(Math.max(60, (now - seen.at) / 1000))}.</p>;
  const left = formatCountdown(seen.left / 1000);
  return (
    <p>
      <strong>{seen.resting ? 'Er schläft' : 'Er ist unterwegs'}</strong>, {seen.resting ? `Aufbruch in ${left}` : `nächste Rast in ${left}`}
    </p>
  );
}

/** Sheet zu einem Ziel oder einer fremden Basis: nur ansehen. */
export function SiteSheet({ world, state, setState, allSight, plot, site, now, onView, onRoute, onClose }) {
  // Außer Sicht: der Stand von damals, sonst null.
  const ai = site?.kind === 'ai' ? site.home : null;
  const seen =
    ai && !allSight && !rectInSight(state, world, { ...ai.origin, w: state.base.w, h: state.base.h }, now)
      ? lastSeen(state, ai.index)
      : null;
  const info = site && SITE_INFO[site.kind];
  const raids = site?.kind === 'nest' && raidsActive(state) ? raidPlan(state).filter((r) => r.nest === site.key || r.nest === `home/${site.key}`) : [];
  const tiles = site && tilePath(world, plot, site.x, site.y).length;
  return (
    <Sheet open={site !== null} onClose={onClose} title={info?.name ?? ''}>
      {site && (
        <>
          <p>{info.text}</p>
          <p>
            Entfernung: <strong>{tiles} Kacheln</strong>, Reisezeit {formatTravel(tiles * TRAVEL_SECONDS_PER_TILE)}
          </p>
          {(site.kind === 'boss' || site.kind === 'lair') && <BossDetails world={world} state={state} allSight={allSight} site={site} now={now} />}
          {raids.map((raid) => (
            <p className="raid" key={raid.nest}>
              <RaidLine state={state} raid={raid} now={now} />
            </p>
          ))}
          {site.kind === 'nest' && raidsActive(state) && <NestState state={state} nest={site.key} now={now} />}
          {site.kind === 'nest' && <Sortie state={state} setState={setState} nest={site.key} now={now} />}
          {site.kind === 'ai' && <AiDetails layout={site.home.ai} look={site.home.faction} now={now} seen={seen} />}
          {/* Nebeneinander, damit das Sheet auch auf kleinen Handys nicht scrollt. */}
          <div className={site.kind === 'ai' ? 'button-grid' : undefined}>
            <button type="button" className="wide" onClick={() => onRoute(site, info.name)}>
              Weg zeigen
            </button>
            {site.kind === 'ai' && (
              <button type="button" className="wide" onClick={() => onView({ x: site.x, y: site.y, tile: 28 })}>
                Auf der Karte ansehen
              </button>
            )}
          </div>
          {info.stage && <p className="muted">Kommt in Etappe {info.stage}</p>}
        </>
      )}
    </Sheet>
  );
}
