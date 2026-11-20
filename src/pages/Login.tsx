import { useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { useTaskContext } from '../context/TaskContext';
import { cn } from '../utils/cn';

const shell = 'min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark p-6 font-display';
const card = 'w-full max-w-md bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-2xl shadow-sm p-8 flex flex-col gap-6';

const Brand = ({ subtitle }: { subtitle: string }) => (
    <div className="flex items-center gap-3">
        <div className="size-10 rounded-xl bg-primary flex items-center justify-center font-bold text-slate-900">DT</div>
        <div>
            <h1 className="text-xl font-bold text-text-main dark:text-text-main-dark">Designer Task Tracker</h1>
            <p className="text-sm text-text-muted dark:text-text-muted-dark">{subtitle}</p>
        </div>
    </div>
);

const GoogleG = () => (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
        <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-7.9-6.1a24 24 0 0 0 0 21.4l7.9-6.1z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
);

const field = 'w-full rounded-xl border border-border-light dark:border-border-dark bg-gray-50 dark:bg-slate-800 px-4 py-3 text-sm font-bold text-text-main dark:text-text-main-dark outline-none focus:border-primary';

// Firebase error codes, in words
const friendly = (e: unknown) => {
    const code = (e as { code?: string }).code || '';
    const map: Record<string, string> = {
        'auth/invalid-credential': 'Wrong email or password.',
        'auth/wrong-password': 'Wrong email or password.',
        'auth/user-not-found': 'Wrong email or password.',
        'auth/invalid-email': 'That email address does not look right.',
        'auth/email-already-in-use': 'This email already has an account. Sign in instead, or use Continue with Google.',
        'auth/weak-password': 'Choose a password of at least 8 characters.',
        'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
        'auth/network-request-failed': 'No connection. Check your internet and try again.',
        'auth/operation-not-allowed': 'This sign-in method is not turned on in Firebase yet.',
        'auth/configuration-not-found': 'Sign-in is not set up in Firebase yet. Ask the admin to enable Authentication.',
        'auth/unauthorized-domain': 'This web address is not authorised for sign-in in Firebase.',
        'auth/popup-blocked': 'The sign-in pop-up was blocked. Allow pop-ups for this site and try again.',
    };
    return map[code] || (e as Error).message;
};

/** Step 1: sign in with Google, or with an email address and password. */
export const Login = () => {
    const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useTaskContext();
    const [mode, setMode] = useState<'in' | 'up'>('in');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    // runs one sign-in attempt and shows what went wrong, in words
    const attempt = async (fn: () => Promise<void>) => {
        setBusy(true); setError(''); setNotice('');
        try { await fn(); }
        catch (e) {
            const code = (e as { code?: string }).code;
            if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') setError(friendly(e));
        } finally { setBusy(false); }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (mode === 'up') {
            if (!name.trim()) { setError('Enter your name.'); return; }
            if (password.length < 8) { setError(friendly({ code: 'auth/weak-password' })); return; }
            attempt(() => signUpWithEmail(name, email, password));
        } else {
            attempt(() => signInWithEmail(email, password));
        }
    };

    const forgot = () => {
        if (!email.trim()) { setError('Type your email address above first, then press "Forgot password".'); return; }
        attempt(async () => { await resetPassword(email); setNotice(`If ${email.trim()} has an account, a password reset link is on its way.`); });
    };

    return (
        <div className={shell}>
            <div className={card}>
                <Brand subtitle={mode === 'in' ? 'Sign in to continue.' : 'Create your account.'} />
                <button onClick={() => attempt(signInWithGoogle)} disabled={busy} type="button"
                    className="flex items-center justify-center gap-3 rounded-xl border border-border-light dark:border-border-dark bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-60 px-4 py-3.5 text-sm font-bold text-slate-900 dark:text-white transition-colors">
                    <GoogleG />
                    Continue with Google
                </button>

                <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-text-muted dark:text-text-muted-dark">
                    <span className="h-px flex-1 bg-border-light dark:bg-border-dark" />or use email<span className="h-px flex-1 bg-border-light dark:bg-border-dark" />
                </div>

                <form onSubmit={submit} className="flex flex-col gap-3">
                    {mode === 'up' && <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" autoComplete="name" aria-label="Your name" className={field} />}
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" autoComplete="email" aria-label="Email address" required className={field} />
                    <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'up' ? 'Password (8 or more characters)' : 'Password'} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} aria-label="Password" required className={field} />
                    {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
                    {notice && <p role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">{notice}</p>}
                    <button type="submit" disabled={busy} className="bg-primary hover:bg-primary-hover disabled:opacity-60 text-slate-900 font-bold uppercase tracking-widest text-sm py-3.5 rounded-xl transition-colors">
                        {busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}
                    </button>
                    <div className="flex items-center justify-between text-xs font-bold">
                        <button type="button" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(''); setNotice(''); }} className="text-text-main dark:text-text-main-dark hover:underline">
                            {mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
                        </button>
                        {mode === 'in' && <button type="button" onClick={forgot} disabled={busy} className="text-text-muted dark:text-text-muted-dark hover:underline">Forgot password?</button>}
                    </div>
                </form>
            </div>
        </div>
    );
};

/** Step 2: after signing in, say whether you are an account manager or a designer. */
export const RoleSelect = () => {
    const { googleUser, designers, chooseRole, logout } = useTaskContext();
    const [kind, setKind] = useState<'manager' | 'designer'>('manager');
    const [designerId, setDesignerId] = useState(designers[0]?.id ?? '');
    const [saving, setSaving] = useState(false);
    const first = (googleUser?.name || '').split(' ')[0];

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await chooseRole(kind === 'designer' ? { kind, designerId } : { kind });
        } catch (err) {
            toast.error((err as Error).message);
            setSaving(false);
        }
    };

    const option = (k: 'manager' | 'designer', title: string, text: string) => (
        <button type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={cn('text-left rounded-xl border-2 p-4 transition-colors', kind === k ? 'border-primary bg-primary/10' : 'border-border-light dark:border-border-dark hover:border-primary/50')}>
            <div className="font-bold text-text-main dark:text-text-main-dark">{title}</div>
            <div className="text-xs text-text-muted dark:text-text-muted-dark mt-1">{text}</div>
        </button>
    );

    return (
        <div className={shell}>
            <form onSubmit={submit} className={card}>
                <Brand subtitle={first ? `Welcome, ${first}. Who are you?` : 'Who are you?'} />
                <div role="radiogroup" aria-label="Your role" className="grid gap-3">
                    {option('manager', 'Account manager', 'Assign tasks, review work and approve it.')}
                    {option('designer', 'Designer', 'Do the work and send it for review.')}
                </div>
                {kind === 'designer' && (
                    <label className="flex flex-col gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-text-muted dark:text-text-muted-dark">Which designer are you?</span>
                        <select value={designerId} onChange={e => setDesignerId(e.target.value)}
                            className="w-full rounded-lg border border-border-light dark:border-border-dark bg-gray-50 dark:bg-slate-800 px-3 py-3 text-sm font-bold text-text-main dark:text-text-main-dark outline-none focus:border-primary">
                            {designers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                    </label>
                )}
                <button type="submit" disabled={saving}
                    className="bg-primary hover:bg-primary-hover disabled:opacity-60 text-slate-900 font-bold uppercase tracking-widest text-sm py-3.5 rounded-xl transition-colors">
                    {saving ? 'Saving…' : 'Continue'}
                </button>
                <button type="button" onClick={logout} className="text-xs font-bold uppercase tracking-wider text-text-muted hover:text-red-600 transition-colors">
                    Not {googleUser?.email || 'you'}? Sign out
                </button>
            </form>
        </div>
    );
};

