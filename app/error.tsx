'use client'; // Error boundaries must be Client Components
import Image from 'next/image';
import Link from 'next/link';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && 'digest' in error ? String((error as Error & { digest?: string }).digest ?? '') : '';
  return (
    <div className="wrap grid items-center gap-8 py-12">
      <Image src="/images/server-error.webp" alt="A chai seller fixing his stove while the chai boils over" width={1000} height={750} sizes="(min-width: 768px) 50vw, 100vw" className="w-full rounded-card" />
      <div>
        <h1 className="text-3xl">Something went wrong</h1>
        <p className="mt-3 text-muted">The chai boiled over on our side. This one is our fault, not yours. Nothing you entered was shared. Please try again; if it keeps happening, our team can help.</p>
        {digest && <p className="mt-2 text-xs text-muted">Reference: {digest}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => retry()} className="btn-primary">Try again</button>
          <Link href="/" className="btn-ghost">Go home</Link>
        </div>
        <p className="mt-6 text-sm text-muted">In the middle of an outing and need help? Call <a className="link" href="tel:112">112</a>.</p>
      </div>
    </div>
  );
}
