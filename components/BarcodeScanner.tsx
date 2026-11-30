import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Pressable, Dimensions } from 'react-native';
import { CameraView, Camera } from '../src/lib/camera';
import { AppIcon } from './ui/AppIcon';
import { GradientFill } from './ui/GradientFill';
import { Text, TextInput } from './ui/Text';
import { makeStyles, useTheme } from '../contexts/ThemeContext';
import { withAlpha } from '../utils/color';
// N1 (ticket 16, 22): il codice del tag arriva a `onScan` come ogni altro codice. 30/11 (richiesta dell'utente): come lo
// Scanner, due pulsanti in alto, Fotocamera e NFC, separati (con la fotocamera accesa il Samsung spegne l'NFC); in NFC il
// tag si legge da solo, senza «Leggi un tag». Senza NFC solo la fotocamera (`scannerTabs`).
import { useHardwareConfig } from '../contexts/HardwareConfigContext';
import { useNfcUsable } from '../hooks/useNfcUsable';
import { useNfcListen } from '../hooks/useNfcListen';
import { useCodeReader } from '../hooks/useCodeReader';
import { CAMERA_BARCODE_TYPES, readStep, scannerTabs, type ScanTab } from '../utils/nfcTag';
import type { NfcTagEvent } from '../utils/nfcCore';

interface BarcodeScannerProps {
    onScan: (result: { type: string; data: string }) => void;
    onClose: () => void;
    delay?: number;
}

// Modo scelto nei lettori delle automazioni: resta finché l'app è aperta
let lastTab: ScanTab | null = null;

