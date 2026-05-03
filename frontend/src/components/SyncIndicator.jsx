import { useEffect, useState } from 'react';
import { CheckCircle, ArrowsClockwise, CloudSlash, WarningCircle } from '@phosphor-icons/react';
import { onSyncStatus } from '../lib/sync';

export default function SyncIndicator({ className = '' }) {
  const [status, setStatus] = useState('idle');
  useEffect(() => onSyncStatus(setStatus), []);
  const map = {
    idle: { icon: CheckCircle, label: 'Synced', color: 'text-green-500' },
    syncing: { icon: ArrowsClockwise, label: 'Syncing', color: 'text-yellow-400 animate-spin' },
    offline: { icon: CloudSlash, label: 'Offline', color: 'text-white/40' },
    error: { icon: WarningCircle, label: 'Retry', color: 'text-red-400' },
  };
  const { icon: Icon, label, color } = map[status] || map.idle;
  return (
    <div className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${className}`} data-testid="sync-indicator">
      <Icon size={12} className={color} weight="bold" />
      <span className="text-white/60">{label}</span>
    </div>
  );
}
