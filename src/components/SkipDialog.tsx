import { useEffect, useRef, useState } from 'preact/hooks';
import { appState } from '../state/app-state';
import { setStatus } from '../progress/actions';
import { isBackdropPointer, skipDialogUi } from '../ui/dialogs';

/**
 * Confirmação antes de pular uma leitura essencial. A leitura pendente e o
 * elemento de origem ficam em `appState`, para que um reset local os descarte.
 */
export function SkipDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const [location, setLocation] = useState('');

  useEffect(
    () =>
      skipDialogUi.subscribe((request) => {
        setLocation(request.location);
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
        backRef.current?.focus();
      }),
    []
  );

  const skip = async () => {
    const id = appState.skipPending;
    const origin = appState.skipOrigin;
    appState.skipCommitted = true;
    dialogRef.current?.close();
    if (id != null) await setStatus(id, 'Pulei');
    origin?.focus();
  };
  const onClose = () => {
    if (!appState.skipCommitted) appState.skipOrigin?.focus();
    appState.skipPending = null;
    appState.skipOrigin = null;
    appState.skipCommitted = false;
  };

  return (
    <dialog
      id="skipdlg"
      ref={dialogRef}
      aria-labelledby="skip-title"
      onClose={onClose}
      onPointerDown={(event) => {
        if (dialogRef.current && isBackdropPointer(dialogRef.current, event))
          dialogRef.current.close();
      }}
    >
      <h2 id="skip-title">Pular uma leitura essencial?</h2>
      <p>
        Esta leitura foi classificada como essencial para acompanhar a continuidade. Você ainda pode
        pulá-la, mas partes posteriores podem perder contexto.
      </p>
      <p class="skip-location sm" id="skiploc">
        {location}
      </p>
      <div class="dialog-actions">
        <button ref={backRef} class="btn" id="skipback" onClick={() => dialogRef.current?.close()}>
          Voltar
        </button>
        <button class="btn g" id="skipgo" onClick={() => void skip()}>
          Pular mesmo assim
        </button>
      </div>
    </dialog>
  );
}
