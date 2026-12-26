'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useMyCity } from '@/components/city';
import { GoogleButton } from '@/components/google-button';
import { Icon, type IconName } from '@/components/icons';
import { Logo } from '@/components/ui';
import { CITIES, type CityKey } from '@/lib/data';
import { goLive } from '@/lib/live';
import { snapshot, useDemo } from '@/lib/store';
import { authProblem, createAccount, landing, supabase, type Role } from '@/lib/supabase';

type Step = 'start' | 'code' | 'role' | 'profile' | 'companion-next';
const ROLES: [Role, IconName, string, string][] = [
  ['customer', 'search', 'Book a companion', 'Find reviewed companions for cafes, walks and events.'],
  ['companion', 'user', 'Become a companion', 'Join outings in public places, on your own terms.'],
];
const adultBy = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d.toISOString().slice(0, 10); };
const ERR = 'auth-err';
const RESEND_S = 60; // Supabase allows one message a minute

export function SignIn() {
  const asked = useSearchParams().get('next') ?? '';
  const next = /^\/(?![\/\\])/.test(asked) ? asked : '/explore'; // only same-site paths, never an open redirect
  const router = useRouter();
  // The header owns the session: it loads the account after a link, a code or Google. This screen only reacts to what it found.
  const { ready, loadError, signedIn, needsAccount, me } = useDemo();
  const forPartner = next.startsWith('/partner');
  const [step, setStep] = useState<Step>('start');
  // Email until the server says SMS is on, so the screen never offers a method that is switched off.
  const [providers, setProviders] = useState({ phone: false, google: false });
  const [useEmail, setUseEmail] = useState(true);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [role, setRole] = useState<Role>(forPartner ? 'companion' : 'customer');
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [city, setCity] = useState<CityKey | ''>(''); // no default: it decides which companions they see
  const place = useMyCity(c => { setCity(c); setErr(''); });
  const [gender, setGender] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [finishing, setFinishing] = useState(false); // Google or a code said yes; the account is loading
  // A failed link explains itself once; the first thing the person does clears it.
  const [err, setErr] = useState(landing.error);
  useEffect(() => {
    if (!landing.error) return;
    landing.error = '';
    // Take it out of the address too, so a refresh doesn't repeat it. After a tick: Next puts the original address back while it starts up.
    setTimeout(() => history.replaceState(null, '', next === '/explore' ? '/signin' : `/signin?next=${encodeURIComponent(next)}`), 0);
  }, [next]);

  // Which sign-in methods are switched on in Supabase; phone leads as soon as SMS is set up there.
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

  // Signed in with an account: go where they were heading. A companion-only login lives under /partner.
  const done = ready && signedIn && step !== 'companion-next';
  const dest = me.customer || forPartner ? next : '/partner';
  useEffect(() => { if (done) router.replace(dest); }, [done, dest, router]);

  // A session without an account always continues at the role step, wherever it came from.
  const shown: Step | 'checking' | 'offline' = done || finishing ? 'checking' : loadError ? 'offline' : !ready ? 'checking' : needsAccount && (step === 'start' || step === 'code') ? 'role' : step;

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setErr('');
    if (useEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setErr('Enter your email address, like name@example.com.');
    if (!useEmail && !/^[6-9]\d{9}$/.test(phone)) return setErr('Enter a 10-digit mobile number.');
    setBusy(true);
    const { error } = await (useEmail
      ? supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/signin?next=${encodeURIComponent(next)}` } })
      : supabase.auth.signInWithOtp({ phone: `+91${phone}` }));
    setBusy(false);
    if (error) return setErr(authProblem(error));
    setCode('');
    setWait(RESEND_S);
    setStep('code');
  }

  async function verify(token: string) {
    setBusy(true);
    setErr('');
    const { error } = await supabase.auth.verifyOtp(useEmail ? { email, token, type: 'email' } : { phone: `+91${phone}`, token, type: 'sms' });
    setBusy(false);
    if (error) { setCode(''); return setErr(authProblem(error)); }
    await finish();
  }

  /** Signed in: load the account behind one calm screen. The store then decides what comes next. */
  async function finish() {
    setFinishing(true);
    await goLive().catch(() => {});
    if (snapshot().needsAccount) setStep('role');
    setFinishing(false);
  }

  async function googleCredential(token: string, nonce: string) {
    setErr('');
    setFinishing(true);
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce });
    if (error) { setFinishing(false); return setErr(error.status && error.status < 500 ? 'Google sign-in didn’t finish. Please try again.' : 'We couldn’t connect. Check your internet and try again.'); }
    await finish();
  }

  async function google() {
    setErr('');
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/signin?next=${encodeURIComponent(next)}` } });
    if (error) setErr(authProblem(error));
  }

  /** Google already knows the name; people can still change it. */
  async function toProfile() {
    setErr('');
    const known = (await supabase.auth.getSession()).data.session?.user.user_metadata.full_name;
    if (!name && typeof known === 'string') setName(known);
    setStep('profile');
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().split(/\s+/).length < 2) return setErr('Enter your full name, first and last.');
    if (!dob) return setErr('Enter your date of birth.');
    if (dob > adultBy()) return setErr('You must be 18 or older to use Chalo Saath.');
    if (!city) return setErr('Choose your city.');
    if (!agree) return setErr('Please confirm you are 18 or older and will meet only in public places.');
    setBusy(true);
    const failed = await createAccount({ role, full_name: name, dob, city, gender });
    if (failed) { setBusy(false); return setErr(failed); }
    if (role === 'companion') setStep('companion-next'); // before loading, so a new companion sees what comes next
    await goLive(true);
    setBusy(false);
  }

  const compact = !['start', 'checking', 'offline'].includes(shown);
  const errorText = err && <p id={ERR} role="alert" className="enter text-sm text-error">{err}</p>;
  const described = err ? { 'aria-invalid': true, 'aria-describedby': ERR } : {};

  return (
    <div className="bg-paper md:fixed md:inset-0 md:z-(--z-modal) md:grid md:grid-cols-[45fr_55fr] md:overflow-y-auto">
      {/* Desktop and tablet: the illustration panel, the logo and tagline on its sky */}
      <div className="relative hidden bg-paper md:block">
        <Image src="/images/auth/auth-hero-desktop.webp" alt="Two friends sharing chai at a busy town stall" fill preload sizes="45vw" className="object-cover object-[center_bottom]" />
        <div className="absolute inset-y-0 right-0 w-24 bg-linear-to-l from-paper/10 to-transparent" aria-hidden="true" />
        <div className="relative p-8">
          <Logo size={36} />
          <p className="mt-6 max-w-xs font-display text-[2rem] leading-tight font-semibold text-ink">Good company for every outing</p>
        </div>
      </div>

      {/* Phones: the header illustration; the card overlaps its plain sand foot */}
      <div className={`relative overflow-hidden bg-paper md:hidden ${compact ? 'h-30' : 'h-[min(30svh,260px)]'}`}>
        <Image src="/images/auth/auth-header-mobile.webp" alt="" fill preload sizes="(min-width: 480px) 480px, 100vw" className="object-cover object-top" />
      </div>

      <main className="relative -mt-6 rounded-t-3xl bg-paper px-5 pt-6 md:mt-0 md:flex md:min-h-dvh md:items-center md:justify-center md:rounded-none md:px-10 md:py-10">
        <div key={shown} className="enter w-full md:max-w-[420px] md:rounded-xl md:bg-surface md:p-8 md:shadow-[0_16px_48px_-20px_color-mix(in_oklab,var(--color-ink)_30%,transparent)]">
          {shown === 'checking' && (
            <div role="status" className="flex min-h-72 flex-col items-center justify-center gap-4 text-teal">
              <span className="size-8 animate-spin rounded-full border-[3px] border-current border-r-transparent" aria-hidden="true" />
              <p className="font-semibold text-ink">{finishing || done ? 'Signing you in…' : 'One moment…'}</p>
            </div>
          )}

          {shown === 'offline' && (
            <div className="flex flex-col gap-4 pb-6">
              <h1 className="text-section">We couldn’t load your account</h1>
              <p className="text-ink-2">You are signed in. Check your internet connection, then try again.</p>
              <button type="button" className="btn-primary min-h-12 w-full" onClick={finish}>Try again</button>
            </div>
          )}

          {shown === 'start' && (
            <form onSubmit={send} noValidate className="flex flex-col gap-4">
              <span className="self-start md:hidden"><Logo size={28} /></span>
              <div>
                <h1 className="text-display">{forPartner ? 'Join as a companion' : 'Welcome to Chalo Saath'}</h1>
                <p className="mt-2 text-ink-2">{useEmail ? 'Enter your email to sign in or create an account.' : 'Enter your mobile number to sign in or create an account.'}</p>
              </div>
              {useEmail ? (
                <label className="block"><span className="label">Email</span>
                  <input className="field min-h-12" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="name@example.com" value={email} onChange={e => { setEmail(e.target.value.trim()); setErr(''); }} {...described} />
                </label>
              ) : (
                <label className="block"><span className="label">Mobile number</span>
                  <span className="flex">
                    <span className="grid min-h-12 place-items-center rounded-l-xl border border-r-0 border-edge bg-paper-2 px-3 font-semibold text-ink-2">+91</span>
                    {/* Autofill often includes the country code: keep the last 10 digits */}
                    <input className="field min-h-12 rounded-l-none tabular-nums" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={e => { setPhone(e.target.value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '').slice(0, 10)); setErr(''); }} {...described} />
                  </span>
                </label>
              )}
              {!useEmail && <p className="flex items-start gap-2 text-sm text-muted"><Icon name="lock" className="mt-0.5 size-4 shrink-0 text-teal" />Your number stays private. Nobody you meet sees it.</p>}
              {errorText}
              <button className="btn-primary min-h-12 w-full" disabled={busy}>{busy && <Spinner />}{busy ? 'Sending…' : 'Continue'}</button>
              {providers.google && <GoogleButton onCredential={googleCredential} onRedirect={google} />}
              {providers.phone && <button type="button" className="link min-h-11 self-center text-sm" onClick={() => { setUseEmail(u => !u); setErr(''); }}>{useEmail ? 'Use my mobile number instead' : 'Use email instead'}</button>}
              <p className="pb-6 text-center text-xs text-muted">By continuing you agree to our <Link className="link" href="/legal#terms">Terms</Link> and <Link className="link" href="/legal#privacy">Privacy Policy</Link>.</p>
            </form>
          )}

          {shown === 'code' && (
            <div className="flex flex-col gap-4 pb-6">
              <div>
                <h1 className="text-section">{useEmail ? 'Check your email' : 'Enter the 6-digit code'}</h1>
                <p className="mt-2 text-ink-2">{useEmail ? 'We sent a sign-in message to ' : 'We sent it by SMS to '}<strong className={`text-ink ${useEmail ? 'break-all' : 'whitespace-nowrap'}`}>{useEmail ? email : `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`}</strong>. <button type="button" className="link" onClick={() => { setErr(''); setStep('start'); }}>Change</button></p>
                {useEmail && <p className="mt-2 text-ink-2">Tap the link inside. If the email shows a 6-digit code, you can type it here instead.</p>}
              </div>
              <CodeBoxes value={code} onChange={v => { setCode(v); setErr(''); }} onComplete={verify} disabled={busy} invalid={!!err} autoFocus={!useEmail} />
              {errorText}
              {busy && <p role="status" className="flex items-center gap-2 text-sm text-muted"><Spinner />Checking…</p>}
              <p className="min-h-11 text-sm text-muted">{wait > 0 ? <span className="tabular-nums">Didn’t get it? Send again in {wait} s</span> : <button type="button" className="link min-h-11" disabled={busy} onClick={() => send()}>Send it again</button>}</p>
              {providers.phone && <button type="button" className="link self-start text-sm" onClick={() => { setUseEmail(u => !u); setErr(''); setStep('start'); }}>{useEmail ? 'Use my mobile number instead' : 'Use email instead'}</button>}
            </div>
          )}

          {shown === 'role' && (
            <div className="flex flex-col gap-4 pb-6">
              <div>
                <h1 className="text-section">What brings you here?</h1>
                <p className="mt-2 text-ink-2">You can add the other one later, with the same login.</p>
              </div>
              <div role="radiogroup" aria-label="Account type" className="grid gap-3">
                {ROLES.map(([r, icon, title, line]) => (
                  <label key={r} className={`flex min-h-20 cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors duration-(--dur-short) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${role === r ? 'border-teal bg-teal-50' : 'border-rule bg-surface hover:border-edge'}`}>
                    <input type="radio" name="role" className="sr-only" checked={role === r} onChange={() => setRole(r)} />
                    <Icon name={icon} className="mt-0.5 size-6 shrink-0 text-teal" />
                    <span className="flex-1"><span className="block font-semibold text-ink">{title}</span><span className="text-sm text-muted">{line}</span></span>
                    {role === r && <Icon name="check" className="pop size-5 shrink-0 text-teal" />}
                  </label>
                ))}
              </div>
              <button type="button" className="btn-primary min-h-12 w-full" onClick={toProfile}>Continue</button>
              <button type="button" className="link min-h-11 self-center text-sm" onClick={async () => { await supabase.auth.signOut({ scope: 'local' }); setStep('start'); }}>Use a different login</button>
            </div>
          )}

          {shown === 'profile' && (
            <form onSubmit={create} noValidate className="flex flex-col gap-4">
              <div>
                <button type="button" className="link mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm" onClick={() => { setErr(''); setStep('role'); }}><Icon name="arrow" className="size-4 rotate-180" />Back</button>
                <h1 className="text-section">About you</h1>
                <p className="mt-2 text-ink-2">Others see only your first name{role === 'companion' ? ' and age range' : ''}.</p>
              </div>
              <label className="block"><span className="label">Full name</span><input className="field min-h-12" autoComplete="name" maxLength={80} value={name} onChange={e => { setName(e.target.value); setErr(''); }} /></label>
              <label className="block"><span className="label">Date of birth</span><input className="field min-h-12" type="date" min="1920-01-01" max={adultBy()} autoComplete="bday" value={dob} onChange={e => { setDob(e.target.value); setErr(''); }} /></label>
              <div>
                <label className="label" htmlFor="city">City</label>
                <div className="flex gap-2">
                  <select id="city" className="field min-h-12 flex-1" value={city} onChange={e => { setCity(e.target.value as CityKey); setErr(''); }} aria-describedby="city-note"><option value="" disabled>Choose your city</option>{(Object.keys(CITIES) as CityKey[]).map(k => <option key={k} value={k}>{CITIES[k].name}</option>)}</select>
                  <button type="button" className="btn-ghost min-h-12 shrink-0" disabled={place.locating} onClick={place.locate}><Icon name="locate" className="size-5" />{place.locating ? 'Finding…' : 'Locate me'}</button>
                </div>
                <p id="city-note" role="status" className={`mt-1.5 text-sm ${place.msg ? 'text-error' : 'text-muted'}`}>{place.msg || (role === 'companion' ? 'Customers in this city will see you.' : 'You’ll see companions from this city.')}</p>
              </div>
              <label className="block"><span className="label">Gender (optional)</span>
                <select className="field min-h-12" value={gender} onChange={e => setGender(e.target.value)}><option value="">Prefer not to say</option><option>Woman</option><option>Man</option><option>Another</option></select>
              </label>
              <label className="flex min-h-11 cursor-pointer gap-3 text-sm text-ink-2">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={agree} onChange={e => { setAgree(e.target.checked); setErr(''); }} />
                <span>I confirm I am 18 or older and will meet only in public places.</span>
              </label>
              {errorText}
              <div className="sticky bottom-0 -mx-5 bg-paper px-5 pt-2 pb-6 md:static md:mx-0 md:bg-transparent md:p-0"><button className="btn-primary min-h-12 w-full" disabled={busy}>{busy && <Spinner />}{busy ? 'Creating…' : 'Create account'}</button></div>
            </form>
          )}

          {shown === 'companion-next' && (
            <div className="flex flex-col gap-4 pb-6">
              <span className="pop grid size-12 place-items-center rounded-full bg-success-50 text-success"><Icon name="check" className="size-6" /></span>
              <div role="status">
                <h1 className="text-section">Your account is ready</h1>
                <p className="mt-2 text-ink-2">Next, add your photos, activities, rates and hours. Our team reviews your profile before anyone can see it.</p>
              </div>
              <Link href="/partner/profile?tab=Details&open=bio" className="btn-primary min-h-12 w-full">Complete my profile</Link>
              <Link href="/partner" className="link min-h-11 self-center text-sm">Do it later</Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/** One real input behind six boxes, so SMS autofill, paste, backspace and screen readers all behave like a normal field. The sixth digit submits. */
function CodeBoxes({ value, onChange, onComplete, disabled, invalid, autoFocus }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void; disabled: boolean; invalid: boolean; autoFocus: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  return (
    <div className="group relative grid grid-cols-6 gap-2">
      <input ref={ref} value={value} disabled={disabled} inputMode="numeric" autoComplete="one-time-code" aria-label="6-digit code" aria-invalid={invalid} aria-describedby={invalid ? ERR : undefined}
        onChange={e => { const d = e.target.value.replace(/\D/g, '').slice(0, 6); if (d === value) return; onChange(d); if (d.length === 6) onComplete(d); }}
        className="absolute inset-0 z-(--z-base) cursor-text text-transparent caret-transparent opacity-0" />
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} aria-hidden="true" className={`grid h-14 place-items-center rounded-xl border bg-surface font-display text-xl font-bold text-ink tabular-nums transition-colors duration-(--dur-micro) ${invalid ? 'border-error' : i === Math.min(value.length, 5) ? 'border-edge group-focus-within:border-teal group-focus-within:ring-2 group-focus-within:ring-teal/30' : 'border-edge'}`}>
          {value[i] && <span className="pop">{value[i]}</span>}
        </span>
      ))}
    </div>
  );
}

function Spinner() {
  return <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />;
}
