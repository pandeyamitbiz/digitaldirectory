'use client';

import { useState } from 'react';
import type { Responsibility } from '@/lib/types';
import { Picker } from './picker';

/** The posts to turn to, in order, when nothing happens. */
export function EscalationFields({
  start,
}: {
  start: Responsibility['escalation'];
}) {
  const [steps, setSteps] = useState(() =>
    start.map(
      (step, key) =>
        ({ step, key }) as { step?: (typeof start)[number]; key: number },
    ),
  );
  return (
    <>
      {steps.map(({ step, key }, i) => (
        <div key={key} className="row">
          <Picker
            name="stepPost"
            label={`Step ${i + 1}: post`}
            what="post"
            start={
              step && { id: step.designation.id, label: step.designation.name }
            }
            required
          />
          <label>
            After how many days
            <input
              name="stepDays"
              type="number"
              min={0}
              max={365}
              defaultValue={step?.afterDays}
            />
          </label>
          <label>
            Note
            <input name="stepNote" defaultValue={step?.note} maxLength={300} />
          </label>
          <button
            type="button"
            style={{ marginBottom: 16 }}
            onClick={() => setSteps(steps.filter((s) => s.key !== key))}
          >
            Remove step {i + 1}
          </button>
        </div>
      ))}
      <button
        type="button"
        disabled={steps.length >= 10}
        onClick={() =>
          setSteps([
            ...steps,
            { key: Math.max(-1, ...steps.map((s) => s.key)) + 1 },
          ])
        }
      >
        Add a step
      </button>
    </>
  );
}
