import Image from 'next/image';
import type { ActivityKey } from '@/lib/data';
import { Icon } from './icons';

// The owner's drawings, used the same way everywhere: a sky per activity, the person's city, and one object in front.
export type ThingKey = ActivityKey | 'everyone';

/** The light over the city for each activity. Dark text passes on all of them. */
export const SKY: Record<ThingKey, string> = { everyone: '#FEF1E2', cafe: '#FFE6C7', walk: '#D9EEF3', event: '#F7DDE8', shopping: '#FBEDB9', sports: '#DAF0DB', practice: '#E4E3F6' };

/** Cities with a drawing of their own. */
export const hasDrawing = (city?: string) => city === 'jaipur' || city === 'hanumangarh';

/** The object that stands for an activity. */
export function Thing({ k, className = '', sizes, preload }: { k: ThingKey; className?: string; sizes: string; preload?: boolean }) {
  // ponytail: practice has no drawing yet. When public/images/explore/practice.webp arrives, delete this line.
  if (k === 'practice') return <span className={`grid place-items-center ${className}`}><Icon name="chat" className="size-4/5 fill-surface text-teal" /></span>;
  return <Image src={`/images/explore/${k}.webp`} alt="" width={720} height={720} sizes={sizes} preload={preload} className={`object-contain ${className}`} />;
}

/** The object on its own sky, for lists. */
export function ThingTile({ k, className = 'size-20 rounded-2xl' }: { k: ThingKey; className?: string }) {
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center overflow-hidden ${className}`} style={{ backgroundColor: SKY[k] }}><Thing k={k} sizes="120px" className="size-[82%]" /></span>;
}

/** Sky and city, with the object in front when `thing` is set. */
export function Scene({ city, k, thing, className = '', children, ...rest }: { city?: string; k: ThingKey; thing?: boolean; className?: string; children?: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`relative overflow-clip ${className}`} style={{ backgroundColor: SKY[k] }} {...rest}>
      {hasDrawing(city) && <Image src={`/images/explore/bg-${city}.webp`} alt="" width={1536} height={1024} sizes="480px" className="absolute -bottom-6 left-0 w-full opacity-75" />}
      {thing && <Thing k={k} sizes="180px" className="absolute right-4 bottom-8 size-40" />}
      {children}
    </div>
  );
}

/** Round white way back, on top of a scene. */
export const BACK = 'absolute top-3 left-(--gutter) inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface pr-4 pl-3 text-sm font-semibold text-ink shadow-thumb transition-[scale] duration-(--dur-short) active:scale-[0.96]';
/** What lies on a scene and holds the rest of the screen. */
export const SHEET = 'relative -mt-6 rounded-t-[1.75rem] bg-paper';
