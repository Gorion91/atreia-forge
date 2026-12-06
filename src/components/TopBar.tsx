import {
  Anvil,
  Cpu,
  Download,
  Flame,
  Globe,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';
import type { CharacterProfile, EstimateMode, Faction, Language } from '../domain/types';
import type { Translations } from '../i18n/translations';

interface TopBarProps {
  t: Translations;
  language: Language;
  profiles: CharacterProfile[];
  activeProfile: CharacterProfile;
  overrideCount: number;
  customRecipeCount: number;
  onSelectProfile: (id: string) => void;
  onChangeFaction: (faction: Faction) => void;
  onChangeMode: (mode: EstimateMode) => void;
  onToggleIgnoreCombo: (ignore: boolean) => void;
  onToggleLanguage: () => void;
  onOpenProfiles: () => void;
  onOpenRecipeEditor: () => void;
  onOpenBackup: () => void;
  onOpenA2Tools: () => void;
}

export function TopBar({
  t,
  language,
  profiles,
  activeProfile,
  overrideCount,
  customRecipeCount,
  onSelectProfile,
  onChangeFaction,
  onChangeMode,
  onToggleIgnoreCombo,
  onToggleLanguage,
  onOpenProfiles,
  onOpenRecipeEditor,
  onOpenBackup,
  onOpenA2Tools,
}: TopBarProps) {
  const avgProf = Math.round(
    Object.values(activeProfile.professions).reduce((s, v) => s + v, 0) / 5
  );

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1620px] flex-col gap-3 px-4 py-3">
        {/* Row 1: Brand + Profile/Faction + Action Modals */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl border"
              style={{
                borderColor: 'var(--accent-border)',
                background: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Anvil className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold tracking-wider text-slate-100">
                  {t.appTitle}
                </span>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                  style={{
                    borderColor: 'var(--accent-border)',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  AION 2 · {t.serverBadge}
                </span>
              </div>
              <p className="text-xs text-slate-400">{t.appSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Character quick-select */}
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-300">
              <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <select
                aria-label={t.activeProfileLabel}
                value={activeProfile.id}
                onChange={(e) => onSelectProfile(e.target.value)}
                className="bg-transparent font-medium text-slate-100 outline-none"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id} className="bg-slate-900 text-slate-100">
                    {p.name} ({p.faction === 'elyos' ? 'Elyos' : 'Asmodian'})
                  </option>
                ))}
              </select>
            </label>

            {/* Faction Switcher */}
            <div
              className="inline-flex rounded-lg border border-slate-700/70 bg-slate-900/80 p-0.5"
              role="group"
              aria-label={t.factionLabel}
            >
              <button
                type="button"
                onClick={() => onChangeFaction('elyos')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  activeProfile.faction === 'elyos'
                    ? 'bg-amber-400/20 text-amber-300 shadow-inner ring-1 ring-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                {t.factionElyos}
              </button>
              <button
                type="button"
                onClick={() => onChangeFaction('asmodian')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  activeProfile.faction === 'asmodian'
                    ? 'bg-purple-500/25 text-purple-200 shadow-inner ring-1 ring-purple-400/45'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                {t.factionAsmodian}
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenProfiles}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800/80"
            >
              <Swords className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              <span className="hidden xl:inline">{t.professionsBtn}</span>
              <span className="font-mono-num rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                Ø {avgProf}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenRecipeEditor}
              title={t.recipesEditorBtn}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800/80"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="hidden 2xl:inline">{t.recipesEditorBtn}</span>
              {(overrideCount > 0 || customRecipeCount > 0) && (
                <span
                  className="font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
                >
                  {overrideCount + customRecipeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenA2Tools}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition"
              style={{
                borderColor: 'var(--accent-border)',
                background: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
              title={t.a2tModalSubtitle}
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{t.a2tBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800/80"
              title={t.backupBtn}
            >
              <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="hidden 2xl:inline">{t.backupBtn}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLanguage}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5 text-xs font-semibold uppercase text-slate-300 transition hover:border-slate-500 hover:text-white"
              title="IT / EN"
            >
              <Globe className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {language}
            </button>
          </div>
        </div>

        {/* Row 2: Global Math Controls (Min / Avg / Safe85 + No-Combo Switch + Profession Strip) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-950/65 px-3 py-2">
          <div className="flex flex-wrap items-center gap-3">
            {/* Estimate mode segmented control */}
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/90 p-0.5">
              {(
                [
                  { id: 'min', label: t.modeMin, title: t.modeMinDesc },
                  { id: 'avg', label: t.modeAvg, title: t.modeAvgDesc },
                  { id: 'safe85', label: t.modeSafe85, title: t.modeSafe85Desc },
                ] as const
              ).map((m) => {
                const active = activeProfile.estimateMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    title={m.title}
                    onClick={() => onChangeMode(m.id)}
                    className="rounded-md px-3 py-1 text-xs font-semibold transition"
                    style={
                      active
                        ? {
                            background: 'var(--accent-soft)',
                            color: 'var(--accent-primary)',
                            boxShadow: 'inset 0 0 0 1px var(--accent-border)',
                          }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Global "Senza Combo" Switch */}
            <label className="aether-switch text-xs font-semibold text-slate-200" title={t.ignoreComboHint}>
              <input
                type="checkbox"
                role="switch"
                checked={activeProfile.globalIgnoreCombo}
                onChange={(e) => onToggleIgnoreCombo(e.target.checked)}
              />
              <span className="inline-flex items-center gap-1.5">
                <Sparkles
                  className={`h-3.5 w-3.5 ${
                    activeProfile.globalIgnoreCombo ? 'text-amber-300' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                {t.ignoreComboLabel}
              </span>
            </label>
          </div>

          {/* Quick Profession Levels glance */}
          <button
            type="button"
            onClick={onOpenProfiles}
            className="hidden items-center gap-2 text-[11px] text-slate-400 transition hover:text-slate-200 xl:flex"
          >
            {(
              [
                ['BS', 'Blacksmithing'],
                ['AS', 'Armorsmithing'],
                ['HC', 'Handicrafting'],
                ['AL', 'Alchemy'],
                ['CK', 'Cooking'],
              ] as const
            ).map(([short, prof]) => (
              <span
                key={prof}
                className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/80 px-2 py-0.5"
              >
                <span className="text-slate-400">{short}</span>
                <span className="font-mono-num font-semibold text-slate-200">
                  {activeProfile.professions[prof]}
                </span>
              </span>
            ))}
          </button>
        </div>
      </div>
    </header>
  );
}
