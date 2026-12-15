import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { createAdminClient, type AdminClient } from '../lib/supabase';
import { configurationMessage, isSupabaseConfigured } from '../lib/supabaseConfig';
import { errorText } from '../lib/publicCatalog';
import ContentPanel from './ContentPanel';
import styles from './Admin.module.css';

export default function AdminApp() {
  useEffect(() => {
    if (window.location.pathname === '/') {
      window.history.replaceState(null, '', '/admin' + window.location.search + window.location.hash);
    }
  }, []);

  return (
    <main className={styles.shell}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Administração do quiz</h1>
          <p>Perguntas e desafios do Encontro Musical e Bíblico.</p>
        </div>
        <a href="/">Ir para o quiz</a>
      </header>
      {isSupabaseConfigured ? <AdminSession /> : <p role="alert">{configurationMessage}</p>}
    </main>
  );
}

function AdminSession() {
  const [client] = useState(createAdminClient);
  const [session, setSession] = useState<Session | null>();

  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, [client]);

  if (session === undefined) return <p role="status">Verificando sessão…</p>;
  if (!session) return <SignIn client={client} />;
  return <AdminAccess key={session.user.id} client={client} email={session.user.email} />;
}

function SignIn({ client }: { client: AdminClient }) {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setMessage('');
    try {
      const { error } = await client.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: new URL('/admin', window.location.origin).href }
      });
      if (error) throw error;
      setFailed(false);
      setMessage('Confira sua caixa de entrada e abra o link no mesmo navegador.');
    } catch (error) {
      setFailed(true);
      setMessage('Não foi possível enviar o link. ' + errorText(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <section className={styles.signIn} aria-labelledby="login-title">
      <h2 id="login-title">Entrar no painel</h2>
      <p>Use o e-mail autorizado para receber um link de acesso.</p>
      <form className={styles.form} onSubmit={submit}>
        <label>E-mail
          <input autoComplete="email" type="email" value={email} onChange={event => setEmail(event.target.value)} required />
        </label>
        <button className={styles.primary} disabled={pending}>{pending ? 'Enviando…' : 'Receber link de acesso'}</button>
        {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
      </form>
    </section>
  );
}

function AdminAccess({ client, email }: { client: AdminClient; email?: string }) {
  const [allowed, setAllowed] = useState<boolean>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    client.rpc('claim_quiz_admin_invite').abortSignal(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (result.error) setError(errorText(result.error));
      else setAllowed(result.data === true);
    });
    return () => controller.abort();
  }, [client, attempt]);

  const signOut = async () => {
    const result = await client.auth.signOut({ scope: 'local' });
    if (result.error) setError(errorText(result.error));
  };

  return (
    <>
      <div className={styles.sessionBar}>
        <span>{email}</span>
        <button type="button" className={styles.secondary} onClick={signOut}>Sair da conta</button>
      </div>
      {error && (
        <div className={styles.feedback} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.secondary} onClick={() => {
            setError('');
            setAttempt(value => value + 1);
          }}>Tentar novamente</button>
        </div>
      )}
      {allowed === undefined && !error && <p role="status">Verificando acesso administrativo…</p>}
      {allowed === false && <p role="alert">Este e-mail não está autorizado a administrar o quiz.</p>}
      {allowed && <ContentPanel client={client} />}
    </>
  );
}
