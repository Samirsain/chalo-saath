'use client';
import { companion } from '@/lib/data';
import { useDemo } from '@/lib/store';

export type Section = 'bio' | 'languages' | 'rates' | 'hours' | 'accept';
export type Step = { label: string; note: string; done: boolean; tab: 'Posts' | 'Details'; open?: Section };

/** What a new companion still has to do before our team can approve them. Read from the saved profile, so each step ticks itself off. */
export function useSteps(): { steps: Step[]; left: number; next?: Step; approved: boolean } {
  const { profile, media = [], me: ids, live, companionLive } = useDemo();
  const mine = media.filter(p => p.owner === 'companion' && p.status !== 'rejected');
  const posts = mine.filter(p => p.kind === 'post').length;
  const steps: Step[] = [
    { label: 'Add your profile picture', note: 'A clear, recent photo of your face', done: mine.some(p => p.kind === 'avatar') || !!companion(ids.companion)?.photo, tab: 'Posts' },
    { label: 'Share 3 photos', note: posts ? `${posts} of 3 added` : 'Fully clothed, in normal settings', done: posts >= 3, tab: 'Posts' },
    { label: 'Write your bio', note: 'What you enjoy, and what you know well', done: profile.bio.trim().length > 0, tab: 'Details', open: 'bio' },
    { label: 'Choose your languages', note: 'Customers filter by language', done: profile.languages.length > 0, tab: 'Details', open: 'languages' },
    { label: 'Choose activities and rates', note: 'You keep the full amount for now', done: Object.keys(profile.rates).length > 0, tab: 'Details', open: 'rates' },
    { label: 'Set your weekly hours', note: 'Requests come only inside these hours', done: profile.availability.some(Boolean), tab: 'Details', open: 'hours' },
  ];
  return { steps, left: steps.filter(s => !s.done).length, next: steps.find(s => !s.done), approved: !!companionLive || !live };
}

export const stepHref = (s: Step) => `/partner/profile?tab=${s.tab}${s.open ? `&open=${s.open}` : ''}`;

export function Progress({ done, of }: { done: number; of: number }) {
  return <div className="h-1.5 overflow-hidden rounded-full bg-paper-3" aria-hidden="true"><div className="h-full origin-left rounded-full bg-teal transition-transform duration-(--dur-long) ease-out" style={{ transform: `scaleX(${done / of})` }} /></div>;
}
