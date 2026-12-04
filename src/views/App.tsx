import { HISTORICAL_MAX } from '../data/historical-range.mjs';
import { lazy, Suspense } from 'preact/compat';
import { useProgressRevision, useUiRevision } from '../ui/hooks';
import { appState } from '../state/app-state';
import { principalReadings, projectChecklistIds, checklistReadings, loadEditorialDetails } from '../data/model';
import { statusOf } from '../state/progress-store';
import { Icon, type IconName } from '../components/Icon';
import { percent } from '../components/Progress';
import { linksEnabled, router, supabaseClient, toggleAuth } from '../runtime/controller';
import { isSyncBlocked, mayUseCloud, resetPhase } from '../reset/reset-guard';
import { CloudReconnectDialog } from '../reset/CloudReconnectDialog';
import { Onboarding } from '../components/Onboarding';
import { useReadingPreferences } from '../preferences/hooks';
import { BulkProgressDialog } from '../components/BulkProgressDialog';
import { KeyboardShortcuts } from '../components/KeyboardShortcuts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SkipDialog } from '../components/SkipDialog';
import { LoginDialog } from '../auth/LoginDialog';
import { ScreenState, ViewErrorBoundary } from '../components/ScreenState';
import { ProgressBarVisual } from '../design/ProgressVisuals';
import { PageHeader } from '../components/PageHeader';

const HomeView = lazy(() => import('./HomeView').then(module => ({ default: module.HomeView })));
const ReadingView = lazy(async () => {
  await Promise.all([loadEditorialDetails('extras'), loadEditorialDetails('help')]);
  return { default: (await import('./ReadingView')).ReadingView };
});
const ExploreView = lazy(async () => {
  await loadEditorialDetails('all');
  return { default: (await import('./ExploreView')).ExploreView };
});
const MoreView = lazy(() => import('./MoreView').then(module => ({ default: module.MoreView })));
const HelpView = lazy(async () => {
  await loadEditorialDetails('help');
  return { default: (await import('./HelpView')).HelpView };
});

const NAV_ITEMS: Array<{ key: 'Hoje' | 'Checklist' | 'Explorar' | 'Ajuda' | 'Configurações'; icon: IconName; hash: string; mobileLabel?: string }> = [
  { key: 'Hoje', icon: 'home', hash: '#hoje' },
  { key: 'Checklist', icon: 'checklist', hash: '#checklist' },
  { key: 'Explorar', icon: 'route', hash: '#explorar/extras' },
  { key: 'Ajuda', icon: 'info', hash: '#ajuda' },
  { key: 'Configurações', icon: 'settings', hash: '#configuracoes', mobileLabel: 'Config.' }
];
const PAGE_HEADERS: Record<string, [string, string]> = {
  Checklist: ['Checklist', `Acompanhe ${checklistReadings.length.toLocaleString('pt-BR')} leituras por série, na ordem do seu plano.`],
  Explorar: [
    'Explorar',
    linksEnabled
      ? 'Leituras Extras, o guia brasileiro da Saga do Clone, onde ler cada edição e a busca em todo o guia.'
      : 'Leituras Extras, o guia brasileiro da Saga do Clone e a busca em todo o guia.'
  ],
  Ajuda: ['Ajuda', 'Respostas rápidas sobre o guia, os termos de HQ e como as leituras são escolhidas.'],
  Configurações: ['Configurações', 'Cada mudança vale na hora. A prévia mostra como fica a sua Hoje.']
};

function SidebarProgress() {
  const ids = projectChecklistIds(principalReadings.map(item => item.id));
  useProgressRevision(ids);
  const read = ids.filter(id => statusOf(id) === 'Sim').length;
  const value = percent(read, ids.length);
  return <div class="sprog" id="sp"><b>Linha principal · {value}%</b><ProgressBarVisual value={value} label="Progresso da linha principal" /></div>;
}

function Header() {
  useUiRevision('session');
  useUiRevision('sync');
  const syncState = (isSyncBlocked() || (appState.currentUser && !mayUseCloud(appState.currentUser.id))) ? 'blocked' : !supabaseClient || !appState.currentUser ? 'local' : !navigator.onLine ? 'offline' : appState.syncState;
  const labels: Record<string, string> = { local: 'Neste dispositivo', saved: 'Sincronizado', syncing: 'Sincronizando…', error: 'Erro de sincronização', offline: 'Offline', blocked: 'Nuvem bloqueada' };
  return <header class="side"><div class="brand"><h1>SPIDER<span>·</span>GUIA</h1><small>Leitura do #1 ao #{HISTORICAL_MAX}</small></div><nav id="nav" aria-label="Navegação principal">{NAV_ITEMS.map(item => <button key={item.key} type="button" aria-label={item.key} class={item.key === appState.activeTab ? 'on' : ''} aria-current={item.key === appState.activeTab ? 'page' : undefined} onClick={event => router.navigate(item.hash, event.currentTarget)}><i><Icon name={item.icon} /></i><span class={item.mobileLabel ? 'nav-label-long' : undefined}>{item.key}</span>{item.mobileLabel ? <span class="nav-label-short" aria-hidden="true">{item.mobileLabel}</span> : null}</button>)}</nav><SidebarProgress /><div class="acct"><small>{appState.currentUser?.email || ''}</small><span class="sync-status" data-state={syncState} role="status" aria-live="polite">{labels[syncState] || labels.saved}</span>{resetPhase() !== 'preparing' && supabaseClient ? <button onClick={toggleAuth}>{appState.currentUser ? 'Sair' : 'Entrar'}</button> : null}</div></header>;
}

function ActivePageHeader() {
  const header = PAGE_HEADERS[appState.activeTab];
  // A Hoje monta o próprio cabeçalho com o mesmo componente, pois inclui plano e busca.
  return header ? <PageHeader title={header[0]} description={header[1]} /> : null;
}

function ActiveView() {
  const screen = appState.activeTab;
  const view = screen === 'Checklist'
    ? <ReadingView />
    : screen === 'Explorar'
      ? <ExploreView />
      : screen === 'Ajuda'
        ? <HelpView />
        : screen === 'Configurações'
          ? <MoreView />
        : <HomeView />;
  return (
    <ViewErrorBoundary screen={screen}>
      <Suspense fallback={<ScreenState kind="loading" title={`Carregando ${screen}`} message="Preparando esta área do guia…" />}>
        {view}
      </Suspense>
    </ViewErrorBoundary>
  );
}

export function App() {
  useUiRevision('route');
  const preferences = useReadingPreferences();
  return <>
    <div class="shell"><Header /><main id="app" tabIndex={-1} data-tab={appState.activeTab}><ActivePageHeader /><ActiveView /></main></div>
    <CloudReconnectDialog />
    <BulkProgressDialog />
    <KeyboardShortcuts />
    {!preferences.onboardingComplete ? <Onboarding /> : null}
    <LoginDialog />
    <ConfirmDialog />
    <SkipDialog />
  </>;
}
