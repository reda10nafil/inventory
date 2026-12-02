// Spazio da lasciare in fondo alle schermate delle schede: la barra in basso sta sopra di loro (TabBar.tsx).
// Fuori dal navigatore delle schede vale 0. Prima del primo disegno della barra il navigatore dà la sua stima.
import { useContext } from 'react';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';

export function useTabBarSpace(): number {
  return useContext(BottomTabBarHeightContext) ?? 0;
}