/** Shown to a signed-in person who may not use the app: not a company account, or email not confirmed yet. */
export const AccessBlocked = () => {
    const { googleUser, accessBlocked, resendVerification, refreshVerification, logout } = useTaskContext();
    const [busy, setBusy] = useState(false);
    const run = async (fn: () => Promise<unknown>, ok: string) => {
        setBusy(true);
        try { const r = await fn(); if (r === false) toast.error('Not confirmed yet. Click the link in the email first.'); else toast.success(ok); }
        catch (e) { toast.error(friendly(e)); }
        finally { setBusy(false); }
    };
    return (
        <div className={shell}>
            <div className={card}>
                <Brand subtitle={accessBlocked === 'domain' ? 'This account cannot use the app.' : 'Confirm your email to continue.'} />
                <p className="text-sm text-text-main dark:text-text-main-dark">
                    {accessBlocked === 'domain'
                        ? <>Only approved accounts (company or Gmail) can sign in. <b>{googleUser?.email}</b> is not one. Sign out and use your company or Gmail account.</>
                        : <>We sent a confirmation link to <b>{googleUser?.email}</b>. Click it, then press "I confirmed".</>}
                </p>
                {accessBlocked === 'unverified' && (
                    <div className="flex gap-3">
                        <button type="button" disabled={busy} onClick={() => run(resendVerification, 'Link sent')} className="flex-1 rounded-xl border border-border-light dark:border-border-dark px-4 py-3 text-sm font-bold">Resend link</button>
                        <button type="button" disabled={busy} onClick={() => run(refreshVerification, 'Confirmed')} className="flex-1 bg-primary hover:bg-primary-hover disabled:opacity-60 text-slate-900 font-bold rounded-xl px-4 py-3 text-sm">I confirmed</button>
                    </div>
                )}
                <button type="button" onClick={logout} className="text-xs font-bold uppercase tracking-wider text-text-muted hover:text-red-600 transition-colors">Sign out</button>
            </div>
        </div>
    );
};

/** Shows the app only to someone who has signed in with Google and picked a role. */
export const AuthGate = ({ children }: { children: ReactNode }) => {
    const { user, googleUser, authLoading, accessBlocked } = useTaskContext();
    if (authLoading) return <div className={shell}><div className="size-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" role="status" aria-label="Loading" /></div>;
    if (!googleUser) return <Login />;
    if (accessBlocked) return <AccessBlocked />;
    if (!user) return <RoleSelect />;
    return <>{children}</>;
};
