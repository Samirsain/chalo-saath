import Image from 'next/image';
import { Icon, type IconName } from '@/components/icons';

export const metadata = { title: 'Safety' };

const LAYERS: { title: string; icon: IconName; items: [string, string][] }[] = [
  { title: 'Before the meeting', icon: 'id', items: [
    ['Adults only, reviewed companions', 'Everyone confirms a date of birth showing 18 or older, and our team approves every companion before they go live. ID and live selfie checks are being added.'],
    ['Public places only', 'Parks, markets, monuments, cafes, restaurants, malls, museums, temples, gyms, event halls and wedding venues. The customer picks the place on a map; the companion sees it, with the exact meeting point, before accepting.'],
    ['Never a meeting place', 'Hotels and hotel rooms, homes, PGs and hostels, farmhouses, cars, late-night cinema shows, or bars after 10pm. If a place looks private, decline it and report it.'],
    ['Fixed time windows', 'Between 8am and 10pm, for 1 to 4 hours (up to 8 for a daytime event).'],
    ['No contact sharing', 'Numbers, social handles, UPI IDs and addresses are blocked in profiles, chat and reviews.'],
    ['Risk checks before acceptance', 'New accounts, many bookings in one night, many different companions in a week, and late requests are reviewed by a person.'],
    ['Companions stay in control', 'They choose their activities, places, hours and which customers they accept, and can decline any booking without penalty.'],
  ] },
  { title: 'During the meeting', icon: 'pin', items: [
    ['Start code', 'The outing begins only when your companion enters the 4-digit code from your phone, at the meeting place.'],
    ['Share your location', 'Text your location to your emergency contact in one tap, any time during the outing.'],
    ['SOS, always visible', 'One tap alerts our safety team and puts a call to 112, and a text to your emergency contact with your location, right in front of you. A discreet “fake call” lets anyone leave politely.'],
    ['Half-way check', 'A quiet “All good?” at the half-way point, with SOS one tap away.'],
    ['Changing the place', 'Cancel and send a new request, so the new place is on the booking and both of you have agreed to it.'],
  ] },
  { title: 'After the meeting', icon: 'star', items: [
    ['Two-way ratings', 'Plus a private “felt unsafe” report that only our trust team sees.'],
    ['Pay only at the meetup', 'Pay the price shown in the app, in person, after the start code. Never in advance, never a different amount.'],
    ['Blocking', 'Either of you can block the other. You can’t message or book each other again unless the block is lifted.'],
    ['Suspension on signals', 'Three low-safety signals from different companions suspend a customer pending review.'],
  ] },
];

// Promise cards: art where we have it, otherwise a compact row with the icon beside the text.
const PROMISES: { title: string; text: string; icon: IconName; art?: string; alt: string }[] = [
  { title: 'Every companion is reviewed', text: 'Our team approves each companion and their photos before the profile goes live. ID and live selfie checks are being added.', icon: 'id', art: '/images/safety/everyone-verified.webp', alt: 'A young man taking a verification selfie beside an ID card with a green check and a shield' },
  { title: 'Only public places', text: 'Parks, markets, cafes, museums and event venues. Never homes, hotels or private places.', icon: 'pin', art: '/images/safety/public-places-only.webp', alt: 'A city map with pins on a cafe, a museum and a park, and a house crossed out' },
  { title: 'SOS on every outing', text: 'One tap alerts our safety team, with a call to 112 and a text to your emergency contact.', icon: 'sos', art: '/images/safety/sos-one-tap.webp', alt: 'A young woman pointing to the red SOS button on her phone, linked to a safety shield and a support agent' },
  { title: 'Pay only at the meetup', text: 'The fixed price shown in the app, paid in person by UPI QR or cash. Never in advance, no deposits, no joining fees.', icon: 'wallet', alt: '' },
];

const LADDER = [
  ['Sharing contact details or asking to move off the app', 'Warning, message blocked', '7-day suspension, then ban'],
  ['Rude or harassing messages', 'Warning or 7-day suspension', 'Ban'],
  ['Suggestive photos or bio', 'Content removed, profile paused', 'Ban'],
  ['Asking to meet at a hotel, home or private place', '30-day suspension and review', 'Ban'],
  ['Any request or offer of physical or sexual services', 'Permanent ban, device and ID blocked', 'Not applicable'],
  ['Fraud, fake ID, payment scams', 'Permanent ban, report to police', 'Not applicable'],
  ['Threats, stalking, assault', 'Permanent ban; we help you file a police complaint and preserve records', 'Not applicable'],
];

