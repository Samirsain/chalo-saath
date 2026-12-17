'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { update, useDemo } from '@/lib/store';
import { ensureAccount, supabase, type Role, type SignUpDetails } from '@/lib/supabase';
import { ACTIVITIES, ACTIVITY_KEYS, CITIES, type ActivityKey, type CityKey } from '@/lib/data';

const LANGS = ['Hindi', 'English', 'Rajasthani', 'Marwari', 'Punjabi', 'Urdu'];

type Step = 'email' | 'otp' | 'id' | 'selfie' | 'checking' | 'verified' | 'contact';

export function SignIn({ next }: { next: string }) {
  const router = useRouter();
  const { verified } = useDemo();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const [mode, setMode] = useState<'join' | 'signin'>('join');
  const [role, setRole] = useState<Role>('customer');
  const [name, setName] = useState('');
  const [city, setCity] = useState<CityKey>('jaipur');
  const [gender, setGender] = useState('');
  const [langs, setLangs] = useState<string[]>([]);
  const [acts, setActs] = useState<string[]>([]);
  const [agree, setAgree] = useState(false);
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const [contact, setContact] = useState({ name: '', phone: '' });
  const [consent, setConsent] = useState({ chat: false, location: false, conduct: false });

  useEffect(() => {
    if (step !== 'checking') return;
    const t = setTimeout(() => setStep('verified'), 2500);
    return () => clearTimeout(t);
  }, [step]);

  const finish = () => router.push(next);

  async function signedIn() {
    const kind = await ensureAccount();
    update(() => ({ signedIn: true }));
    if (kind === 'companion') return router.push('/partner');
    if (verified) finish(); else { setErr(''); setStep('id'); }
  }

  // The email also carries a sign-in link; when it is clicked, Supabase opens this page with a session.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user.email && (step === 'email' || step === 'otp')) void signedIn();
    });
    return () => data.subscription.unsubscribe();
  });

  async function sendCode(e?: React.FormEvent): Promise<boolean> {
    e?.preventDefault();
    if (mode === 'join' && name.trim().split(/\s+/).length < 2) { setErr('Enter your full name, first and last.'); return false; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setErr('Enter your email address.'); return false; }
    if (mode === 'join' && role === 'companion' && (!gender || langs.length === 0 || acts.length === 0)) { setErr('Choose your gender, at least one language and one activity.'); return false; }
    if (mode === 'join' && !agree) { setErr('Please confirm you’re 18 or older and accept the Terms.'); return false; }
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/signin?next=${encodeURIComponent(next)}`, shouldCreateUser: mode === 'join', data: mode === 'join' ? ({ role, full_name: name.trim(), city, gender: gender || undefined, languages: langs, activities: acts } satisfies SignUpDetails) : undefined } });
    setBusy(false);
    if (error) { setErr(error.status === 429 ? 'Too many emails asked for. Wait a minute and try again.' : (mode === 'signin' ? 'We couldn’t find an account for this email. Create one instead.' : 'We couldn’t send the email. Check the address and try again.')); return false; }
    setStep('otp');
    return true;
  }

  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: otp, type: 'email' });
    setBusy(false);
    if (error) return setErr('That code isn’t right or has expired. Ask for a new one.');
    await signedIn();
  }

  const entry = step === 'email' || step === 'otp';
  return (
    <div className={entry ? 'relative isolate flex min-h-[calc(100dvh-3.5rem)] flex-col justify-end overflow-hidden px-(--gutter) pt-40 pb-6' : 'wrap max-w-lg py-10'}>
      {entry && <Image src="/images/hero/chalo-saath-hero-mobile.png" alt="" fill sizes="480px" className="-z-10 object-cover object-top" preload />}
      <div className={entry ? 'glass rounded-[1.75rem] p-5' : 'card p-6'}>
        {step === 'email' && (
          <form className="space-y-3" onSubmit={sendCode}>
            <h1 className="text-display">{mode === 'join' ? 'Join Chalo Saath' : 'Welcome back'}</h1>
            <p className="text-ink-2">{mode === 'join' ? 'Good company for the places you want to go.' : 'Sign in with your email. No password needed.'}</p>
            {mode === 'join' && (
              <fieldset>
                <legend className="label">I want to</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([['customer', 'Find a companion'], ['companion', 'Become a companion']] as const).map(([r, label]) => (
                    <button key={r} type="button" aria-pressed={role === r} onClick={() => { setRole(r); setErr(''); }}
                      className={`min-h-12 rounded-2xl px-3 text-sm font-semibold transition-colors duration-(--dur-micro) ${role === r ? 'btn-primary' : 'glass text-ink hover:bg-surface'}`}>{label}</button>
                  ))}
                </div>
              </fieldset>
            )}
            {mode === 'join' && <label className="block"><span className="label">Full name</span><input className="field" autoComplete="name" value={name} onChange={e => { setName(e.target.value); setErr(''); }} /></label>}
            <label className="block"><span className="label">Email</span><input className="field" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => { setEmail(e.target.value.trim()); setErr(''); }} /></label>
            {mode === 'join' && (
              <div className={role === 'companion' ? 'grid grid-cols-2 gap-2' : ''}>
                <label className="block"><span className="label">City</span>
                  <select className="field" value={city} onChange={e => setCity(e.target.value as CityKey)}>{(Object.keys(CITIES) as CityKey[]).map(k => <option key={k} value={k}>{CITIES[k].name}</option>)}</select>
                </label>
                {role === 'companion' && (
                  <label className="block"><span className="label">Gender</span>
                    <select className="field" value={gender} onChange={e => setGender(e.target.value)}><option value="">Choose</option><option>Woman</option><option>Man</option><option>Another</option></select>
                  </label>
                )}
              </div>
            )}
            {mode === 'join' && role === 'companion' && (
              <>
                <Chips label="Languages you speak" options={LANGS} picked={langs} onToggle={v => setLangs(x => x.includes(v) ? x.filter(y => y !== v) : [...x, v])} />
                <Chips label="Activities you’d offer" options={ACTIVITY_KEYS} labelOf={k => ACTIVITIES[k as ActivityKey].short} picked={acts} onToggle={v => setActs(x => x.includes(v) ? x.filter(y => y !== v) : [...x, v])} />
              </>
            )}
            {mode === 'join' && (
              <label className="flex gap-2.5 text-sm text-ink-2">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-teal" checked={agree} onChange={e => { setAgree(e.target.checked); setErr(''); }} />
                <span>I’m 18 or older, and I accept the <Link className="link" href="/legal#terms">Terms</Link> and the <Link className="link" href="/safety#conduct">Code of Conduct</Link>. Outings are public and platonic.</span>
              </label>
            )}
            {err && <p role="alert" className="text-sm text-error">{err}</p>}
            <button className="btn-primary min-h-12 w-full" disabled={busy}>{busy ? 'Sending…' : mode === 'join' ? 'Create account' : 'Email me a sign-in link'}</button>
            <p className="text-center text-sm text-ink-2">{mode === 'join' ? 'Already have an account? ' : 'New to Chalo Saath? '}
              <button type="button" className="link font-semibold" onClick={() => { setMode(m => (m === 'join' ? 'signin' : 'join')); setErr(''); }}>{mode === 'join' ? 'Sign in' : 'Create an account'}</button>
            </p>
          </form>
        )}

        {step === 'otp' && (
          <div className="flex flex-col">
            <Icon name="mail" className="size-10 text-teal" />
            <h1 className="mt-6 text-display">Check your email</h1>
            <p className="lead mt-2 text-ink-2">We sent a link to <strong className="break-all text-ink">{email}</strong>. Open it on this phone to sign in. New here? Your email says “Confirm your account”.</p>
            <button type="button" className="btn-ghost mt-8 min-h-12 w-full" disabled={busy} onClick={async () => { if (await sendCode()) setResent(true); }}>{busy ? 'Sending…' : 'Resend link'}</button>
            {resent && <p role="status" className="mt-2 text-sm text-success">Sent again. Check your inbox and spam.</p>}
            <button type="button" className="link mt-4 self-start text-sm" onClick={() => { setOtp(''); setErr(''); setResent(false); setStep('email'); }}>Use a different email</button>
            {err && <p role="alert" className="mt-3 text-sm text-error">{err}</p>}
            <details className="mt-6">
              <summary className="cursor-pointer text-sm font-semibold text-teal-700">Have a code instead?</summary>
              <form className="mt-3 flex gap-2" onSubmit={checkCode}>
                <input className="field min-h-12 text-center font-display text-xl tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e => { setOtp(e.target.value.replace(/\D/g, '')); setErr(''); }} aria-label="6-digit code" />
                <button className="btn-primary min-h-12 shrink-0" disabled={otp.length !== 6 || busy}>Sign in</button>
              </form>
            </details>
          </div>
        )}

        {step === 'id' && (
          <div className="space-y-4">
            <Progress n={1} />
            <Head title="Verify you’re 18 or older" text="Needed once, before your first booking. We use DigiLocker, so we never see or store your full Aadhaar number, only the result, your name, date of birth and a masked ID." />
            <button className="btn-primary w-full" onClick={() => setStep('selfie')}><Icon name="id" className="size-5" />Continue with DigiLocker</button>
            <button className="btn-ghost w-full" onClick={() => setStep('selfie')}>Use PAN instead</button>
          </div>
        )}

        {step === 'selfie' && (
          <div className="space-y-4">
            <Progress n={2} />
            <Head title="Take a live selfie" text="We match it to your ID photo. Good light, face the camera, no sunglasses or caps." />
            <div className="grid aspect-square place-items-center rounded-2xl bg-ink text-accent-ink/80">
              <span className="grid size-40 place-items-center rounded-full border-2 border-dashed border-accent-ink/50 text-sm">Camera preview</span>
            </div>
            <button className="btn-primary w-full" onClick={() => setStep('checking')}>Take selfie</button>
          </div>
        )}

        {(step === 'checking' || step === 'verified') && (
          <div className="space-y-4 text-center" aria-live="polite">
            <Progress n={3} />
            <Image src={step === 'checking' ? '/images/verify/verification-pending.webp' : '/images/verify/verification-verified.webp'} alt={step === 'checking' ? 'Your ID and selfie being matched, with an hourglass between them' : 'Your ID and selfie matched, with a green check between them'} width={600} height={600} className="mx-auto w-full max-w-xs" preload />
            {step === 'checking' ? (
              <Head title="Checking your ID and selfie" text="This usually takes under a minute. Some checks go to a person and can take up to 48 hours; we’ll text you." />
            ) : (
              <>
                <Head title="You’re verified" text="ID checked, age 18+ confirmed, selfie matched. We’ll ask for a fresh selfie every 90 days and on a new phone." />
                <button className="btn-primary w-full" onClick={() => { update(() => ({ verified: true })); setStep('contact'); }}>Continue</button>
              </>
            )}
          </div>
        )}

        {step === 'contact' && (
          <form className="space-y-4" onSubmit={e => {
            e.preventDefault();
            if (!contact.name.trim() || !/^[6-9]\d{9}$/.test(contact.phone)) return setErr('Add a name and a 10-digit mobile number.');
            if (!consent.chat || !consent.conduct) return setErr('Please accept the two required items to book.');
            update(() => ({ emergency: { name: contact.name.trim(), phone: `+91 ${contact.phone.slice(0, 2)}xxxxxx${contact.phone.slice(-2)}` } }));
            finish();
          }}>
            <Progress n={4} />
            <Head title="One emergency contact" text="Only used if you press SOS or miss the half-way check during an outing." />
            <label className="block"><span className="label">Their name</span><input className="field" value={contact.name} onChange={e => setContact(c => ({ ...c, name: e.target.value }))} placeholder="Ritu (sister)" /></label>
            <label className="block"><span className="label">Their mobile</span><input className="field" inputMode="numeric" maxLength={10} value={contact.phone} onChange={e => setContact(c => ({ ...c, phone: e.target.value.replace(/\D/g, '') }))} /></label>
            <fieldset className="space-y-2 border-t border-rule pt-4">
              <legend className="label">Your choices (asked separately, change them any time)</legend>
              <Check checked={consent.chat} onChange={v => setConsent(c => ({ ...c, chat: v }))}><strong>Required:</strong> keep my chats and call details (not audio) for 180 days for safety reviews.</Check>
              <Check checked={consent.location} onChange={v => setConsent(c => ({ ...c, location: v }))}>Optional: offer live location sharing during my outings.</Check>
              <Check checked={consent.conduct} onChange={v => setConsent(c => ({ ...c, conduct: v }))}><strong>Required:</strong> I accept the Code of Conduct. Outings are public and platonic; requests for anything else end my account.</Check>
            </fieldset>
            {err && <p role="alert" className="text-sm text-error">{err}</p>}
            <button className="btn-primary w-full">Finish</button>
          </form>
        )}
      </div>
    </div>
  );
}

function Head({ title, text }: { title: string; text: string }) {
  return <div><h1 className="text-2xl">{title}</h1><p className="mt-1 text-muted">{text}</p></div>;
}

function Progress({ n }: { n: number }) {
  return (
    <ol className="flex gap-1.5" aria-label={`Verification step ${n} of 4`}>
      {[1, 2, 3, 4].map(i => <li key={i} className={`h-1.5 flex-1 rounded-full ${i <= n ? 'bg-teal' : 'bg-rule'}`} />)}
    </ol>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer gap-3 text-sm text-ink-2">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-teal" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function Chips({ label, options, picked, onToggle, labelOf = v => v }: { label: string; options: readonly string[]; picked: string[]; onToggle: (v: string) => void; labelOf?: (v: string) => string }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map(o => (
          <button key={o} type="button" aria-pressed={picked.includes(o)} onClick={() => onToggle(o)}
            className={`min-h-9 rounded-full px-3 text-sm font-semibold transition-colors duration-(--dur-micro) ${picked.includes(o) ? 'bg-teal text-accent-ink' : 'glass text-ink hover:bg-surface'}`}>{labelOf(o)}</button>
        ))}
      </div>
    </fieldset>
  );
}
