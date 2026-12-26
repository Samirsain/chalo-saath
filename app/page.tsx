import Image from 'next/image';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/icons';
import { Questions, ScrollMotion } from '@/components/landing';
import { Avatar } from '@/components/ui';
import { ACTIVITIES, ACTIVITY_KEYS } from '@/lib/data';
import './landing.css';

// Each promise opens the answer that explains it
const PROMISES: { icon: IconName; title: string; text: string; answer: string }[] = [
  { icon: 'id', title: 'Reviewed profiles', text: 'Every profile approved by our team', answer: 'q-checks' },
  { icon: 'pin', title: 'Public places only', text: 'Parks, cafes, markets and sights', answer: 'q-places' },
  { icon: 'sos', title: 'SOS on every outing', text: 'One tap to call 112', answer: 'q-wrong' },
  { icon: 'wallet', title: 'Pay at the meetup', text: 'Nothing paid in advance', answer: 'q-cost' },
];

const STEPS = [
  { img: '/images/how/step-1-choose-activity.webp', title: 'Choose an activity', text: 'Chai and conversation, a heritage walk, a plus-one for a wedding, shopping help or a gym partner.', alt: 'A young man on his phone choosing between activity icons: chai, shoes, shopping, gym and a marigold garland' },
  { img: '/images/how/step-2-book-verified-companion.webp', title: 'Book a companion', text: 'Pick a time and a public place on the map. Nothing is paid now; your companion confirms within 6 hours.', alt: 'A phone showing a verified companion profile with a booking button' },
  { img: '/images/how/step-3-meet-in-public.webp', title: 'Meet in a public place', text: 'Check in with a 4-digit start code. The outing ends on time, and you both rate it.', alt: 'Two people greeting each other with namaste outside a busy cafe' },
];

const SAFETY: [IconName, string][] = [
  ['lock', 'Chat stays in the app. Phone numbers are never shared.'],
  ['clock', 'Outings happen between 8am and 10pm, for a fixed time.'],
  ['check', 'A 4-digit start code at check-in, and a quiet “All good?” half-way.'],
  ['sos', 'An SOS button through every outing, with a one-tap call to 112.'],
];

const FAQ = [
  { id: 'q-dating', q: 'Is this a dating app?', a: 'No. Chalo Saath is for public, platonic outings only. Profiles never show relationship status, and any request for anything else ends the account.' },
  { id: 'q-places', q: 'Where do outings happen?', a: 'Only in public places in your city: parks, markets, monuments, cafes, malls, sports courts and event halls. You pick the place on a map, and your companion sees it before accepting. Never homes, hotels or private places.' },
  { id: 'q-checks', q: 'How are companions checked?', a: 'Our team reviews and approves every companion profile and its photos before it goes live, and everyone agrees to the Code of Conduct. ID and live selfie checks are being added.' },
  { id: 'q-cost', q: 'What does it cost?', a: 'Companions set their own hourly rate within a fixed range, usually ₹300 to ₹700. You see the full price before you book and pay it in person at the meetup, by UPI QR or cash. No fees for now.' },
  { id: 'q-cancel', q: 'What if I need to cancel?', a: 'Cancel in the app any time before the outing. Nothing is paid in advance, so there is nothing to refund. Please cancel early so your companion can plan.' },
  { id: 'q-wrong', q: 'What if something feels wrong?', a: 'Press SOS during an outing, or report after it. Our safety team answers SOS within minutes during booking hours (8am to 10pm).' },
];

const FIND = '/signin?next=/explore';
// Someone with a saved session goes straight into the app, before the landing page is painted. A sign-in link (it has a hash) is left to load first.
const SKIP = `try{if(!location.hash&&localStorage.getItem('sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://example.supabase.co').hostname.split('.')[0]}-auth-token')){document.documentElement.style.visibility='hidden';location.replace('/explore')}}catch{}`;