export default function Safety() {
  return (
    <div className="wrap pb-(--section-gap)">
      {/* Banner: the head and its line, then the owner's safety banner across the full measure */}
      <header className="grid gap-4 pt-6 pb-6">
        <h1 className="text-display-s">Public, platonic and time-boxed. Every time.</h1>
        <p className="lead text-ink-2">The app checks these rules, and your companion sees the activity, time and exact place before saying yes. A suspicious booking is cancelled even if it costs us revenue.</p>
      </header>
      <Image src="/images/safety/safety-promises-banner.webp" alt="A shield linked to ID verification, SOS, a public cafe and a locked phone, above a busy park" width={1580} height={371} sizes="(min-width: 1440px) 1312px, 100vw" className="h-36 w-full rounded-card bg-cream object-cover" preload />

      {/* The four promises */}
      <ul className="mt-(--section-gap-s) grid gap-x-(--gap-columns) gap-y-8" aria-label="Our four promises">
        {PROMISES.map(p => (
          <li key={p.title} className={p.art ? '' : 'flex gap-4 rounded-card bg-cream-2 p-5'}>
            {p.art
              ? <Image src={p.art} alt={p.alt} width={800} height={860} sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" className="aspect-[800/860] w-full rounded-card bg-cream-2 object-cover" />
              : <Icon name={p.icon} className="mt-0.5 size-7 shrink-0 text-teal" />}
            <div>
              <h2 className={`${p.art ? 'mt-5' : ''} text-title`}>{p.title}</h2>
              <p className="mt-2 text-ink-2">{p.text}</p>
            </div>
          </li>
        ))}
      </ul>

      {/* The three phases as rows: the phase on the left, its rules on the right */}
      <div className="mt-(--section-gap) border-t border-rule">
        {LAYERS.map(l => (
          <section key={l.title} className="grid gap-x-(--gap-columns) gap-y-6 border-b border-rule py-5" aria-labelledby={`l-${l.icon}`}>
            <h2 id={`l-${l.icon}`} className="flex items-start gap-3 text-title"><Icon name={l.icon} className="mt-1 size-6 shrink-0 text-teal" />{l.title}</h2>
            <dl className="grid gap-x-(--gap-columns) gap-y-6">
              {l.items.map(([t, d]) => (
                <div key={t}><dt className="font-semibold text-ink">{t}</dt><dd className="mt-1 text-ink-2">{d}</dd></div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {/* The rule that ends accounts, then the ladder as a plain table */}
      <section id="conduct" className="mt-(--section-gap) scroll-mt-28">
        <div className="grid gap-x-(--gap-columns) gap-y-5">
          <h2 className="">The one rule that ends accounts</h2>
          <p className="text-ink-2">Any request for physical or sexual services, from either side, ends with a permanent ban and, where the law requires, a report to police. We state this at sign-up, on every booking screen and in our terms.</p>
        </div>
        <dl className="mt-5 divide-y divide-rule border-y border-rule" aria-label="Enforcement ladder">
          {LADDER.map(([v, a, b]) => (
            <div key={v} className="py-4">
              <dt className="font-semibold text-ink">{v}</dt>
              <dd className="mt-1 text-sm text-ink-2"><span className="text-muted">First time: </span>{a}</dd>
              <dd className="text-sm text-ink-2"><span className="text-muted">Repeat: </span>{b}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* What happens after a report, and what we keep */}
      <section className="mt-(--section-gap-s) grid gap-x-(--gap-columns) gap-y-8 border-t border-rule pt-6">
        <div>
          <h2 className="text-title">After a report</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-ink-2 marker:font-semibold marker:text-marigold-ink">
            <li>The booking freezes and its chat is kept for the review.</li>
            <li>A trained person reviews the chat and the booking record within 2 hours during booking hours.</li>
            <li>We act on the enforcement ladder and tell you the outcome.</li>
            <li>You can appeal a suspension or ban once; we answer within 7 days.</li>
          </ol>
        </div>
        <div>
          <h2 className="text-title">Police cooperation and your data</h2>
          <p className="mt-4 max-w-[60ch] text-ink-2">We work with local police and answer lawful requests. Chat text is kept for 180 days for safety disputes, then deleted.</p>
          <a href="tel:112" className="btn-sos mt-6">In danger now? Call 112</a>
        </div>
      </section>
    </div>
  );
}
