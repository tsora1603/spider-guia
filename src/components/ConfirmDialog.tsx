import { useEffect, useRef, useState } from 'preact/hooks';
import { confirmDialogUi, isBackdropPointer, type ConfirmRequest } from '../ui/dialogs';

/** Atende `confirmAction`: título, mensagem e rótulos vêm de cada pedido. */
export function ConfirmDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef<ConfirmRequest | null>(null);
  const originRef = useRef<HTMLElement | null>(null);
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  useEffect(
    () =>
      confirmDialogUi.subscribe((next) => {
        // Um novo pedido cancela o anterior, que ainda aguardava resposta.
        pendingRef.current?.resolve(false);
        pendingRef.current = next;
        originRef.current = document.activeElement as HTMLElement | null;
        setRequest(next);
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
        cancelRef.current?.focus();
      }),
    []
  );

  const confirm = () => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    dialogRef.current?.close();
    pending?.resolve(true);
  };
  const onClose = () => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    pending?.resolve(false);
    // Quem pediu a confirmação costuma desativar o botão de origem enquanto espera;
    // devolver o foco na próxima tarefa dá tempo de a tela reativá-lo.
    const origin = originRef.current;
    originRef.current = null;
    setTimeout(() => origin?.focus?.(), 0);
  };

  return (
    <dialog
      id="confirmdlg"
      ref={dialogRef}
      aria-labelledby="confirm-title"
      onClose={onClose}
      onPointerDown={(event) => {
        if (dialogRef.current && isBackdropPointer(dialogRef.current, event))
          dialogRef.current.close();
      }}
    >
      <h2 id="confirm-title">{request?.title || 'Confirmar ação'}</h2>
      <p id="confirm-copy">{request?.message || ''}</p>
      <div class="dialog-actions">
        <button
          ref={cancelRef}
          class="btn g"
          id="confirmcancel"
          onClick={() => dialogRef.current?.close()}
        >
          {request?.cancelLabel || 'Cancelar'}
        </button>
        <button class="btn" id="confirmok" onClick={confirm}>
          {request?.confirmLabel || 'Confirmar'}
        </button>
      </div>
    </dialog>
  );
}
