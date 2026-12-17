import Image from 'next/image';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap grid items-center gap-8 py-12">
      <Image src="/images/not-found.webp" alt="A puzzled traveller with a map at a signpost with blank arrows, a camel resting nearby" width={1000} height={750} sizes="(min-width: 768px) 50vw, 100vw" className="w-full rounded-card" preload />
      <div>
        <h1 className="text-3xl">Page not found</h1>
        <p className="mt-3 text-muted">This path doesn’t lead anywhere. The page may have moved, or the link is old. Let’s get you back to good company.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="btn-primary">Go home</Link>
          <Link href="/explore" className="btn-ghost">Explore companions</Link>
        </div>
      </div>
    </div>
  );
}
