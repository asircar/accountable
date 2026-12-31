import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useSaveDeal } from '../api/deals';
import type { Deal, DealSaved } from '../api/types';
import { addDaysISO, centsToDollarsInput, dollarsToCents, todayISO } from '../lib/format';
import { isOpen, probabilityFor, STAGES, usualProbability, type Stage } from '../lib/stages';
import { StageBadge } from './StageBadge';
import { ContactPicker } from './ContactPicker';
import { DateField, FormActions, MoneyField, SelectField, TextField } from './fields';
import { showServerErrors } from './formErrors';
import { OrganizationPicker, type Picked } from './OrganizationPicker';

/** The new-deal form fills in a close date 30 days from today (concern 9). */
export const NEW_DEAL_CLOSE_DAYS = 30;

export const dealSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name for the deal.'),
  organization: z
    .object({ id: z.number(), name: z.string() })
    .nullable()
    .refine((v) => Boolean(v), 'Choose an organization.'),
  main_contact: z.object({ id: z.number(), name: z.string(), organization_id: z.number().nullable() }).nullable(),
  stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
  value: z.string().refine((v) => dollarsToCents(v) !== null, 'Enter a value of $0 or more.'),
  probability: z
    .string()
    .refine((v) => /^\d{1,3}$/.test(v.trim()) && Number(v) <= 100, 'Enter a probability from 0 to 100%.'),
  close_date: z
    .string()
    .nullable()
    .refine((v) => Boolean(v), 'Choose a close date.'),
});
export type DealValues = z.infer<typeof dealSchema>;

export function dealDefaults(
  deal: Deal | null,
  start: { stage?: Stage; organization?: Picked | null; today?: string } = {},
): DealValues {
  const today = start.today ?? todayISO();
  if (deal) {
    return {
      name: deal.name,
      organization:
        deal.organization_id && deal.organization_name
          ? { id: deal.organization_id, name: deal.organization_name }
          : null,
      main_contact:
        deal.main_contact_id && deal.main_contact_name
          ? {
              id: deal.main_contact_id,
              name: deal.main_contact_name,
              organization_id: deal.main_contact_organization_id,
            }
          : null,
      stage: deal.stage,
      value: centsToDollarsInput(deal.value_cents),
      probability: String(deal.probability),
      close_date: deal.close_date,
    };
  }
  const stage = start.stage ?? 'new';
  return {
    name: '',
    organization: start.organization ?? null,
    main_contact: null,
    stage,
    value: '',
    probability: String(usualProbability(stage)),
    close_date: isOpen(stage) ? addDaysISO(today, NEW_DEAL_CLOSE_DAYS) : today,
  };
}

/** What changes in the form when a stage is chosen: its usual probability, and today's date for Won or Lost (DEAL-4, DEAL-5). */
export function onStageChosen(values: Pick<DealValues, 'stage' | 'close_date'>, stage: Stage, today = todayISO()) {
  return {
    probability: String(usualProbability(stage)),
    close_date: isOpen(stage) ? values.close_date : today,
  };
}

/** The deal's main contact now works somewhere else (concern 3). */
export function mainContactMoved(
  deal: Pick<Deal, 'main_contact_id' | 'main_contact_organization_id' | 'organization_id'>,
): boolean {
  return (
    deal.main_contact_id !== null &&
    deal.organization_id !== null &&
    deal.main_contact_organization_id !== deal.organization_id
  );
}

/** A main contact who doesn't work at a newly chosen organization is cleared (concern 3). */
export function contactAfterOrganizationChange(contact: DealValues['main_contact'], organization: Picked | null) {
  if (!contact || !organization) return null;
  return contact.organization_id === organization.id ? contact : null;
}

