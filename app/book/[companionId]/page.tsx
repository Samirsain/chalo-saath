import { BookFlow } from './book-flow';

export const metadata = { title: 'Book an outing' };
// Only an empty shell is prebuilt: the companion loads in the browser, with the signed-in person's access.
export const generateStaticParams = () => [];

export default async function Page({ params }: PageProps<'/book/[companionId]'>) {
  return <BookFlow id={(await params).companionId} />;
}
