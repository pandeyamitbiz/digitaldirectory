import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { Check, DeleteForm, Switch } from '@/components/ui';
import { addSource, changeSource, setPermission } from '@/lib/actions';
import { api, currentAdmin } from '@/lib/api';
import type { DataSource, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Sources' };

export default async function Sources() {
  const [{ items }, me] = await Promise.all([
    api<Page<DataSource>>('/admin/data-sources'),
    currentAdmin(),
  ]);
  const mayChange = me.permissions.includes('data.import');
  return (
    <>
      <h1>Sources</h1>
      <p>
        Nothing from a source can be public until its permission is recorded
        here.
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Source</th>
              <th>What it allows</th>
              <th>Permission to publish</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.name}</strong>
                  <br />
                  {s.url ? (
                    <a href={s.url} rel="noreferrer" target="_blank">
                      {s.url}
                    </a>
                  ) : null}
                  <small>Check every {s.reviewIntervalDays} days</small>
                  {s.isActive ? null : <Switch on={false} no="Switched off" />}
                  {mayChange ? (
                    <details>
                      <summary>Edit</summary>
                      <ActionForm action={changeSource} key={JSON.stringify(s)}>
                        <input type="hidden" name="id" value={s.id} />
                        <SourceText source={s} />
                        <Check
                          name="isActive"
                          label="New records may use it"
                          on={s.isActive}
                        />
                        <button>Save</button>
                      </ActionForm>
                      <DeleteForm record="source" id={s.id}>
                        This works only when no record came from {s.name}.
                      </DeleteForm>
                    </details>
                  ) : null}
                </td>
                <td>{s.permittedUse}</td>
                <td>
                  <span
                    className={`status ${s.publishAllowed ? 'PUBLISHED' : 'PENDING_REVIEW'}`}
                  >
                    {s.publishAllowed ? 'Given' : 'Not given'}
                  </span>
                  {s.permissionReference ? (
                    <p>{s.permissionReference}</p>
                  ) : null}
                  {mayChange ? (
                    <details>
                      <summary>
                        {s.publishAllowed
                          ? 'Withdraw permission'
                          : 'Record permission'}
                      </summary>
                      <ActionForm
                        action={setPermission}
                        key={String(s.publishAllowed)}
                      >
                        <input type="hidden" name="id" value={s.id} />
                        {s.publishAllowed ? (
                          <p>
                            All public listings from this source are suspended
                            at once.
                          </p>
                        ) : null}
                        <label>
                          {s.publishAllowed
                            ? 'Why'
                            : 'Who gave permission, how and when'}
                          <input
                            name="reference"
                            minLength={s.publishAllowed ? 3 : 10}
                            maxLength={500}
                            required
                          />
                        </label>
                        <button
                          name="decision"
                          value={s.publishAllowed ? 'WITHDRAW' : 'ALLOW'}
                        >
                          {s.publishAllowed
                            ? 'Withdraw and suspend listings'
                            : 'Record permission'}
                        </button>
                      </ActionForm>
                    </details>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {mayChange ? (
        <>
          <h2>Add a source</h2>
          <ActionForm action={addSource} key={items.length}>
            <label>
              Kind
              <select name="kind">
                <option value="OFFICIAL_WEBSITE">Official website</option>
                <option value="OFFICIAL_DOCUMENT">
                  Official letter or document
                </option>
                <option value="OWNER">The business itself</option>
                <option value="FIELD_VISIT">Visited in person</option>
                <option value="LICENSED_DATASET">Licensed dataset</option>
              </select>
            </label>
            <SourceText />
            <button className="primary">Add</button>
          </ActionForm>
        </>
      ) : null}
    </>
  );
}

function SourceText({ source }: { source?: DataSource }) {
  return (
    <>
      <label>
        Name
        <input
          name="name"
          defaultValue={source?.name}
          minLength={2}
          maxLength={200}
          required
        />
      </label>
      <label>
        Website
        <input
          name="url"
          type="url"
          defaultValue={source?.url}
          placeholder="https://"
        />
      </label>
      <label>
        What it allows
        <input
          name="permittedUse"
          defaultValue={source?.permittedUse}
          minLength={3}
          maxLength={1000}
          required
        />
      </label>
      <label>
        Check its records every … days
        <input
          name="reviewIntervalDays"
          type="number"
          min={1}
          max={730}
          defaultValue={source?.reviewIntervalDays ?? 180}
          required
        />
      </label>
    </>
  );
}
