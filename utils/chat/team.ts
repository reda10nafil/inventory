// Team del titolare (OP2, ticket 35; collegamento dei telefoni, ticket 36 — 2 dicembre 2026). Regole pure, senza
// React e senza rete: chi fa parte del team, chi può parlare con chi e da quale strada.
//
// Le due strade tra i telefoni:
// - WI-FI DEL NEGOZIO (`lan`): i telefoni si parlano direttamente sulla rete locale, anche senza internet. Sempre
//   permessa tra persone del team.
// - INTERNET (`net`): serve a chi è lontano. Un operaio la usa solo col permesso del titolare (dato prima, per sempre o
//   fino a un'ora, oppure chiesto al momento). Il titolare ce l'ha sempre. Tra due telefoni la strada internet è aperta
//   solo se ce l'hanno TUTTI E DUE: un operaio senza permesso parla solo sul Wi-Fi del negozio, anche col titolare.
// Eccezioni che passano sempre da internet (servono a entrare e a chiedere il permesso): la richiesta d'ingresso col
// codice dell'invito (`join`), la richiesta di collegarsi da lontano al titolare (`ask`), l'elenco del team mandato dal
// titolare (`roster`, porta anche la risposta) e le conferme (`ack`).
import type { PeerId, RemoteGrant, Team, TeamMember, TeamRole } from './types';

/** Porta su cui ogni telefono ascolta sul Wi-Fi del negozio. */
export const LAN_PORT = 47821;

export const TEAM_ROLES: readonly TeamRole[] = ['titolare', 'responsabile', 'operatore', 'lettura'];
export const isTeamRole = (v: unknown): v is TeamRole => typeof v === 'string' && (TEAM_ROLES as readonly string[]).includes(v);

/** Il permesso vale adesso? */
export function grantActive(grant: RemoteGrant | undefined, now: number): boolean {
  if (grant === 'always') return true;
  return typeof grant === 'number' && now < grant;
}

export function isOwner(team: Team | undefined, id: PeerId): boolean {
  return !!team && team.owner === id;
}

/** Nel team adesso (né tolto, né io fuori dal team). */
export function isActiveMember(team: Team | undefined, id: PeerId): boolean {
  if (!team || team.left) return false;
  const m = team.members[id];
  return !!m && !m.removed;
}

/** Può usare internet per il team: il titolare sempre, gli altri col permesso. */
export function remoteAllowed(team: Team | undefined, id: PeerId, now: number): boolean {
  if (!isActiveMember(team, id)) return false;
  return isOwner(team, id) || grantActive(team!.members[id].remote, now);
}

/** Tra questi due telefoni del team la strada internet è aperta (vale nei due versi). */
export function netLink(team: Team | undefined, a: PeerId, b: PeerId, now: number): boolean {
  return remoteAllowed(team, a, now) && remoteAllowed(team, b, now);
}

/** Si può scrivere a questa persona (su una strada qualsiasi): siamo tutti e due nel team. */
export function canTalk(team: Team | undefined, me: PeerId, peer: PeerId): boolean {
  return peer !== me && isActiveMember(team, me) && isActiveMember(team, peer);
}

/** Persone del team adesso, prima il titolare, poi per nome. */
export function activeMembers(team: Team | undefined): TeamMember[] {
  if (!team || team.left) return [];
  return Object.values(team.members)
    .filter((m) => !m.removed)
    .sort((x, y) => (x.id === team.owner ? -1 : y.id === team.owner ? 1 : x.name.localeCompare(y.name, 'it')));
}

/** Fine della giornata (23:59:59 dell'ora del telefono), per «Sì, per oggi». */
export function endOfDay(now: number): number {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** Il permesso in parole, per l'elenco del titolare e per l'operaio. */
export function grantLabel(grant: RemoteGrant | undefined, now: number): string {
  if (grant === 'always') return 'Sempre';
  if (typeof grant === 'number' && now < grant) {
    const d = new Date(grant);
    return `Fino alle ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return 'No';
}

/** Il permesso detto per l'elenco del team: «Fuori dal negozio: …». */
export function remoteLabel(grant: RemoteGrant | undefined, now: number): string {
  if (grant === 'always') return 'Fuori dal negozio: sì, sempre';
  if (typeof grant === 'number' && now < grant) return `Fuori dal negozio: sì, ${grantLabel(grant, now).toLowerCase()}`;
  return 'Fuori dal negozio: no, solo sul Wi-Fi';
}

/** La risposta del titolare, scritta nella chat tra titolare e operaio (`toOwner`: la riga che legge il titolare). */
export function remoteAnswerText(grant: RemoteGrant, now: number, owner: string, worker: string, toOwner: boolean): string {
  const until = typeof grant === 'number' && now < grant ? grantLabel(grant, now).toLowerCase() : '';
  if (toOwner) {
    if (grant === 'always') return `Hai permesso a ${worker} di collegarsi anche fuori dal negozio, sempre`;
    if (until) return `Hai permesso a ${worker} di collegarsi anche fuori dal negozio, ${until}`;
    return `Hai detto a ${worker} di collegarsi solo sul Wi-Fi del negozio`;
  }
  if (grant === 'always') return `${owner} ti ha permesso di collegarti anche fuori dal negozio, sempre`;
  if (until) return `${owner} ti ha permesso di collegarti anche fuori dal negozio, ${until}`;
  return `${owner} ha risposto no: ti colleghi solo sul Wi-Fi del negozio`;
}

export function roleLabel(role: TeamRole): string {
  if (role === 'titolare') return 'Titolare';
  if (role === 'responsabile') return 'Responsabile';
  if (role === 'lettura') return 'Solo lettura';
  return 'Operatore';
}
