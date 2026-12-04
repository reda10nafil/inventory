// Team e collegamento (OP2, ticket 35; ticket 36 — 2 dicembre 2026). Impostazioni › Persone e telefoni › Team.
// - Senza team: «Crea il team» (divento titolare) oppure «Entra con un invito» (QR, codice o link del titolare).
// - Titolare: «Invita un operatore» (QR, codice da copiare o mandare, link), elenco delle persone con la strada di
//   adesso (Wi-Fi o internet), ruolo e permesso di collegarsi da lontano; toglie qualcuno; risponde alle richieste.
// - Chi ha il permesso dal Titolare (Impostazioni › Ruoli e permessi: «Invitare persone», «Gestire le persone»,
//   «Gestire ruoli e permessi»): invita col codice che gli manda il telefono del Titolare, cambia ruoli o toglie
//   persone; la modifica la fa il telefono del Titolare (mai sul Titolare né su sé stessi).
// - Operaio: il team, il suo ruolo, il suo permesso; «Chiedi di collegarti da lontano».
// - Collegamento: stessa rete Wi-Fi (anche senza internet) e interruttore «da remoto, via internet» su questo telefono.
// Arriva anche da un link `syncroflow://team/join?code=…` (il codice è già scritto, si conferma col pulsante).
// Niente account e niente password: chi entra è riconosciuto dalla chiave del suo telefono (la stessa della chat).
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Share, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { useLocalSearchParams, useRouter } from '../../navigation/compat';
import BarcodeScanner from '../../../components/BarcodeScanner';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Avatar } from '../../../components/ui/Avatar';
import { Backdrop } from '../../../components/ui/Backdrop';
import { GradientFill } from '../../../components/ui/GradientFill';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text, TextInput } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat, type Route } from '../../../contexts/ChatContext';
import { TeamDataCard } from './TeamDataCard';
import { setStringAsync } from '../../lib/clipboard';
import { codeError, teamLink } from '../../../utils/chat/wire';
import { activeMembers, endOfDay, grantActive, grantLabel, remoteLabel, roleLabel } from '../../../utils/chat/team';
import { presenceLabel } from '../../../utils/chat/view';
import { olderAppNote } from '../../../utils/chat/proto';
import type { PeerId, TeamMember, TeamRole } from '../../../utils/chat/types';

import { confirm } from '../../../utils/feedback';
const ROLE_CHOICES: TeamRole[] = ['responsabile', 'operatore', 'lettura'];

/** Com'è collegato un collega (2/12: parole neutre, niente «negozio»: può essere un magazzino o uno stabilimento). */
export function routeLabel(route: Route): string {
  if (route === 'lan') return 'stessa rete Wi-Fi';
  if (route === 'net') return 'da remoto, via internet';
  return 'non collegato';
}

