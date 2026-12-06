import { useState } from 'react';
import { Flame, Plus, Shield, Trash2 } from 'lucide-react';
import {
  ALL_PROFESSIONS,
  type CharacterProfile,
  type Faction,
  type Profession,
} from '../domain/types';
import { formatMasteryStage } from '../domain/probability';
import type { Translations } from '../i18n/translations';
import { NativeDialog } from './NativeDialog';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  profiles: CharacterProfile[];
  activeProfile: CharacterProfile;
  onSelectProfile: (id: string) => void;
  onCreateProfile: (name: string, faction: Faction) => void;
  onDeleteProfile: (id: string) => void;
  onUpdateProfession: (profession: Profession, level: number) => void;
  onSetAllProfessions: (level: number) => void;
}

export function ProfileModal({
  open,
  onClose,
  t,
  profiles,
  activeProfile,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onUpdateProfession,
  onSetAllProfessions,
}: ProfileModalProps) {
  const [newName, setNewName] = useState('');
  const [newFaction, setNewFaction] = useState<Faction>(activeProfile.faction);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateProfile(trimmed, newFaction);
    setNewName('');
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title={t.profilesModalTitle}
      closeLabel={t.close}
    >
      <div className="flex flex-col gap-5">
        {/* Character switcher & creator */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {t.activeProfileLabel}
          </h2>
          <div className="flex flex-wrap gap-2">
            {profiles.map((p) => {
              const active = p.id === activeProfile.id;
              return (
                <div
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-slate-100'
                      : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-600'
                  }`}
                  style={active ? { borderColor: 'var(--accent-border)' } : undefined}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProfile(p.id)}
                    className="inline-flex items-center gap-1.5"
                  >
                    {p.faction === 'elyos' ? (
                      <Shield className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    ) : (
                      <Flame className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
                    )}
                    <span>{p.name}</span>
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(p.id)}
                      aria-label={`${t.deleteProfile} ${p.name}`}
                      className="ml-1 rounded p-0.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleCreate} className="mt-1 flex flex-wrap gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t.newProfileName}
              className="min-w-[180px] flex-1 rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <select
              value={newFaction}
              onChange={(e) => setNewFaction(e.target.value as Faction)}
              aria-label={t.factionLabel}
              className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="elyos">{t.factionElyos}</option>
              <option value="asmodian">{t.factionAsmodian}</option>
            </select>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              style={{
                borderColor: 'var(--accent-border)',
                background: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t.createProfile}
            </button>
          </form>
        </section>

        {/* Profession Mastery Sliders (1-100 = Novice 1-50 + Professional 1-50) */}
        <section className="flex flex-col gap-3 border-t border-slate-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.professionsTitle} — {activeProfile.name}
            </h2>
            <div className="flex items-center gap-1">
              {[25, 50, 75, 100].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSetAllProfessions(lvl)}
                  className="font-mono-num rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  All {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {ALL_PROFESSIONS.map((prof) => {
              const level = activeProfile.professions[prof] ?? 1;
              const stageInfo = formatMasteryStage(level);
              return (
                <div
                  key={prof}
                  className="flex flex-col gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-100">{prof}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          stageInfo.stage === 'Professional'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {stageInfo.stage === 'Professional' ? t.professionalStage : t.noviceStage}{' '}
                        {stageInfo.stageLevel}/50
                      </span>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={level}
                      aria-label={`${prof} mastery`}
                      onChange={(e) =>
                        onUpdateProfession(
                          prof,
                          Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                        )
                      }
                      className="font-mono-num h-7 w-16 rounded-md border border-slate-700 bg-[#070b14] text-center text-xs font-bold text-slate-100"
                    />
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={level}
                    aria-label={`${prof} slider`}
                    onChange={(e) => onUpdateProfession(prof, Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </NativeDialog>
  );
}
