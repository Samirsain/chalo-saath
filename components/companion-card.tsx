'use client';
import Link from 'next/link';
import { ACTIVITIES, type ActivityKey, type Companion } from '@/lib/data';
import { inr } from '@/lib/format';
import { useDemo } from '@/lib/store';
import { Icon } from './icons';
import { Avatar, Stars } from './ui';

/** One companion as a list row: who, the activity and its price, the rating. Lists divide rows with hairlines. Blurred for guests. */
// Links forward, so the face slides into place on the profile.
export function CompanionCard({ c, focus, cover }: { c: Companion; focus?: ActivityKey; cover?: string }) {
  const { signedIn } = useDemo();
  const acts = Object.entries(c.activities) as [ActivityKey, number][];
  const [lead, rate] = acts.find(([k]) => k === focus) ?? acts[0];
  return (
    <Link href={`/c/${c.id}`} transitionTypes={['nav-forward']} className="active:bg-paper-2 -mx-(--gutter) flex items-center gap-3 px-(--gutter) py-3.5 transition-colors duration-(--dur-micro) hover:bg-paper-2">
      <Avatar name={c.name} tint={c.tint} size="size-12" blurred={!signedIn} src={c.photo ?? cover} face={c.id} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 font-semibold text-ink">
          {c.name}
          <Icon name="check" className="size-4 text-success" /><span className="sr-only">, reviewed by our team</span>
        </p>
        <p className="truncate text-sm text-muted">{ACTIVITIES[lead].label}{c.ageRange && `, age ${c.ageRange}`}</p>
        <Stars value={c.rating || null} count={c.outings} />
      </div>
      <p className="shrink-0 text-right">
        <span className="block font-semibold text-ink tabular-nums">{inr(rate)}</span>
        <span className="text-xs text-muted">an hour</span>
      </p>
    </Link>
  );
}
