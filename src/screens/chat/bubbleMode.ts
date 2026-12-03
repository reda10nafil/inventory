// La chat a bolla (3/12): le schermate della chat sanno di essere dentro la bolla (ChatBubble.tsx) senza passarlo
// nei parametri della navigazione, che cambiano quando dalla lista si apre un'altra conversazione.
import { createContext, useContext } from 'react';

export const InBubble = createContext(false);
export const useInBubble = () => useContext(InBubble);
