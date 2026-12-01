import React from 'react';
import { AppIcon } from '../../../components/ui/AppIcon';
import { useTheme } from '../../../contexts/ThemeContext';
import type { MsgStatus } from '../../../utils/chat/types';

// Spunte di un mio messaggio: orologio (in attesa di partire), una spunta (inviato), due spunte (consegnato al
// telefono), due spunte colorate (letto).
export function StatusTicks({ status, size = 15, color }: { status: MsgStatus; size?: number; color?: string }) {
  const t = useTheme();
  const muted = color ?? t.colors.textMuted;
  if (status === 'pending') return <AppIcon name="schedule" size={size - 1} color={muted} />;
  if (status === 'sent') return <AppIcon name="done" size={size} color={muted} />;
  return <AppIcon name="done-all" size={size} color={status === 'read' ? t.colors.info : muted} />;
}

export default StatusTicks;
