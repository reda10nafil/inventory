// FurInventory Pro - Automation Flow View (Mappa Concettuale)
import React, { useRef, useState } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  Share,
} from 'react-native';
import { confirm, toast } from '../../../utils/feedback';
import { Button } from '../../../components/ui/Button';
import { NfcSheet } from '../../../components/NfcSheet';
import { nfcService } from '../../../utils/nfcService';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from '../../navigation/compat';
import { useAutomations, stepMeta } from '../../../contexts/AutomationsContext';
import QRCode from 'react-native-qrcode-svg';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { withAlpha } from '../../../utils/color';
import { Backdrop } from '../../../components/ui/Backdrop';
import { Glass } from '../../../components/ui/Glass';
import { GradientFill } from '../../../components/ui/GradientFill';
import { cardSurface } from '../../../components/ui/surfaces';

export default function AutomationFlowScreen() {
    const styles = useStyles();
    const t = useTheme();
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const { id } = useLocalSearchParams();
    const { getAutomationById, deleteAutomation } = useAutomations();
    // Il tag NFC porta lo stesso codice del QR (`AUTO:…`): avvicinato allo Scanner avvia l'automazione
    const [nfcOpen, setNfcOpen] = useState(false);

    const automation = getAutomationById(id as string);

    if (!automation) {
        return (
            <SafeAreaView edges={['top']} style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <Backdrop />
                <AppIcon name="error-outline" size={64} color={t.colors.textSecondary} />
                <Text style={{ color: t.colors.textSecondary, marginTop: 16, fontSize: 16 }}>Automazione non trovata</Text>
                <Pressable onPress={() => router.back()} style={{ marginTop: 24, padding: 12 }}>
                    <Text style={{ color: t.colors.accentInk, fontSize: 16 }}>Torna Indietro</Text>
                </Pressable>
            </SafeAreaView>
        );
    }

    const handleDelete = () => {
        void confirm({
            title: `Eliminare «${automation.name}»?`,
            message: 'L\'automazione e il suo codice QR non funzioneranno più.',
            confirmLabel: 'Elimina',
            destructive: true,
            onConfirm: () => deleteAutomation(automation.id),
        }).then((ok) => { if (ok) router.back(); });
    };

    const handleShare = async () => {
        try {
            await Share.share({
                message: `Automazione: ${automation.name}\nQR Code: ${automation.qrValue}\n\nStep:\n${automation.steps.map((s, i) => `${i + 1}. ${s.label}`).join('\n')}`,
            });
        } catch (e) { /* ignore */ }
    };

    const handleRun = () => {
        router.push({ pathname: '/automations/custom-runner', params: { id: automation.id } } as any);
    };

    return (
        <SafeAreaView edges={['top']} style={styles.container}>
            <Backdrop />
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backButton}>
                    <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
                </Pressable>
                <Text style={styles.headerTitle} numberOfLines={1}>{automation.name}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable onPress={() => router.push({ pathname: '/settings/automation-builder', params: { editId: automation.id } } as any)}>
                        <AppIcon name="edit" size={22} color={t.colors.textSecondary} />
                    </Pressable>
                    <Pressable onPress={handleDelete}>
                        <AppIcon name="delete" size={22} color={t.colors.error} />
                    </Pressable>
                </View>
            </View>

            <ScrollView contentContainerStyle={{ padding: t.spacing.screenPadding, paddingBottom: insets.bottom + 100 }}>
                {/* Automation info */}
                <View style={styles.infoCard}>
                    <View style={[styles.infoIcon, { backgroundColor: withAlpha(automation.color, 0.125) }]}>
                        <AppIcon name={automation.icon as any} size={36} color={automation.color} />
                    </View>
                    <Text style={styles.infoName}>{automation.name}</Text>
                    {automation.description ? <Text style={styles.infoDesc}>{automation.description}</Text> : null}
                    <View style={styles.infoStats}>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{automation.steps.length}</Text>
                            <Text style={styles.statLabel}>Step</Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{automation.usageCount}</Text>
                            <Text style={styles.statLabel}>Utilizzi</Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>
                                {automation.lastUsedAt
                                    ? new Date(automation.lastUsedAt).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })
                                    : 'Mai'}
                            </Text>
                            <Text style={styles.statLabel}>Ultimo uso</Text>
                        </View>
                    </View>
                </View>

                {/* ── FLOW MAP ── */}
                <Text style={styles.sectionLabel}>Mappa del flusso</Text>
                <View style={styles.flowMap}>
                    {/* START node */}
                    <View style={styles.flowStartEnd}>
                        <AppIcon name="play-circle-filled" size={28} color={t.colors.success} />
                        <Text style={styles.flowStartEndText}>INIZIO</Text>
                    </View>
                    <View style={styles.connectorLine} />

                    {automation.steps.map((step, index) => {
                        const meta = stepMeta(step.type);
                        const isLoop = step.type === 'scan_product' || step.type === 'scan_location';
                        return (
                            <View key={step.id}>
                                <View style={[styles.flowCard, { borderLeftColor: meta.color, borderLeftWidth: 4 }]}>
                                    <View style={styles.flowCardHeader}>
                                        <View style={[styles.stepBadge, { backgroundColor: meta.color }]}>
                                            <Text style={styles.stepBadgeText}>{index + 1}</Text>
                                        </View>
                                        <AppIcon name={meta.icon as any} size={20} color={meta.color} />
                                        <Text style={styles.flowCardType}>{meta.label}</Text>
                                    </View>
                                    <Text style={styles.flowCardLabel}>{step.label}</Text>
                                    {isLoop && <Text style={styles.flowCardLoop}>🔄 Ripetibile — fino a chiusura manuale</Text>}
                                </View>
                                {index < automation.steps.length - 1 && (
                                    <View style={styles.connectorArrow}>
                                        <View style={styles.connectorLine} />
                                        <AppIcon name="arrow-downward" size={20} color={t.colors.textSecondary} />
                                        <View style={styles.connectorLine} />
                                    </View>
                                )}
                            </View>
                        );
                    })}

                    <View style={styles.connectorLine} />
                    {/* END node */}
                    <View style={styles.flowStartEnd}>
                        <AppIcon name="stop-circle" size={28} color={t.colors.error} />
                        <Text style={styles.flowStartEndText}>FINE</Text>
                    </View>
                </View>

                {/* ── QR CODE ── */}
                <Text style={styles.sectionLabel}>QR code dell'automazione</Text>
                <View style={styles.qrContainer}>
                    <View style={styles.qrWrapper}>
                        <QRCode value={automation.qrValue} size={180} backgroundColor={t.colors.qrPaper} color={t.colors.qrInk} />
                    </View>
                    <Text style={styles.qrValue}>{automation.qrValue}</Text>
                    <Text style={styles.qrHint}>Stampa il QR o scrivilo su un tag NFC: letto dallo Scanner avvia l'automazione.</Text>
                    <View style={styles.qrActions}>
                        {nfcService.available ? (
                            <Button label="Scrivi su un tag NFC" icon="nfc" onPress={() => setNfcOpen(true)} style={{ flex: 1 }} />
                        ) : null}
                        <Button label="Condividi" icon="share" variant="secondary" onPress={handleShare} style={{ flex: nfcService.available ? 0.8 : 1 }} />
                    </View>
                </View>
            </ScrollView>

            {/* ── Floating Run Button ── */}
            <View style={[styles.floatingBar, { paddingBottom: insets.bottom + 16 }]}>
                <Glass />
                <Pressable style={styles.runButton} onPress={handleRun}>
                    <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
                    <AppIcon name="play-arrow" size={28} color={t.colors.onButton} />
                    <Text style={styles.runButtonText}>Avvia Automazione</Text>
                </Pressable>
            </View>
            {nfcOpen ? (
                <NfcSheet
                    visible
                    mode="scrivi"
                    code={automation.qrValue}
                    self={{ kind: 'automation', id: automation.id }}
                    onClose={() => setNfcOpen(false)}
                    onDone={(text) => { setNfcOpen(false); toast.success('Tag scritto', text); }}
                />
            ) : null}
        </SafeAreaView>
    );
}

