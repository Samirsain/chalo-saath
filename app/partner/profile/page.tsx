import { PartnerProfile } from './partner-profile';

export const metadata = { title: 'Your profile' };

export default async function Page({ searchParams }: PageProps<'/partner/profile'>) {
  const tab = (await searchParams).tab;
  return <PartnerProfile initial={tab === 'Edit' || tab === 'Settings' ? tab : 'Posts'} />;
}
