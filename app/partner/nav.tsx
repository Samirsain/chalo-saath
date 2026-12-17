'use client';
import { Avatar } from '@/components/ui';
import { ME_COMPANION, companion } from '@/lib/data';
import { update, useDemo } from '@/lib/store';

/** Companion header: who is signed in and whether they take bookings. The four sections live in the bottom tab bar. */
export function PartnerNav() {
  const { profile } = useDemo();
  const me = companion(ME_COMPANION)!;
  return (
    <div className="border-b border-rule bg-surface">
      <div className="flex items-center gap-3 px-(--gutter) py-4">
        <Avatar name={me.name} tint={me.tint} size="size-11" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">Companion view (prototype)</p>
          <p className="font-display text-lg font-semibold text-ink">{me.name}’s dashboard</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" className="peer sr-only" checked={profile.online} onChange={e => update(s => ({ profile: { ...s.profile, online: e.target.checked } }))} />
          <span className="relative h-6 w-11 shrink-0 rounded-full bg-edge transition-colors duration-(--dur-micro) peer-checked:bg-success peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-surface after:transition-transform after:duration-(--dur-micro) peer-checked:after:translate-x-5" aria-hidden="true" />
          {profile.online ? 'Taking bookings' : 'Paused'}
        </label>
      </div>
    </div>
  );
}
