import { ProfileScreen } from './profile-view';

export const metadata = { title: 'Companion' };
// Only an empty shell is prebuilt: the profile loads in the browser, with the signed-in person's access.
export const generateStaticParams = () => [];

export default async function Page({ params }: PageProps<'/c/[id]'>) {
  return <ProfileScreen id={(await params).id} />;
}
