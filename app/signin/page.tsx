import { SignIn } from './sign-in';

export const metadata = { title: 'Sign in' };

export default async function Page({ searchParams }: PageProps<'/signin'>) {
  const next = (await searchParams).next;
  // Only same-site paths, never an open redirect.
  const safe = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/explore';
  return <SignIn next={safe} />;
}
