import Image from 'next/image';
import Link from 'next/link';
import { ViewTransition } from 'react';
import { Icon, type IconName } from './icons';
import { STATUS_LABEL, type Status } from '@/lib/data';

export function Logo({ size = 36, onDark = false, href = '/', prefetch }: { size?: number; onDark?: boolean; href?: string; prefetch?: false }) {
  return (
    <Link href={href} prefetch={prefetch} className="flex items-center gap-2 rounded-md" aria-label="Chalo Saath home">
      <Image src="/brand/logo-mark.svg" alt="" width={Math.round(size * 0.75)} height={size} />
      <span className="font-wordmark text-xl font-bold tracking-tight">
        <span className={onDark ? 'text-accent-ink' : 'text-teal'}>chalo</span> <span className="text-marigold">saath</span>
      </span>
    </Link>
  );
}

/** `face` names the person so the same face moves from a list to their profile, the booking and the outing. Use it once per person on a screen. */
export function Avatar({ face, ...p }: { name: string; tint: string; size?: string; src?: string; face?: string }) {
  return face ? <ViewTransition name={`face-${face}`} share="face" default="none"><Face {...p} /></ViewTransition> : <Face {...p} />;
}

function Face({ name, tint, size = 'size-14', src }: { name: string; tint: string; size?: string; src?: string }) {
  // Real photo when the person has one (head and shoulders), initials otherwise
  if (src) return (
    <span className={`${size} relative inline-block shrink-0 overflow-hidden rounded-full ring-2 ring-surface`} aria-hidden="true">
      <Image src={src} alt="" fill sizes="112px" className="object-cover object-top" />
    </span>
  );
  return (
    <span
      className={`${size.includes('text-') ? size : `${size} text-lg`} inline-grid shrink-0 place-items-center rounded-full font-display font-semibold text-accent-ink ring-2 ring-surface`}
      style={{ background: tint }}
      aria-hidden="true"
    >
      {name[0] ?? '?'}
    </span>
  );
}

export function Stars({ value, count }: { value: number | null; count?: number }) {
  if (value == null) return <span className="text-sm text-muted">New</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink">
      <Icon name="star" className="size-4 fill-marigold text-marigold-ink" />
      {value.toFixed(1)}
      {count != null && <span className="font-normal text-muted">from {count} {count === 1 ? 'outing' : 'outings'}</span>}
    </span>
  );
}

export function Badge({ icon, children, tone = 'ok' }: { icon?: IconName; children: React.ReactNode; tone?: 'ok' | 'teal' | 'marigold' | 'muted' | 'sos' }) {
  const tones = {
    ok: 'bg-success-50 text-success',
    teal: 'bg-teal-50 text-teal-700',
    marigold: 'bg-marigold-50 text-marigold-ink',
    muted: 'bg-paper-2 text-muted',
    sos: 'bg-error-50 text-error',
  };
  return (
    <span className={`chip ${tones[tone]}`}>
      {icon && <Icon name={icon} className="size-3.5" />}
      {children}
    </span>
  );
}

export function VerifiedBadges({ police }: { police: boolean }) {
  return (
    <span className="flex flex-wrap justify-center gap-1.5">
      <Badge icon="check">Reviewed by our team</Badge>
      {police && <Badge icon="shield" tone="teal">Police verified</Badge>}
    </span>
  );
}

const STATUS_TONE: Record<Status, 'ok' | 'teal' | 'marigold' | 'muted' | 'sos'> = {
  requested: 'marigold', accepted: 'teal', checked_in: 'teal', completed: 'ok', paid_out: 'ok',
  declined: 'muted', cancelled_customer: 'muted', cancelled_companion: 'muted', refunded: 'muted', reported: 'sos',
};
export function StatusChip({ status, lapsed }: { status: Status; lapsed?: boolean }) {
  if (lapsed) return <Badge tone="muted">No reply</Badge>;
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function RuleNote({ className = '' }: { className?: string }) {
  return (
    <p className={`flex gap-2 rounded-2xl bg-teal-50 p-3.5 text-sm text-ink ${className}`}>
      <Icon name="shield" className="mt-0.5 size-4 shrink-0 text-teal" />
      <span>Outings are public and platonic. Requests for anything else end your account.</span>
    </p>
  );
}

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-display-s">{title}</h1>
      {children && <div className="mt-2 text-ink-2">{children}</div>}
    </header>
  );
}

export function Empty({ icon, art, title, children }: { icon: IconName; art?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className={`card flex flex-col items-center gap-2 p-8 text-center ${art ? 'bg-cream' : ''}`}>
      {art
        ? <Image src={art} alt="" width={600} height={600} sizes="240px" className="mb-2 w-56 max-w-full" />
        : <Icon name={icon} className="size-8 text-teal" />}
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}
