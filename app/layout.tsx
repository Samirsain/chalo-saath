import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { SiteHeader, TabBar } from '@/components/chrome';
import { SiteFooter } from '@/components/footer';
import './globals.css';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });
const jakarta = Plus_Jakarta_Sans({ variable: '--font-jakarta', subsets: ['latin'], weight: ['600', '700'] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://chalo-saath.vercel.app'),
  title: { default: 'Chalo Saath · Good company for outings and events', template: '%s · Chalo Saath' },
  description: 'Book a reviewed companion for a public, time-boxed, platonic outing: chai at a cafe, a city walk, an event plus-one. Reviewed companions, public places, clear prices.',
  applicationName: 'Chalo Saath',
  openGraph: { siteName: 'Chalo Saath', type: 'website', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
  appleWebApp: { capable: true, title: 'Chalo Saath', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#037D70', viewportFit: 'cover' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${jakarta.variable} h-full`}>
      <body className="bg-paper-3">
        {/* The app: one phone-width column, centred on wider screens. The landing page (data-landing) uses the full width. */}
        <div className="relative mx-auto flex min-h-dvh w-full max-w-(--container) flex-col border-rule bg-paper pb-[calc(var(--tabbar)+env(safe-area-inset-bottom))] has-[[data-no-tabs]]:pb-0 has-[[data-landing]]:max-w-none min-[30rem]:not-has-[[data-landing]]:border-x">
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-(--z-modal) focus:m-2 focus:rounded focus:bg-surface focus:p-2">Skip to content</a>
          <SiteHeader />
          <main id="main" className="flex-1">{children}</main>
          <SiteFooter />
          <TabBar />
        </div>
      </body>
    </html>
  );
}
