export const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector);

type Listener<T> = (request: T) => void;

/** Canal simples entre serviços e o diálogo Preact que atende o pedido. */
function dialogChannel<T>() {
  const listeners = new Set<Listener<T>>();
  return {
    subscribe(listener: Listener<T>) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Retorna false quando nenhum diálogo está montado para atender o pedido. */
    open(request: T) {
      for (const listener of listeners) listener(request);
      return listeners.size > 0;
    }
  };
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  resolve: (confirmed: boolean) => void;
}

export interface SkipRequest {
  location: string;
}

export const confirmDialogUi = dialogChannel<ConfirmRequest>();
export const skipDialogUi = dialogChannel<SkipRequest>();
export const loginDialogUi = dialogChannel<void>();

export function confirmAction({
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar'
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
}) {
  return new Promise<boolean>((resolve) => {
    if (!confirmDialogUi.open({ title, message, confirmLabel, cancelLabel, resolve }))
      resolve(false);
  });
}

/** Indica se o ponteiro foi pressionado fora da caixa do diálogo modal, isto é, no fundo. */
export function isBackdropPointer(dialog: HTMLDialogElement, event: PointerEvent) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}
