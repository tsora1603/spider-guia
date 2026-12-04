import { cloneEntries, editorialExtras, readings } from '../data/model';
import { editorialLinks } from '../runtime/controller';
import type { ReadingRef } from '../views/explore-navigation';
import { createLinkAssociations, linkTargetsFor, linkTargetsForItems } from './associations';

/**
 * Índice único de “onde ler”, construído uma vez a partir dos `targets` de links.json.
 * Os botões de leitura e a aba Links consultam o mesmo índice, então um link novo
 * cadastrado nos dados aparece nos dois lugares sem nenhuma regra extra no código.
 */
export const linkAssociations = createLinkAssociations(
  editorialLinks,
  readings,
  editorialExtras,
  new Set(cloneEntries.map((entry: any) => entry.arcId))
);

export function linkGroupsForReading(ref: ReadingRef): readonly string[] {
  return ref.kind === 'extra'
    ? linkTargetsFor(linkAssociations, 'extra', ref.id)
    : linkTargetsForItems(linkAssociations, ref.ids);
}
