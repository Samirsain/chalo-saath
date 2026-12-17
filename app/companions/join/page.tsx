import Image from 'next/image';
import Link from 'next/link';
import { CompanionsHeader } from '@/components/companions-header';
import { Icon, type IconName } from '@/components/icons';
import { ACTIVITIES, ACTIVITY_KEYS } from '@/lib/data';
import { Earnings } from './join-parts';

export const metadata = { title: 'Become a companion' };

const NEEDS: [IconName, string, string][] = [
  ['user', '18 or older', 'Confirmed with your date of birth at sign-up.'],
  ['id', 'ID and live selfie, soon', 'Being added. We will keep only the result, never your full ID number.'],
  ['phone', 'A 10-minute video call', 'A friendly chat with our team, for the first 100 companions.'],
  ['shield', 'The Code of Conduct', 'Read and agree to the platonic rules before you go live.'],
];

const CONDUCT = [
  'Meet only at the approved public venue in the booking, between 8am and 10pm.',
  'Keep every message and call inside the app. Never share numbers, handles or UPI IDs.',
  'Never ask for money before the meetup, or more than the price shown in the app.',
  'Decline anything that doesn’t feel right. Declining never counts against you.',
  'Report and leave at once if anyone suggests a hotel, a home or anything physical.',
];

const ONBOARDING = ['Sign up with your email', 'Read and agree to the Code of Conduct', 'ID and live selfie verification, once it launches', '3 to 10 clear photos, reviewed by a person', 'Your bio, languages, activities, rate and hours', 'Your UPI QR, to show at the meetup', 'A 10-minute video interview', 'Profile goes live after approval, usually within 48 hours'];

export default function Join() {
  return (
    <div className="wrap pt-6 pb-(--section-gap)">
      <CompanionsHeader heading="h1" cta={false} />

      {/* Split studio: the facts on the left, the earnings calculator holding the right */}
      <div className="mt-(--section-gap-s) grid gap-x-(--gap-columns) gap-y-8">
        <div className="space-y-(--section-gap-s)">
          <section aria-labelledby="needs">
            <h2 id="needs">What you need</h2>
            <ul className="mt-4 grid border-t border-rule">
              {NEEDS.map(([icon, t, d]) => (
                <li key={t} className="flex gap-4 border-b border-rule py-6">
                  <Icon name={icon} className="mt-0.5 size-6 shrink-0 text-teal" />
                  <span><span className="block font-display text-lg font-bold text-ink">{t}</span><span className="mt-1 block text-ink-2">{d}</span></span>
                </li>
              ))}
            </ul>
            <p className="mt-6 rounded-lg bg-marigold-50 p-4 text-marigold-ink">Chalo Saath never charges a joining fee, kit fee or deposit. Anyone asking you to pay to join is not us.</p>
          </section>

          <section aria-labelledby="offer">
            <h2 id="offer">Activities you can offer</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-(--gap-columns) gap-y-8">
              {ACTIVITY_KEYS.map(k => (
                <li key={k}>
                  {ACTIVITIES[k].art && <Image src={ACTIVITIES[k].art} alt="" width={1000} height={750} sizes="(min-width: 1024px) 240px, 45vw" className="aspect-[4/3] w-full rounded-lg bg-cream object-cover" />}
                  <p className="mt-3 font-semibold text-ink">{ACTIVITIES[k].label}</p>
                </li>
              ))}
            </ul>
          </section>

          <section id="conduct" className="scroll-mt-28" aria-labelledby="conduct-h">
            <h2 id="conduct-h">The Code of Conduct, in short</h2>
            <ul className="mt-4 divide-y divide-rule border-y border-rule">
              {CONDUCT.map(c => <li key={c} className="flex gap-3 py-4 text-ink-2"><Icon name="check" className="mt-0.5 size-5 shrink-0 text-success" />{c}</li>)}
            </ul>
            <p className="mt-5 text-ink-2">Any request or offer of physical or sexual services ends the account permanently. <Link className="link" href="/safety">Full safety rules</Link></p>
          </section>

          <section aria-labelledby="apply">
            <h2 id="apply">How applying works</h2>
            <ol className="mt-4 grid gap-x-(--gap-columns) border-t border-rule">
              {ONBOARDING.map((s, i) => (
                <li key={s} className="flex items-baseline gap-4 border-b border-rule py-4">
                  <span className="w-6 shrink-0 font-display text-2xl font-bold text-marigold-ink tabular-nums" aria-hidden="true">{i + 1}</span>
                  <span className="text-ink-2">{s}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-4">
          <Earnings />
          <Link href="/signin?next=/partner" className="btn-primary w-full">Start your application</Link>
        </aside>
      </div>
    </div>
  );
}