/** The landing page, for visitors. Every way in leads to sign-in; the app itself is behind it. Unlike the app, it has a layout for wide screens (`wide:`). */
export default function Home() {
  return (
    <div data-landing>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />

      <section className="wrap grid items-center gap-7 pt-6 pb-12 wide:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] wide:gap-8 wide:pt-12 wide:pb-16">
        <div className="hero-copy">
          <h1 className="text-display">Good company for the places you want to go</h1>
          <p className="lead mt-4 max-w-[34ch] text-ink-2 wide:mt-7">Reviewed companions, public places, clear prices. Now in Jaipur.</p>
          <div id="hero-ways" className="mt-7 flex flex-wrap gap-3 wide:mt-9">
            {/* Not fetched ahead: the sign-in screen brings the whole Supabase client, which would slow the first paint. The links further down fetch it once you scroll. */}
            <Link href={FIND} prefetch={false} className="btn-primary min-h-13 flex-[1_1_220px] px-7 wide:flex-none">Find a companion</Link>
            <Link href="/signin?next=/partner" prefetch={false} className="btn-ghost min-h-13 flex-[1_1_220px] px-7 wide:flex-none">Become a companion</Link>
          </div>
        </div>
        <div className="hero-stage"><HeroArt /></div>
      </section>

      {/* The four promises, each a way to its answer */}
      <section className="wrap" aria-label="Our safety promises">
        <ul className="grid grid-cols-2 gap-3 wide:grid-cols-4 wide:gap-4">
          {PROMISES.map(p => (
            <li key={p.title} data-rv="">
              <a href={`#${p.answer}`} className="flex h-full flex-col gap-3 rounded-[1.25rem] bg-surface p-4 shadow-tile transition-[scale] duration-500 ease-spring active:scale-[0.97] active:duration-100 wide:flex-row wide:items-center wide:p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-50 text-teal"><Icon name={p.icon} className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] leading-tight font-semibold text-ink">{p.title}</span>
                  <span className="mt-1 block text-sm leading-snug text-muted">{p.text}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works: the real booking sequence */}
      <section id="how" className="wrap py-(--band-pad)">
        <div className="mb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 md:mb-12">
          <h2>Three steps to a good outing</h2>
          <Link href="/how-it-works" className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-teal-700">
            Full details for customers and companions<Icon name="arrow" className="size-4 transition-transform duration-(--dur-long) ease-soft group-hover:translate-x-1" />
          </Link>
        </div>
        <div id="steps" className="relative">
          <ol className="in-turn grid gap-(--step-gap) [--step-gap:2.5rem] md:grid-cols-3 md:[--step-gap:1.5rem] wide:[--step-gap:2.5rem]">
            {STEPS.map((s, i) => (
              <li key={s.title} className="step relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 md:grid-cols-1 md:content-start md:gap-y-6">
                <span className="step-num relative z-(--z-base) grid size-14 place-items-center rounded-full font-display text-[1.375rem] font-bold tabular-nums" aria-hidden="true">{i + 1}</span>
                <div>
                  <Image src={s.img} alt={s.alt} data-rv="" width={800} height={800} sizes="(min-width: 1200px) 360px, (min-width: 768px) 31vw, 300px" className="stand aspect-square w-full max-w-75 rounded-[1.25rem] bg-cream object-cover shadow-tile md:max-w-none" />
                  <h3 className="mt-5">{s.title}</h3>
                  <p className="mt-2 max-w-[40ch] text-ink-2">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <Pin className="step-pin" />
        </div>
      </section>

      {/* Activities: a menu on phones, pictures on wider screens */}
      <section className="wrap pb-(--band-pad)">
        <h2>Book an activity, not a person</h2>
        <ul className="in-turn mt-6 grid md:mt-9 md:grid-cols-3 md:gap-5">
          {ACTIVITY_KEYS.map(k => (
            <li key={k} className="border-t border-rule last:border-b md:border-0 md:last:border-0">
              <div data-rv="" className="stand stand-wide md:h-full">
              <Link href={`/signin?next=${encodeURIComponent(`/explore?activity=${k}`)}`}
                className="group grid min-h-19 grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-4 py-3.5 transition-[scale,translate] duration-500 ease-spring active:scale-[0.985] active:duration-100 md:flex md:h-full md:flex-col md:items-stretch md:gap-0 md:overflow-hidden md:rounded-3xl md:bg-surface md:py-0 md:shadow-tile md:hover:-translate-y-0.5">
                <span className="block aspect-[4/3] overflow-hidden rounded-[0.875rem] bg-cream md:rounded-none">
                  {ACTIVITIES[k].art
                    ? <Image src={ACTIVITIES[k].art} alt={ACTIVITIES[k].artAlt ?? ''} width={1000} height={750} sizes="(min-width: 1200px) 374px, (min-width: 768px) 32vw, 76px" className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
                    : <span className="grid size-full place-items-center bg-marigold-50 text-marigold-ink"><Icon name={k} className="size-6" /></span>}
                </span>
                <span className="min-w-0 md:p-5">
                  <span className="block font-display text-[1.0625rem] leading-tight font-bold text-ink group-hover:text-teal-700 md:text-title">{ACTIVITIES[k].label}</span>
                  <span className="mt-1 block text-[0.9375rem] leading-snug text-muted">{ACTIVITIES[k].blurb}</span>
                </span>
                <Icon name="chevron" className="size-4.5 text-muted md:hidden" />
              </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Safety: the page's one dark section, so it is the loudest */}
      <section id="safety" className="on-dark overflow-clip bg-band py-(--band-pad) text-accent-ink/90">
        <div className="wrap grid items-center gap-14 wide:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] wide:gap-16">
          <div>
            <h2 className="text-accent-ink">We keep every outing public</h2>
            <p className="lead mt-4 max-w-[46ch] text-accent-ink/80">Every rule is built into the app, not left to chance. A suspicious booking is cancelled even if it costs us money.</p>
            <ul className="mt-8 divide-y divide-accent-ink/12 border-y border-accent-ink/12">
              {SAFETY.map(([icon, text]) => (
                <li key={text} data-rv="" className="flex items-center gap-4 py-4">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-full ${icon === 'sos' ? 'bg-error text-accent-ink' : 'bg-accent-ink/10 text-teal-100'}`}><Icon name={icon} className="size-5" /></span>{text}
                </li>
              ))}
            </ul>
            <Link href="/safety" className="btn mt-8 min-h-13 px-7 text-accent-ink ring-1 ring-accent-ink/35 ring-inset hover:bg-accent-ink/10">Read the full safety rules</Link>
          </div>
          <OutingPhone />
        </div>
      </section>

      <section id="questions" className="wrap grid gap-8 py-(--band-pad) wide:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] wide:gap-16">
        <div className="wide:sticky wide:top-28 wide:self-start">
          <h2>Questions</h2>
          <p className="lead mt-3 max-w-[30ch] text-ink-2">Straight answers on safety, money and what an outing is.</p>
        </div>
        <Questions items={FAQ} />
      </section>

      {/* The last word: the same way in */}
      <section className="wrap pb-(--band-pad)">
        <div id="end" data-rv="" className="relative grid items-center gap-6 rounded-[2rem] bg-teal-50 p-7 wide:grid-cols-[minmax(0,1fr)_auto] wide:p-14">
          <Pin className="end-pin absolute right-9 bottom-full -mb-1.5 w-11 wide:right-28 wide:w-14" />
          <div>
            <h2>Ready when you are</h2>
            <p className="lead mt-3 max-w-[42ch] text-ink-2">Sign in with Google or your email. It’s free, and you pay only at the meetup.</p>
          </div>
          <Link href={FIND} className="btn-primary min-h-13 px-7">Find a companion</Link>
        </div>
      </section>

      <ScrollMotion href={FIND} label="Find a companion" />
    </div>
  );
}

/** The owner's art at full size, with its map pin and trail redrawn on top so they can move. Same 1122 x 832 grid as the picture. */
function HeroArt() {
  return (
    <div className="hero-art relative -mx-(--gutter) aspect-[1122/832] wide:mx-0 wide:-mr-10">
      <Image src="/images/hero/chalo-saath-hero-landing.webp" alt="Two friends walking through Jaipur’s pink city with a map, past a busy chai cafe" width={1122} height={832} sizes="(min-width: 1200px) 670px, (min-width: 900px) 55vw, 100vw" className="size-full object-cover" preload fetchPriority="high" />
      <svg viewBox="0 0 1122 832" className="absolute inset-0 size-full" aria-hidden="true" fill="none" strokeLinecap="round">
        <mask id="trail" maskUnits="userSpaceOnUse" x="440" y="190" width="130" height="170"><path className="trail" pathLength={1} d={TRAIL} stroke="#fff" strokeWidth="18" /></mask>
        <path d={TRAIL} className="stroke-teal" strokeWidth="5.5" strokeLinecap="butt" strokeDasharray="13 10" mask="url(#trail)" />
        <ellipse className="pin-shadow fill-ink/15" cx="541" cy="207" rx="17" ry="4.5" />
        <path className="pin fill-marigold" fillRule="evenodd" d={PIN} />
        <g className="spark stroke-teal" strokeWidth="8"><path d="m556 62-5-17" /><path d="m576 61 7-25" /><path d="m595 74 17-14" /></g>
      </svg>
    </div>
  );
}
const PIN = 'M535 199 501 151a47 47 0 1 1 80 0l-34 48q-6 7-12 0ZM541 101a23 23 0 1 0 0 46 23 23 0 0 0 0-46Z';
const TRAIL = 'M508 333C480 326 466 304 467.5 287 470 262 495 256 510 246 525 237 534 228 538 216';

/** The hero's pin again: it goes with you from step to step and is waiting at the end. */
function Pin({ className }: { className: string }) {
  return (
    <svg viewBox="494 78 94 126" className={className} aria-hidden="true">
      <circle cx="541" cy="124" r="26" className="fill-surface" />
      <path className="fill-marigold" fillRule="evenodd" d={PIN} />
    </svg>
  );
}

/** A picture of the real outing screen (app/outings/[id]) half-way through. Sample names; nothing in it works. */
function OutingPhone() {
  return (
    <div role="img" aria-label="The app during an outing: a quiet “All good?” check and an SOS button at the bottom of the screen" data-rv="" className="phone stand mx-auto w-full max-w-75 rounded-[2.75rem] bg-ink p-2.5 shadow-[0_30px_60px_oklch(15%_0.03_190/0.45)] ring-1 ring-accent-ink/15 ring-inset">
      <div aria-hidden="true" className="relative flex aspect-[9/18.5] flex-col rounded-[2.2rem] bg-paper px-4 pt-13 pb-5 text-xs text-ink-2">
        <span className="absolute top-3 left-1/2 h-6 w-21 -translate-x-1/2 rounded-full bg-ink" />
        <div className="flex items-start gap-2.5">
          <Avatar name="Meera" tint="var(--color-teal)" size="size-11" />
          <div>
            <p className="font-display text-[0.9375rem] leading-tight font-bold text-ink">Cafe and conversation with Meera</p>
            <p className="mt-1 text-muted">4:00 pm to 6:00 pm<br />Gulmohar Café, C-Scheme</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-1 text-[0.5625rem]">
          {['Requested', 'Accepted', 'Checked in', 'Completed'].map((label, i) => (
            <span key={label} className={i < 3 ? 'font-semibold text-teal-700' : 'text-muted'}><span className={`mb-1 block h-1 rounded-full ${i < 3 ? 'bg-teal' : 'bg-rule'}`} />{label}</span>
          ))}
        </div>
        <p className="mt-5 flex items-center gap-1.5 border-t border-rule pt-4 font-display text-[0.8125rem] font-bold text-ink"><Icon name="shield" className="size-4 text-teal" />Outing in progress until 6:00 pm</p>
        <div className="lift z-(--z-base) mt-4 mb-2 rounded-xl bg-marigold-50 p-3.5 [--by:1.2]">
          <p className="text-sm font-semibold text-ink">All good?</p>
          <p className="mt-0.5 text-muted">A quiet check at the half-way point. Only you see this.</p>
          <div className="mt-3 flex gap-1.5 font-semibold">
            <span className="rounded-full bg-teal px-3 py-2 text-accent-ink">Yes, all good</span>
            <span className="rounded-full bg-surface px-3 py-2 text-ink ring-1 ring-edge ring-inset">Not really</span>
          </div>
        </div>
        <p className="mt-3 text-muted">SOS stays at the bottom of the screen for the whole outing.</p>
        <span className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-surface py-2.5 font-semibold text-ink ring-1 ring-edge ring-inset"><Icon name="pin" className="size-3.5" />Share my location</span>
        <span className="lift z-(--z-base) mx-auto mt-auto mb-1 flex items-center gap-2 rounded-full bg-error px-7 py-3.5 text-base font-semibold text-accent-ink [--by:1.25]"><Icon name="sos" />SOS</span>
      </div>
    </div>
  );
}
