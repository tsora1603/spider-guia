import { useEffect, useRef, useState } from 'preact/hooks';
import { isBackdropPointer, loginDialogUi } from '../ui/dialogs';
import { submitPasswordLogin } from './login-dialog';

/** Login por e-mail e senha para contas criadas pelo administrador. */
export function LoginDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(
    () =>
      loginDialogUi.subscribe(() => {
        const dialog = dialogRef.current;
        if (!dialog || dialog.open) return;
        dialog.showModal();
        emailRef.current?.focus();
      }),
    []
  );

  const close = () => {
    if (!pendingRef.current) dialogRef.current?.close();
  };
  const clear = () => {
    formRef.current?.reset();
    setShowPassword(false);
    setMessage('');
  };
  const passwordProps = {
    id: 'login-password',
    ref: passwordRef,
    name: 'password',
    autoComplete: 'current-password',
    placeholder: 'Sua senha',
    required: true
  };
  const submit = async (event: Event) => {
    event.preventDefault();
    const form = formRef.current;
    if (pendingRef.current || !form?.reportValidity()) return;
    const email = emailRef.current?.value.trim() || '';
    const password = passwordRef.current?.value || '';
    if (!email || !password) return;
    pendingRef.current = true;
    setPending(true);
    setMessage('');
    const result = await submitPasswordLogin(email, password);
    pendingRef.current = false;
    setPending(false);
    if (result.status === 'signed-in') {
      dialogRef.current?.close();
      return;
    }
    setMessage(result.message);
    if (result.clearPassword && passwordRef.current) {
      passwordRef.current.value = '';
      passwordRef.current.focus();
    }
  };

  return (
    <dialog
      id="dlg"
      ref={dialogRef}
      aria-labelledby="login-title"
      aria-describedby="login-description"
      onClose={clear}
      onCancel={(event) => {
        if (pendingRef.current) event.preventDefault();
      }}
      onPointerDown={(event) => {
        if (dialogRef.current && isBackdropPointer(dialogRef.current, event)) close();
      }}
    >
      <h2 id="login-title">Entrar para sincronizar</h2>
      <p id="login-description" class="mu sm">
        Acesso para contas cadastradas pelo administrador. Seu progresso também funciona sem login,
        neste dispositivo.
      </p>
      <form
        id="login-form"
        ref={formRef}
        class="private-login-form"
        aria-busy={pending ? 'true' : undefined}
        onSubmit={(event) => void submit(event)}
      >
        <label for="em">E-mail</label>
        <input
          id="em"
          ref={emailRef}
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          placeholder="seu@email.com"
          maxLength={254}
          required
        />
        <label for="login-password">Senha</label>
        <div class="password-field">
          {/* Trocar só o tipo mantém o mesmo elemento: o valor digitado não se perde. */}
          {showPassword ? (
            <input type="text" {...passwordProps} />
          ) : (
            <input type="password" {...passwordProps} />
          )}
          <button
            id="login-show-password"
            class="btn g password-visibility"
            type="button"
            aria-pressed={showPassword ? 'true' : 'false'}
            aria-controls="login-password"
            disabled={pending}
            onClick={() => {
              setShowPassword((visible) => !visible);
              passwordRef.current?.focus();
            }}
          >
            {showPassword ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        <div class="dialog-actions">
          <button class="btn" id="go" type="submit" disabled={pending}>
            {pending ? 'Entrando…' : 'Entrar'}
          </button>
          <button class="btn g" id="cl" type="button" disabled={pending} onClick={close}>
            Cancelar
          </button>
        </div>
        <p id="msg" class="sm auth-message" role="status" aria-live="polite">
          {message}
        </p>
      </form>
      <p class="sm mu auth-footnote">
        Esqueceu a senha? Peça ao administrador para redefini-la no Supabase. Não há cadastro
        público nem recuperação por e-mail.
      </p>
    </dialog>
  );
}
