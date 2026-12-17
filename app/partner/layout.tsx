import { PartnerNav } from './nav';

// Object form keeps the root '%s · Chalo Saath' template for child pages (a plain string would drop it)
export const metadata = { title: { default: 'Companion dashboard', template: '%s · Chalo Saath' } };

export default function PartnerLayout({ children }: LayoutProps<'/partner'>) {
  return (
    <>
      <PartnerNav />
      <div className="wrap py-8">{children}</div>
    </>
  );
}