export function DealForm({
  deal,
  stage,
  organization,
  onSaved,
  onCancel,
}: {
  deal: Deal | null;
  /** For a new deal added in a pipeline column. */
  stage?: Stage;
  /** For a new deal added from an organization's page. */
  organization?: Picked | null;
  onSaved: (saved: DealSaved) => void;
  onCancel: () => void;
}) {
  const save = useSaveDeal();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, setValue, getValues, formState } = useForm<DealValues>({
    resolver: zodResolver(dealSchema),
    defaultValues: dealDefaults(deal, { stage, organization }),
  });
  const errors = formState.errors;
  const chosenStage = useWatch({ control, name: 'stage' });
  const chosenOrganization = useWatch({ control, name: 'organization' });
  const closed = !isOpen(chosenStage);

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: deal?.id ?? null,
        values: {
          name: values.name.trim(),
          organization_id: values.organization?.id ?? null,
          main_contact_id: values.main_contact?.id ?? null,
          stage: values.stage,
          value_cents: dollarsToCents(values.value) ?? 0,
          probability: probabilityFor(values.stage, Number(values.probability)),
          close_date: values.close_date!,
        },
      });
      onSaved(saved);
    } catch (error) {
      setFormError(
        showServerErrors(error, setError, {
          name: 'name',
          organization_id: 'organization',
          main_contact_id: 'main_contact',
          stage: 'stage',
          value_cents: 'value',
          probability: 'probability',
          close_date: 'close_date',
        }),
      );
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      {formError ? (
        <p className="form-error" role="alert">
          {formError}
        </p>
      ) : null}
      {/* eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the dialog as it opens */}
      <TextField label="Name" autoFocus autoComplete="off" error={errors.name?.message} {...register('name')} />
      {deal && deal.organization_id === null ? (
        <p className="warning" role="note">
          This deal's organization was deleted. Choose one to save it.
        </p>
      ) : null}
      {deal && mainContactMoved(deal) ? (
        <p className="warning" role="note">
          {deal.main_contact_name} no longer works at {deal.organization_name}. Choose a main contact who does, or none.
        </p>
      ) : null}
      <Controller
        control={control}
        name="organization"
        render={({ field, fieldState }) => (
          <OrganizationPicker
            value={field.value}
            onChange={(next) => {
              field.onChange(next);
              setValue('main_contact', contactAfterOrganizationChange(getValues('main_contact'), next));
            }}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="main_contact"
        render={({ field, fieldState }) => (
          <ContactPicker
            organization={chosenOrganization}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <div className="form-row">
        <Controller
          control={control}
          name="stage"
          render={({ field, fieldState }) => (
            <StageSelect
              value={field.value}
              error={fieldState.error?.message}
              onChange={(next) => {
                field.onChange(next);
                const changes = onStageChosen(getValues(), next);
                setValue('probability', changes.probability, { shouldValidate: true });
                setValue('close_date', changes.close_date, { shouldValidate: true });
              }}
            />
          )}
        />
        <MoneyField label="Value" error={errors.value?.message} placeholder="0" {...register('value')} />
      </div>
      <div className="form-row">
        <TextField
          label="Probability of close (%)"
          inputMode="numeric"
          className="mono"
          autoComplete="off"
          disabled={closed}
          hint={
            closed
              ? `Always ${chosenStage === 'won' ? '100' : '0'}% when ${chosenStage === 'won' ? 'won' : 'lost'}`
              : undefined
          }
          error={errors.probability?.message}
          {...register('probability')}
        />
        <Controller
          control={control}
          name="close_date"
          render={({ field, fieldState }) => (
            <DateField
              label={closed ? 'Close date' : 'Expected close date'}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>
      <FormActions saving={save.isPending} label={deal ? 'Save' : 'Add deal'} onCancel={onCancel} />
    </form>
  );
}

function StageSelect({ value, onChange, error }: { value: Stage; onChange: (stage: Stage) => void; error?: string }) {
  return (
    <SelectField<Stage>
      label="Stage"
      value={value}
      onChange={onChange}
      options={STAGES.map((s) => ({ key: s.key, name: s.name }))}
      error={error}
      renderOption={(key) => <StageBadge stage={key} />}
    />
  );
}
