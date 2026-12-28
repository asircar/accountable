// Logs a note, call or email, with an optional follow-up date (ACT-1, ACT-2).

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useLogActivity, useUpdateActivity, type TimelineOwner } from '../api/activities';
import type { TimelineEntry } from '../api/types';
import { toISODate } from '../lib/format';
import { DateField, DateTimeField, TextAreaField } from './fields';
import { showServerErrors } from './formErrors';
import { Icon } from './Icon';

export const KINDS = [
  { key: 'note', name: 'Note' },
  { key: 'call', name: 'Call' },
  { key: 'email', name: 'Email' },
] as const;

export const activitySchema = z.object({
  kind: z.enum(['note', 'call', 'email']),
  description: z.string().trim().min(1, 'Enter what happened or what needs doing.'),
  occurred_at: z
    .string()
    .nullable()
    .refine((v) => Boolean(v), 'Enter when it happened.'),
  follow_up_date: z.string().nullable(),
});
type Values = z.infer<typeof activitySchema>;

/** Now, to the minute, as the API takes it: "2026-11-25T15:30:00". */
export function nowLocal(now = new Date()): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${toISODate(now)}T${hh}:${mm}:00`;
}

function blank(): Values {
  return { kind: 'note', description: '', occurred_at: nowLocal(), follow_up_date: null };
}

export function ActivityForm({
  owner,
  activity,
  onSaved,
  onCancel,
}: {
  owner: TimelineOwner;
  /** An activity to edit; none to log a new one. */
  activity?: TimelineEntry;
  onSaved?: (saved: TimelineEntry) => void;
  onCancel?: () => void;
}) {
  const log = useLogActivity(owner);
  const update = useUpdateActivity();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(activitySchema),
    defaultValues: activity
      ? {
          kind: activity.kind === 'stage_change' ? 'note' : activity.kind,
          description: activity.description,
          occurred_at: activity.occurred_at,
          follow_up_date: activity.follow_up_date,
        }
      : blank(),
  });
  const saving = log.isPending || update.isPending;

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const body = {
      kind: values.kind,
      description: values.description.trim(),
      occurred_at: values.occurred_at!,
      follow_up_date: values.follow_up_date,
    };
    try {
      const saved = activity
        ? await update.mutateAsync({ id: activity.id, values: body })
        : await log.mutateAsync(body);
      if (!activity) reset(blank());
      onSaved?.(saved);
    } catch (error) {
      setFormError(
        showServerErrors(error, setError, {
          kind: 'kind',
          description: 'description',
          occurred_at: 'occurred_at',
          follow_up_date: 'follow_up_date',
        }),
      );
    }
  });

  return (
    <form
      className={activity ? 'form' : 'form log-form'}
      onSubmit={submit}
      noValidate
      aria-label={activity ? 'Edit activity' : 'Log an activity'}
    >
      {formError ? (
        <p className="form-error" role="alert">
          {formError}
        </p>
      ) : null}
      <Controller
        control={control}
        name="kind"
        render={({ field }) => (
          <RadioGroup
            className="segmented kind-picker"
            aria-label="Type"
            orientation="horizontal"
            value={field.value}
            onChange={field.onChange}
          >
            {KINDS.map((k) => (
              <Radio key={k.key} value={k.key}>
                <Icon name={k.key} size={15} />
                <span style={{ marginLeft: 6 }}>{k.name}</span>
              </Radio>
            ))}
          </RadioGroup>
        )}
      />
      <TextAreaField
        label={activity ? 'Description' : 'What happened, or what needs doing'}
        error={formState.errors.description?.message}
        rows={2}
        {...register('description')}
      />
      <div className="form-row">
        <Controller
          control={control}
          name="occurred_at"
          render={({ field, fieldState }) => (
            <DateTimeField
              label="When"
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="follow_up_date"
          render={({ field, fieldState }) => (
            <div className="follow-up-field">
              <DateField
                label="Follow up by (optional)"
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
              {field.value ? (
                <button type="button" className="btn quiet small" onClick={() => field.onChange(null)}>
                  No follow-up
                </button>
              ) : null}
            </div>
          )}
        />
      </div>
      <div className="dialog-actions" style={{ marginTop: 4 }}>
        {onCancel ? (
          <button type="button" className="btn quiet" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className="btn primary" disabled={saving}>
          {saving ? 'Saving…' : activity ? 'Save' : 'Log activity'}
        </button>
      </div>
    </form>
  );
}
