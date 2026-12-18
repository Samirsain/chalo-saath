'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { companion, customer } from '@/lib/data';
import { indianMobile } from '@/lib/rules';
import { addProfile } from '@/lib/live';
import { update, useDemo } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { Icon } from './icons';

/** Account settings, the same for customers and companions. */
export function Settings({ side }: { side: 'customer' | 'companion' }) {
  const s = useDemo();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  const mine = s.bookings.filter(b => (side === 'customer' ? b.customerId === s.me.customer : b.companionId === s.me.companion));
  const blocked = mine.filter(b => s.blocked.includes(b.id));

  function download() {
    const data = { profile: side === 'companion' ? s.profile : { name: customer(s.me.customer).name, bio: s.bio }, emergencyContact: s.emergency, bookings: mine, messages: s.messages.filter(m => mine.some(b => b.id === m.bookingId)) };
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: 'chalo-saath-my-data.json' });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const [adding, setAdding] = useState('');
  const other = side === 'customer' ? (s.me.companion ? ['Switch to your companion profile', '/partner'] : ['Become a companion', '/partner']) : s.me.customer ? ['Switch to booking outings', '/explore'] : null;

  return (
    <div className="divide-y divide-rule px-(--gutter)">
      {other && (
        <Link href={other[1]} className="flex min-h-14 items-center gap-3 font-semibold text-ink hover:text-teal-700">
          <Icon name="user" className="size-5 shrink-0 text-teal" /><span className="flex-1">{other[0]}</span><Icon name="arrow" className="size-4 text-muted" />
        </Link>
      )}
      {!other && (
        <div className="py-5">
          <button type="button" className="btn-ghost w-full" disabled={adding === 'busy'} onClick={async () => {
            setAdding('busy');
            const failed = await addProfile('customer');
            if (failed) return setAdding(failed);
            router.push('/explore');
          }}>{adding === 'busy' ? 'Setting up…' : 'Book outings with this login too'}</button>
          {adding && adding !== 'busy' && <p role="alert" className="mt-2 text-sm text-error">{adding}</p>}
        </div>
      )}
      <Section title="Emergency contact"><EmergencyContact /></Section>

      <Section title="Blocked">
        {blocked.length === 0 ? <p className="text-sm text-muted">You haven’t blocked anyone.</p> : (
          <ul className="space-y-2 text-sm">
            {blocked.map(b => (
              <li key={b.id} className="flex min-h-10 items-center justify-between">
                <span>{side === 'customer' ? companion(b.companionId)?.name : customer(b.customerId).name}</span>
                <button type="button" className="link" onClick={() => update(st => ({ blocked: st.blocked.filter(x => x !== b.id) }))}>Unblock</button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Verification"><p className="text-sm text-muted">ID and live selfie checks are being added. We’ll ask you here once they are ready.</p></Section>

      <Section title="Privacy and your data">
        <p className="text-sm text-muted">Chats are kept for 180 days for safety reviews, then deleted. <Link className="link" href="/legal#privacy">Read the privacy summary</Link></p>
        <button type="button" className="btn-ghost mt-4 w-full" onClick={download}>Download my data</button>
      </Section>

      <section className="space-y-3 py-5">
        <button type="button" className="btn-ghost w-full" disabled={leaving} onClick={async () => { setLeaving(true); await supabase.auth.signOut({ scope: 'local' }); router.push('/'); }}>{leaving ? 'Signing out…' : 'Sign out'}</button>
        {!confirmDelete ? (
          <button type="button" className="min-h-11 w-full text-sm font-semibold text-error underline underline-offset-4" onClick={() => setConfirmDelete(true)}>Delete my account</button>
        ) : (
          <div className="enter rounded-lg bg-error-50 p-4 text-sm">
            <p className="font-semibold text-error-700">Delete your account{s.me.customer && s.me.companion ? ' and both profiles' : ''}? Open bookings are cancelled. Safety records are kept for 180 days, then deleted.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn-sos" disabled={deleting} onClick={async () => {
                setDeleting(true); setDeleteErr('');
                const { error } = await supabase.rpc('delete_my_account');
                if (error) { setDeleting(false); return setDeleteErr('We couldn’t delete your account. Check your connection and try again.'); }
                await supabase.auth.signOut({ scope: 'local' }); router.push('/');
              }}>{deleting ? 'Deleting…' : 'Delete account'}</button>
              <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(false)}>Keep it</button>
            </div>
            {deleteErr && <p role="alert" className="mt-2 text-error-700">{deleteErr}</p>}
          </div>
        )}
      </section>
    </div>
  );
}

function EmergencyContact() {
  const { emergency } = useDemo();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  if (!editing) return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-sm text-ink-2">{emergency ? <><strong className="text-ink">{emergency.name}</strong><br />{emergency.phone}</> : 'Someone you trust. During an outing, SOS lets you text them your location in one tap.'}</p>
      <button type="button" className="btn-ghost shrink-0" onClick={() => { setName(emergency?.name ?? ''); setPhone(emergency?.phone ?? ''); setErr(''); setEditing(true); }}>{emergency ? 'Change' : 'Add'}</button>
    </div>
  );
  return (
    <form className="enter space-y-3" noValidate onSubmit={async e => {
      e.preventDefault();
      const mobile = indianMobile(phone);
      if (!name.trim()) return setErr('Enter their name.');
      if (!mobile) return setErr('Enter a 10-digit Indian mobile number.');
      setEditing(false);
      await update(() => ({ emergency: { name: name.trim(), phone: mobile } }));
    }}>
      <label className="block"><span className="label">Name</span><input className="field" value={name} maxLength={60} autoComplete="off" autoFocus onChange={e => { setName(e.target.value); setErr(''); }} /></label>
      <label className="block"><span className="label">Mobile number</span><input className="field" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={e => { setPhone(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby={err ? 'ec-err' : undefined} /></label>
      {err && <p id="ec-err" role="alert" className="text-sm text-error">{err}</p>}
      <div className="flex gap-2"><button className="btn-primary">Save</button><button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button></div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="py-5"><h2 className="mb-3 text-title">{title}</h2>{children}</section>;
}
