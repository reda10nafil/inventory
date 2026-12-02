import React, { useEffect, useState } from 'react';
import { Image, Modal, PixelRatio, Pressable, View, useWindowDimensions } from 'react-native';
import { AppIcon } from './AppIcon';
import { Text } from './Text';
import { useTheme } from '../../contexts/ThemeContext';
import { avatarColor, initials } from '../../utils/chat/view';

// Avatar di una persona o di un gruppo (OP1-OP2, ticket 35): la foto del profilo se la persona ne ha una (la sua, o
// quella che il collega ha mandato al team), altrimenti le iniziali sul colore della persona, lo stesso in ogni
// schermata perché viene dal suo id. Un gruppo ha l'icona delle persone. Con `zoom` la foto si tocca e si vede grande.
/** quanto si può ingrandire la foto grande rispetto ai suoi pixel prima che si veda sgranata */
const MAX_UPSCALE = 2;

interface Props {
  /** id stabile della persona o del gruppo: decide il colore */
  id: string;
  name: string;
  size?: number;
  group?: boolean;
  /** `data:image/…` della foto del profilo */
  photo?: string;
  /** toccare la foto la apre grande */
  zoom?: boolean;
  /** pallino in basso: verde in linea, grigio fuori linea; assente se non si sa */
  online?: boolean;
  /** in linea ma con l'app in secondo piano: pallino vuoto col bordo verde («Raggiungibile») */
  away?: boolean;
}

export function Avatar({ online, away, ...rest }: Props) {
  const t = useTheme();
  const face = <Face {...rest} />;
  if (online === undefined || rest.group) return face;
  const size = rest.size ?? 48;
  const dot = Math.max(10, Math.round(size * 0.28));
  return (
    <View style={{ width: size, height: size }}>
      {face}
      <View
        accessibilityLabel={online ? (away ? 'Raggiungibile' : 'In linea') : 'Fuori linea'}
        style={{
          position: 'absolute', right: -1, bottom: -1, width: dot, height: dot, borderRadius: dot / 2,
          backgroundColor: online ? t.colors.success : t.colors.textMuted,
          borderWidth: 2, borderColor: t.colors.background,
        }}
      >
        {online && away && (
          <View style={{ flex: 1, margin: 1, borderRadius: dot / 2, backgroundColor: t.colors.background }} />
        )}
      </View>
    </View>
  );
}

function Face({ id, name, size = 48, group, photo, zoom }: Omit<Props, 'online' | 'away'>) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  /** lato corto della foto in pixel, letto quando la si apre (0 = non ancora, -1 = non letto) */
  const [px, setPx] = useState(0);
  // foto cambiata: la misura si rilegge
  useEffect(() => { setPx(0); }, [photo]);
  const round = { width: size, height: size, borderRadius: size / 2 };

  if (photo && !group) {
    const img = <Image source={{ uri: photo }} style={round} resizeMode="cover" accessibilityIgnoresInvertColors />;
    if (!zoom) return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{img}</View>;
    // grande sì, ma non oltre il doppio dei pixel veri della foto: più in là si sgrana (una foto da 320 px su uno
    // schermo da 3,75 pixel per punto sta in 85 punti; a tutto schermo era ingrandita più di 4 volte)
    const room = Math.min(width, height) - 48;
    const side = px > 0 ? Math.min(room, Math.round((px * MAX_UPSCALE) / PixelRatio.get())) : room;
    return (
      <>
        <Pressable
          onPress={() => {
            setOpen(true);
            if (!px) Image.getSize(photo, (w, h) => setPx(Math.min(w, h) || -1), () => setPx(-1));
          }}
          accessibilityRole="imagebutton"
          accessibilityLabel={`Foto di ${name || 'questa persona'}`}
          hitSlop={6}
        >
          {img}
        </Pressable>
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.88)', alignItems: 'center', justifyContent: 'center', padding: 24 }}
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Chiudi la foto"
          >
            {/* finché non si sa quanto è grande la foto non si mostra: niente salto di misura */}
            {px !== 0 && <Image source={{ uri: photo }} style={{ width: side, height: side, borderRadius: 16 }} resizeMode="contain" />}
            {!!name && <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginTop: 16 }}>{name}</Text>}
          </Pressable>
        </Modal>
      </>
    );
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ ...round, backgroundColor: avatarColor(id), alignItems: 'center', justifyContent: 'center' }}
    >
      {group
        ? <AppIcon name="groups" size={Math.round(size * 0.54)} color={t.colors.onData} />
        : <Text style={{ color: t.colors.onData, fontSize: Math.round(size * 0.38), fontWeight: '700', letterSpacing: 0.3 }}>{initials(name)}</Text>}
    </View>
  );
}

export default Avatar;
