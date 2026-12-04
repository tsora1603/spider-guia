import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { appState } from '../state/app-state';
import { exportProgress, handleProgressImport, homeSyncCopy, supabaseClient, toggleAuth } from '../runtime/controller';
import { useUiRevision } from '../ui/hooks';
import { useSpoilerLevel } from '../components/SpoilerText';
import { showToast } from '../components/feedback';
import { useReadingPreferences } from '../preferences/hooks';
import { readingDepthName, readingPreferences, type ReadingDepth } from '../preferences/reading-preferences';
import { buildReadingPlan } from '../preferences/reading-plan';
import { useDesignPreferences } from '../design/hooks';
import { designPreferences, type FontScale, type ThemePreference } from '../design/preferences';
import { spoilerPreferences } from '../spoilers/preferences';
import type { SpoilerVisibility } from '../spoilers/model';
import { DeviceResetCard } from '../reset/DeviceResetCard';
import { isSyncBlocked, resetPhase, cloudDecision, mayUseCloud } from '../reset/reset-guard';
import { changeAuthenticatedPassword, passwordAuthError } from '../auth/password-auth';
import { SettingsPreview } from './SettingsPreview';

/** Status is descriptive only: reconnect permissions continue to be checked by the reset guard. */
function ChangePasswordForm({ userId, email }: { userId: string; email: string }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const save = async (event: Event) => {
    event.preventDefault();
    if (pending) return;
    setSuccess(false);
    if (next.length < 8) { setMessage('Use pelo menos 8 caracteres na nova senha.'); return; }
    if (next !== confirm) { setMessage('A confirmação não corresponde à nova senha.'); return; }
    if (next === current) { setMessage('A nova senha deve ser diferente da atual.'); return; }
    if (!navigator.onLine || !supabaseClient) { setMessage('Conecte-se à internet para alterar sua senha.'); return; }
    setPending(true);
    setMessage('');
    try {
      const error = await changeAuthenticatedPassword(supabaseClient, email, current, next, userId);
      if (error) setMessage(passwordAuthError(error));
      else { setCurrent(''); setNext(''); setConfirm(''); setSuccess(true); setMessage('Senha alterada. Utilize a nova senha no próximo acesso.'); }
    } catch { setMessage('Não foi possível alterar a senha. Verifique sua conexão e tente novamente.'); }
    finally { setPending(false); }
  };
  return <div class="account-password-panel">
    <h4>Alterar minha senha</h4>
    <p class="sm mu">Você pode trocar sua senha sem e-mail de recuperação. Informe a senha atual para confirmar sua identidade.</p>
    <form class="account-password-form" onSubmit={save} aria-busy={pending}>
      <label for="account-current-password">Senha atual
        <input id="account-current-password" type="password" autocomplete="current-password" value={current} required disabled={pending} onInput={event => setCurrent(event.currentTarget.value)} />
      </label>
      <label for="account-new-password">Nova senha
        <input id="account-new-password" type="password" autocomplete="new-password" minLength={8} value={next} required disabled={pending} onInput={event => setNext(event.currentTarget.value)} />
      </label>
      <label for="account-confirm-password">Confirmar nova senha
        <input id="account-confirm-password" type="password" autocomplete="new-password" minLength={8} value={confirm} required disabled={pending} onInput={event => setConfirm(event.currentTarget.value)} />
      </label>
      <button class="btn g" type="submit" disabled={pending || !current || !next || !confirm}>{pending ? 'Alterando…' : 'Alterar senha'}</button>
      {message ? <p class="sm auth-message" role={success ? 'status' : 'alert'}>{message}</p> : null}
    </form>
  </div>;
}

function AccountSyncCard() {
  useUiRevision('session');
  useUiRevision('sync');
  const blocked = isSyncBlocked() || Boolean(appState.currentUser && !mayUseCloud(appState.currentUser.id));
  const offline = !navigator.onLine;
  const configured = Boolean(supabaseClient);
  const status = blocked ? 'blocked' : !configured ? 'local' : offline ? 'offline' : !appState.currentUser ? 'local' : appState.syncState === 'error' ? 'error' : appState.syncState === 'syncing' ? 'syncing' : 'saved';
  const statusLabel: Record<string, string> = {
    blocked: 'Sincronização bloqueada', local: 'Somente neste aparelho', offline: 'Sem conexão',
    error: 'Aguardando nova tentativa', syncing: 'Sincronizando', saved: 'Sincronização ativa'
  };
  return <div class="account-sync-card">
    <div class="settings-sync-heading"><h4>Seu progresso entre aparelhos</h4><span class="settings-sync-indicator" data-state={status} role="status">{statusLabel[status]}</span></div>
    <p class="sm mu">{configured || isSyncBlocked() ? homeSyncCopy() : 'A sincronização via Supabase não está configurada neste deploy. Seu progresso continua salvo neste aparelho.'}</p>
    {resetPhase() !== 'preparing' && configured ? <button class="btn g" type="button" onClick={toggleAuth}>{appState.currentUser ? 'Sair da conta' : 'Entrar para sincronizar'}</button> : null}
    {resetPhase() === 'completed' && isSyncBlocked() && appState.currentUser && cloudDecision() !== 'restored' ? <button class="btn g settings-recovery-action" type="button" onClick={() => dispatchEvent(new Event('spider:cloud-review'))}>Decidir sobre o progresso na nuvem</button> : null}
    {appState.currentUser?.email ? <p class="sm mu account-email">Conectado como {appState.currentUser.email}</p> : null}
    {appState.currentUser?.id && appState.currentUser?.email && configured ? <ChangePasswordForm key={appState.currentUser.id} userId={appState.currentUser.id} email={appState.currentUser.email} /> : null}
  </div>;
}


