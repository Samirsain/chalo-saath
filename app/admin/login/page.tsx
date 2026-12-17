import { Icon } from '@/components/icons';
import { Logo } from '@/components/ui';
import { adminLogin } from '../actions';

export const metadata = { title: 'Admin sign in' };

export default async function AdminLogin({ searchParams }: PageProps<'/admin/login'>) {
  const e = (await searchParams).e;
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-(--gutter) md:fixed md:inset-0 md:z-(--z-modal)">
      <form action={adminLogin} className="w-full max-w-sm rounded-xl bg-surface p-6 shadow-[0_16px_48px_-20px_color-mix(in_oklab,var(--color-ink)_30%,transparent)]">
        <Logo size={32} />
        <h1 className="mt-6 flex items-center gap-2 text-section"><Icon name="lock" className="size-5 text-teal" />Admin console</h1>
        <p className="mt-1 text-sm text-muted">Staff only. Enter the admin password.</p>
        <label className="mt-5 block"><span className="label">Password</span>
          <input className="field min-h-12" type="password" name="password" autoComplete="current-password" required aria-invalid={!!e} aria-describedby={e ? 'admin-err' : undefined} />
        </label>
        {e && <p id="admin-err" role="alert" className="mt-2 text-sm text-error">{e === 'unset' ? 'The admin password isn’t set on this server yet.' : 'That password isn’t right.'}</p>}
        <button className="btn-primary mt-4 min-h-12 w-full">Sign in</button>
      </form>
    </div>
  );
}
