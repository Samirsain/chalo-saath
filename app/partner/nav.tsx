'use client';
import { usePathname } from 'next/navigation';
import { Avatar, Badge } from '@/components/ui';
import { companion } from '@/lib/data';
import { update, useDemo } from '@/lib/store';

/** Companion header: who is signed in and whether they take bookings. The profile screen has its own header. */
export function PartnerNav() {
  const { profile, companionLive, live, me: ids } = useDemo();
  const path = usePathname();
  const me = companion(ids.companion);
  if (!me || path === '/partner/profile') return null;
  const approved = companionLive || !live; // the local design review has no approval step
  return (
    <div className="flex items-center gap-3 border-b border-rule bg-surface px-(--gutter) py-3">
      <Avatar name={me.name} tint={me.tint} src={me.photo} size="size-10" />
      <p className="min-w-0 flex-1 truncate font-display text-lg font-semibold text-ink">{me.name}</p>
      {approved ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" role="switch" className="peer sr-only" checked={profile.online} onChange={e => update(s => ({ profile: { ...s.profile, online: e.target.checked } }))} />
          {profile.online ? 'Taking bookings' : 'Paused'}
          <span className="relative h-6 w-11 shrink-0 rounded-full bg-edge transition-colors duration-(--dur-short) peer-checked:bg-success peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-surface after:transition-transform after:duration-(--dur-short) after:ease-out peer-checked:after:translate-x-5" aria-hidden="true" />
        </label>
      ) : <Badge tone="marigold" icon="clock">Not live yet</Badge>}
    </div>
  );
}
