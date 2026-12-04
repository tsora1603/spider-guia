import { spoilerPlainText, joinSpoilerText, type SpoilerTextValue } from '../spoilers/model';
import { useEffect, useState } from 'preact/hooks';
import { DATA, editorialData, editorialExtras, normalizeText } from '../data/model';
import { appState } from '../state/app-state';
import { router } from '../runtime/controller';
import { SpoilerText } from '../components/SpoilerText';
import { ScreenState } from '../components/ScreenState';
import { ListSearch } from '../components/ListSearch';
import { Icon } from '../components/Icon';
import { helpQueryParams, withHelpSearch, helpTargetIndex } from './help-routing';
import { FEATURED_TERMS, HELP_QUESTIONS, HELP_SUGGESTIONS } from './help-content';

const SOURCE_SITE_NAMES: Record<string, string> = {
  'wikipedia.org': 'Wikipédia', 'whakoom.com': 'Whakoom', 'comics.org': 'Grand Comics Database (GCD)', 'marvel.com': 'Marvel',
  'marvel.fandom.com': 'Marvel Database', 'panini.com.br': 'Panini', 'howtolovecomics.com': 'How To Love Comics', 'comicvine.gamespot.com': 'Comic Vine',
  'universohq.com': 'Universo HQ', 'crushingkrisis.com': 'Crushing Krisis', 'spiderfan.org': 'SpiderFan'
};
const firstSourceUrl = (source: any[]) => String(source?.[2] || '').split(/\s*;\s*/).find(url => /^https?:\/\//.test(url)) || '';
const sourceSite = (url: string) => {
  let host = '';
  try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { /* fonte sem URL */ }
  if (host.endsWith('.wikipedia.org')) host = 'wikipedia.org';
  if (host === 'panini.com.br' || host.endsWith('.panini.com.br')) host = 'panini.com.br';
  return { key: host || 'sem-site', label: SOURCE_SITE_NAMES[host] || host || 'Sem website' };
};
const plural = (count: number, one: string, many: string) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;

// Cache the editorial cross-references: searching must not scan every Extra for every source.
const sourceUses = new Map<number, SpoilerTextValue[]>();
editorialExtras.forEach((extra: any) => (extra.src || []).forEach((index: number) => {
  const names = sourceUses.get(index) || [];
  names.push(extra.name);
  sourceUses.set(index, names);
}));

type SourceEntry = { source: any[]; index: number; uses: SpoilerTextValue[]; url: string; site: string };
type SourceGroup = { key: string; label: string; domain: string; sources: SourceEntry[] };
const OTHER_SITES = 'outros-sites';

function matchingSources(query: string, target: number | null) {
  const needle = normalizeText(query);
  const entries: SourceEntry[] = [];
  DATA.fontes.r.forEach((source: any[], index: number) => {
    const uses = sourceUses.get(index) || [];
    const url = firstSourceUrl(source);
    const site = sourceSite(url);
    if (needle && index !== target && !normalizeText([...source, ...uses, site.label, site.key].map(spoilerPlainText).join(' ')).includes(needle)) return;
    entries.push({ source, index, uses, url, site: site.key });
  });
  return entries;
}

/**
 * Sites com uma única referência viram um grupo “Outros sites” no fim, para a lista
 * não abrir com dezenas de grupos de um item só. A contagem vale para o catálogo todo,
 * então a busca não reorganiza os grupos enquanto você digita.
 */
const siteTotals = new Map<string, number>();
DATA.fontes.r.forEach((source: any[]) => {
  const key = sourceSite(firstSourceUrl(source)).key;
  siteTotals.set(key, (siteTotals.get(key) || 0) + 1);
});

function groupedSources(entries: SourceEntry[]) {
  const groups = new Map<string, SourceGroup>();
  for (const entry of entries) {
    const site = sourceSite(entry.url);
    const single = (siteTotals.get(site.key) || 0) < 2;
    const key = single ? OTHER_SITES : site.key;
    if (!groups.has(key)) {
      groups.set(key, single
        ? { key, label: 'Outros sites', domain: '', sources: [] }
        : { key, label: site.label, domain: site.label === site.key || site.key === 'sem-site' ? '' : site.key, sources: [] });
    }
    groups.get(key)!.sources.push(entry);
  }
  return [...groups.values()].sort((a, b) => {
    if (a.key === OTHER_SITES || b.key === OTHER_SITES) return a.key === OTHER_SITES ? 1 : -1;
    return b.sources.length - a.sources.length || a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' });
  });
}

function readHelpParams() { return helpQueryParams(location.hash); }

/** Replacing the hash state does not push an entry for each typed character. */
function replaceHelpSearch(value: string) {
  history.replaceState(history.state, '', withHelpSearch(location.hash, value));
}

const glossaryRows = () => DATA.glossario.r as any[][];
const methodEntries = () => (editorialData.metodologia || []) as Array<{ title: string; body: SpoilerTextValue }>;

/* ---------- Início da Ajuda: perguntar primeiro ---------- */

type HelpResult = { key: string; kind: string; title: SpoilerTextValue; body: SpoilerTextValue; href?: string; action?: string };

function searchHelp(query: string): HelpResult[] {
  const needle = normalizeText(query.trim());
  if (!needle) return [];
  const has = (...values: unknown[]) => normalizeText(values.map(spoilerPlainText).join(' ')).includes(needle);
  const results: HelpResult[] = [];
  HELP_QUESTIONS.forEach(question => {
    if (has(question.title, question.body)) results.push({ key: `uso-${question.id}`, kind: 'Uso', title: question.title, body: question.body });
  });
  glossaryRows().forEach((row, index) => {
    if (has(...row)) results.push({ key: `termo-${index}`, kind: 'Termo', title: row[0], body: row[2] ? joinSpoilerText([row[1], `Ex.: ${row[2]}`], ' ') : row[1], href: `#ajuda/glossario?termo=${index}`, action: 'Ver no glossário' });
  });
  methodEntries().forEach((entry, index) => {
    if (has(entry.title, entry.body)) results.push({ key: `metodo-${index}`, kind: 'Método', title: entry.title, body: entry.body, href: `#ajuda/metodologia?bloco=${index}`, action: 'Ler na metodologia' });
  });
  const sources = matchingSources(query, null).length;
  if (sources) results.push({ key: 'fontes', kind: 'Fontes', title: `${plural(sources, 'fonte cita', 'fontes citam')} “${query.trim()}”`, body: 'Referências usadas para confirmar a ordem e o peso das leituras.', href: withHelpSearch('#ajuda/fontes', query), action: 'Ver as fontes' });
  return results;
}

function HelpResults({ query, onClear }: { query: string; onClear(): void }) {
  const results = searchHelp(query);
  return <section class="help-results" aria-labelledby="help-results-title">
    <div class="help-results-head">
      <h3 id="help-results-title"><span role="status">{results.length ? plural(results.length, 'resultado', 'resultados') : 'Nenhum resultado'}</span></h3>
      <button type="button" class="btn g" onClick={onClear}>Limpar busca</button>
    </div>
    {results.length ? <ul class="help-result-list">
      {results.map(result => <li class="help-result" key={result.key}>
        <span class="help-result-kind">{result.kind}</span>
        <div class="help-result-copy">
          <b><SpoilerText text={result.title} /></b>
          <p><SpoilerText text={result.body} /></p>
          {result.href ? <a class="help-result-link" href={result.href}>{result.action}</a> : null}
        </div>
      </li>)}
    </ul> : <p class="help-results-empty">Nada na Ajuda com “{query.trim()}”. Para procurar uma HQ, personagem ou evento, use a busca de <a href="#explorar/extras">Explorar</a>.</p>}
  </section>;
}

function HelpHome({ query, onQuery }: { query: string; onQuery(value: string): void }) {
  const terms = glossaryRows();
  const featured = FEATURED_TERMS
    .map(name => terms.findIndex(row => normalizeText(row[0]).startsWith(normalizeText(name))))
    .filter(index => index >= 0);
  const methods = methodEntries();
  const searching = Boolean(query.trim());
  return <div class="help-home">
    <section class="help-hero" aria-labelledby="help-hero-title">
      <h3 id="help-hero-title">O que você quer saber?</h3>
      <div class="help-hero-search">
        <ListSearch id="help-search" label="Buscar na Ajuda" placeholder="LGY, pular, backup…" value={query} onChange={onQuery} />
      </div>
      <div class="help-suggestions">
        <span>Mais procurados:</span>
        {HELP_SUGGESTIONS.map(([label, value]) => <button type="button" key={label} onClick={() => onQuery(value)}>{label}</button>)}
      </div>
    </section>

    {searching ? <HelpResults query={query} onClear={() => onQuery('')} /> : <>
      <div class="help-categories">
        <section class="help-category" aria-labelledby="help-cat-use">
          <header><h3 id="help-cat-use">Usar o guia</h3><span>{plural(HELP_QUESTIONS.length, 'pergunta', 'perguntas')}</span></header>
          <p>Marcar, pular, onde ler e levar o progresso.</p>
          <div class="help-faq">
            {HELP_QUESTIONS.map(question => <details class="help-faq-item" name="help-faq" key={question.id} id={`uso-${question.id}`}>
              <summary>{question.title}<Icon name="chevD" className="help-summary-chevron" /></summary>
              <p>{question.body}</p>
            </details>)}
          </div>
        </section>
        <section class="help-category" aria-labelledby="help-cat-terms">
          <header><h3 id="help-cat-terms">Termos de HQ</h3><span>{plural(terms.length, 'termo', 'termos')}</span></header>
          <p>O vocabulário das numerações, edições e eventos.</p>
          <ul class="help-category-links">
            {featured.map(index => <li key={index}><a href={`#ajuda/glossario?termo=${index}`}>{terms[index][0]}</a></li>)}
            <li><a class="help-category-all" href="#ajuda/glossario">Ver os {terms.length} termos</a></li>
          </ul>
        </section>
        <section class="help-category" aria-labelledby="help-cat-made">
          <header><h3 id="help-cat-made">Como o guia é feito</h3><span>{plural(methods.length, 'tema', 'temas')}</span></header>
          <p>Ordem, pesos, incertezas, fontes e novidades.</p>
          <ul class="help-category-links">
            {methods.slice(0, 3).map((entry, index) => <li key={entry.title}><a href={`#ajuda/metodologia?bloco=${index}`}><SpoilerText text={entry.title} /></a></li>)}
            <li><a href="#ajuda/fontes">Fontes · {plural(DATA.fontes.r.length, 'referência', 'referências')}</a></li>
            <li><a class="help-category-all" href="#ajuda/metodologia">Metodologia e novidades</a></li>
          </ul>
        </section>
      </div>
      <section class="help-weights" aria-labelledby="help-weights-title">
        <h3 id="help-weights-title">Peso da leitura</h3>
        <span><span class="tag e">● Essencial</span> faz falta para entender a história</span>
        <span><span class="tag">◐ Contexto</span> ajuda, mas dá para seguir sem</span>
        <span><span class="tag">○ Opcional</span> aprofunda sem ser necessária</span>
      </section>
      <p class="help-keys">Atalhos: <kbd>?</kbd> mostra todos · <kbd>/</kbd> vai para a busca · <kbd>J</kbd> <kbd>K</kbd> navegam na Checklist</p>
    </>}
  </div>;
}

/* ---------- Uma categoria por vez ---------- */

function Glossary({ query, target }: { query: string; target: number | null }) {
  const needle = normalizeText(query);
  const rows = glossaryRows();
  const filtered = rows.map((row, index) => ({ row, index }))
    .filter(({ row, index }) => index === target || !needle || normalizeText(row.map(spoilerPlainText).join(' ')).includes(needle))
    .sort((a, b) => String(a.row[0]).localeCompare(String(b.row[0]), 'pt-BR', { sensitivity: 'base' }));
  if (!filtered.length) return <ScreenState kind="empty" title="Nenhum termo encontrado" message={`O glossário não tem resultados para “${query}”.`} />;
  return <>
    <p class="mu sm ui-list-count" role="status">{needle ? `${plural(filtered.length, 'termo', 'termos')} de ${rows.length}` : `${plural(rows.length, 'termo', 'termos')}, em ordem alfabética`}</p>
    <dl class="help-glossary">
      {filtered.map(({ row, index }) => <div class={`help-term${index === target ? ' is-targeted' : ''}`} id={`glossario-${index}`} key={index} tabIndex={-1}>
        <dt>{row[0]}</dt>
        <dd><SpoilerText text={row[1]} />{row[2] ? <span class="help-term-example">Ex.: {row[2]}</span> : null}</dd>
      </div>)}
    </dl>
  </>;
}

function Sources({ query, target }: { query: string; target: number | null }) {
  const entries = matchingSources(query, target);
  const groups = groupedSources(entries);
  return <>
    <p class="mu sm ui-list-count" role="status">{query.trim() ? `${plural(entries.length, 'fonte', 'fontes')} de ${DATA.fontes.r.length}` : `${plural(DATA.fontes.r.length, 'fonte', 'fontes')} em ${plural(siteTotals.size, 'site', 'sites')}`}. Elas confirmam ordem e peso; os links de leitura ficam em “Onde ler”.</p>
    {groups.length ? <div class="content-list disclosure-list ui-list source-site-list">{groups.map(group => {
      const hasTarget = group.sources.some(item => item.index === target);
      return <details class="source-site-group ui-list-item disclosure-item" key={group.key} open={query || hasTarget ? true : undefined}>
        <summary class="disclosure-summary ui-disclosure-summary source-site-summary"><div class="row-head"><b>{group.label}</b><div class="row-meta disclosure-meta"><span class="tag">{plural(group.sources.length, 'fonte', 'fontes')}</span>{group.domain ? <span class="mu sm">{group.domain}</span> : null}</div></div><Icon name="chevD" className="help-summary-chevron" /></summary>
        <div class="source-site-body disclosure-content"><div class="source-list disclosure-list source-list-nested">{group.sources.map(({ source, index, uses, url }) => <details class={`content-row ui-list-item disclosure-item source-row${index === target ? ' is-targeted' : ''}`} id={`fonte-${index}`} key={index} open={index === target ? true : undefined}>
          <summary class="disclosure-summary ui-disclosure-summary"><b>{source[0]}</b><Icon name="chevD" className="disclosure-chevron" /></summary>
          <div class="row-body disclosure-content"><p class="sm mu"><SpoilerText text={source[1]} /></p>{url ? <a class="source-link" href={url} target="_blank" rel="noopener noreferrer">Abrir fonte <Icon name="externalLink" /></a> : null}{uses.length ? <div class="source-uses sm mu"><b>Usada em:</b> <SpoilerText text={joinSpoilerText(uses, ' · ')} /></div> : null}</div>
        </details>)}</div></div>
      </details>;
    })}</div> : <ScreenState kind="empty" title="Nenhuma fonte encontrada" message={`Nenhuma fonte corresponde a “${query}”.`} />}
  </>;
}

function Methodology({ target }: { target: number | null }) {
  const entries = methodEntries();
  if (!entries.length) return <ScreenState kind="empty" title="Metodologia indisponível" message="O catálogo atual não trouxe os textos de metodologia." />;
  const changes = (editorialData.changelog || []) as Array<{ date: string; title: SpoilerTextValue; body: string }>;
  return <>
    <div class="help-method-list">{entries.map((entry, index) => <section class={`help-method${index === target ? ' is-targeted' : ''}`} id={`metodologia-${index}`} key={index} tabIndex={-1} aria-labelledby={`metodologia-${index}-title`}>
      <h4 id={`metodologia-${index}-title`}><SpoilerText text={entry.title} /></h4>
      <p><SpoilerText text={entry.body} /></p>
    </section>)}</div>
    {changes.length ? <section class="help-changelog" aria-labelledby="help-changelog-title">
      <h4 id="help-changelog-title">Novidades</h4>
      <ol>{changes.map(entry => <li key={`${entry.date}-${spoilerPlainText(entry.title)}`}><span class="help-changelog-date">{entry.date}</span><b><SpoilerText text={entry.title} /></b><p>{entry.body}</p></li>)}</ol>
    </section> : null}
  </>;
}

const HELP_CATEGORIES = [
  ['glossario', 'Termos de HQ', '#ajuda/glossario', 'Definições curtas com exemplos.'],
  ['metodologia', 'Como o guia é feito', '#ajuda/metodologia', 'Critérios de ordem, peso e incerteza, e as novidades editoriais.'],
  ['fontes', 'Fontes', '#ajuda/fontes', 'Referências agrupadas por site.']
] as const;

function HelpCategory({ section, query, target, onQuery }: { section: 'glossario' | 'fontes' | 'metodologia'; query: string; target: number | null; onQuery(value: string): void }) {
  const current = HELP_CATEGORIES.find(([value]) => value === section)!;
  return <div class="help-section">
    <nav class="help-crumbs" aria-label="Seções de Ajuda">
      <a class="help-back" href="#ajuda" onClick={event => { event.preventDefault(); router.navigate('#ajuda', event.currentTarget); }}><Icon name="arrowLeft" />Ajuda</a>
      <ul>{HELP_CATEGORIES.map(([value, label, hash]) => <li key={value}><a href={hash} aria-current={value === section ? 'page' : undefined}>{label}</a></li>)}</ul>
    </nav>
    <header class="help-section-head"><h3>{current[1]}</h3><p>{current[3]}</p></header>
    {section !== 'metodologia' ? <div class="help-search-toolbar"><ListSearch label={section === 'glossario' ? 'Buscar termo' : 'Buscar fonte'} placeholder={section === 'glossario' ? 'Buscar termo ou definição' : 'Buscar referência, site ou uso'} value={query} onChange={onQuery} />{query ? <button class="btn g" type="button" onClick={() => onQuery('')}>Limpar busca</button> : null}</div> : null}
    {section === 'glossario' ? <Glossary query={query} target={target} /> : section === 'fontes' ? <Sources query={query} target={target} /> : <Methodology target={target} />}
  </div>;
}

export function HelpView() {
  const section = appState.helpSection || 'ajuda';
  const currentHash = location.hash;
  const params = readHelpParams();
  const [query, setQuery] = useState(params.get('q') || '');
  const target = section === 'fontes' ? helpTargetIndex(params, 'fonte', DATA.fontes.r.length)
    : section === 'glossario' ? helpTargetIndex(params, 'termo', DATA.glossario.r.length)
    : section === 'metodologia' ? helpTargetIndex(params, 'bloco', methodEntries().length) : null;

  // Back/forward and direct links restore this section's query without shared settings state.
  useEffect(() => setQuery(readHelpParams().get('q') || ''), [section, currentHash]);
  useEffect(() => {
    if (target === null) return;
    const prefix = section === 'fontes' ? 'fonte' : section === 'glossario' ? 'glossario' : 'metodologia';
    const frame = requestAnimationFrame(() => {
      const item = document.getElementById(`${prefix}-${target}`);
      item?.scrollIntoView({ block: 'center', behavior: 'auto' });
      const focus = section === 'fontes' ? item?.querySelector('summary') : item;
      (focus as HTMLElement | null)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [section, target, currentHash]);

  const changeQuery = (value: string) => { setQuery(value); replaceHelpSearch(value); };
  return <div class="help-layout">
    {section === 'ajuda' ? <HelpHome query={query} onQuery={changeQuery} /> : <HelpCategory section={section} query={query} target={target} onQuery={changeQuery} />}
  </div>;
}
