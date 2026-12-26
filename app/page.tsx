import Image from 'next/image';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/icons';
import { Hero, Questions, ScrollMotion } from '@/components/landing';
import { SKY, type ThingKey } from '@/components/scene';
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

// Real screens of the app, with sample names (public/images/landing). Take them again when those screens change.
const STEPS: { img: string; sky: ThingKey; title: string; text: string; alt: string }[] = [
  { img: 'choose', sky: 'cafe', title: 'Choose an activity', text: 'Chai, a heritage walk, a wedding plus-one, shopping help or a gym partner.', alt: 'The Explore screen: a big cup of chai in front of Jaipur, with companions for a cafe outing below' },
  { img: 'place', sky: 'sports', title: 'Book a time and place', text: 'Pick any public place on the map. Your companion confirms within 6 hours.', alt: 'The booking screen: a map with a pin on Central Park' },
  { img: 'meet', sky: 'walk', title: 'Meet in public', text: 'Check in with a 4-digit code. It ends on time, and you both rate it.', alt: 'The outing screen: a city walk tomorrow at 10am, with a start code to show when you meet' },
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
const WAYS = (['shopping', 'sports', 'cafe', 'everyone', 'walk', 'event', 'practice'] as const).map(id => id === 'everyone' ? { id, name: 'Everyone', href: FIND } : { id, name: ACTIVITIES[id].short, href: `/signin?next=${encodeURIComponent(`/explore?activity=${id}`)}` });
// The row of objects starts on its middle one. This puts it there before the first paint; components/rail.tsx takes over from it.
const MIDDLE = `try{const r=document.querySelector('.hero-rail'),c=r.querySelector(':checked').parentNode;r.scrollLeft=c.offsetLeft+c.offsetWidth/2-r.clientWidth/2}catch{}`;
// Someone with a saved session goes straight into the app, before the landing page is painted. A sign-in link (it has a hash) is left to load first.
const SKIP = `try{if(!location.hash&&localStorage.getItem('sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://example.supabase.co').hostname.split('.')[0]}-auth-token')){document.documentElement.style.visibility='hidden';location.replace('/explore')}}catch{}`;

/** The landing page, for visitors. Every way in leads to sign-in; the app itself is behind it. Unlike the app, it has a layout for wide screens (`wide:`). */
export default function Home() {
  return (
    <div data-landing>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />

      <Hero items={WAYS} />
      <script dangerouslySetInnerHTML={{ __html: MIDDLE }} />

      {/* Everything else is one sheet that slides up over the city */}
      <div id="page" className="relative z-(--z-base) -mt-8 rounded-t-[2rem] bg-paper">
        {/* The four promises, each a way to its answer */}
        <section className="wrap pt-5 wide:pt-8" aria-label="Our safety promises">
          <ul className="grid grid-cols-2 gap-2.5 wide:grid-cols-4 wide:gap-4">
            {PROMISES.map(p => (
              <li key={p.title}>
                <a href={`#${p.answer}`} className="card flex h-full flex-col gap-3 p-4 transition-[scale] duration-(--dur-short) ease-out active:scale-[0.97] wide:p-6">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-teal-50 text-teal"><Icon name={p.icon} className="size-5.5" /></span>
                  <span className="min-w-0">
                    <span className="block leading-tight font-semibold text-ink">{p.title}</span>
                    <span className="mt-1 block text-sm leading-snug text-muted">{p.text}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works: one phone stays put while its screen and the words change (landing.css) */}
        <section id="how" className="wrap pt-(--band-pad)">
          <h2 className="text-center">Three steps to a good outing</h2>
          <div className="steps mt-7 wide:mt-10">
            <ol>
              {STEPS.map((s, i) => (
                <li key={s.img} className="step" style={{ backgroundColor: SKY[s.sky] }}>
                  <Image src="/images/explore/bg-jaipur.webp" alt="" width={1536} height={1024} sizes="(min-width: 740px) 100vw, 740px" className="step-city" />
                  <div className="step-copy">
                    <span className="grid size-9 place-items-center rounded-full bg-deep font-semibold text-accent-ink tabular-nums" aria-hidden="true">{i + 1}</span>
                    <h3 className="mt-3 text-2xl leading-tight font-bold tracking-display wide:mt-5 wide:text-[2.5rem]">{s.title}</h3>
                    <p className="mt-2 max-w-[34ch] text-ink-2 wide:mt-4 wide:text-lead">{s.text}</p>
                  </div>
                  <Phone className="step-phone"><Image src={`/images/landing/${s.img}.webp`} alt={s.alt} width={780} height={1600} sizes="(min-width: 900px) 360px, 260px" className="h-auto w-full rounded-[2.1rem]" /></Phone>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-4 flex flex-wrap items-center justify-between gap-x-6 text-sm text-muted">Real screens, sample names.
            <Link href="/how-it-works" className="group inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-teal-700">
              Full details<span className="sr-only"> for customers and companions</span><Icon name="arrow" className="size-4 transition-transform duration-(--dur-long) ease-soft group-hover:translate-x-1" />
            </Link>
          </p>
        </section>

        {/* Activities: a row to swipe on phones, a wall of pictures on wider screens */}
        <section className="wrap py-(--band-pad)">
          <h2 className="text-center">Book an activity, not a person</h2>
          <ul className="acts rail mt-7 wide:mt-10">
            {ACTIVITY_KEYS.map(k => (
              <li key={k} className="act rail-card">
                <Link href={`/signin?next=${encodeURIComponent(`/explore?activity=${k}`)}`} className="group card flex h-full flex-col overflow-hidden transition-[scale] duration-(--dur-short) ease-out active:scale-[0.98]">
                  <span className="block aspect-[4/3] overflow-hidden bg-cream">
                    {ACTIVITIES[k].art && <Image src={ACTIVITIES[k].art} alt={ACTIVITIES[k].artAlt ?? ''} width={1000} height={750} sizes="(min-width: 1200px) 390px, (min-width: 900px) 32vw, 380px" className="act-art h-full max-w-none object-cover" />}
                  </span>
                  <span className="block p-5">
                    <span className="block text-title leading-tight font-semibold text-ink group-hover:text-teal-700">{ACTIVITIES[k].label}</span>
                    <span className="mt-1 block text-[0.9375rem] leading-snug text-muted">{ACTIVITIES[k].blurb}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Safety: the same city after dark, the page's one dark section, so it is the loudest */}
        <section id="safety" className="on-dark relative overflow-clip rounded-[2rem] bg-band py-(--band-pad) text-accent-ink/90">
          <Image src="/images/explore/bg-jaipur.webp" alt="" width={1536} height={1024} sizes="(min-width: 740px) 100vw, 740px" className="night-city" />
          <div className="wrap relative grid items-center gap-14 wide:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] wide:gap-16">
            <div>
              <h2 className="text-accent-ink">We keep every outing public</h2>
              <p className="lead mt-4 max-w-[46ch] text-accent-ink/80">Every rule is built into the app, not left to chance. A suspicious booking is cancelled even if it costs us money.</p>
              <ul className="mt-8 grid gap-2.5">
                {SAFETY.map(([icon, text]) => (
                  <li key={text} data-rv="" className="flex items-center gap-4 rounded-card bg-deep p-4">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-full ${icon === 'sos' ? 'bg-error text-accent-ink' : 'bg-accent-ink/10 text-teal-100'}`}><Icon name={icon} className="size-5" /></span>{text}
                  </li>
                ))}
              </ul>
              <Link href="/safety" className="btn mt-6 min-h-13 bg-accent-ink px-7 text-ink hover:bg-teal-100">Read the full safety rules</Link>
            </div>
            <OutingPhone />
          </div>
        </section>

        <section id="questions" className="wrap grid gap-6 py-(--band-pad) wide:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] wide:gap-16">
          <div className="wide:sticky wide:top-28 wide:self-start">
            <h2>Questions</h2>
            <p className="lead mt-3 max-w-[30ch] text-ink-2">Straight answers on safety, money and what an outing is.</p>
          </div>
          <Questions items={FAQ} />
        </section>

        {/* The last word: the two friends are already on their way */}
        <section className="wrap pb-(--band-pad)">
          <div id="end" className="grid items-center overflow-clip rounded-[2rem] bg-[#fbf6f0] wide:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="p-7 pb-2 wide:p-14">
              <h2>Ready when you are</h2>
              <p className="lead mt-3 max-w-[36ch] text-ink-2">Sign in with Google or your email. It’s free, and you pay only at the meetup.</p>
              <Link href={FIND} className="btn-primary mt-6 min-h-13 w-full px-7 wide:w-auto">Find a companion</Link>
            </div>
            <FriendsArt />
          </div>
        </section>
      </div>

      <ScrollMotion href={FIND} label="Find a companion" />
    </div>
  );
}

/** The owner's art at full size, with its map pin and trail redrawn on top so they can move. Same 1122 x 832 grid as the picture. */
function FriendsArt() {
  return (
    <div className="friends relative aspect-[1122/832]">
      <Image src="/images/hero/chalo-saath-hero-landing.webp" alt="Two friends walking through Jaipur’s pink city with a map, past a busy chai cafe" width={1122} height={832} sizes="(min-width: 1200px) 640px, (min-width: 900px) 55vw, 100vw" className="size-full object-cover" />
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

/** A plain phone around a screen. */
const Phone = ({ className = '', ...rest }: React.HTMLAttributes<HTMLDivElement>) => <div className={`rounded-[2.6rem] bg-ink p-2 shadow-[0_24px_60px_oklch(21%_0.02_190/0.28)] ${className}`} {...rest} />;

/** A picture of the real outing screen (app/outings/[id]) half-way through. Sample names; nothing in it works. */
function OutingPhone() {
  return (
    <div role="img" aria-label="The app during an outing: a quiet “All good?” check and an SOS button at the bottom of the screen" data-rv="" className="phone mx-auto w-full max-w-75 rounded-[2.75rem] bg-ink p-2.5 shadow-[0_30px_60px_oklch(15%_0.03_190/0.45)] ring-1 ring-accent-ink/15 ring-inset">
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
