import { useState } from 'react';
import { CheckCircle2, Download, Upload } from 'lucide-react';
import type { PersistedAppState } from '../domain/types';
import { storageAdapter } from '../storage/LocalStorageAdapter';
import type { Translations } from '../i18n/translations';
import { NativeDialog } from './NativeDialog';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  state: PersistedAppState;
  onImportState: (next: PersistedAppState) => void;
}

export function BackupModal({
  open,
  onClose,
  t,
  state,
  onImportState,
}: BackupModalProps) {
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const handleDownload = () => {
    const json = storageAdapter.exportJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atreia-forge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = storageAdapter.importJson(text);
      onImportState(parsed);
      setStatus({ kind: 'ok', msg: t.importSuccess });
    } catch {
      setStatus({ kind: 'err', msg: t.importError });
    }
    e.target.value = '';
  };

  return (
    <NativeDialog
      open={open}
      onClose={() => {
        setStatus(null);
        onClose();
      }}
      title={t.backupModalTitle}
      closeLabel={t.close}
      maxWidthClass="max-w-lg"
    >
      <div className="flex flex-col gap-4">
        <p className="text-xs leading-relaxed text-slate-400">
          Storage adapter attivo: <code className="text-slate-200">{storageAdapter.kind}</code>{' '}
          (profili PG, livelli professioni, preset salvati, inventario in borsa, prezzi d&apos;asta e
          ricette custom). Pronto per essere sostituito in futuro con{' '}
          <code className="text-slate-200">FirestoreAdapter</code> (Firebase).
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold transition"
            style={{
              borderColor: 'var(--accent-border)',
              background: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.exportJsonBtn}
          </button>

          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-bold text-slate-200 transition hover:border-slate-500 hover:text-white">
            <Upload className="h-4 w-4" aria-hidden="true" />
            {t.importJsonBtn}
            <input type="file" accept="application/json,.json" onChange={handleFileChange} className="hidden" />
          </label>
        </div>

        {status && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
              status.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            {status.kind === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{status.msg}</span>
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
