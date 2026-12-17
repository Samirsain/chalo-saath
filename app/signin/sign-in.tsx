'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { update, useDemo } from '@/lib/store';
import { ensureCustomer, supabase } from '@/lib/supabase';

type Step = 'email' | 'otp' | 'id' | 'selfie' | 'checking' | 'verified' | 'contact';

export function SignIn({ next }: { next: string }) {
  const router = useRouter();
  const { verified } = useDemo();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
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

  async function signedIn(address: string) {
    await ensureCustomer(address);
    update(() => ({ signedIn: true }));
    if (verified) finish(); else { setErr(''); setStep('id'); }
  }

  // The email also carries a sign-in link; when it is clicked, Supabase opens this page with a session.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user.email && (step === 'email' || step === 'otp')) void signedIn(session.user.email);
    });
    return () => data.subscription.unsubscribe();
  });

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setErr('Enter your email address.');
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/signin?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    if (error) return setErr(error.status === 429 ? 'Too many codes asked for. Wait a minute and try again.' : 'We couldn’t send the code. Check the address and try again.');
    setStep('otp');
  }

  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: otp, type: 'email' });
    setBusy(false);
    if (error) return setErr('That code isn’t right or has expired. Ask for a new one.');
    await signedIn(email);
  }

  return (
    <div className="wrap max-w-lg py-10">
      <div className="card p-6">
        {step === 'email' && (
          <form className="space-y-4" onSubmit={sendCode}>
            <Head title="Sign in with your email" text="We’ll email you a sign-in link. Your email is never shown to anyone." />
            <label className="block"><span className="label">Email</span>
              <input className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value.trim()); setErr(''); }} />
            </label>
            {err && <p role="alert" className="text-sm text-error">{err}</p>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
          </form>
        )}

        {step === 'otp' && (
          <form className="space-y-4" onSubmit={checkCode}>
            <Head title="Check your email" text={`We sent a sign-in link to ${email}. Open it on this phone and tap the link. If the email shows a 6-digit code, you can enter it here instead.`} />
            <input className="field text-center font-display text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e => { setOtp(e.target.value.replace(/\D/g, '')); setErr(''); }} aria-label="One-time code" />
            {err && <p role="alert" className="text-sm text-error">{err}</p>}
            <button className="btn-primary w-full" disabled={otp.length !== 6 || busy}>{busy ? 'Checking…' : 'Sign in with the code'}</button>
            <button type="button" className="link w-full text-sm" onClick={() => { setOtp(''); setErr(''); setStep('email'); }}>Use a different email</button>
          </form>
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