const useStyles = makeStyles((t) => ({
    container: { flex: 1, backgroundColor: t.colors.background },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        padding: 16, borderBottomWidth: 1, borderBottomColor: t.colors.border,
    },
    backButton: { marginRight: 12 },
    headerTitle: { fontSize: 18, fontWeight: '600', color: t.colors.textPrimary, flex: 1 },
    infoCard: {
        ...cardSurface(t),
        padding: 24, alignItems: 'center', marginBottom: 24,
    },
    infoIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    infoName: { fontSize: 22, fontWeight: 'bold', color: t.colors.textPrimary, marginBottom: 4 },
    infoDesc: { fontSize: 14, color: t.colors.textSecondary, textAlign: 'center', marginBottom: 16 },
    infoStats: { flexDirection: 'row', gap: 24, marginTop: 12 },
    stat: { alignItems: 'center' },
    statValue: { fontSize: 18, fontWeight: 'bold', color: t.colors.textPrimary },
    statLabel: { fontSize: 11, color: t.colors.textSecondary, marginTop: 2, textTransform: 'uppercase' },
    sectionLabel: {
        ...t.typography.sectionHeader, marginBottom: 12,
        ...(t.section.line ? { borderBottomWidth: 1, borderBottomColor: t.section.line, paddingBottom: 6 } : null),
    },
    flowMap: { alignItems: 'center', marginBottom: 32 },
    flowStartEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    flowStartEndText: { fontSize: 12, fontWeight: '700', color: t.colors.textSecondary, letterSpacing: 1 },
    connectorLine: { width: 2, height: 16, backgroundColor: t.colors.border },
    connectorArrow: { alignItems: 'center', paddingVertical: 2 },
    flowCard: {
        ...cardSurface(t),
        width: '100%', padding: 16,
    },
    flowCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
    stepBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    stepBadgeText: { color: t.colors.onData, fontSize: 12, fontWeight: 'bold' },
    flowCardType: { fontSize: 12, color: t.colors.textSecondary, fontWeight: '600' },
    flowCardLabel: { fontSize: 16, fontWeight: '600', color: t.colors.textPrimary },
    flowCardLoop: { fontSize: 12, color: t.colors.warning, marginTop: 6 },
    qrContainer: {
        ...cardSurface(t),
        padding: 24, alignItems: 'center',
    },
    qrWrapper: { backgroundColor: t.colors.qrPaper, padding: 16, borderRadius: t.radius.tile, marginBottom: 16 },
    qrValue: { fontSize: 13, color: t.colors.textSecondary, fontFamily: 'monospace', marginBottom: 8 },
    qrHint: { fontSize: 13, color: t.colors.textSecondary, textAlign: 'center', marginBottom: 16 },
    qrActions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 4 },
    shareButton: {
        flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.colors.buttonSecondary,
        borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder,
        paddingVertical: 10, paddingHorizontal: 20, borderRadius: t.radius.button,
    },
    shareButtonText: { color: t.colors.onButtonSecondary, fontWeight: '600' },
    // Barra fissa in fondo (regola delle barre): vetro, filetto in alto, pulsante principale
    floatingBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: t.spacing.screenPadding, paddingTop: 12,
        borderTopWidth: 1, borderTopColor: t.colors.border,
    },
    runButton: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: 16, borderRadius: t.radius.button, gap: 8,
        backgroundColor: t.colors.button, overflow: 'hidden', ...t.shadows.button,
    },
    runButtonText: { color: t.colors.onButton, fontSize: 18, fontWeight: 'bold' },
}));
