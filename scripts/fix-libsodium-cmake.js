// react-native-libsodium 1.7.0 (cifratura nativa della rete del team, 4/12/2026): il suo CMakeLists usa il percorso di
// node_modules come arriva da Gradle; su Windows ha le barre `\` e CMake si ferma («Invalid character escape '\s'»).
// Qui, dopo l'installazione, si aggiunge una riga che lo converte in barre `/`. Si può ripetere: se c'è già non cambia niente.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'node_modules', 'react-native-libsodium', 'android', 'CMakeLists.txt');
const LINE = 'file(TO_CMAKE_PATH "${NODE_MODULES_DIR}" NODE_MODULES_DIR) # syncroflow: percorsi Windows';
try {
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes(LINE)) process.exit(0);
  const at = text.indexOf('\n', text.indexOf('cmake_minimum_required'));
  if (at < 0) { console.warn('fix-libsodium-cmake: cmake_minimum_required non trovato, niente cambiato'); process.exit(0); }
  fs.writeFileSync(file, `${text.slice(0, at + 1)}${LINE}\n${text.slice(at + 1)}`);
  console.log('fix-libsodium-cmake: percorso di node_modules in barre / per CMake');
} catch (e) {
  // libreria assente (installazione parziale): niente da fare
  if (e.code !== 'ENOENT') console.warn(`fix-libsodium-cmake: ${e.message}`);
}
