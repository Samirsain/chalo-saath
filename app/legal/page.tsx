import { PageHead } from '@/components/ui';

export const metadata = { title: 'Terms, privacy and grievances' };

export default function Legal() {
  return (
    <div className="wrap max-w-3xl py-10">
      <PageHead title="Terms, privacy and grievances">
        Plain-language summaries. The full documents will be written with a lawyer before the first real booking.
      </PageHead>
      <div className="space-y-6">
        <section id="terms" className="card scroll-mt-24 p-6">
          <h2 className="text-xl">Terms of use (summary)</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
            <li>You must be 18 or older. ID and selfie verification will be required for booking and hosting once it launches.</li>
            <li>Outings are public, platonic and time-boxed, in public places only. Never at homes, hotels or other private places.</li>
            <li>Payment is made in person at the meetup, by UPI QR or cash, at the price shown in the app. Never in advance.</li>
            <li>Companions are independent service providers who set their own rates and can decline any booking.</li>
            <li>Prohibited: requests for physical or sexual services, contact sharing, harassment, fraud and fake identities.</li>
          </ul>
        </section>
        <section id="privacy" className="card scroll-mt-24 p-6">
          <h2 className="text-xl">Privacy (summary)</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
            <li>We ask for your consent separately for each purpose: verification, location sharing during outings, and keeping chat records for safety.</li>
            <li>From ID checks we keep only the result, your name, date of birth and a masked ID. Never your full Aadhaar number.</li>
            <li>Maps come from OpenFreeMap. Place names come from our own copy of Overture Maps and OpenStreetMap data, and from Photon. OpenFreeMap and Photon receive the area you look at, and the words you search or the spot you pin. We never send them your name or account.</li>
            <li>Chat text is kept for 180 days, then deleted.</li>
            <li>You can download your data, withdraw consent or delete your account from Account settings.</li>
            <li>We never send chat text or ID data to analytics tools.</li>
          </ul>
        </section>
        <section id="grievance" className="card scroll-mt-24 p-6">
          <h2 className="text-xl">Grievance Officer</h2>
          <p className="mt-3 text-muted">As required by the IT Rules, 2021. Complaints are acknowledged within 24 hours and resolved within the legal timelines.</p>
          <dl className="mt-4 grid gap-2 text-sm">
            <dt className="font-semibold text-ink">Name</dt><dd>To be appointed before launch</dd>
            <dt className="font-semibold text-ink">Email</dt><dd>grievance@ (domain to be confirmed)</dd>
            <dt className="font-semibold text-ink">Address</dt><dd>Registered office, Jaipur (to be confirmed)</dd>
          </dl>
        </section>
      </div>
    </div>
  );
}
