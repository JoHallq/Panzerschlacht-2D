/** Fabrik über das echte PeerJS (peer.ts): so hängt main.ts sie an `app.fabrik`. */
import type { NetzFabrik } from './fabrik';
import { beitreten, hosten } from './peer';

export const peerFabrik: NetzFabrik = {
  hosten: (name) => hosten(name),
  beitreten: (code, name) => beitreten(code, name),
};
