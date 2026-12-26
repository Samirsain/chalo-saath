import Image from 'next/image';
import type { ActivityKey } from '@/lib/data';

// The owner's drawings, used the same way everywhere: a sky per activity, the person's city, and one object in front.
export type ThingKey = ActivityKey | 'everyone';

/** The light over the city for each activity. Dark text passes on all of them. */
export const SKY: Record<ThingKey, string> = { everyone: '#FEF1E2', cafe: '#FFE6C7', walk: '#D9EEF3', event: '#F7DDE8', shopping: '#FBEDB9', sports: '#DAF0DB', practice: '#E4E3F6' };

/** How big a city drawing the landing page asks for. Phones get a light one (20 to 31 KB, not 46). The same words in every place, so it is downloaded once. */
export const CITY_SIZES = '(min-width: 660px) 112vw, 400px';

/** Cities with a drawing of their own. */
export const hasDrawing = (city?: string) => city === 'jaipur' || city === 'hanumangarh';

/** The object that stands for an activity. */
export function Thing({ k, className = '', sizes, preload }: { k: ThingKey; className?: string; sizes: string; preload?: boolean }) {
  return <Image src={`/images/explore/${k}.webp`} alt="" width={720} height={720} sizes={sizes} preload={preload} className={`object-contain ${className}`} />;
}

/** An object standing on the ground with its name tag, as wide as --card. Used in a Rail. */
export function ThingStand({ k, name, on, preload }: { k: ThingKey; name: string; on: boolean; preload?: boolean }) {
  return (
    <span className="flex flex-col items-center">
      <span className="relative grid size-(--card) place-items-center">
        <span aria-hidden="true" className="absolute inset-x-[12%] bottom-0 h-[9%] rounded-[50%] bg-ink/15" />
        <Thing k={k} sizes="300px" preload={preload} className="relative mb-[3%] size-[97%]" />
      </span>
      <span className={`relative -mt-3 rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap shadow-thumb transition-colors duration-(--dur-short) ${on ? 'bg-deep text-accent-ink' : 'bg-surface text-ink'}`}>{name}</span>
    </span>
  );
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
