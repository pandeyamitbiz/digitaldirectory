import { saveRole } from '@/lib/access-actions';
import type { Role, Roles } from '@/lib/types';
import { ActionForm } from './action-form';
import { Check } from './ui';

export function RoleForm({
  role,
  permissions,
}: {
  role?: Role;
  permissions: Roles['permissions'];
}) {
  return (
    <ActionForm action={saveRole} className="wide">
      <div className="columns">
        <label>
          Name
          <input
            name="name"
            defaultValue={role?.name}
            minLength={2}
            maxLength={80}
            required
          />
        </label>
        {role ? (
          <input type="hidden" name="id" value={role.id} />
        ) : (
          <label>
            Key <small>Small letters and _. It never changes.</small>
            <input
              name="key"
              pattern="[a-z][a-z_]{2,40}"
              title="Small letters and _"
              required
            />
          </label>
        )}
      </div>
      <h2>What it may do</h2>
      <div className="checks">
        {permissions.map((p) => (
          <Check
            key={p.key}
            name="permissions"
            value={p.key}
            label={p.description}
            on={role?.permissions.includes(p.key)}
          />
        ))}
      </div>
      <p>
        <button className="primary">Save the role</button>
      </p>
    </ActionForm>
  );
}
