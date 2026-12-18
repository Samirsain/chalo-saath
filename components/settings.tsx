'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { companion, customer } from '@/lib/data';
import { addProfile } from '@/lib/live';
import { indianMobile } from '@/lib/rules';
import { update, useDemo } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { Icon } from './icons';
import { Row } from './row';

/** Account settings, the same for customers and companions: one line each, opening in place, one at a time. */
export function Settings({ side }: { side: 'customer' | 'companion' }) {
  const s = useDemo();
  const router = useRouter();
  const [open, setOpen] = useState('');
  const [busy, setBusy] = useState<'' | 'add' | 'leave' | 'delete'>('');
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 2500); return () => clearTimeout(t); }, [saved]);
  const mine = s.bookings.filter(b => (side === 'customer' ? b.customerId === s.me.customer : b.companionId === s.me.companion));
  const blocked = mine.filter(b => s.blocked.includes(b.id));
  const row = (key: string) => ({ open: open === key, onToggle: () => { setErr(''); setOpen(o => (o === key ? '' : key)); } });

  function download() {
    const data = { profile: side === 'companion' ? s.profile : { name: customer(s.me.customer).name, bio: s.bio }, emergencyContact: s.emergency, bookings: mine, messages: s.messages.filter(m => mine.some(b => b.id === m.bookingId)) };
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: 'chalo-saath-my-data.json' });
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function bookToo() {
    setBusy('add'); setErr('');
    const failed = await addProfile('customer');
    setBusy('');
    if (failed) setErr(failed); else router.push('/explore');
  }
  async function leave() {
    setBusy('leave');
    await supabase.auth.signOut({ scope: 'local' });
    location.replace('/'); // a full load: nothing of this account stays in memory, and the landing page wins over the sign-in redirect
  }
  async function remove() {
    setBusy('delete'); setErr('');
    const { error } = await supabase.rpc('delete_my_account');
    if (error) { setBusy(''); return setErr('We couldn’t delete your account. Check your connection and try again.'); }
    await leave();
  }

  const LINE = 'flex min-h-13 w-full items-center gap-3 px-(--gutter) text-left font-semibold text-ink transition-colors duration-(--dur-micro) hover:bg-paper-2 active:bg-paper-2 focus-visible:-outline-offset-2 disabled:opacity-55';
  return (
    <div className="pb-6">
      <div className="divide-y divide-rule">
        {side === 'customer' || s.me.customer ? (
          <Link href={side === 'customer' ? '/partner' : '/explore'} transitionTypes={['nav-forward']} className={LINE}>
            <Icon name="user" className="size-5 shrink-0 text-teal" /><span className="flex-1">{side === 'companion' ? 'Switch to booking outings' : s.me.companion ? 'Switch to your companion profile' : 'Become a companion'}</span><Icon name="chevron" className="size-4 text-muted" />
          </Link>
        ) : (
          <button type="button" className={LINE} disabled={busy === 'add'} onClick={bookToo}>
            <Icon name="search" className="size-5 shrink-0 text-teal" /><span className="flex-1">{busy === 'add' ? 'Setting up…' : 'Book outings with this login too'}</span><Icon name="chevron" className="size-4 text-muted" />
          </button>
        )}

        <Row icon="phone" label="Emergency contact" value={s.emergency?.name ?? 'Add'} tone={s.emergency ? 'plain' : 'todo'} saved={saved} {...row('contact')}><EmergencyContact onSaved={() => { setOpen(''); setSaved(true); }} /></Row>

        <Row icon="block" label="Blocked people" value={blocked.length ? String(blocked.length) : 'None'} {...row('blocked')}>
          {blocked.length === 0 ? <p>Block someone from your chat with them. You won’t be able to message or book each other.</p> : (
            <ul>
              {blocked.map(b => (
                <li key={b.id} className="flex min-h-11 items-center justify-between">
                  <span className="text-ink">{side === 'customer' ? companion(b.companionId)?.name : customer(b.customerId).name}</span>
                  <button type="button" className="link min-h-11" onClick={() => update(st => ({ blocked: st.blocked.filter(x => x !== b.id) }))}>Unblock</button>
                </li>
              ))}
            </ul>
          )}
        </Row>

        <Row icon="id" label="ID verification" value="Soon" {...row('id')}><p>ID and live selfie checks are being added. We’ll ask you here once they are ready.</p></Row>

        <Row icon="lock" label="Privacy and data" {...row('privacy')}>
          <p>Chats are kept for 180 days for safety reviews, then deleted. <Link className="link" href="/legal#privacy">Privacy summary</Link></p>
          <button type="button" className="btn-ghost mt-3 w-full" onClick={download}>Download my data</button>
        </Row>
      </div>

      <div className="mt-6 divide-y divide-rule border-y border-rule">
        {([['shield', 'Safety rules', '/safety'], ['calendar', 'How it works', side === 'companion' ? '/how-it-works?for=companions' : '/how-it-works']] as const).map(([icon, label, href]) => (
          <Link key={href} href={href} transitionTypes={['nav-forward']} className={LINE}><Icon name={icon} className="size-5 shrink-0 text-teal" /><span className="flex-1">{label}</span><Icon name="chevron" className="size-4 text-muted" /></Link>
        ))}
      </div>

      <div className="mt-6 divide-y divide-rule border-y border-rule">
        <button type="button" className={LINE} disabled={busy === 'leave'} onClick={leave}><Icon name="exit" className="size-5 shrink-0 text-muted" />{busy === 'leave' ? 'Signing out…' : 'Sign out'}</button>
        <Row icon="trash" label="Delete account" tone="danger" {...row('delete')}>
          <p>This deletes your login{s.me.customer && s.me.companion ? ' and both profiles' : ''} and cancels open bookings. Safety records are kept for 180 days, then deleted. It can’t be undone.</p>
          <button type="button" className="btn-sos mt-3 w-full" disabled={busy === 'delete'} onClick={remove}>{busy === 'delete' ? 'Deleting…' : 'Delete my account for good'}</button>
        </Row>
      </div>
      {err && <p role="alert" className="enter px-(--gutter) pt-3 text-sm text-error">{err}</p>}
    </div>
  );
}

function EmergencyContact({ onSaved }: { onSaved: () => void }) {
  const { emergency } = useDemo();
  const [name, setName] = useState(emergency?.name ?? '');
  const [phone, setPhone] = useState(emergency?.phone ?? '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-3" noValidate onSubmit={async e => {
      e.preventDefault();
      const mobile = indianMobile(phone);
      if (!name.trim()) return setErr('Enter their name.');
      if (!mobile) return setErr('Enter a 10-digit Indian mobile number.');
      setBusy(true);
      const ok = await update(() => ({ emergency: { name: name.trim(), phone: mobile } }));
      setBusy(false);
      if (ok) onSaved(); else setErr('Not saved. Check your connection and try again.');
    }}>
      <p>Someone you trust. During an outing, SOS lets you text them where you are in one tap.</p>
      <label className="block"><span className="label">Name</span><input className="field" value={name} maxLength={60} autoComplete="off" onChange={e => { setName(e.target.value); setErr(''); }} /></label>
      <label className="block"><span className="label">Mobile number</span><input className="field" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={e => { setPhone(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby={err ? 'ec-err' : undefined} /></label>
      {err && <p id="ec-err" role="alert" className="enter text-error">{err}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save contact'}</button>
    </form>
  );
}
