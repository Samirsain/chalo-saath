import { Gate } from '@/components/gate';
import { PartnerNav } from './nav';

// Object form keeps the root '%s · Chalo Saath' template for child pages (a plain string would drop it)
export const metadata = { title: { default: 'Companion dashboard', template: '%s · Chalo Saath' } };

/** Guests sign in first, customers are offered a companion profile, companions get their screens. */
export default function PartnerLayout({ children }: LayoutProps<'/partner'>) {
  return (
    <Gate side="companion" title="Your companion account" next="/partner">
      <PartnerNav />
      {children}
    </Gate>
  );
}
