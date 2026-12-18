import { Gate } from '@/components/gate';
import { OutingDetail } from './outing-detail';

export const metadata = { title: 'Outing' };

export default async function Page({ params, searchParams }: PageProps<'/outings/[id]'>) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const side = sp.as === 'companion' ? 'companion' : 'customer';
  // Either person opens this link; the screen works out the side from the booking itself.
  return <Gate title="Your outing" next={`/outings/${id}`}><OutingDetail id={id} side={side} /></Gate>;
}
