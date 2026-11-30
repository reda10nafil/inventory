// Tela del Layout Builder (richiesta dell'utente del 30/11): l'anteprima del modulo di Aggiungi è anche il posto dove
// lo si cambia. Tocco su un campo = lo sceglie (la barra in basso ne cambia la grandezza); tenere premuto e trascinare =
// lo sposta, con una linea che dice dove andrà. Una sezione trascinata porta con sé i suoi campi (`moveItem`).
// Gesti con react-native-gesture-handler (Pan dopo la pressione lunga): sul telefono il PanResponder perdeva il dito a
// favore dello scorrimento della pagina. La pagina deve essere lo ScrollView di gesture-handler (`ModuleTab`). Le posizioni sono nelle coordinate della
// tela (onLayout), quindi valgono anche mentre la pagina scorre; vicino ai bordi dello schermo la pagina scorre da sola.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View, useWindowDimensions, type ScrollView } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { FieldSize, LayoutField } from '../constants/layout';
import { AppIcon } from './ui/AppIcon';
import { Text } from './ui/Text';
import { tileSurface } from './ui/surfaces';
import { makeStyles, useTheme } from '../contexts/ThemeContext';

type Rect = { x: number; y: number; w: number; h: number };
type Target = { id: string; where: 'before' | 'after' } | null;

interface Props {
  rows: LayoutField[][];
  widthOf: (item: LayoutField) => FieldSize;
  labelOf: (item: LayoutField) => string;
  iconOf: (item: LayoutField) => string;
  /** Disegnino del controllo del campo (tendina, rotella…), sotto il nome */
  hintOf?: (item: LayoutField) => string | undefined;
  selected: string | null;
  /** Selezione multipla: voci segnate con la spunta */
  marked?: ReadonlySet<string>;
  onTap: (id: string) => void;
  onDrop: (id: string, targetId: string, where: 'before' | 'after') => void;
  scrollRef: React.RefObject<ScrollView | null>;
  scrollY: React.MutableRefObject<number>;
  setScrollEnabled: (on: boolean) => void;
}

const PART: Record<FieldSize, `${number}%`> = { small: '33.333%', medium: '50%', large: '66.666%', full: '100%' };
const SIZE_SHORT: Record<FieldSize, string> = { small: '1/3', medium: '1/2', large: '2/3', full: 'Intera' };
const EDGE = 110;

