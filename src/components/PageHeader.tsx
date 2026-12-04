import type { ComponentChildren } from 'preact';

/**
 * Cabeçalho único das telas: mesmo título, largura e espaçamento em Hoje,
 * Checklist, Explorar, Ajuda e Configurações. `meta` fica sob a descrição;
 * `aside` (por exemplo, uma busca) alinha à direita no desktop.
 */
export function PageHeader({
  title,
  description,
  meta,
  aside
}: {
  title: string;
  description?: ComponentChildren;
  meta?: ComponentChildren;
  aside?: ComponentChildren;
}) {
  return (
    <header class="page-header">
      <div class="page-header-copy">
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
        {meta}
      </div>
      {aside ? <div class="page-header-aside">{aside}</div> : null}
    </header>
  );
}
