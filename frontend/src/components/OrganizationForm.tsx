import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useSaveOrganization } from '../api/organizations';
import type { Organization, OrganizationDetail } from '../api/types';
import { FormActions, TextAreaField, TextField } from './fields';
import { showServerErrors } from './formErrors';

export const organizationSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name for the organization.'),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
});
type Values = z.infer<typeof organizationSchema>;

export function OrganizationForm({
  organization,
  onSaved,
  onCancel,
}: {
  organization: Organization | null;
  onSaved: (saved: OrganizationDetail) => void;
  onCancel: () => void;
}) {
  const save = useSaveOrganization();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  });
  const errors = formState.errors;

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: organization?.id ?? null,
        values: {
          name: values.name.trim(),
          website: values.website.trim() || null,
          industry: values.industry.trim() || null,
          notes: values.notes.trim() || null,
        },
      });
      onSaved(saved);
    } catch (error) {
      setFormError(
        showServerErrors(error, setError, { name: 'name', website: 'website', industry: 'industry', notes: 'notes' }),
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
      <TextField label="Name" autoFocus error={errors.name?.message} {...register('name')} />
      <div className="form-row">
        <TextField label="Industry" optional error={errors.industry?.message} {...register('industry')} />
        <TextField
          label="Website"
          optional
          placeholder="example.com"
          error={errors.website?.message}
          {...register('website')}
        />
      </div>
      <TextAreaField label="Notes" optional error={errors.notes?.message} {...register('notes')} />
      <FormActions saving={save.isPending} label={organization ? 'Save' : 'Add organization'} onCancel={onCancel} />
    </form>
  );
}
