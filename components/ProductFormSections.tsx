// Sezioni ripiegabili del modulo in Aggiungi e Modifica (MOD2, ticket 24; R8 di UX0). Le voci del modulo si dividono
// nelle sue sezioni; ogni sezione ha un'intestazione alta 48 col riassunto («Colore, Taglia, Condizione · 2 di 9») e si
// apre e chiude col tocco. Parte chiusa solo se nel Modulo è segnata «Parte chiusa» (`collapsed`, facoltativa): così
// un modulo salvato prima resta tutto aperto come prima.
// In Aggiungi, in cima, il gruppo **«Essenziale»** (ricavato, non salvato): Codice, Posizione, gli obbligatori del
// modulo e le voci segnate «In Essenziale» (`pinned`); quelle voci non si ripetono nella loro sezione. Dopo
// «Essenziale» la schermata può mettere un blocco suo (`afterEssential`: Magazzino in Aggiungi).
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { CustomField } from '../types';
import { sectionLabel, type LayoutField } from '../constants/layout';
import { isRequiredIn } from '../utils/forms';
import { isEmptyValue } from '../utils/formValidation';
import { ProductFormField, type FormFieldContext } from './ProductFormField';
import { AppIcon } from './ui/AppIcon';
import { Text } from './ui/Text';
import { makeStyles, useTheme } from '../contexts/ThemeContext';

/** Voci che vanno in «Essenziale» (Aggiungi): Codice, Posizione, obbligatori del modulo, voci segnate. */
export function essentialIds(items: readonly LayoutField[], customFields: readonly CustomField[]): Set<string> {
  return new Set(items.filter((f) => {
    if (f.type === 'section') return false;
    if (f.id === 'sku' || f.id === 'location' || f.pinned) return true;
    const cf = f.type === 'custom' ? customFields.find((c) => c.id === f.id) : undefined;
    return !!cf && isRequiredIn(f, cf);
  }).map((f) => f.id));
}

type Group = { section?: LayoutField; items: LayoutField[] };

/** Le voci divise per sezione (le voci prima della prima sezione in un gruppo senza titolo). */
export function groupBySection(items: readonly LayoutField[]): Group[] {
  const groups: Group[] = [{ items: [] }];
  for (const f of items) {
    if (f.type === 'section') groups.push({ section: f, items: [] });
    else groups[groups.length - 1].items.push(f);
  }
  return groups.filter((g) => g.section || g.items.length);
}

/** Ha un valore? (per il riassunto «2 di 9») */
export function filled(ctx: FormFieldContext, id: string): boolean {
  const base: Record<string, string> = { ...ctx.formData, folder: ctx.formData.libraryId };
  if (id in base) return !isEmptyValue(base[id]);
  return !isEmptyValue(ctx.values[id]);
}

export function ProductFormSections({ items, ctx, essential, afterEssential }: {
  items: readonly LayoutField[]; ctx: FormFieldContext; essential?: boolean; afterEssential?: React.ReactNode;
}) {
  const styles = useStyles();
  const t = useTheme();
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const pinned = essential ? essentialIds(items, ctx.customFields) : new Set<string>();
  const rest = items.filter((f) => !pinned.has(f.id));
  const groups = groupBySection(rest);
  const lead = groups[0] && !groups[0].section ? groups.shift() : undefined;
  const nameOf = (f: LayoutField) => f.label || ctx.customFields.find((c) => c.id === f.id)?.name || f.id;

  const rows = (list: readonly LayoutField[]) => (
    <View style={styles.rows}>
      {list.map((field) => <ProductFormField key={field.id} field={field} ctx={ctx} />)}
    </View>
  );

  return (
    <View>
      {lead && rows(lead.items)}
      {essential && pinned.size > 0 && (
        <View style={styles.group}>
          <View style={styles.header}>
            <Text style={styles.title}>Essenziale</Text>
          </View>
          {rows(items.filter((f) => pinned.has(f.id)))}
        </View>
      )}
      {afterEssential}
      {groups.filter((g) => g.items.length > 0).map((g) => {
        // una sezione senza voci (tutte in «Essenziale», o vuota nel modulo) non si disegna
        const s = g.section as LayoutField;
        const startOpen = !s.collapsed;
        const open = toggled[s.id] ?? startOpen;
        const names = g.items.map(nameOf);
        const count = g.items.filter((f) => filled(ctx, f.id)).length;
        const title = sectionLabel(s.label) || 'Sezione';
        const summary = g.items.length ? `${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''} · ${count} di ${g.items.length}` : '';
        return (
          <View key={s.id} style={styles.group}>
            <Pressable
              style={styles.header}
              onPress={() => setToggled((prev) => ({ ...prev, [s.id]: !open }))}
              accessibilityRole="button"
              accessibilityLabel={`${open ? 'Chiudi' : 'Apri'} la sezione ${title}`}
            >
              <View style={styles.headerText}>
                <Text style={styles.title} numberOfLines={1}>{title}</Text>
                {!open && summary ? <Text style={styles.summary} numberOfLines={1}>{summary}</Text> : null}
              </View>
              <AppIcon name={open ? 'expand-less' : 'expand-more'} size={22} color={t.colors.textSecondary} />
            </Pressable>
            {open && g.items.length > 0 && rows(g.items)}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  rows: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 16, paddingTop: 4, paddingBottom: 8 },
  group: { marginTop: 8 },
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    ...(t.section.line ? { borderBottomWidth: 1, borderBottomColor: t.section.line } : null),
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { ...t.typography.sectionHeader, lineHeight: 18 },
  summary: { fontSize: 12, lineHeight: 16, color: t.colors.textSecondary, marginTop: 2 },
}));
