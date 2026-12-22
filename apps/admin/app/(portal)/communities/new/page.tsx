import type { Metadata } from 'next';
import { CommunityForm } from '@/components/community-form';

export const metadata: Metadata = { title: 'Add a community' };

export default function NewCommunity() {
  return (
    <>
      <h1>Add a community</h1>
      <CommunityForm />
    </>
  );
}
