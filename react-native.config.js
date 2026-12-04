module.exports = {
  project: {
    ios: {},
    android: {},
  },
  assets: ['./assets/fonts'],
  dependencies: {
    // Temporarily disable native modules failing Kotlin compile — JS fallback active (see src/services/mediaCompressor.ts fallback + TeamScreen stub)
    // Riabilitare dopo fix Kotlin: 'react-native-vision-camera' e 'react-native-compressor' hanno fallback JS che ritorna uri originale / stub camera
    'react-native-vision-camera': { platforms: { android: null, ios: null } },
    // 4/12: react-native-compressor riacceso per comprimere i video dei prodotti (la riga Kotlin che non si compilava la
    // sistema `scripts/fix-compressor-kotlin.js`, nel postinstall)
  },
};
