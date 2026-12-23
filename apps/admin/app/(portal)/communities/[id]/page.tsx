import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { CommunityForm } from '@/components/community-form';
import { History } from '@/components/review';
import { Table } from '@/components/ui';
import { saveMember } from '@/lib/catalog-actions';
import { loadRecord } from '@/lib/listing';
import type { CommunityDetail } from '@/lib/types';
import { COMMUNITY_KINDS, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Community' };

export default async function CommunityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { members, history, ...community } = await loadRecord<CommunityDetail>(
    'communities',
    (await params).id,
  );
  return (
    <>
      <h1>{community.name}</h1>
      <p>
        {word(COMMUNITY_KINDS, community.kind)} with {community.memberCount}{' '}
        members. A community that is not needed any more is set to Removed.
      </p>
      <CommunityForm key={JSON.stringify(community)} community={community} />
      <h2>Members</h2>
      <Table head={['Name', 'What they may do']} empty="No member yet.">
        {members.map((m) => (
          <tr key={m.id}>
            <td>{m.displayName}</td>
            <td>
              <ActionForm action={saveMember} className="inline">
                <input type="hidden" name="id" value={community.id} />
                <input type="hidden" name="memberId" value={m.id} />
                <select
                  name="role"
                  defaultValue={m.role}
                  aria-label={`Role of ${m.displayName}`}
                >
                  <option value="member">Member</option>
                  <option value="administrator">Runs it too</option>
                </select>
                <select
                  name="status"
                  defaultValue={m.status === 'ACTIVE' ? 'ACTIVE' : 'REMOVED'}
                  aria-label={`Status of ${m.displayName}`}
                >
                  <option value="ACTIVE">In the community</option>
                  <option value="REMOVED">Not in the community</option>
                </select>
                <button>Save</button>
              </ActionForm>
            </td>
          </tr>
        ))}
      </Table>
      <div style={{ marginTop: 32 }}>
        <History entries={history} />
      </div>
    </>
  );
}
