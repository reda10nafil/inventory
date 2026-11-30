// Scelta dello scaffale di un pezzo unico (S1a, ticket 13) in Aggiungi e Modifica: «Nessuno» e gli scaffali proposti
// (`shelvesFor`: della posizione, della categoria del prodotto o di una sopra, poi i generici). Il valore è l'id dello
// scaffale ('' = nessuno). Modifica non lo mostra per gli articoli a quantità (posizione e giacenza cambiano solo coi
// movimenti); Aggiungi sì (S1b): con una quantità lo scaffale scelto è dove va la giacenza iniziale.
import { ChoiceRail } from './ui/ChoiceRail';
import React from 'react';
import { Pressable, View } from 'react-native';
import { AppIcon } from './ui/AppIcon';
import { GradientFill } from './ui/GradientFill';
import { formStyles } from './ui/formStyles';
import { Text } from './ui/Text';
import { makeStyles, useTheme } from '../contexts/ThemeContext';
import { categoryName, type CategoryNode } from '../utils/categories';
import type { Shelf } from '../utils/shelves';

interface Props {
  /** Scaffali proposti, già nell'ordine giusto (`shelvesFor`). */
  shelves: readonly Shelf[];
  categories: readonly CategoryNode[];
  value: string;
  onChange: (id: string) => void;
  /** In una colonna del modulo: lo scorrimento resta dentro la colonna */
  bleed?: number;
  /** Riempimento dello scaffale (S2): la pillola dice «20%» o «pieno» */
  fillOf?: (shelf: Shelf) => { percent: number; full: boolean } | null;
}

export function ShelfPicker({ shelves, categories, value, onChange, bleed, fillOf }: Props) {
  const styles = useStyles();
  const t = useTheme();
  const chip = (key: string, label: string, icon: string, active: boolean, onPress: () => void, a11y: string) => (
    <Pressable
      key={key}
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ selected: active }}
    >
      {active && <GradientFill gradient={t.gradients.chipActive} style={{ borderRadius: t.radius.chip }} />}
      <AppIcon name={icon} size={16} color={active ? t.colors.chipActiveText : t.colors.textMuted} />
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
  const selected = shelves.some((s) => s.id === value) ? value : '';
  return (
    // 31/11 (richiesta dell'utente): scorrimento laterale come la Posizione
    <ChoiceRail label="Scaffali" selected={selected ? shelves.findIndex((s) => s.id === selected) + 1 : 0} bleed={bleed}>
      {chip('none', 'Nessuno', 'layers-clear', !selected, () => onChange(''), 'Nessuno scaffale')}
      {shelves.map((shelf) => {
        const kind = shelf.libraryId ? categoryName(categories, shelf.libraryId) : '';
        const fill = fillOf?.(shelf);
        const label = [shelf.name, kind, fill ? (fill.full ? 'pieno' : `${fill.percent}%`) : ''].filter(Boolean).join(' · ');
        return chip(shelf.id, label, fill?.full ? 'block' : 'shelves', selected === shelf.id, () => onChange(shelf.id), `Scaffale ${shelf.name}${fill ? (fill.full ? ', pieno' : `, pieno al ${fill.percent}%`) : ''}`);
      })}
    </ChoiceRail>
  );
}

const useStyles = makeStyles((t) => ({
  ...formStyles(t),
  // Un nome lungo va a capo dentro la pillola invece di essere tagliato, come nelle pillole a capo di prima (le pillole del binario, `ChoiceRail`, stanno su una riga)
  chipGrow: { height: 'auto', minHeight: 34, paddingVertical: 6 },
}));
