import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useSaveContact } from '../api/contacts';
import type { Contact, ContactDetail } from '../api/types';
import { STATUSES, type Status } from '../lib/stages';
import { FormActions, SelectField, TextField } from './fields';
import { showServerErrors } from './formErrors';
import { OrganizationPicker, type Picked } from './OrganizationPicker';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter the contact's name."),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || EMAIL.test(v), 'Enter an email address like name@example.com.'),
  phone: z.string(),
  job_title: z.string(),
  organization: z.object({ id: z.number(), name: z.string() }).nullable(),
  status: z.enum(['lead', 'qualified', 'customer']),
});
type Values = z.infer<typeof contactSchema>;

function contactDefaults(contact: Contact | null, organization: Picked | null): Values {
  if (contact) {
    return {
      name: contact.name,
      email: contact.email ?? '',
      phone: contact.phone ?? '',
      job_title: contact.job_title ?? '',
      organization:
        contact.organization_id && contact.organization_name
          ? { id: contact.organization_id, name: contact.organization_name }
          : null,
      status: contact.status,
    };
  }
  return { name: '', email: '', phone: '', job_title: '', organization, status: 'lead' };
}

export function ContactForm({
  contact,
  organization,
  onSaved,
  onCancel,
}: {
  contact: Contact | null;
  /** For a new contact added from an organization's page. */
  organization?: Picked | null;
  onSaved: (saved: ContactDetail) => void;
  onCancel: () => void;
}) {
  const save = useSaveContact();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, organization ?? null),
  });
  const errors = formState.errors;

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: contact?.id ?? null,
        values: {
          name: values.name.trim(),
          email: values.email.trim() || null,
          phone: values.phone.trim() || null,
          job_title: values.job_title.trim() || null,
          organization_id: values.organization?.id ?? null,
          status: values.status,
        },
      });
      onSaved(saved);
    } catch (error) {
      setFormError(
        showServerErrors(error, setError, {
          name: 'name',
          email: 'email',
          phone: 'phone',
          job_title: 'job_title',
          organization_id: 'organization',
          status: 'status',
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
      <div className="form-row">
        <TextField
          label="Email"
          optional
          type="email"
          autoComplete="off"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Phone"
          optional
          type="tel"
          autoComplete="off"
          error={errors.phone?.message}
          {...register('phone')}
        />
      </div>
      <div className="form-row">
        <TextField
          label="Job title"
          optional
          autoComplete="off"
          error={errors.job_title?.message}
          {...register('job_title')}
        />
        <Controller
          control={control}
          name="status"
          render={({ field, fieldState }) => (
            <SelectField<Status>
              label="Status"
              value={field.value}
              onChange={field.onChange}
              options={STATUSES}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>
      <Controller
        control={control}
        name="organization"
        render={({ field, fieldState }) => (
          <OrganizationPicker
            optional
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <FormActions saving={save.isPending} label={contact ? 'Save' : 'Add contact'} onCancel={onCancel} />
    </form>
  );
}