export default function BarcodeScanner({ onScan, onClose, delay = 2000 }: BarcodeScannerProps) {
    const styles = useStyles();
    const t = useTheme();
    const [hasPermission, setHasPermission] = useState<boolean | null>(null);
    const [scanned, setScanned] = useState(false);
    // COD (ticket 22): «Scrivi il codice» per le etichette rovinate, i lettori a pistola (scrivono il codice e Invio)
    // e il web. Va diritto a `onScan`, senza la pausa della fotocamera: due codici scritti di fila valgono tutti e due.
    const [typing, setTyping] = useState(false);
    const [code, setCode] = useState('');
    const { hwConfig } = useHardwareConfig();
    const modes = scannerTabs(hwConfig.scanMode, useNfcUsable());
    const [chosenTab, setChosenTab] = useState<ScanTab>(lastTab ?? modes.start);
    const tab: ScanTab = modes.tabs.includes(chosenTab) ? chosenTab : 'camera';
    const setTab = (next: ScanTab) => { lastTab = next; setChosenTab(next); };
    const camera = tab === 'camera';
    const { sources } = useCodeReader();
    const [tagNote, setTagNote] = useState('');

    useEffect(() => {
        if (!camera) return; // in NFC la fotocamera resta spenta
        const getPermissions = async () => {
            const { status } = await Camera.requestCameraPermissionsAsync();
            setHasPermission(status === 'granted');
        };

        getPermissions();
    }, [camera]);

    const handleBarCodeScanned = ({ type, data }: { type: string; data: string }) => {
        if (scanned) return;
        setScanned(true);
        // Add a small delay to prevent multiple swift scans
        onScan({ type, data });
        // Reset scanned state after a delay if needed by parent
        setTimeout(() => setScanned(false), delay);
    };

    // NFC: il tag avvicinato (UID collegato, poi il testo) va a `onScan`; un tag senza codice lo dice qui sotto
    const handleTag = (tag: NfcTagEvent) => {
        const step = readStep(tag, sources);
        if (step.kind === 'nothing') { setTagNote(step.text); return; }
        setTagNote('');
        onScan({ type: 'nfc', data: step.code });
    };
    const nfcState = useNfcListen(!camera && !typing, handleTag);
    const nfcLine = nfcState === 'spento' ? 'NFC spento: accendilo dalla tendina del telefono'
        : nfcState === 'assente' ? "Questo telefono non ha l'NFC"
            : 'NFC attivo: avvicina un tag al telefono';

    // Il campo resta aperto e vuoto per il codice dopo (Spostamento rapido e Tagging leggono in fila)
    const submitCode = () => {
        const data = code.trim();
        if (!data) return;
        setCode('');
        onScan({ type: 'manual', data });
    };

    // Fotocamera | NFC in alto, come nello Scanner
    const tabsBar = modes.tabs.length > 1 && !typing && (
        <View style={styles.tabs} accessibilityRole="radiogroup">
            {([['camera', 'Fotocamera', 'photo-camera'], ['nfc', 'NFC', 'nfc']] as const).map(([id, label, icon]) => {
                const active = tab === id;
                return (
                    <Pressable
                        key={id}
                        style={styles.tab}
                        onPress={() => setTab(id)}
                        accessibilityRole="radio"
                        aria-checked={active}
                        accessibilityLabel={`Leggi con ${label}`}
                    >
                        {active && <GradientFill gradient={t.gradients.chipActive} style={{ borderRadius: 20 }} />}
                        <AppIcon name={icon} size={18} color={active ? t.colors.chipActiveText : t.colors.onData} />
                        <Text style={[styles.tabText, active && { color: t.colors.chipActiveText }]} numberOfLines={1}>{label}</Text>
                    </Pressable>
                );
            })}
        </View>
    );

    const writeButton = !typing && (
        <Pressable style={styles.writeButton} onPress={() => setTyping(true)} accessibilityRole="button" accessibilityLabel="Scrivi il codice">
            <AppIcon name="keyboard" size={20} color={t.colors.onData} />
            <Text style={styles.writeButtonText}>Scrivi il codice</Text>
        </Pressable>
    );
    const writePanel = typing && (
        <View style={styles.writePanel}>
            <Text style={styles.writeTitle}>Scrivi il codice</Text>
            <Text style={styles.writeHint}>SKU, codice dell'etichetta o link, come lo leggerebbe la fotocamera</Text>
            <TextInput
                style={styles.writeInput}
                value={code}
                onChangeText={setCode}
                placeholder="Codice, SKU o link"
                placeholderTextColor={t.colors.placeholder}
                accessibilityLabel="Codice da usare"
                autoFocus
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                blurOnSubmit={false}
                onSubmitEditing={submitCode}
            />
            <View style={styles.writeButtons}>
                <Pressable style={[styles.writeAction, styles.writeCancel]} onPress={() => { setTyping(false); setCode(''); }} accessibilityRole="button">
                    <Text style={styles.writeCancelText}>Chiudi</Text>
                </Pressable>
                <Pressable style={[styles.writeAction, styles.writeUse]} onPress={submitCode} accessibilityRole="button">
                    <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
                    <Text style={styles.writeUseText}>Usa codice</Text>
                </Pressable>
            </View>
        </View>
    );

    if (!camera) {
        return (
            <View style={styles.container}>
                {tabsBar}
                <AppIcon name="nfc" size={64} color={t.colors.onData} />
                <Text style={styles.text}>Avvicina il tag al telefono</Text>
                <Text style={styles.nfcLine} accessibilityLiveRegion="polite">{tagNote || nfcLine}</Text>
                {writeButton}
                <Pressable style={styles.closeButton} onPress={onClose} accessibilityLabel="Chiudi">
                    <AppIcon name="close" size={32} color={t.colors.onData} />
                </Pressable>
                {writePanel}
            </View>
        );
    }

    if (hasPermission === null || hasPermission === false) {
        return (
            <View style={styles.container}>
                {tabsBar}
                {hasPermission === null ? (
                    <Text style={styles.text}>Richiesta permessi fotocamera...</Text>
                ) : (
                    <>
                        <Text style={styles.text}>Nessun accesso alla fotocamera</Text>
                        <Pressable
                            style={styles.permissionButton}
                            onPress={() => Camera.requestCameraPermissionsAsync().then(({ status }: { status: string }) => setHasPermission(status === 'granted'))}
                        >
                            <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
                            <Text style={styles.permissionButtonText}>Consenti Fotocamera</Text>
                        </Pressable>
                    </>
                )}
                {writeButton}
                <Pressable style={styles.closeButton} onPress={onClose} accessibilityLabel="Chiudi">
                    <AppIcon name="close" size={32} color={t.colors.onData} />
                </Pressable>
                {writePanel}
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <CameraView
                style={StyleSheet.absoluteFillObject}
                facing="back"
                onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                barcodeScannerSettings={{
                    barcodeTypes: [...CAMERA_BARCODE_TYPES],
                }}
            />

            {/* Overlay */}
            <View style={styles.overlay}>
                <View style={styles.unfocusedContainer}></View>
                <View style={styles.middleContainer}>
                    <View style={styles.unfocusedContainer}></View>
                    <View style={styles.focusedContainer}>
                        <View style={styles.cornerTL} />
                        <View style={styles.cornerTR} />
                        <View style={styles.cornerBL} />
                        <View style={styles.cornerBR} />
                    </View>
                    <View style={styles.unfocusedContainer}></View>
                </View>
                <View style={styles.unfocusedContainer}></View>
            </View>

            <View style={styles.tabsTop}>{tabsBar}</View>

            <View style={styles.controls}>
                {writeButton}
                <Text style={styles.instructions}>Inquadra il QR code o il barcode</Text>
                <Pressable style={styles.closeRoundButton} onPress={onClose} accessibilityLabel="Chiudi">
                    <AppIcon name="close" size={32} color={t.colors.onData} />
                </Pressable>
            </View>
            {writePanel}
        </View>
    );
}

const { width } = Dimensions.get('window');

const useStyles = makeStyles((t) => ({
    container: {
        flex: 1,
        backgroundColor: t.colors.cameraBackground,
        justifyContent: 'center',
        alignItems: 'center',
    },
    // Sopra la fotocamera e i veli: bianco fisso in tutti gli stili
    text: {
        color: t.colors.onData,
        fontSize: 16,
        marginBottom: 20,
    },
    // 30/11: Fotocamera | NFC in alto, bianco fisso sul fondo nero (come la X)
    tabsTop: {
        position: 'absolute',
        top: 48,
        left: 0,
        right: 0,
        alignItems: 'center',
    },
    tabs: {
        flexDirection: 'row',
        gap: 6,
        padding: 4,
        marginBottom: 24,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: withAlpha(t.colors.onData, 0.5),
        backgroundColor: t.colors.scrimStrong,
    },
    tab: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 20,
        overflow: 'hidden',
    },
    tabText: {
        color: t.colors.onData,
        fontSize: 15,
        fontWeight: '600',
    },
    nfcLine: {
        color: t.colors.onData,
        fontSize: 14,
        textAlign: 'center',
        paddingHorizontal: 32,
        opacity: 0.85,
    },
    overlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
    },
    unfocusedContainer: {
        flex: 1,
        backgroundColor: withAlpha(t.colors.shadow, 0.6),
    },
    middleContainer: {
        flexDirection: 'row',
        height: 280,
    },
    focusedContainer: {
        flex: 6, // Square-ish focus area
        borderColor: 'transparent',
    },
    controls: {
        position: 'absolute',
        bottom: 50,
        left: 0,
        right: 0,
        alignItems: 'center',
    },
    instructions: {
        color: t.colors.onData,
        fontSize: 16,
        marginBottom: 20,
        backgroundColor: t.colors.scrimStrong,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        overflow: 'hidden',
    },
    // Sul fondo nero della fotocamera: anello bianco fisso, come il pulsante di chiusura (Minimal ha il pulsante nero)
    permissionButton: {
        backgroundColor: t.colors.button,
        borderWidth: 1,
        borderColor: t.colors.onData,
        borderRadius: t.radius.button,
        paddingHorizontal: 24,
        paddingVertical: 12,
        overflow: 'hidden',
        ...t.shadows.button,
    },
    permissionButtonText: {
        color: t.colors.onButton,
        fontSize: 16,
        fontWeight: '600',
    },
    closeButton: {
        marginTop: 20,
    },
    closeRoundButton: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: t.colors.scrimStrong,
        borderWidth: 2,
        borderColor: t.colors.onData,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 5,
    },
    // Corner markers
    cornerTL: { position: 'absolute', top: 0, left: 0, width: 40, height: 40, borderTopWidth: 4, borderLeftWidth: 4, borderColor: t.colors.onData },
    cornerTR: { position: 'absolute', top: 0, right: 0, width: 40, height: 40, borderTopWidth: 4, borderRightWidth: 4, borderColor: t.colors.onData },
    cornerBL: { position: 'absolute', bottom: 0, left: 0, width: 40, height: 40, borderBottomWidth: 4, borderLeftWidth: 4, borderColor: t.colors.onData },
    cornerBR: { position: 'absolute', bottom: 0, right: 0, width: 40, height: 40, borderBottomWidth: 4, borderRightWidth: 4, borderColor: t.colors.onData },
    // COD: «Scrivi il codice». Il pulsante sta sul fondo nero della fotocamera (bianco fisso, come la X); la finestra
    // in alto, così la tastiera del telefono non la copre
    writeButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
        marginBottom: 16,
        marginTop: 16,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: t.colors.onData,
        backgroundColor: t.colors.scrimStrong,
    },
    writeButtonText: {
        color: t.colors.onData,
        fontSize: 15,
        fontWeight: '600',
    },
    writePanel: {
        position: 'absolute',
        top: 48,
        left: 16,
        right: 16,
        padding: 16,
        backgroundColor: t.colors.backgroundSecondary,
        borderRadius: t.radius.card,
        borderWidth: 1,
        borderColor: t.colors.border,
        ...t.shadows.button,
    },
    writeTitle: {
        ...t.typography.cardTitle,
        fontSize: 17,
        marginBottom: 4,
    },
    writeHint: {
        ...t.typography.caption,
        marginBottom: 12,
    },
    writeInput: {
        height: t.input.height,
        backgroundColor: t.colors.input,
        borderWidth: 1,
        borderColor: t.colors.inputBorder,
        borderRadius: t.radius.input,
        paddingHorizontal: 14,
        fontSize: 16,
        color: t.colors.inputText,
        marginBottom: 12,
    },
    writeButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    writeAction: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: t.radius.button,
    },
    writeCancel: {
        backgroundColor: t.colors.buttonSecondary,
        borderWidth: 1,
        borderColor: t.colors.buttonSecondaryBorder,
    },
    writeCancelText: {
        ...t.typography.cardTitle,
        fontSize: 15,
        color: t.colors.onButtonSecondary,
    },
    writeUse: {
        backgroundColor: t.colors.button,
        overflow: 'hidden',
        ...t.shadows.button,
    },
    writeUseText: {
        ...t.typography.buttonPrimary,
        fontSize: 15,
    },
}));