function SettingsSection({ id, title, hint, className = '', children }: { id: string; title: string; hint?: string; className?: string; children: ComponentChildren }) {
  return <section class={`settings-section ${className}`.trim()} aria-labelledby={id}>
    <div class="settings-section-head"><h3 id={id}>{title}</h3>{hint ? <p>{hint}</p> : null}</div>
    {children}
  </section>;
}

/** Grupo de rádios nativos com aparência de controle segmentado. */
function Segmented<T extends string>({ name, legend, value, options, onChange }: {
  name: string; legend: string; value: T; options: ReadonlyArray<[T, string, string?]>; onChange(value: T): void;
}) {
  return <fieldset class="settings-segmented">
    <legend>{legend}</legend>
    <div class="settings-segmented-track">
      {options.map(([option, label, srLabel]) => <label key={option} class={option === value ? 'on' : undefined}>
        <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} />
        <span aria-hidden={srLabel ? 'true' : undefined}>{label}</span>
        {srLabel ? <span class="sr-only">{srLabel}</span> : null}
      </label>)}
    </div>
  </fieldset>;
}

const PLAN_OPTIONS: Array<[ReadingDepth, string, string]> = [
  ['complete', 'Completo', 'Linha histórica, Annuals, tie-ins e minisséries.'],
  ['essential', 'Essenciais', 'Só o que faz falta para entender a história.'],
  ['focus', 'Um arco ou filme', 'Um personagem, arco ou filme, sem as opcionais.']
];

