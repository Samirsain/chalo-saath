import Link from 'next/link';
import { ACTIVITIES, type ActivityKey, type Companion } from '@/lib/data';
import { inr } from '@/lib/format';
import { Icon } from './icons';
import { Avatar, Stars } from './ui';

/** One companion as a white card: who, the activity and its price, the rating. With `focus` the list is already about one activity, so the languages show instead. */
// Links forward, so the face slides into place on the profile.
export function CompanionCard({ c, focus }: { c: Companion; focus?: ActivityKey }) {
  const acts = Object.entries(c.activities) as [ActivityKey, number][];
  const [lead, rate] = acts.find(([k]) => k === focus) ?? acts[0];
  return (
    <Link href={`/c/${c.id}`} transitionTypes={['nav-forward']} className="card flex items-center gap-3.5 p-4 transition-[scale] duration-(--dur-short) ease-out active:scale-[0.98]">
      <Avatar name={c.name} tint={c.tint} size="size-14" src={c.photo} face={c.id} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-lg leading-tight font-semibold text-ink">
          {c.name}
          <Icon name="check" className="size-4 text-success" /><span className="sr-only">, reviewed by our team</span>
        </p>
        <p className="truncate text-sm text-muted">{focus ? [c.ageRange && `Age ${c.ageRange}`, c.languages.slice(0, 2).join(', ')].filter(Boolean).join(', ') : `${ACTIVITIES[lead].short}${c.ageRange ? `, age ${c.ageRange}` : ''}`}</p>
        <Stars value={c.rating || null} count={c.outings} />
      </div>
      <p className="shrink-0 text-right">
        <span className="block text-lg leading-tight font-semibold text-ink tabular-nums">{inr(rate)}</span>
        <span className="text-xs text-muted">an hour</span>
      </p>
    </Link>
  );
}
