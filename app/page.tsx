import Image from 'next/image';
import Link from 'next/link';
import { CompanionCard } from '@/components/companion-card';
import { Icon, type IconName } from '@/components/icons';
import { ACTIVITIES, ACTIVITY_KEYS, CITIES, type CityKey } from '@/lib/data';
import { getCompanions } from '@/lib/directory';
import { inr } from '@/lib/format';
import { covers } from '@/lib/photos';

const PROMISES: [IconName, string, string][] = [
  ['id', 'Reviewed profiles', 'A person approves every companion before they go live.'],
  ['pin', 'Public places only', 'Approved cafes, parks, museums and event venues.'],
  ['sos', 'SOS on every outing', 'One tap alerts our team and your emergency contact.'],
  ['wallet', 'Pay at the meetup', 'Fixed price, by UPI QR or cash. Never in advance.'],
];

const STEPS = [
  { img: '/images/how/step-1-choose-activity.webp', title: 'Choose an activity', text: 'Chai and conversation, a heritage walk, a plus-one for a wedding, shopping help or a gym partner.', alt: 'A young man on his phone choosing between activity icons: chai, shoes, shopping, gym and a marigold garland' },
  { img: '/images/how/step-2-book-verified-companion.webp', title: 'Book a companion', text: 'Pick a time and an approved public venue. Nothing is paid now; your companion confirms within 6 hours.', alt: 'A phone showing a verified companion profile with a booking button' },
  { img: '/images/how/step-3-meet-in-public.webp', title: 'Meet in a public place', text: 'Check in with a 4-digit start code. The outing ends on time, and you both rate it.', alt: 'Two people greeting each other with namaste outside a busy cafe' },
];

const SAFETY: [IconName, string][] = [
  ['lock', 'Chat and calls stay in the app. Phone numbers are never shared.'],
  ['clock', 'Outings happen between 8am and 10pm, for a fixed time.'],
  ['check', 'A 4-digit start code at check-in, and a quiet “All good?” half-way.'],
  ['sos', 'An SOS button through every outing, with a one-tap call to 112.'],
];

const FAQ = [
  ['Is this a dating app?', 'No. Chalo Saath is for public, platonic outings only. Profiles never show relationship status, and any request for anything else ends the account.'],
  ['Where do outings happen?', 'Only at approved public venues in your city: cafes, parks in daylight, museums, malls, sports courts and event halls. Never homes, hotels or private places.'],
  ['How are companions checked?', 'Our team reviews and approves every companion profile and its photos before it goes live, and everyone agrees to the Code of Conduct. ID and live selfie checks are being added.'],
  ['What does it cost?', 'Companions set their own hourly rate within a fixed range, usually ₹300 to ₹700. You see the full price before you book and pay it in person at the meetup, by UPI QR or cash. No fees for now.'],
  ['What if I need to cancel?', 'Cancel in the app any time before the outing. Nothing is paid in advance, so there is nothing to refund. Please cancel early so your companion can plan.'],
  ['What if something feels wrong?', 'Press SOS during an outing, or report after it. Our safety team answers SOS within minutes during booking hours (8am to 10pm).'],
];

const MORE: [IconName, string, string][] = [
  ['calendar', 'How it works', '/how-it-works'],
  ['shield', 'Safety rules', '/safety'],
  ['user', 'Become a companion', '/companions/join'],
];

export const revalidate = 60;