/** O plano vale na hora; trocar de profundidade mostra um aviso com Desfazer. */
function PlanChoice() {
  const preferences = useReadingPreferences();
  const [choosingFocus, setChoosingFocus] = useState(preferences.depth === 'focus');
  const [focusQuery, setFocusQuery] = useState(preferences.focusQuery);
  const timer = useRef<number | undefined>(undefined);
  const counts = useMemo(() => ({
    complete: buildReadingPlan({ depth: 'complete', focusQuery: '' }).length,
    essential: buildReadingPlan({ depth: 'essential', focusQuery: '' }).length
  }), []);
  const focusCount = useMemo(() => preferences.depth === 'focus' ? buildReadingPlan(preferences).length : null, [preferences.depth, preferences.focusQuery]);

  useEffect(() => {
    setChoosingFocus(preferences.depth === 'focus');
    setFocusQuery(preferences.focusQuery);
  }, [preferences.depth, preferences.focusQuery]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (next: { depth: ReadingDepth; focusQuery?: string }) => {
    const previous = { depth: preferences.depth, focusQuery: preferences.focusQuery };
    const saved = readingPreferences.set(next);
    if (saved.depth === previous.depth && saved.focusQuery === previous.focusQuery) return;
    showToast(`Plano: ${readingDepthName(saved)}. Seu progresso continua salvo.`, {
      duration: 6000,
      undo: () => { readingPreferences.set(previous); }
    });
  };
  const pick = (depth: ReadingDepth) => {
    if (depth !== 'focus') { setChoosingFocus(false); apply({ depth }); return; }
    setChoosingFocus(true);
    if (focusQuery.trim().length >= 2) apply({ depth, focusQuery: focusQuery.trim() });
  };
  const typeFocus = (value: string) => {
    setFocusQuery(value);
    clearTimeout(timer.current);
    if (value.trim().length < 2) return;
    timer.current = window.setTimeout(() => apply({ depth: 'focus', focusQuery: value.trim() }), 600);
  };
  const selected: ReadingDepth = choosingFocus ? 'focus' : preferences.depth;
  const countFor = (depth: ReadingDepth) => depth === 'focus' ? (focusCount === null ? '' : focusCount.toLocaleString('pt-BR')) : counts[depth].toLocaleString('pt-BR');

  return <fieldset class="settings-plan">
    <legend class="sr-only">Plano de leitura</legend>
    {PLAN_OPTIONS.map(([depth, label, description]) => <label key={depth} class={`settings-plan-option${selected === depth ? ' on' : ''}`}>
      <input type="radio" name="settings-reading-depth" checked={selected === depth} onChange={() => pick(depth)} />
      <span class="settings-plan-copy"><b>{label}</b><small>{description}</small></span>
      <span class="settings-plan-count">{countFor(depth) ? <>{countFor(depth)}<small> leituras</small></> : null}</span>
    </label>)}
    {choosingFocus ? <label class="settings-focus-field" for="settings-focus">
      <span>Qual arco, personagem ou filme?</span>
      <input id="settings-focus" type="search" value={focusQuery} onInput={event => typeFocus(event.currentTarget.value)} placeholder="Ex.: Venom, Kraven, Saga do Clone" />
      <small>{focusQuery.trim().length < 2 ? 'Digite pelo menos 2 letras; o plano muda assim que você parar de digitar.' : 'A busca usa os termos do catálogo, das fases, dos marcos e dos Extras.'}</small>
    </label> : null}
  </fieldset>;
}

const SPOILER_OPTIONS: Array<[SpoilerVisibility, string]> = [['nenhum', 'Nenhum'], ['leve', 'Leve'], ['tudo', 'Tudo']];
const SPOILER_HINTS: Record<SpoilerVisibility, string> = {
  nenhum: 'Esconde textos que revelam a história; toque em um deles para ver.',
  leve: 'Mostra detalhes leves e esconde mortes, identidades e reviravoltas.',
  tudo: 'Mostra todos os textos editoriais.'
};
const THEME_OPTIONS: Array<[ThemePreference, string]> = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']];
const SCALE_OPTIONS: Array<[FontScale, string, string]> = [['compact', 'A', 'Compacta'], ['default', 'A', 'Padrão'], ['large', 'A', 'Grande']];

function BackupActions() {
  const fileRef = useRef<HTMLInputElement>(null);
  return <div class="settings-backup">
    <h4>Cópia do progresso</h4>
    <p class="sm mu">Um arquivo com o que você leu e pulou, para guardar ou levar a outro navegador. Aparência e metas não entram na cópia.</p>
    <div class="settings-backup-actions">
      <button class="btn g" type="button" onClick={exportProgress}>Baixar cópia</button>
      <button class="btn g" type="button" onClick={() => fileRef.current?.click()}>Restaurar cópia</button>
    </div>
    <input ref={fileRef} class="sr-only" type="file" accept="application/json,.json" aria-label="Selecionar arquivo da cópia" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void handleProgressImport(file); }} />
  </div>;
}

/** Controles à esquerda, prévia da Hoje à direita (no celular, a prévia fica fixa no topo). */
export function MoreView() {
  const design = useDesignPreferences();
  const spoilerLevel = useSpoilerLevel();
  return <div class="settings-layout">
    <div class="settings-controls">
      <SettingsSection id="settings-plan" title="O que entra na leitura" hint="Vale na hora. O que você já marcou continua marcado."><PlanChoice /></SettingsSection>
      <SettingsSection id="settings-spoilers" title="Spoilers nas descrições" hint={SPOILER_HINTS[spoilerLevel]}>
        <Segmented name="settings-spoiler-level" legend="Nível de spoilers" value={spoilerLevel} options={SPOILER_OPTIONS} onChange={level => spoilerPreferences.set(level)} />
      </SettingsSection>
      <SettingsSection id="settings-appearance" title="Aparência" className="settings-appearance">
        <Segmented name="settings-theme" legend="Tema" value={design.theme} options={THEME_OPTIONS} onChange={theme => designPreferences.set({ theme })} />
        <Segmented name="settings-font-scale" legend="Tamanho do texto" value={design.fontScale} options={SCALE_OPTIONS} onChange={fontScale => designPreferences.set({ fontScale })} />
        <label class="settings-switch">
          <span><b>Modo foco</b><small>A Checklist mostra uma edição por vez, com anterior e próxima.</small></span>
          <input type="checkbox" checked={design.focusMode} onChange={event => designPreferences.set({ focusMode: event.currentTarget.checked })} />
        </label>
      </SettingsSection>
      <SettingsSection id="settings-data" title="Seus dados" className="settings-data">
        <AccountSyncCard />
        <BackupActions />
        <div class="settings-onboarding">
          <h4>Configuração guiada</h4>
          <p class="sm mu">Reabre as perguntas do início. Suas leituras registradas ficam como estão.</p>
          <button class="btn g" type="button" onClick={() => readingPreferences.set({ onboardingComplete: false })}>Refazer configuração guiada</button>
        </div>
      </SettingsSection>
      <DeviceResetCard />
    </div>
    <SettingsPreview />
  </div>;
}