export function LayoutCanvas({ rows, widthOf, labelOf, iconOf, hintOf, selected, marked, onTap, onDrop, scrollRef, scrollY, setScrollEnabled }: Props) {
  const styles = useStyles();
  const t = useTheme();
  const { height: screenH } = useWindowDimensions();
  const canvasRef = useRef<View>(null);
  // Posizioni nella tela: righe (y) e voci (dentro la riga)
  const rowY = useRef(new Map<string, number>());
  const cellIn = useRef(new Map<string, Rect & { row: string }>());
  const [dragId, setDragId] = useState<string | null>(null);
  const [target, setTarget] = useState<Target>(null);
  const drag = useRef<{ id: string; size: { w: number; h: number }; grab: { x: number; y: number }; canvas: { x: number; y: number }; scroll0: number; lastX: number; lastY: number } | null>(null);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;
  const ghost = useRef(new Animated.ValueXY()).current;
  const edgeDir = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const targetRef = useRef<Target>(null);

  const rectOf = (id: string): Rect | null => {
    const c = cellIn.current.get(id);
    if (!c) return null;
    const y0 = rowY.current.get(c.row);
    return y0 === undefined ? null : { x: c.x, y: y0 + c.y, w: c.w, h: c.h };
  };

  const visibleIds = useMemo(() => rows.flat().map((f) => f.id), [rows]);
  const fullIds = useMemo(() => new Set(rows.flat().filter((f) => f.type === 'section' || widthOf(f) === 'full').map((f) => f.id)), [rows, widthOf]);

  /** Dove andrà la voce col dito in (x, y) della tela. */
  const findTarget = (x: number, y: number, id: string): Target => {
    let best: { id: string; d: number; r: Rect } | null = null;
    for (const other of visibleIds) {
      if (other === id) continue;
      const r = rectOf(other);
      if (!r) continue;
      const dx = x < r.x ? r.x - x : x > r.x + r.w ? x - r.x - r.w : 0;
      const dy = y < r.y ? r.y - y : y > r.y + r.h ? y - r.y - r.h : 0;
      const d = dy * 3 + dx;
      if (!best || d < best.d) best = { id: other, d, r };
    }
    if (!best) return null;
    const wide = fullIds.has(best.id);
    const where = wide ? (y < best.r.y + best.r.h / 2 ? 'before' : 'after') : (x < best.r.x + best.r.w / 2 ? 'before' : 'after');
    return { id: best.id, where };
  };

  const pointer = (moveX: number, moveY: number) => {
    const d = drag.current!;
    return { x: moveX - d.canvas.x, y: moveY - d.canvas.y + (scrollY.current - d.scroll0) };
  };

  const update = (moveX: number, moveY: number) => {
    const d = drag.current;
    if (!d) return;
    d.lastX = moveX;
    d.lastY = moveY;
    const p = pointer(moveX, moveY);
    ghost.setValue({ x: p.x - d.grab.x, y: p.y - d.grab.y });
    const next = findTarget(p.x, p.y, d.id);
    if (next?.id !== targetRef.current?.id || next?.where !== targetRef.current?.where) {
      targetRef.current = next;
      setTarget(next);
    }
    edgeDir.current = moveY < EDGE ? -1 : moveY > screenH - EDGE - 80 ? 1 : 0;
  };

  const stop = (drop: boolean) => {
    const d = drag.current;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    edgeDir.current = 0;
    drag.current = null;
    const tg = targetRef.current;
    targetRef.current = null;
    setDragId(null);
    setTarget(null);
    setScrollEnabled(true);
    if (drop && d && tg) onDropRef.current(d.id, tg.id, tg.where);
  };

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  /** Pressione lunga (280 ms) e poi trascinamento: vince sullo scorrimento della pagina. */
  const dragGesture = (id: string) => Gesture.Pan()
    .activateAfterLongPress(280)
    .runOnJS(true)
    .onStart((e) => startDrag(id, e.absoluteX, e.absoluteY))
    .onUpdate((e) => update(e.absoluteX, e.absoluteY))
    .onEnd(() => stop(true))
    .onFinalize(() => { if (drag.current) stop(false); });

  const startDrag = (id: string, pageX: number, pageY: number) => {
    const r = rectOf(id);
    if (!r || !canvasRef.current) return;
    // Subito, prima della misura (asincrona): le prime mosse non vanno perse
    drag.current = { id, size: { w: r.w, h: r.h }, canvas: { x: 0, y: 0 }, scroll0: scrollY.current, lastX: pageX, lastY: pageY, grab: { x: 0, y: 0 } };
    ghost.setValue({ x: r.x, y: r.y });
    setScrollEnabled(false);
    setDragId(id);
    canvasRef.current.measureInWindow((cx, cy) => {
      const d0 = drag.current;
      if (!d0 || d0.id !== id) return;
      d0.canvas = { x: cx, y: cy };
      d0.scroll0 = scrollY.current;
      d0.grab = { x: pageX - cx - r.x, y: pageY - cy - r.y };
      // Vicino ai bordi la pagina scorre da sola mentre si trascina
      timer.current = setInterval(() => {
        const d = drag.current;
        if (!d || !edgeDir.current) return;
        const nextY = Math.max(0, scrollY.current + edgeDir.current * 14);
        scrollRef.current?.scrollTo({ y: nextY, animated: false });
        scrollY.current = nextY;
        update(d.lastX, d.lastY);
      }, 30);
    });
  };

  const line = (id: string): 'before' | 'after' | null => (target && target.id === id ? target.where : null);

  return (
    <View ref={canvasRef} style={styles.canvas} collapsable={false}>
      {rows.map((row) => (
        <View
          key={row[0].id}
          style={styles.row}
          onLayout={(e) => { rowY.current.set(row[0].id, e.nativeEvent.layout.y); }}
        >
          {row.map((item) => {
            const on = item.id === selected || !!marked?.has(item.id);
            const dragging = item.id === dragId;
            const mark = line(item.id);
            const w = item.type === 'section' ? 'full' : widthOf(item);
            const hint = hintOf?.(item);
            return (
              <View
                key={item.id}
                style={{ width: PART[w], padding: 3 }}
                onLayout={(e) => { const l = e.nativeEvent.layout; cellIn.current.set(item.id, { x: l.x, y: l.y, w: l.width, h: l.height, row: row[0].id }); }}
              >
                <GestureDetector gesture={dragGesture(item.id)}>
                <Pressable
                  onPress={() => onTap(item.id)}
                  style={[item.type === 'section' ? styles.section : styles.cell, on && styles.cellOn, dragging && styles.cellDragging]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={item.type === 'section' ? `Sezione ${labelOf(item)}` : `${labelOf(item)}, ${SIZE_SHORT[w]}`}
                  accessibilityHint="Tocca per sceglierlo, tieni premuto per spostarlo"
                >
                  {item.type === 'section' ? (
                    <>
                      <AppIcon name="drag-indicator" size={18} color={t.colors.textMuted} />
                      <Text style={styles.sectionText} numberOfLines={1}>{labelOf(item)}</Text>
                    </>
                  ) : (
                    <>
                      <View style={styles.cellHead}>
                        <AppIcon name={iconOf(item)} size={15} color={on ? t.colors.accentInk : t.colors.textSecondary} />
                        <Text style={[styles.cellText, on && { color: t.colors.accentInk }]} numberOfLines={1}>{labelOf(item)}</Text>
                        {marked && <AppIcon name={marked.has(item.id) ? 'check-box' : 'check-box-outline-blank'} size={18} color={marked.has(item.id) ? t.colors.accentInk : t.colors.textMuted} />}
                      </View>
                      <View style={styles.fakeInput}>
                        <Text style={styles.fakeInputText} numberOfLines={1}>{hint ?? ''}</Text>
                        <Text style={styles.size}>{SIZE_SHORT[w]}</Text>
                      </View>
                    </>
                  )}
                </Pressable>
                </GestureDetector>
                {mark && <View style={[styles.line, item.type === 'section' || w === 'full' ? (mark === 'before' ? styles.lineTop : styles.lineBottom) : (mark === 'before' ? styles.lineLeft : styles.lineRight)]} />}
              </View>
            );
          })}
        </View>
      ))}
      {dragId && drag.current && (
        <Animated.View pointerEvents="none" style={[styles.ghost, { width: drag.current.size.w, height: drag.current.size.h, transform: ghost.getTranslateTransform() }]}>
          <Text style={styles.ghostText} numberOfLines={1}>{labelOf(rows.flat().find((f) => f.id === dragId)!)}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  canvas: { position: 'relative' },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { ...tileSurface(t), minHeight: 62, paddingHorizontal: 8, paddingVertical: 6, borderRadius: t.radius.tile, justifyContent: 'space-between' },
  cellOn: { borderColor: t.colors.accent, borderWidth: 2 },
  cellDragging: { opacity: 0.25 },
  cellHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cellText: { flex: 1, fontSize: 12, fontWeight: '600', color: t.colors.textPrimary },
  fakeInput: { marginTop: 5, height: 24, borderRadius: 6, borderWidth: 1, borderColor: t.colors.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  fakeInputText: { flex: 1, fontSize: 10, color: t.colors.textMuted },
  size: { fontSize: 10, color: t.colors.textMuted },
  section: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 4, marginTop: 8, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  sectionText: { ...t.typography.sectionHeader, flex: 1 },
  line: { position: 'absolute', backgroundColor: t.colors.accent, borderRadius: 2 },
  lineTop: { left: 3, right: 3, top: -1, height: 4 },
  lineBottom: { left: 3, right: 3, bottom: -1, height: 4 },
  lineLeft: { top: 3, bottom: 3, left: -1, width: 4 },
  lineRight: { top: 3, bottom: 3, right: -1, width: 4 },
  ghost: {
    position: 'absolute', left: 0, top: 0, borderRadius: t.radius.tile, borderWidth: 2, borderColor: t.colors.accent,
    backgroundColor: t.colors.tileSelected, opacity: 0.92, justifyContent: 'center', paddingHorizontal: 10, elevation: 8,
  },
  ghostText: { fontSize: 13, fontWeight: '700', color: t.colors.tileSelectedText },
}));
