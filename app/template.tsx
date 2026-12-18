import { ViewTransition } from 'react';

// Screen changes: links tagged nav-forward slide in from the right, nav-back from the left, and tab switches fade. CSS in globals.css.
const MOVE = { 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'screen' };

export default function Template({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter={MOVE} exit={MOVE} default="none"><div>{children}</div></ViewTransition>;
}
