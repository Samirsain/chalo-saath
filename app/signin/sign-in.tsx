'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { Logo } from '@/components/ui';
import { CITIES, type CityKey } from '@/lib/data';
import { goLive } from '@/lib/live';
import { createAccount, findAccount, supabase, type Role } from '@/lib/supabase';

type Step = 'start' | 'otp' | 'email-sent' | 'role' | 'profile' | 'companion-next';
const ROLES: [Role, IconName, string, string][] = [
  ['customer', 'search', 'I want to book a companion', 'Find reviewed companions for cafes, walks and events.'],
  ['companion', 'user', 'I want to become a companion', 'Join outings in public places, on your own terms.'],
];
const adultBy = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d.toISOString().slice(0, 10); };
const ERR = 'auth-err';

export function SignIn({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('start');
  // Email until the server says SMS is on, so the screen never offers a method that is switched off.
  const [providers, setProviders] = useState({ phone: false, google: false });
  const [useEmail, setUseEmail] = useState(true);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [wait, setWait] = useState(0);
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [city, setCity] = useState<CityKey>('hanumangarh');
  const [gender, setGender] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');

  // Which sign-in methods are switched on in Supabase; email takes over until SMS is set up.
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! } })
      .then(r => r.json())
      .then(s => { setProviders({ phone: !!s.external?.phone, google: !!s.external?.google }); setUseEmail(!s.external?.phone); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function afterSignIn() {
    const kind = await findAccount();
    if (kind) await goLive();
    if (kind === 'companion') return router.push('/partner');
    if (kind === 'customer') return router.push(next);
    setErr('');
    setStep('role');
  }

  // An email link or a Google return lands here with a session.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session && (step === 'start' || step === 'email-sent')) void afterSignIn();
    });
    return () => data.subscription.unsubscribe();
  });

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setErr('');
    if (useEmail) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setErr('Enter your email address.');
      setBusy(true);
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/signin?next=${encodeURIComponent(next)}` } });
      setBusy(false);
      if (error) return setErr(error.status === 429 ? 'Too many tries. Wait a minute and try again.' : 'We couldn’t send the email. Try again.');
      return setStep('email-sent');
    }
    if (!/^[6-9]\d{9}$/.test(phone)) return setErr('Enter a 10-digit mobile number.');
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: `+91${phone}` });
    setBusy(false);
    if (error) return setErr(error.status === 429 ? 'Too many tries. Wait a minute and try again.' : 'We couldn’t send the code. Try again, or use email.');
    setOtp('');
    setWait(30);
    setStep('otp');
  }

  async function verify(code: string) {
    setBusy(true);
    setErr('');
    const { error } = await supabase.auth.verifyOtp({ phone: `+91${phone}`, token: code, type: 'sms' });
    setBusy(false);
    if (error) { setOtp(''); return setErr('That code didn’t match. Try again.'); }
    setOk(true);
    await afterSignIn();
  }

  async function google() {
    setErr('');
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/signin?next=${encodeURIComponent(next)}` } });
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().split(/\s+/).length < 2) return setErr('Enter your full name, first and last.');
    if (!dob || dob > adultBy()) return setErr('You must be 18 or older to use Chalo Saath.');
    if (!agree) return setErr('Please confirm you are 18 or older and will meet only in public places.');
    setBusy(true);
    const failed = await createAccount({ role: role!, full_name: name, dob, city, gender });
    setBusy(false);
    if (failed) return setErr(failed);
    await goLive();
    if (role === 'companion') return setStep('companion-next');
    router.push(next);
  }

  const compact = step === 'otp' || step === 'profile';
  const errorText = err && <p id={ERR} role="alert" className="text-sm text-error">{err}</p>;
  const described = err ? { 'aria-invalid': true, 'aria-describedby': ERR } : {};

  return (
    <div className="bg-paper md:fixed md:inset-0 md:z-(--z-modal) md:grid md:grid-cols-[45fr_55fr] md:overflow-y-auto">
      {/* Desktop and tablet: the illustration panel, the logo and tagline on its sky */}
      <div className="relative hidden bg-paper md:block">
        <Image src="/images/auth/auth-hero-desktop.webp" alt="Two friends sharing chai at a busy town stall" fill priority sizes="45vw" className="object-cover object-[center_bottom]" />
        <div className="absolute inset-y-0 right-0 w-24 bg-linear-to-l from-paper/10 to-transparent" aria-hidden="true" />
        <div className="relative p-8">
          <Logo size={36} />
          <p className="mt-6 max-w-xs font-display text-[2rem] leading-tight font-semibold text-ink">Good company for every outing</p>
        </div>
      </div>

      {/* Phones: the header illustration; the card overlaps its plain sand foot */}
      <div className={`relative bg-paper md:hidden ${compact ? 'h-30' : 'h-[min(30svh,260px)]'}`}>
        <Image src="/images/auth/auth-header-mobile.webp" alt="Verified and safe sign-in" fill priority sizes="(min-width: 480px) 480px, 100vw" className="object-cover object-top" />
      </div>

      <main className="relative -mt-6 rounded-t-3xl bg-paper px-5 pt-6 md:mt-0 md:flex md:min-h-dvh md:items-center md:justify-center md:rounded-none md:px-10 md:py-10">
        <div className="w-full md:max-w-[420px] md:rounded-xl md:bg-surface md:p-8 md:shadow-[0_16px_48px_-20px_color-mix(in_oklab,var(--color-ink)_30%,transparent)]">
          {step === 'start' && (
            <form onSubmit={send} noValidate className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <span className="md:hidden"><Logo size={28} /></span>
                <span className="chip bg-success-50 text-success"><Icon name="check" className="size-3.5" />Verified community</span>
              </div>
              <div>
                <h1 className="text-display">Welcome to Chalo Saath</h1>
                <p className="mt-1 text-ink-2">{useEmail ? 'Sign in with your email' : 'Sign in with your mobile number'}</p>
              </div>
              {useEmail ? (
                <label className="block"><span className="label">Email</span>
                  <input className="field min-h-12" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => { setEmail(e.target.value.trim()); setErr(''); }} {...described} />
                </label>
              ) : (
                <label className="block"><span className="label">Mobile number</span>
                  <span className="flex">
                    <span className="grid min-h-12 place-items-center rounded-l-xl border border-r-0 border-edge bg-paper-2 px-3 font-semibold text-ink-2">+91</span>
                    <input className="field min-h-12 rounded-l-none" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={e => { setPhone(e.target.value.replace(/\D/g, '')); setErr(''); }} {...described} />
                  </span>
                </label>
              )}
              {!useEmail && <p className="flex items-start gap-2 text-sm text-muted"><Icon name="shield" className="mt-0.5 size-4 shrink-0 text-teal" />Your number stays private. We never share it with companions.</p>}
              {errorText}
              <Sticky><button className="btn-primary min-h-12 w-full" disabled={busy}>{busy && <Spinner />}{useEmail ? 'Email me a sign-in link' : 'Send OTP'}</button></Sticky>
              <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true"><span className="h-px flex-1 bg-rule" />or<span className="h-px flex-1 bg-rule" /></div>
              <button type="button" className="btn-ghost min-h-12 w-full" disabled={!providers.google} onClick={google}>Continue with Google</button>
              {!providers.google && <p className="-mt-2 text-center text-xs text-muted">Google sign-in is coming soon.</p>}
              {(providers.phone || !useEmail) && (
                <button type="button" className="link self-center text-sm" onClick={() => { setUseEmail(u => !u); setErr(''); }}>{useEmail ? 'Use mobile number instead' : 'Use email instead'}</button>
              )}
              <p className="pb-6 text-center text-xs text-muted">By continuing you agree to our <Link className="link" href="/legal#terms">Terms</Link> and <Link className="link" href="/legal#privacy">Privacy Policy</Link>.</p>
            </form>
          )}

          {step === 'otp' && (
            <div className="flex flex-col gap-4 pb-6">
              <div>
                <h1 className="text-section">Enter the 6-digit code</h1>
                <p className="mt-1 text-ink-2">Sent to +91 {phone.slice(0, 2)}XXX XX{phone.slice(7)}. <button type="button" className="link" onClick={() => { setErr(''); setStep('start'); }}>Edit number</button></p>
              </div>
              <OtpBoxes value={otp} onChange={v => { setOtp(v); setErr(''); }} onComplete={verify} disabled={busy} invalid={!!err} />
              {errorText}
              {ok && <p role="status" className="flex items-center gap-2 text-sm font-semibold text-success"><Icon name="check" className="size-4" />Verified</p>}
              {busy && <p className="flex items-center gap-2 text-sm text-muted"><Spinner />Checking…</p>}
              <p className="text-sm text-muted">{wait > 0 ? `Resend code in ${wait}s` : <button type="button" className="link" onClick={() => send()}>Resend code</button>}</p>
            </div>
          )}

          {step === 'email-sent' && (
            <div className="flex flex-col gap-4 pb-6">
              <Icon name="mail" className="size-10 text-teal" />
              <h1 className="text-section">Check your email</h1>
              <p className="text-ink-2">We sent a sign-in link to <strong className="break-all text-ink">{email}</strong>. Open it on this phone. New here? The email says “Confirm your account”.</p>
              <button type="button" className="link self-start text-sm" onClick={() => setStep('start')}>Use a different email</button>
            </div>
          )}

          {step === 'role' && (
            <div className="flex flex-col gap-4">
              <div>
                <h1 className="text-section">How will you use Chalo Saath?</h1>
                <p className="mt-1 text-ink-2">Pick one. Each account has one role.</p>
              </div>
              <div role="radiogroup" aria-label="Account type" className="grid gap-3">
                {ROLES.map(([r, icon, title, line]) => (
                  <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)}
                    className={`flex min-h-20 items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors duration-(--dur-micro) ${role === r ? 'border-teal bg-teal-50' : 'border-rule bg-surface hover:border-edge'}`}>
                    <Icon name={icon} className="mt-0.5 size-6 shrink-0 text-teal" />
                    <span className="flex-1"><span className="block font-semibold text-ink">{title}</span><span className="text-sm text-muted">{line}</span></span>
                    {role === r && <Icon name="check" className="size-5 shrink-0 text-teal" />}
                  </button>
                ))}
              </div>
              <Sticky><button type="button" className="btn-primary min-h-12 w-full" disabled={!role} onClick={() => { setErr(''); setStep('profile'); }}>Continue</button></Sticky>
            </div>
          )}

          {step === 'profile' && (
            <form onSubmit={create} noValidate className="flex flex-col gap-4">
              <div>
                <h1 className="text-section">About you</h1>
                <p className="mt-1 text-ink-2">Others see only your first name.</p>
              </div>
              <label className="block"><span className="label">Full name</span><input className="field min-h-12" autoComplete="name" value={name} onChange={e => { setName(e.target.value); setErr(''); }} {...described} /></label>
              <label className="block"><span className="label">Date of birth</span><input className="field min-h-12" type="date" max={adultBy()} autoComplete="bday" value={dob} onChange={e => { setDob(e.target.value); setErr(''); }} {...described} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="label">City</span>
                  <select className="field min-h-12" value={city} onChange={e => setCity(e.target.value as CityKey)}>{(Object.keys(CITIES) as CityKey[]).map(k => <option key={k} value={k}>{CITIES[k].name}</option>)}</select>
                </label>
                <label className="block"><span className="label">Gender (optional)</span>
                  <select className="field min-h-12" value={gender} onChange={e => setGender(e.target.value)}><option value="">Prefer not to say</option><option>Woman</option><option>Man</option><option>Another</option></select>
                </label>
              </div>
              <label className="flex min-h-11 gap-3 text-sm text-ink-2">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-teal" checked={agree} onChange={e => { setAgree(e.target.checked); setErr(''); }} />
                <span>I confirm I am 18 or older and will meet only in public places.</span>
              </label>
              {errorText}
              <Sticky><button className="btn-primary min-h-12 w-full" disabled={busy}>{busy && <Spinner />}Create account</button></Sticky>
            </form>
          )}

          {step === 'companion-next' && (
            <div className="flex flex-col gap-4 pb-6">
              <p role="status" className="flex items-center gap-2 font-semibold text-success"><Icon name="check" className="size-5" />Account created</p>
              <div className="rounded-xl bg-teal-50 p-4">
                <p className="flex items-start gap-3 text-ink"><Icon name="id" className="mt-0.5 size-6 shrink-0 text-teal" />Next: add your photos, activities and rates. Our team reviews your profile before it goes live.</p>
              </div>
              <Link href="/partner/profile" className="btn-primary min-h-12 w-full">Complete your profile</Link>
              <Link href="/partner" className="link self-center text-sm">Do it later</Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/** Six boxes: typing advances, backspace goes back, pasting fills them all, the sixth digit submits. */
function OtpBoxes({ value, onChange, onComplete, disabled, invalid }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void; disabled: boolean; invalid: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  const set = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 6);
    onChange(d);
    refs.current[Math.min(d.length, 5)]?.focus();
    if (d.length === 6) onComplete(d);
  };
  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {Array.from({ length: 6 }, (_, i) => (
        <input key={i} ref={el => { refs.current[i] = el; }} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={6}
          aria-label={`Digit ${i + 1}`} aria-invalid={invalid} aria-describedby={invalid ? ERR : undefined} disabled={disabled} value={value[i] ?? ''}
          onChange={e => { const v = e.target.value.replace(/\D/g, ''); set(v ? value.slice(0, i) + v + value.slice(i + v.length) : value.slice(0, i) + value.slice(i + 1)); }}
          onKeyDown={e => { if (e.key === 'Backspace' && !value[i] && i > 0) { refs.current[i - 1]?.focus(); onChange(value.slice(0, i - 1)); } }}
          onPaste={e => { e.preventDefault(); set(e.clipboardData.getData('text')); }}
          className={`field size-12 min-h-12 px-0 text-center font-display text-xl font-bold tabular-nums ${invalid ? 'border-error' : ''}`} />
      ))}
    </div>
  );
}

function Sticky({ children }: { children: React.ReactNode }) {
  return <div className="sticky bottom-0 -mx-5 bg-paper/95 px-5 py-3 md:static md:mx-0 md:bg-transparent md:p-0">{children}</div>;
}

function Spinner() {
  return <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />;
}