export default function TeamScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const chat = useChat();
  const [teamName, setTeamName] = useState('');
  const [myName, setMyName] = useState('');
  const [inviting, setInviting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [selected, setSelected] = useState<PeerId | null>(null);
  const [askedOwner, setAskedOwner] = useState(false);
  const [answered, setAnswered] = useState('');
  const [searchAt, setSearchAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const ready = chat.status === 'ready' && !!chat.state;
  const state = chat.state;
  const team = state?.team && !state.team.left ? state.team : undefined;
  const me = state?.me.id ?? '';

  // l'ora per i permessi «fino alle…» e la strada dei colleghi
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(i); }, []);

  // la riga «Risposta mandata…» resta qualche secondo (prima del `return` anticipato: gli hook sono sempre gli stessi)
  useEffect(() => {
    if (!answered) return undefined;
    const tm = setTimeout(() => setAnswered(''), 10_000);
    return () => clearTimeout(tm);
  }, [answered]);

  // Codice arrivato da un link: scritto nella casella, da confermare
  useEffect(() => {
    if (typeof params.code === 'string' && params.code) { setTyping(true); setText(params.code); }
  }, [params.code]);

  const { teamInvite } = chat;
  const canInvite = chat.isOwner || chat.mayDo('invitare');
  const canRoles = chat.isOwner || chat.mayDo('ruoli');
  const canPeople = chat.isOwner || chat.mayDo('persone');
  const code = useMemo(() => (ready && inviting && canInvite ? teamInvite() : ''),
    // un invito nuovo quando quello di prima è stato usato (l'elenco cresce); per chi non è titolare arriva dal
    // telefono del Titolare (invitePending finché non c'è)
    [ready, inviting, canInvite, teamInvite, team?.rev, chat.lan?.ip, chat.invitePending, chat.state?.delegated?.token]);

  const candidate = text.trim() && ready ? chat.readInvite(text) : null;
  const needsName = chat.needsName;

  const join = (value: string) => {
    if (needsName) {
      if (!myName.trim()) { setError('Scrivi prima il tuo nome: è quello che vedono i colleghi.'); return; }
      chat.setName(myName);
    }
    const r = chat.joinTeam(value);
    if (!r.ok) { setError(r.reason === 'gia-nel-team' ? 'Sei già in un team con altre persone. Per entrare in un altro serve che il titolare ti tolga.' : codeError(r.reason)); return; }
    setError('');
    setTyping(false);
    setText('');
  };

  const create = () => {
    if (needsName) {
      if (!myName.trim()) { setError('Scrivi prima il tuo nome.'); return; }
      chat.setName(myName);
    }
    if (!chat.createTeam(teamName)) { setError('Sei già in un team con altre persone.'); return; }
    setError('');
    setInviting(true);
  };

  const share = async () => {
    try {
      await Share.share({ message: `Invito nel team «${team?.name ?? ''}» di Syncro Flow.\nApri il link sul telefono con l'app:\n${teamLink(code)}\n\nOppure incolla questo codice in Impostazioni › Team:\n${code}` });
    } catch { /* chiusa */ }
  };
  const copy = async (what: 'codice' | 'link') => {
    try { await setStringAsync(what === 'link' ? teamLink(code) : code); setCopied(what); setTimeout(() => setCopied(''), 2000); } catch { /* niente */ }
  };

  const confirmRemove = (m: TeamMember) => {
    void confirm({
      title: `Togliere ${m.name || 'questa persona'} dal team?`,
      message: 'Non riceve e non manda più messaggi al team. I messaggi di prima restano. Per farla rientrare serve un invito nuovo.',
      confirmLabel: 'Togli',
      destructive: true,
      onConfirm: () => { chat.removeMember(m.id); setSelected(null); setAskedOwner(false); },
    });
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
        <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
      </Pressable>
      <Text style={styles.headerTitle} accessibilityRole="header">Team e collegamento</Text>
    </View>
  );

  if (!ready || !state) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
        <Backdrop />
        {header}
        <View style={styles.center}><Text style={styles.note}>{chat.problem || 'Apro il team…'}</Text></View>
      </SafeAreaView>
    );
  }

  const members = activeMembers(team);
  const asks = chat.isOwner && team?.asks ? Object.entries(team.asks).filter(([id]) => team.members[id] && !team.members[id].removed) : [];
  const mine = team?.members[me];
  const remoteOk = !!mine && (chat.isOwner || grantActive(mine.remote, now));
  const askPending = state.outbox.some((o) => o.p.t === 'ask')
    || (!!state.askedAt && !(mine?.answeredAt && mine.answeredAt >= state.askedAt));
  const ownerName = team ? team.members[team.owner]?.name || 'il titolare' : 'il titolare';

  // risposta del titolare a una richiesta: la riga resta qualche secondo, e la stessa frase va nella chat
  const answer = (id: PeerId, grant: 'no' | 'always' | number, said: string) => {
    if (chat.setRemote(id, grant)) setAnswered(`Risposta mandata a ${team?.members[id]?.name || 'Collega'}: ${said}. La legge anche nella chat.`);
  };

  // «Cerca i colleghi sul Wi-Fi»: dopo il tocco si dice sempre com'è andata
  const search = () => {
    setSearchAt(Date.now());
    chat.findOnWifi();
    setTimeout(() => setNow(Date.now()), 1_500);
  };
  const sel = selected && team ? team.members[selected] : undefined;

  const nameInput = needsName && (
    <TextInput
      value={myName}
      onChangeText={(v) => { setMyName(v); setError(''); }}
      placeholder="Il tuo nome, per esempio: Mario"
      placeholderTextColor={t.colors.placeholder}
      style={styles.inputLine}
      maxLength={40}
      accessibilityLabel="Il tuo nome"
      testID="team-mio-nome"
    />
  );

  // Una riga per persona (2/12): nome e ruolo, poi com'è adesso e per quale strada. Il permesso da remoto sta nella
  // scheda che il titolare apre toccando la persona, e nella scheda «Da remoto» dell'operaio.
  const memberRow = (m: TeamMember) => {
    const isMe = m.id === me;
    const presence = isMe ? undefined : chat.presenceOf(m.id);
    const route = isMe || !presence?.online ? null : chat.routeOf(m.id);
    const tappable = !isMe && m.id !== team?.owner && (canRoles || canPeople);
    // NET1: senza strada diretta, un collega può fare da ponte (messaggi e dati passano da lui)
    const bridge = isMe || route ? null : chat.bridgeOf(m.id);
    const bridgeName = bridge ? team?.members[bridge]?.name || 'un collega' : '';
    const status = isMe ? (Platform.OS === 'web' ? 'Questo dispositivo' : 'Questo telefono')
      : presence ? `${presenceLabel(presence, now)}${route ? ` · ${routeLabel(route)}` : bridge ? ` · tramite ${bridgeName}` : ''}` : '';
    return (
      <Pressable
        key={m.id}
        style={styles.memberRow}
        disabled={!tappable}
        onPress={() => { setSelected(m.id); setAskedOwner(false); }}
        accessibilityRole={tappable ? 'button' : undefined}
        testID={`team-persona-${m.name}`}
      >
        <Avatar id={m.id} photo={chat.photoOf(m.id)} online={presence?.online} away={presence?.away} zoom name={m.name} size={40} />
        <View style={styles.memberText}>
          <Text style={styles.memberName} numberOfLines={1}>
            {isMe ? `${m.name || 'Tu'} (tu)` : m.name || 'Collega'}
            <Text style={styles.memberRole}>{`  ${roleLabel(m.role)}`}</Text>
          </Text>
          <Text
            style={[styles.memberSub, presence?.online && !presence.away && { color: t.colors.success }]}
            numberOfLines={1}
            testID={isMe ? undefined : `team-presenza-${m.name}`}
          >
            {status}
          </Text>
        </View>
        {tappable && <AppIcon name="chevron-right" size={22} color={t.colors.textSecondary} />}
      </Pressable>
    );
  };

  const lan = chat.lan;
  const lanText = !lan ? 'Non disponibile su questo dispositivo'
    : !lan.listening ? `Non parte${lan.error ? `: ${lan.error}` : ''}`
    : !lan.ip ? 'Questo telefono non è su un Wi-Fi'
    : `Attivo · ${lan.ip} · ${lan.linked.length === 1 ? '1 collega collegato' : `${lan.linked.length} colleghi collegati`}`;
  const linkedNames = (lan?.linked ?? []).map((id) => team?.members[id]?.name || state?.contacts[id]?.name || 'Collega');
  // 2/12: la ricerca sul Wi-Fi è automatica (ogni 2 minuti); il pulsante c'è solo se manca qualcuno, per riprovare subito
  const missingOnWifi = lan?.ip ? members.filter((m) => m.id !== me && !lan.linked.includes(m.id)
    // chi non ha mai dato un indirizzo Wi-Fi (l'app web sul computer) non si cerca sulla rete
    && ((m.addrs?.length ?? 0) > 0 || (state?.contacts[m.id]?.addrs?.length ?? 0) > 0)) : [];
  const searchText = !searchAt ? ''
    : !lan ? 'La ricerca sul Wi-Fi c\'è solo nell\'app del telefono: qui i colleghi si raggiungono da remoto, via internet.'
    : lan.scanning || now - searchAt < 1_200 ? ''
    : !lan.ip ? 'Questo telefono non è su un Wi-Fi: collegalo alla stessa rete dei colleghi.'
    : linkedNames.length ? `Collegati sulla stessa rete Wi-Fi: ${linkedNames.join(', ')}.`
    : 'Nessun collega trovato su questa rete Wi-Fi. Sull\'altro telefono apri Syncro Flow e collegalo alla stessa rete.';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      {header}
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {state.team?.left && (
          <View style={[styles.card, styles.warn]}>
            <Text style={styles.cardTitle}>Sei stato tolto dal team «{state.team.name}»</Text>
            <Text style={styles.note}>I dati del team (prodotti, Cronologia, impostazioni) sono stati tolti da questo telefono; i messaggi di prima restano. Per rientrare serve un nuovo invito del titolare.</Text>
          </View>
        )}

        {!team && state.joining && (
          <View style={styles.card} testID="team-in-attesa">
            <Text style={styles.cardTitle}>Sto entrando nel team «{state.joining.team || 'Team'}»</Text>
            <Text style={styles.note}>
              Aspetto la conferma dal telefono di {state.joining.ownerName || 'chi ti ha invitato'}. Basta essere sullo stesso
              Wi-Fi, oppure tutti e due con internet.
            </Text>
          </View>
        )}

        {!team && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Hai un invito?</Text>
              <Text style={styles.note}>Il titolare te lo mostra come QR, o te lo manda come codice o link.</Text>
              {nameInput}
              <Pressable style={styles.primaryBtn} onPress={() => { setError(''); setScanning(true); }} accessibilityRole="button" testID="team-leggi-qr">
                <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
                <AppIcon name="qr-code-scanner" size={20} color={t.colors.onButton} />
                <Text style={styles.primaryBtnText}>Leggi il QR dell'invito</Text>
              </Pressable>
              {!typing ? (
                <Pressable onPress={() => setTyping(true)} accessibilityRole="button" style={styles.linkWrap} testID="team-incolla">
                  <Text style={styles.link}>Incolla il codice o il link</Text>
                </Pressable>
              ) : (
                <View style={styles.typeBox}>
                  <TextInput
                    value={text}
                    onChangeText={(v) => { setText(v); setError(''); }}
                    placeholder="SFTEAM1… oppure syncroflow://team/join…"
                    placeholderTextColor={t.colors.placeholder}
                    style={styles.input}
                    autoCapitalize="none"
                    autoCorrect={false}
                    multiline
                    accessibilityLabel="Codice dell'invito"
                    testID="team-codice"
                  />
                  {candidate?.ok && (
                    <View style={styles.found}>
                      <Avatar id={candidate.code.owner} name={candidate.code.ownerName} size={36} />
                      <Text style={styles.foundText}>
                        Entrare nel team <Text style={styles.bold}>«{candidate.code.team || 'Team'}»</Text> di{' '}
                        <Text style={styles.bold}>{candidate.code.ownerName || 'chi ti invita'}</Text>?
                      </Text>
                    </View>
                  )}
                  <Pressable style={[styles.primaryBtn, !text.trim() && styles.off]} disabled={!text.trim()} onPress={() => join(text)} accessibilityRole="button" testID="team-entra">
                    <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
                    <Text style={styles.primaryBtnText}>Entra nel team</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Sei il titolare?</Text>
              <Text style={styles.note}>Crea il team, poi invita gli operatori. Non serve nessun account.</Text>
              {nameInput}
              <TextInput
                value={teamName}
                onChangeText={(v) => { setTeamName(v); setError(''); }}
                placeholder="Nome del team (es. Magazzino)"
                placeholderTextColor={t.colors.placeholder}
                style={styles.inputLine}
                maxLength={40}
                accessibilityLabel="Nome del team"
                testID="team-nome"
              />
              <Pressable style={styles.secondaryBtn} onPress={create} accessibilityRole="button" testID="team-crea">
                <AppIcon name="group-add" size={18} color={t.colors.onButtonSecondary} />
                <Text style={styles.secondaryBtnText}>Crea il team</Text>
              </Pressable>
            </View>
            {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
          </>
        )}

        {team && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{team.name || 'Team'}</Text>
              <Text style={styles.note}>
                {chat.isOwner ? 'Sei il titolare.' : `Titolare: ${team.members[team.owner]?.name || '—'}. Il tuo ruolo: ${roleLabel(mine?.role ?? 'operatore')}.`}
                {' '}Persone: {members.length}.
              </Text>
              {canInvite && !inviting && (
                <Pressable style={styles.primaryBtn} onPress={() => setInviting(true)} accessibilityRole="button" testID="team-invita">
                  <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
                  <AppIcon name="person-add" size={20} color={t.colors.onButton} />
                  <Text style={styles.primaryBtnText}>Invita un operatore</Text>
                </Pressable>
              )}
            </View>

            {canInvite && inviting && !code && !chat.isOwner && (
              <View style={styles.card} testID="team-invito-attesa">
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Invito nel team</Text>
                  <Pressable onPress={() => setInviting(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Chiudi l'invito">
                    <AppIcon name="close" size={22} color={t.colors.textSecondary} />
                  </Pressable>
                </View>
                <Text style={styles.note}>Chiedo il codice al telefono del Titolare: arriva appena è raggiungibile (stessa rete Wi-Fi o internet).</Text>
              </View>
            )}

            {canInvite && inviting && !!code && (
              <View style={styles.card} testID="team-invito">
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Invito nel team</Text>
                  <Pressable onPress={() => setInviting(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Chiudi l'invito">
                    <AppIcon name="close" size={22} color={t.colors.textSecondary} />
                  </Pressable>
                </View>
                <Text style={styles.note}>L'operatore lo legge in Impostazioni › Team › «Leggi il QR dell'invito», scrive il suo nome ed è dentro.</Text>
                <View style={styles.qrWrap}>
                  <View style={styles.qrBox}>
                    <QRCode value={code} size={230} color={t.colors.qrInk} backgroundColor={t.colors.qrPaper} ecl="M" />
                  </View>
                </View>
                <Text style={styles.codeLabel}>Il codice</Text>
                <Text style={styles.code} selectable testID="team-codice-invito">{code}</Text>
                <View style={styles.buttons}>
                  <Pressable style={styles.secondaryBtn} onPress={() => copy('codice')} accessibilityRole="button">
                    <AppIcon name={copied === 'codice' ? 'check' : 'content-copy'} size={18} color={t.colors.onButtonSecondary} />
                    <Text style={styles.secondaryBtnText}>{copied === 'codice' ? 'Copiato' : 'Codice'}</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryBtn} onPress={() => copy('link')} accessibilityRole="button">
                    <AppIcon name={copied === 'link' ? 'check' : 'link'} size={18} color={t.colors.onButtonSecondary} />
                    <Text style={styles.secondaryBtnText}>{copied === 'link' ? 'Copiato' : 'Link'}</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryBtn} onPress={share} accessibilityRole="button">
                    <AppIcon name="share" size={18} color={t.colors.onButtonSecondary} />
                    <Text style={styles.secondaryBtnText}>Manda</Text>
                  </Pressable>
                </View>
                <Text style={styles.hint}>Vale 24 ore e per una persona sola: dopo se ne crea uno nuovo da solo.</Text>
              </View>
            )}

            {asks.map(([id]) => (
              <View key={id} style={[styles.card, styles.warn]} testID="team-richiesta">
                <Text style={styles.cardTitle}>{team.members[id].name || 'Un operatore'} chiede di collegarsi anche da remoto</Text>
                <Text style={styles.note}>Da remoto i messaggi passano da internet. Puoi cambiarlo quando vuoi toccando il suo nome.</Text>
                <View style={styles.buttons}>
                  <Pressable style={styles.secondaryBtn} onPress={() => answer(id, endOfDay(Date.now()), 'sì, per oggi')} accessibilityRole="button" testID="team-si-oggi">
                    <Text style={styles.secondaryBtnText}>Sì, per oggi</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryBtn} onPress={() => answer(id, 'always', 'sì, sempre')} accessibilityRole="button" testID="team-si-sempre">
                    <Text style={styles.secondaryBtnText}>Sempre</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryBtn} onPress={() => answer(id, 'no', 'no, solo sulla stessa rete Wi-Fi')} accessibilityRole="button" testID="team-no">
                    <Text style={styles.secondaryBtnText}>No</Text>
                  </Pressable>
                </View>
              </View>
            ))}

            {!!answered && (
              <View style={styles.card} testID="team-risposta-mandata">
                <Text style={styles.note}>{answered}</Text>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Persone del team</Text>
              {members.map(memberRow)}
              {/* 4/12: il titolare vede chi ha un'app più vecchia della sua (la rete funziona lo stesso, alla forma comune) */}
              {chat.isOwner && members.filter((m) => m.id !== me).map((m) => {
                const text = olderAppNote(m.name || 'Un collega', chat.state?.contacts[m.id]?.pv);
                return text ? (
                  <View key={`v-${m.id}`} style={styles.versionRow} testID={`team-versione-${m.name}`}>
                    <AppIcon name="update" size={18} color={t.colors.warning} />
                    <Text style={styles.versionText}>{text}</Text>
                  </View>
                ) : null;
              })}
              {chat.isOwner && members.length < 2 && <Text style={styles.hint}>Ancora nessun operatore: tocca «Invita un operatore».</Text>}
              {members.length >= 2 && (
                <Text style={styles.hint}>In linea: app aperta. Raggiungibile: app in secondo piano o schermo bloccato.</Text>
              )}
            </View>

            {/* NET1: prodotti, Cronologia e impostazioni condivisi col team (stato; per il titolare rete e copie di riserva) */}
            <TeamDataCard isOwner={chat.isOwner} />

            {!chat.isOwner && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Da remoto</Text>
                <Text style={styles.note}>
                  {remoteOk
                    ? `Puoi collegarti anche da remoto (${grantLabel(mine?.remote, now).toLowerCase()}): i messaggi passano da internet.`
                    : askPending
                      ? `Richiesta mandata: aspetto la risposta di ${ownerName}.`
                      : 'Senza il permesso del titolare ti colleghi solo sulla stessa rete Wi-Fi.'}
                </Text>
                {!!mine?.answeredAt && !askPending && (
                  <Text style={styles.hint} testID="team-ultima-risposta">
                    {`Ultima risposta di ${ownerName}: ${remoteLabel(mine.remote, now).replace('Da remoto: ', '')} (alle ${new Date(mine.answeredAt).toTimeString().slice(0, 5)}).`}
                  </Text>
                )}
                {!remoteOk && (
                  <Pressable
                    style={[styles.secondaryBtn, askPending && styles.off]}
                    disabled={askPending}
                    onPress={() => { chat.askRemote(); }}
                    accessibilityRole="button"
                    testID="team-chiedi"
                  >
                    <AppIcon name="public" size={18} color={t.colors.onButtonSecondary} />
                    <Text style={styles.secondaryBtnText}>{askPending ? 'Richiesta mandata al titolare' : 'Chiedi il permesso al titolare'}</Text>
                  </Pressable>
                )}
              </View>
            )}
          </>
        )}

        {/* Collegamento: due righe e un pulsante (2/12: prima tre spiegazioni lunghe) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Collegamento</Text>
          <View style={styles.connRow}>
            <AppIcon name="wifi" size={22} color={t.colors.textPrimary} />
            <View style={styles.memberText}>
              <Text style={styles.memberName}>Stessa rete Wi-Fi</Text>
              <Text style={styles.memberSub} testID="team-stato-wifi">{lanText}</Text>
            </View>
          </View>
          {missingOnWifi.length > 0 && (
            <>
              <Text style={styles.note}>
                Non {missingOnWifi.length === 1 ? 'è' : 'sono'} sulla stessa rete Wi-Fi: {missingOnWifi.map((m) => m.name || 'Collega').join(', ')}. La ricerca riparte da sola ogni 2 minuti.
              </Text>
              <Pressable style={styles.secondaryBtn} onPress={search} accessibilityRole="button" testID="team-cerca-wifi">
                <AppIcon name="search" size={18} color={t.colors.onButtonSecondary} />
                <Text style={styles.secondaryBtnText}>{lan?.scanning ? 'Cerco sulla rete Wi-Fi…' : 'Riprova adesso'}</Text>
              </Pressable>
            </>
          )}
          {!!searchText && !!lan && <Text style={styles.note} testID="team-esito-ricerca">{searchText}</Text>}
          <View style={styles.connRow}>
            <AppIcon name="public" size={22} color={t.colors.textPrimary} />
            <View style={styles.memberText}>
              <Text style={styles.memberName}>Anche da remoto, via internet</Text>
              <Text style={styles.memberSub} testID="team-stato-internet">
                {!chat.netEnabled
                  ? 'Spento: solo stessa rete Wi-Fi'
                  : chat.link === 'online'
                    ? 'Acceso: chi non è sulla stessa rete passa da internet'
                    : 'Acceso, ma adesso internet manca'}
              </Text>
            </View>
            <Switch value={chat.netEnabled} onValueChange={chat.setNetEnabled} accessibilityLabel="Collegarsi anche da remoto, via internet" testID="team-internet" />
          </View>
          {chat.stayAvailable && (
            <View style={styles.connRow}>
              <AppIcon name="lock-clock" size={22} color={t.colors.textPrimary} />
              <View style={styles.memberText}>
                <Text style={styles.memberName}>Raggiungibile con l'app chiusa</Text>
                <Text style={styles.memberSub} testID="team-stato-secondo-piano">
                  {chat.stayReachable ? 'Acceso: anche a schermo bloccato, con un avviso fisso' : 'Spento: chiusa l’app, i colleghi ti vedono fuori linea'}
                </Text>
              </View>
              <Switch value={chat.stayReachable} onValueChange={chat.setStayReachable} accessibilityLabel="Raggiungibile con l'app chiusa" testID="team-secondo-piano" />
            </View>
          )}
          <Text style={styles.hint}>Il passaggio tra Wi-Fi e internet è automatico. La stessa rete Wi-Fi funziona anche senza internet.</Text>
        </View>
      </ScrollView>

      <Modal visible={!!sel} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <Pressable style={styles.sheetBack} onPress={() => setSelected(null)}>
          {sel && (
            <Pressable style={styles.sheet} onPress={() => {}}>
              <View style={styles.found}>
                <Avatar id={sel.id} photo={chat.photoOf(sel.id)} zoom name={sel.name} size={56} />
                <Text style={styles.cardTitle}>{sel.name || 'Collega'}</Text>
              </View>
              {canRoles && (
                <>
                  <Text style={styles.codeLabel}>Ruolo</Text>
                  <View style={styles.choices}>
                    {ROLE_CHOICES.map((r) => (
                      <Pressable key={r} style={[styles.choice, sel.role === r && styles.choiceOn]} onPress={() => { chat.setRole(sel.id, r); if (!chat.isOwner) setAskedOwner(true); }} accessibilityRole="button" accessibilityState={{ selected: sel.role === r }}>
                        <Text style={[styles.choiceText, sel.role === r && styles.choiceTextOn]}>{roleLabel(r)}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              {canPeople && (<>
              <Text style={styles.codeLabel}>Può collegarsi da remoto (via internet)</Text>
              <View style={styles.choices}>
                {([['No', 'no'], ['Per oggi', 'oggi'], ['Sempre', 'always']] as const).map(([label, v]) => {
                  const on = v === 'no' ? !grantActive(sel.remote, now) : v === 'always' ? sel.remote === 'always' : typeof sel.remote === 'number' && grantActive(sel.remote, now);
                  return (
                    <Pressable key={v} style={[styles.choice, on && styles.choiceOn]} onPress={() => { chat.setRemote(sel.id, v === 'oggi' ? endOfDay(Date.now()) : v); if (!chat.isOwner) setAskedOwner(true); }} accessibilityRole="button" accessibilityState={{ selected: on }} testID={`team-lontano-${v}`}>
                      <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable style={styles.dangerBtn} onPress={() => confirmRemove(sel)} accessibilityRole="button" testID="team-togli">
                <AppIcon name="person-remove" size={18} color={t.colors.error} />
                <Text style={styles.dangerText}>Togli dal team</Text>
              </Pressable>
              </>)}
              {!chat.isOwner && askedOwner && (
                <Text style={styles.hint} testID="team-chiesto-titolare">Chiesto al telefono del Titolare: la modifica si vede quando risponde.</Text>
              )}
            </Pressable>
          )}
        </Pressable>
      </Modal>

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        {scanning ? (
          <BarcodeScanner
            onScan={({ data }) => { setScanning(false); setTyping(true); setText(data); }}
            onClose={() => setScanning(false)}
          />
        ) : null}
      </Modal>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: t.colors.borderLight,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  scroll: { padding: t.spacing.screenPadding, gap: 12, paddingBottom: 40 },
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  warn: { borderWidth: 1, borderColor: t.colors.warning ?? t.colors.border },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  qrWrap: { alignItems: 'center', paddingVertical: 6 },
  qrBox: { backgroundColor: t.colors.qrPaper, padding: 14, borderRadius: t.radius.tile },
  codeLabel: { ...t.typography.cardLabel, fontSize: 12, marginTop: 4 },
  code: { fontSize: 11, lineHeight: 15, color: t.colors.textSecondary, fontFamily: 'monospace' },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  secondaryBtn: {
    flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12,
    backgroundColor: t.colors.buttonSecondary, borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button,
  },
  secondaryBtnText: { color: t.colors.onButtonSecondary, fontWeight: '600', fontSize: 15 },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted },
  versionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 6 },
  versionText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: t.colors.textSecondary },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48,
    backgroundColor: t.colors.button, borderRadius: t.radius.button, overflow: 'hidden', paddingHorizontal: 16,
  },
  primaryBtnText: { color: t.colors.onButton, fontWeight: '600', fontSize: 15 },
  off: { opacity: 0.45 },
  linkWrap: { alignSelf: 'center', paddingVertical: 8 },
  link: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.accentInk },
  typeBox: { gap: 10 },
  input: {
    minHeight: 72, color: t.colors.inputText, backgroundColor: t.colors.input, borderRadius: t.radius.input, borderWidth: 1,
    borderColor: t.colors.inputBorder === t.colors.input ? t.colors.border : t.colors.inputBorder, padding: 12, fontSize: 13, textAlignVertical: 'top',
  },
  inputLine: {
    minHeight: 48, color: t.colors.inputText, backgroundColor: t.colors.input, borderRadius: t.radius.input, borderWidth: 1,
    borderColor: t.colors.inputBorder === t.colors.input ? t.colors.border : t.colors.inputBorder, paddingHorizontal: 12, fontSize: 16,
  },
  found: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  foundText: { flex: 1, fontSize: 15, lineHeight: 21, color: t.colors.textPrimary },
  bold: { fontWeight: '700' },
  error: { fontSize: 14, lineHeight: 20, color: t.colors.error },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  memberText: { flex: 1, gap: 2 },
  memberName: { fontSize: 16, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  memberSub: { fontSize: 13.5, lineHeight: 18, color: t.colors.textSecondary },
  memberRole: { fontSize: 13, fontWeight: '400', color: t.colors.textMuted },
  connRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetBack: { flex: 1, backgroundColor: t.colors.scrimStrong, justifyContent: 'flex-end' },
  // fondo pieno (2/12): con `cardSurface` nello stile a vetro la finestra era trasparente sopra l'elenco e non si leggeva
  sheet: {
    backgroundColor: t.colors.backgroundSecondary, borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border,
    ...t.shadows.cardElevated, margin: 12, padding: 18, gap: 10,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: t.colors.border },
  choiceOn: { backgroundColor: t.colors.button, borderColor: t.colors.button },
  choiceText: { fontSize: 14.5, color: t.colors.textPrimary },
  choiceTextOn: { color: t.colors.onButton, fontWeight: '600' },
  dangerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, marginTop: 6 },
  dangerText: { fontSize: 15, fontWeight: '600', color: t.colors.error },
}));
