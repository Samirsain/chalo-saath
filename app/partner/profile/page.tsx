import type { Section } from '../steps';
import { PartnerProfile } from './partner-profile';

export const metadata = { title: 'Your profile' };
const SECTIONS: Section[] = ['bio', 'languages', 'rates', 'hours', 'accept'];

export default async function Page({ searchParams }: PageProps<'/partner/profile'>) {
  const { tab, open } = await searchParams;
  return <PartnerProfile initial={tab === 'Details' || tab === 'Settings' ? tab : 'Posts'} initialOpen={SECTIONS.find(s => s === open) ?? ''} />;
}
