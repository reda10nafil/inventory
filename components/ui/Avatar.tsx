import React from 'react';
import { View } from 'react-native';
import { AppIcon } from './AppIcon';
import { Text } from './Text';
import { useTheme } from '../../contexts/ThemeContext';
import { avatarColor, initials } from '../../utils/chat/view';

// Avatar di una persona o di un gruppo (minimo di OP1, ticket 35): iniziali sul colore della persona, lo stesso in
// ogni schermata perché viene dal suo id. Un gruppo ha l'icona delle persone. La foto arriverà con OP1 completo.
interface Props {
  /** id stabile della persona o del gruppo: decide il colore */
  id: string;
  name: string;
  size?: number;
  group?: boolean;
}

export function Avatar({ id, name, size = 48, group }: Props) {
  const t = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(id), alignItems: 'center', justifyContent: 'center' }}
    >
      {group
        ? <AppIcon name="groups" size={Math.round(size * 0.54)} color={t.colors.onData} />
        : <Text style={{ color: t.colors.onData, fontSize: Math.round(size * 0.38), fontWeight: '700', letterSpacing: 0.3 }}>{initials(name)}</Text>}
    </View>
  );
}

export default Avatar;