export default async function Home() {
  const companions = await getCompanions();
  const four = companions.filter(c => c.city === 'jaipur').slice(0, 4);
  const cv = covers(four.map(c => c.id));

  return (
    <>
      {/* The head on the paper, then the owner's art cropped to the couple and the gate; the search overlaps its foot */}
      <section>
        <div className="px-(--gutter) pt-6 pb-2">
          <h1 className="text-display">Good company for the places you want to go</h1>
          <p className="lead mt-2 text-ink-2">Reviewed companions, public places, clear prices. Now in Jaipur.</p>
        </div>
        <div className="aspect-[5/4] overflow-hidden">
          <Image src="/images/hero/chalo-saath-hero-mobile.png" alt="Two friends walking through Jaipur’s pink city with a map, past a busy chai cafe" width={1122} height={1402} sizes="(min-width: 480px) 480px, 100vw" className="h-full w-full object-cover object-bottom" preload />
        </div>
        <div className="relative -mt-16 px-(--gutter)"><SearchForm /></div>
      </section>

      {/* The four promises */}
      <section className="px-(--gutter) pt-(--section-gap)" aria-label="Our safety promises">
        <ul className="grid grid-cols-2 gap-x-(--gap-columns) gap-y-4 border-y border-rule py-5">
          {PROMISES.map(([icon, title]) => (
            <li key={title} className="flex items-center gap-2.5 text-sm font-semibold text-ink">
              <Icon name={icon} className="size-5 shrink-0 text-teal" />{title}
            </li>
          ))}
        </ul>
      </section>

      {/* How it works: the real booking sequence */}
      <section className="px-(--gutter) pt-(--section-gap)">
        <h2>Three steps to a good outing</h2>
        <ol className="mt-5 space-y-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-4">
              <Image src={s.img} alt={s.alt} width={800} height={800} sizes="88px" className="aspect-square w-full rounded-lg bg-cream object-cover" />
              <div>
                <div className="flex items-baseline gap-2"><span className="font-display text-lg font-bold text-marigold-ink tabular-nums" aria-hidden="true">{i + 1}</span><h3>{s.title}</h3></div>
                <p className="mt-1 text-sm text-ink-2">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link href="/how-it-works" className="link mt-5 inline-block text-sm">Full details for customers and companions</Link>
      </section>

      {/* Activities as a menu */}
      <section className="px-(--gutter) pt-(--section-gap)">
        <h2>Book an activity, not a person</h2>
        <ul className="mt-4 divide-y divide-rule border-y border-rule">
          {ACTIVITY_KEYS.map(k => {
            const rates = companions.map(c => c.activities[k]).filter((r): r is number => r != null);
            return (
              <li key={k}>
                <Link href={`/explore?activity=${k}`} className="group grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 py-3">
                  {ACTIVITIES[k].art
                    ? <Image src={ACTIVITIES[k].art} alt={ACTIVITIES[k].artAlt ?? ''} width={1000} height={750} sizes="72px" className="aspect-[4/3] w-full rounded-md bg-cream object-cover" />
                    : <span className="grid aspect-[4/3] place-items-center rounded-md bg-marigold-50 text-marigold-ink"><Icon name={k} className="size-6" /></span>}
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink group-hover:text-teal-700">{ACTIVITIES[k].label}</span>
                    <span className="block truncate text-sm text-muted">{ACTIVITIES[k].blurb}</span>
                  </span>
                  {rates.length > 0 && <span className="text-right text-xs text-muted">From<span className="block text-sm font-semibold text-ink tabular-nums">{inr(Math.min(...rates))}/hr</span></span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Companions: four people as a plain list */}
      <section className="px-(--gutter) pt-(--section-gap)">
        <div className="flex items-baseline justify-between gap-4">
          <h2>Companions in Jaipur</h2>
          <Link href="/explore" className="link shrink-0 text-sm">Explore companions</Link>
        </div>
        <p className="mt-1 text-sm text-muted">Every profile is reviewed by a person before it goes live.</p>
        {four.length > 0 ? (
          <ul className="mt-3 divide-y divide-rule border-y border-rule" aria-label="Companions in Jaipur">
            {four.map(c => <li key={c.id}><CompanionCard c={c} cover={cv[c.id]} /></li>)}
          </ul>
        ) : (
          <p className="mt-3 border-y border-rule py-4 text-ink-2">The first companions are being reviewed now. <Link className="link" href="/companions/join">Become one of them</Link>.</p>
        )}
      </section>

      {/* Safety */}
      <section className="px-(--gutter) pt-(--section-gap)">
        <h2>We keep every outing public</h2>
        <p className="mt-1 text-sm text-ink-2">Every rule is built into the app, not left to chance. A suspicious booking is cancelled even if it costs us money.</p>
        <ul className="mt-4 divide-y divide-rule border-y border-rule">
          {SAFETY.map(([icon, text]) => (
            <li key={text} className="flex gap-3 py-3 text-sm text-ink-2">
              <Icon name={icon} className={`size-5 shrink-0 ${icon === 'sos' ? 'text-error' : 'text-teal'}`} />{text}
            </li>
          ))}
        </ul>
        <Link href="/safety" className="btn-ghost mt-4 w-full">Read the full safety rules</Link>
      </section>

      {/* Questions */}
      <section className="px-(--gutter) pt-(--section-gap)">
        <h2>Questions</h2>
        <div className="mt-3 divide-y divide-rule border-y border-rule">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 font-semibold text-ink">
                {q}
                <span className="text-xl leading-none text-teal transition-transform duration-(--dur-short) group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="pb-4 text-sm text-ink-2">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* More: the info screens */}
      <nav className="px-(--gutter) py-(--section-gap)" aria-label="More about Chalo Saath">
        <ul className="divide-y divide-rule border-y border-rule">
          {MORE.map(([icon, label, href]) => (
            <li key={href}>
              <Link href={href} className="flex min-h-14 items-center gap-3 font-semibold text-ink hover:text-teal-700">
                <Icon name={icon} className="size-5 shrink-0 text-teal" />
                <span className="flex-1">{label}</span>
                <Icon name="arrow" className="size-4 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function SearchForm() {
  return (
    <form action="/explore" className="card grid grid-cols-2 gap-3 p-4">
      <label className="block">
        <span className="label">City</span>
        <select name="city" className="field" defaultValue="jaipur">
          {(Object.keys(CITIES) as CityKey[]).map(k => (
            <option key={k} value={k}>{CITIES[k].name}{CITIES[k].status === 'pilot' ? ' (invite-only pilot)' : CITIES[k].status === 'waitlist' ? ' (coming soon)' : ''}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="label">Activity</span>
        <select name="activity" className="field" defaultValue="">
          <option value="">Any activity</option>
          {ACTIVITY_KEYS.map(k => <option key={k} value={k}>{ACTIVITIES[k].label}</option>)}
        </select>
      </label>
      <button className="btn-primary col-span-2 w-full">Find companions</button>
    </form>
  );
}
