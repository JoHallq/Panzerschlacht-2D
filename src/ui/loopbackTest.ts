/**
 * Nur zum Ausprobieren (?netz=loopback): wie loopbackFabrik, aber der Test-Gast ANNA spielt das
 * Match auch mit (Lockstep, steht still und zielt nicht), damit der Host nicht auf ihn wartet.
 */
import { peerIdVon } from '../net/code';
import { loopbackFabrik, type NetzFabrik } from '../net/fabrik';
import { LobbyGast } from '../net/lobby';
import { loopbackGast } from '../net/loopbackHandschlag';
import { LoopbackHub } from '../net/transport';
import { OnlineSpiel } from './onlineMatch';

export function loopbackMitSpielGast(name = 'ANNA'): NetzFabrik {
  const hubs: LoopbackHub[] = [];
  const spiele: OnlineSpiel[] = [];
  const innen = loopbackFabrik({
    hub: () => {
      const h = new LoopbackHub();
      hubs.push(h);
      return h;
    },
  });
  return {
    beitreten: innen.beitreten,
    async hosten(n) {
      const r = await innen.hosten(n);
      const gt = loopbackGast(hubs.at(-1)!.teilnehmer(`${peerIdVon(r.code)}-testgast`), name);
      const gast = new LobbyGast(gt);
      gast.beiAenderung(() => {
        if (gast.meinPlatz() && !gast.istBereit() && !gast.startDaten)
          gast.wunsch({ bereit: true });
      });
      gast.beiStart((d) => spiele.push(new OnlineSpiel(d, gt, () => undefined)));
      return r;
    },
    takt() {
      innen.takt?.();
      for (const s of spiele) s.takt(true);
    },
  };
}
