import { OutingDetail } from './outing-detail';

export const metadata = { title: 'Outing' };

export default async function Page({ params, searchParams }: PageProps<'/outings/[id]'>) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  return <OutingDetail id={id} side={sp.as === 'companion' ? 'companion' : 'customer'} />;
}
