'use client';
import Image from 'next/image';
import { Icon } from '@/components/icons';
import { Rail } from '@/components/rail';
import { SKY, ThingStand, type ThingKey } from '@/components/scene';
import { ACTIVITIES, ACTIVITY_KEYS, CITIES, type ActivityKey, type CityKey } from '@/lib/data';

type Pick = ActivityKey | '';

const SAY: Record<ThingKey, string> = {
  everyone: 'Good company, right here',
  cafe: 'Chai and a good chat',
  walk: 'See the city together',
  event: 'Never go to a party alone',
  shopping: 'Shop with a local',
  sports: 'Find someone to play with',
  practice: 'Practise talking, calmly',
};
const PICKS = (['', ...ACTIVITY_KEYS] as const).map(key => ({ id: key || ('everyone' as const), key, name: key ? ACTIVITIES[key].short : 'Everyone' }));

/**
 * The top of Explore: the city stands still while one object after another takes the middle.
 * Swipe, tap or use the arrow keys (see Rail). The list slides up over it.
 */
export function Stage({ city, value, onPick, onCity, filter }: { city: CityKey; value: Pick; onPick: (k: Pick) => void; onCity: () => void; filter: React.ReactNode }) {
  const now = value || 'everyone';
  return (
    <section aria-label="What do you want to do?" data-stage className="stage px-(--gutter) pt-15" style={{ backgroundColor: SKY[now] }}
      onFocus={e => { if (scrollY && e.target.matches(':focus-visible')) scrollTo({ top: 0 }); /* keyboard focus must not sit under the list */ }}>
      <Image src={`/images/explore/bg-${city}.webp`} alt="" width={1536} height={1024} sizes="720px" preload className="stage-city" />
      <div className="relative flex items-start justify-between gap-3">
        <button type="button" onClick={onCity} aria-label={`${CITIES[city].name}. Change city`} className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-full px-1 font-semibold text-ink">
          <Icon name="pin" className="size-5 text-teal" />{CITIES[city].name}<Icon name="chevron" className="size-4 rotate-90" />
        </button>
        {filter}
      </div>
      <h1 key={now} className="enter relative text-display-s">{SAY[now]}</h1>
      <div className="absolute inset-x-0 bottom-9 px-(--gutter)">
        <Rail label="Activity" className="stage-rail" items={PICKS} value={now} onPick={p => onPick(p.key)}>
          {(p, on) => <ThingStand k={p.id} name={p.name} on={on} preload={on} />}
        </Rail>
      </div>
    </section>
  );
}
