import Link from 'next/link';
import { CompanionsHeader } from '@/components/companions-header';
import { Icon, type IconName } from '@/components/icons';
import { RuleNote } from '@/components/ui';
import { COMMISSION } from '@/lib/rules';
import { inr } from '@/lib/format';

export const metadata = { title: 'How it works' };

const CUSTOMER: [IconName, string, string][] = [
  ['calendar', 'Browse for free', 'See companions, activities and prices without an account. Photos stay blurred and only first names show until you sign in.'],
  ['id', 'Verify once', 'Sign up with your mobile number. Before your first booking, verify your 18+ ID through DigiLocker and take a live selfie. Add one emergency contact.'],
  ['pin', 'Book an activity', 'Choose the activity, a date and time between 8am and 10pm, a duration of 1 to 4 hours (up to 8 for a daytime event), and a venue from the approved list.'],
  ['wallet', 'Pay upfront, in the app', 'You pay the full price by UPI, card or netbanking. We hold it until the outing is done. Your companion has 6 hours to accept.'],
  ['chat', 'Coordinate in the app', 'Once accepted, chat and voice calls open for this booking only. Numbers are never shown.'],
  ['check', 'Meet and check in', 'Both of you check in at the venue. Show your 4-digit start code; your companion enters it to begin.'],
  ['star', 'Rate each other', 'Within 48 hours, leave stars and tags. A private “felt unsafe” option goes only to our trust team.'],
];

const COMPANION: [IconName, string, string][] = [
  ['user', 'Apply with your phone', 'Sign up with mobile OTP and email. No joining fee, ever.'],
  ['shield', 'Learn the Code of Conduct', 'A short quiz on the platonic rules, such as what to do if someone suggests a hotel.'],
  ['id', 'Verify your identity', 'DigiLocker Aadhaar or PAN plus a live selfie. We keep only the result, never your full ID number.'],
  ['calendar', 'Build your profile', '3 to 10 clear, recent photos, a bio, languages, activities, your hourly rate and weekly hours. A person reviews every photo and bio.'],
  ['phone', 'A 10-minute video interview', 'For our first 100 companions. Police verification can be added later as a stronger badge.'],
  ['check', 'Accept only what suits you', 'See the customer’s verification, rating and outings before you accept. Declining never costs you anything.'],
  ['wallet', 'Get paid', 'Your net earning is shown before you accept. Payouts reach your bank or UPI 24 hours after a clean outing.'],
];

const ALLOWED = ['Chai, coffee or a meal at a busy cafe', 'Walks through markets, gates and museums in daylight', 'A plus-one at a wedding, office party or college event', 'Shopping help in a bazaar or mall', 'Gym, badminton, cricket or a park walk', 'English or interview practice'];
const NOT_ALLOWED = ['Homes, hotels, PGs, hostels, farmhouses or cars', 'Any address typed in by hand', 'Outings before 8am or after 10pm', 'Sharing phone numbers, social handles or UPI IDs', 'Cash, tips or gifts outside the app', 'Any request for physical or romantic contact'];

export default async function HowItWorks({ searchParams }: PageProps<'/how-it-works'>) {
  const forCompanions = (await searchParams).for === 'companions';
  const steps = forCompanions ? COMPANION : CUSTOMER;
  const rate = 500;
  return (
    <>
      {/* Banner: the head, its line and the switch between the two journeys */}
      <header className="wrap grid gap-4 pt-6 pb-6">
        <div className="">
          <h1 className="text-display-s">Simple steps, clear rules</h1>
          <p className="lead mt-5 text-ink-2">Chalo Saath is built for one thing: good company at a public place, for a fixed time, at a clear price.</p>
        </div>
        <div role="tablist" aria-label="Who is this for" className="inline-flex w-fit rounded-full bg-paper-2 p-1">
          {[['For customers', '/how-it-works', !forCompanions], ['For companions', '/how-it-works?for=companions', forCompanions]].map(([label, href, on]) => (
            <Link key={String(label)} role="tab" aria-selected={Boolean(on)} href={String(href)} scroll={false}
              className={`inline-flex min-h-11 items-center rounded-full px-5 font-semibold whitespace-nowrap transition-colors duration-(--dur-micro) ${on ? 'bg-teal text-accent-ink' : 'text-ink hover:bg-paper-3'}`}>
              {label}
            </Link>
          ))}
        </div>
      </header>

      {forCompanions && <div className="wrap mb-(--section-gap-s)"><CompanionsHeader /></div>}

      <div className="wrap grid gap-x-(--gap-columns) gap-y-8 pb-(--section-gap)">
        {/* The journey, one stage a row */}
        <section className="" aria-labelledby="journey">
          <h2 id="journey">{forCompanions ? 'For companions' : 'For customers'}</h2>
          <ol className="mt-4 border-t border-rule">
            {steps.map(([, title, text], i) => (
              <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 border-b border-rule py-5">
                <span className="font-display text-2xl leading-none font-bold text-marigold-ink tabular-nums" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p className="mt-2 max-w-[60ch] text-ink-2">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* The rules held beside the journey */}
        <aside className="space-y-12">
          <section aria-labelledby="prices">
            <h3 id="prices">Prices, explained</h3>
            {forCompanions ? (
              <dl className="mt-4 text-sm">
                <Row k={`Your rate, 2 hours at ${inr(rate)}/hr`} v={inr(rate * 2)} />
                <Row k={`Platform fee (${COMMISSION * 100}%)`} v={`− ${inr(rate * 2 * COMMISSION)}`} />
                <Row k="You receive" v={inr(rate * 2 * (1 - COMMISSION))} strong />
                <p className="pt-3 text-muted">No joining fee, no kit fee, no deposit. Anyone asking you for one is not us.</p>
              </dl>
            ) : (
              <dl className="mt-4 text-sm">
                <Row k={`Companion’s rate, 2 hours at ${inr(rate)}/hr`} v={inr(rate * 2)} />
                <Row k="GST (18%) on our platform fee" v={inr(Math.round(rate * 2 * COMMISSION * 0.18))} />
                <Row k="You pay" v={inr(rate * 2 + Math.round(rate * 2 * COMMISSION * 0.18))} strong />
                <p className="pt-3 text-muted">Full refund if you cancel more than 24 hours before, 50% from 2 to 24 hours, none under 2 hours. If your companion cancels, you always get everything back.</p>
              </dl>
            )}
          </section>
          <section aria-labelledby="allowed">
            <h3 id="allowed">What is and isn’t allowed</h3>
            <ul className="mt-4 space-y-2 text-sm">
              {ALLOWED.map(a => <li key={a} className="flex gap-2"><Icon name="check" className="mt-0.5 size-4 shrink-0 text-success" />{a}</li>)}
            </ul>
            <ul className="mt-5 space-y-2 border-t border-rule pt-5 text-sm">
              {NOT_ALLOWED.map(a => <li key={a} className="flex gap-2"><Icon name="block" className="mt-0.5 size-4 shrink-0 text-error" />{a}</li>)}
            </ul>
          </section>
          <RuleNote />
          <Link href={forCompanions ? '/companions/join' : '/explore'} className="btn-primary w-full">{forCompanions ? 'Apply to be a companion' : 'Explore companions'}</Link>
        </aside>
      </div>
    </>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 border-t border-rule py-2.5 ${strong ? 'font-semibold text-ink' : 'text-ink-2'}`}>
      <dt>{k}</dt><dd className="tabular-nums">{v}</dd>
    </div>
  );
}
