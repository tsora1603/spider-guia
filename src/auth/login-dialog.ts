import { appState } from '../state/app-state';
import { resetPhase } from '../reset/reset-guard';
import { supabaseClient } from './auth-session';
import { loginWithPassword, passwordAuthError } from './password-auth';
import { loginDialogUi } from '../ui/dialogs';

export type LoginResult =
  { status: 'signed-in' } | { status: 'error'; message: string; clearPassword: boolean };

export async function submitPasswordLogin(email: string, password: string): Promise<LoginResult> {
  if (!navigator.onLine || !supabaseClient)
    return {
      status: 'error',
      message: 'Sem conexão com o Supabase. Você pode continuar lendo neste dispositivo.',
      clearPassword: false
    };
  try {
    const result = await loginWithPassword(supabaseClient, email, password);
    if (result.error)
      return { status: 'error', message: passwordAuthError(result.error), clearPassword: true };
    if (result.data?.session) return { status: 'signed-in' };
    return {
      status: 'error',
      message: 'Não foi possível confirmar a sessão. Tente novamente.',
      clearPassword: false
    };
  } catch {
    return { status: 'error', message: 'Falha de conexão. Tente novamente.', clearPassword: true };
  }
}

export function toggleAuth() {
  if (resetPhase() === 'preparing' || !supabaseClient) return;
  if (appState.currentUser)
    void supabaseClient.auth.signOut(resetPhase() ? { scope: 'local' } : undefined);
  else loginDialogUi.open();
}
