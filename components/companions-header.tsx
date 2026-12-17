import { getImageProps } from 'next/image';
import Link from 'next/link';

/** Art-directed split: selfie-verification art on phones, the wide companion scene from lg (cropped from its empty left). */
export function CompanionsHeader({ cta = true, heading: H = 'h2', children }: { cta?: boolean; heading?: 'h1' | 'h2'; children?: React.ReactNode }) {
  const alt = 'A verified companion with an ID badge, beside scenes of a city walk, a cafe and a wedding, and a phone showing his schedule';
  const { props: { srcSet: tall, ...img } } = getImageProps({ alt, src: '/images/safety/everyone-verified.webp', width: 800, height: 860, sizes: '(min-width: 480px) 480px, 100vw' });
  return (
    <section className="grid overflow-hidden rounded-card bg-cream-2">
      <div className="p-5">
        <H className={H === 'h1' ? 'text-display-s' : ''}>Paid time doing what you enjoy, on your terms</H>
        <p className="lead mt-5 text-ink-2">Every companion is reviewed before going live, you included. Set your own rate, choose your activities and venues, and decline anything that doesn’t feel right.</p>
        {cta && <Link href="/companions/join" className="btn-primary mt-5">Apply to be a companion</Link>}
        {children}
      </div>
      <picture className="order-first">
        <img {...img} srcSet={tall} alt={alt} className="block h-auto w-full" />
      </picture>
    </section>
  );
}
