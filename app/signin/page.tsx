import { Suspense } from 'react';
import { SignIn } from './sign-in';

export const metadata = { title: 'Sign in' };

// Prebuilt: the address is read in the browser, so a tap on "Find a companion" never waits for a server.
export default function Page() {
  return <Suspense fallback={<div className="min-h-dvh" />}><SignIn /></Suspense>;
}
