import assert from 'node:assert/strict';
import { exploreTarget, exploreRouteParam, replaceExploreSearch, focusEditorialTarget, milestoneAnchorKey, extraAnchorKey, resolveExtraTargetIndex } from '../src/views/explore-navigation.ts';

import fs from 'node:fs';
const catalog = JSON.parse(fs.readFileSync(new URL('../src/data/generated-index.json', import.meta.url), 'utf8'));
const milestoneKeys = catalog.marcos.r.map(([year, title]) => milestoneAnchorKey({year, title}));
const extraKeys = catalog.editorial.extras.map(extraAnchorKey);
assert.equal(new Set(milestoneKeys).size, milestoneKeys.length, 'marcos têm chaves distintas');
assert.equal(new Set(extraKeys).size, extraKeys.length, 'extras têm chaves distintas');
const annualIndex = catalog.editorial.extras.findIndex(entry => /The Amazing Spider-Man Annual #2 \(1965\)/.test(entry.name));
assert.ok(annualIndex >= 0);
assert.equal(resolveExtraTargetIndex(extraAnchorKey(catalog.editorial.extras[annualIndex]), catalog.editorial.extras), annualIndex, 'id numérico de extra tem prioridade sobre índice da lista');
assert.equal(resolveExtraTargetIndex(String(catalog.editorial.extras.length - 1), catalog.editorial.extras) !== null, true, 'índice legado continua aceito quando não há chave homônima');
assert.equal(resolveExtraTargetIndex('item-inexistente', catalog.editorial.extras), null);

const location = { hash: '#explorar/extras' };
const historyCalls = [];
const history = { state: { proof: 'kept' }, replaceState(state, title, hash) {
  assert.equal(state.proof, 'kept');
  historyCalls.push(hash);
  location.hash = hash;
}};
Object.assign(globalThis, { location, history, window: globalThis });
assert.equal(exploreTarget('clone', 'passo', 'leitura-11'), '#explorar/clone?passo=leitura-11');
assert.equal(exploreTarget('extras', 'extra', 12), '#explorar/extras?extra=12');
assert.equal(exploreTarget('links', 'link', 'leitura-4'), '#explorar/links?link=leitura-4');
location.hash = '#explorar/extras?extra=7&origem=antiga';
assert.equal(exploreRouteParam('extra'), '7');
replaceExploreSearch('Jean DeWolff');
assert.equal(location.hash, '#explorar/extras?origem=antiga&q=Jean+DeWolff');
assert.equal(exploreRouteParam('extra'), null);
replaceExploreSearch('');
assert.equal(location.hash, '#explorar/extras?origem=antiga');
assert.equal(historyCalls.length, 2);
location.hash = '#checklist';
replaceExploreSearch('nada');
assert.equal(location.hash, '#checklist', 'busca não reescreve rotas fora de Explorar');

const summary = { focused: false, focus(options) { assert.equal(options.preventScroll, true); this.focused = true; } };
const item = { scrolled: false, scrollIntoView(options) { assert.equal(options.block, 'center'); this.scrolled = true; }, hasAttribute() { return false; }, querySelector() { return summary; } };
// Um alvo com tabindex (passo do guia da Saga do Clone) recebe o foco ele mesmo.
const step = { focused: false, scrollIntoView() {}, hasAttribute(name) { return name === 'tabindex'; }, querySelector() { return summary; }, focus(options) { assert.equal(options.preventScroll, true); this.focused = true; } };
Object.assign(globalThis, { document: { getElementById(id) { return id === 'explore-link-0' ? item : id === 'clone-step-x' ? step : null; } } });
focusEditorialTarget('explore-link-0');
assert.equal(item.scrolled, true);
assert.equal(summary.focused, true);
summary.focused = false;
focusEditorialTarget('clone-step-x');
assert.equal(step.focused, true);
assert.equal(summary.focused, false);
focusEditorialTarget('unlisted');
console.log(JSON.stringify({ ok: true, checks: 17, uniqueMilestones: milestoneKeys.length, uniqueExtras: extraKeys.length, historyReplacements: historyCalls.length }, null, 2));
