// react-native-compressor 1.11.0 (video dei prodotti compressi prima di passare sul Wi-Fi del team, 4/12/2026): con il
// Kotlin di React Native 0.81 `String.toLowerCase()` è un errore («deprecated. Use lowercase() instead») e la libreria
// non si compila: per questo era spenta in react-native.config.js. Qui, dopo l'installazione, le due righe passano a
// `lowercase()`. Si può ripetere: se è già cambiato non cambia niente.
const fs = require('fs');
const path = require('path');

const base = path.join(__dirname, '..', 'node_modules', 'react-native-compressor', 'android', 'src', 'main', 'java', 'com', 'reactnativecompressor');
for (const rel of [['Audio', 'AudioHelper.kt'], ['Utils', 'Uploader.kt']]) {
  const file = path.join(base, ...rel);
  try {
    const text = fs.readFileSync(file, 'utf8');
    const next = text.replace(/\.toLowerCase\(\)/g, '.lowercase()');
    if (next !== text) {
      fs.writeFileSync(file, next);
      console.log(`fix-compressor-kotlin: ${rel.join('/')} con lowercase()`);
    }
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn(`fix-compressor-kotlin: ${e.message}`);
  }
}
