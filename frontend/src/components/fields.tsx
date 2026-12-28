// Form fields. Plain inputs for text, and React Aria for the select, combo box and
// date fields, which come with keyboard support and the en-US formats built in.

import {
  CalendarDate,
  CalendarDateTime,
  parseDate as parseCalendarDate,
  parseDateTime as parseCalendarDateTime,
} from '@internationalized/date';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  FieldError,
  Group,
  Heading,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select,
  SelectValue,
} from 'react-aria-components';
import { Icon } from './Icon';

export function FieldShell({
  label,
  optional,
  error,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  optional?: boolean;
  error?: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className={error ? 'field invalid' : 'field'}>
      <label htmlFor={htmlFor}>
        {label}
        {optional ? <span className="optional"> (optional)</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <span className="field-hint" id={`${htmlFor}-hint`}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="field-error" id={`${htmlFor}-error`}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

type TextProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  optional?: boolean;
  error?: string;
  hint?: string;
};

export const TextField = forwardRef<HTMLInputElement, TextProps>(function TextField(
  { label, optional, error, hint, id, ...input },
  ref,
) {
  const fallback = useId();
  const fieldId = id ?? fallback;
  return (
    <FieldShell label={label} optional={optional} error={error} hint={hint} htmlFor={fieldId}>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        {...input}
      />
    </FieldShell>
  );
});

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; optional?: boolean; error?: string };

export const TextAreaField = forwardRef<HTMLTextAreaElement, AreaProps>(function TextAreaField(
  { label, optional, error, id, ...area },
  ref,
) {
  const fallback = useId();
  const fieldId = id ?? fallback;
  return (
    <FieldShell label={label} optional={optional} error={error} htmlFor={fieldId}>
      <textarea
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        {...area}
      />
    </FieldShell>
  );
});

export function MoneyField({ label, error, ...input }: TextProps) {
  const id = useId();
  return (
    <FieldShell label={label} error={error} htmlFor={id}>
      <div className="money-input">
        <span aria-hidden="true">$</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...input}
        />
      </div>
    </FieldShell>
  );
}

export function SelectField<K extends string>({
  label,
  value,
  onChange,
  options,
  error,
  isDisabled,
  renderOption,
}: {
  label: string;
  value: K | null;
  onChange: (value: K) => void;
  options: { key: K; name: string }[];
  error?: string;
  isDisabled?: boolean;
  renderOption?: (key: K) => ReactNode;
}) {
  return (
    <Select
      className="field"
      selectedKey={value}
      onSelectionChange={(key) => key !== null && onChange(key as K)}
      isInvalid={!!error}
      isDisabled={isDisabled}
    >
      <Label>{label}</Label>
      <Button className="select-button">
        <SelectValue />
        <Icon name="chevronDown" size={16} />
      </Button>
      <FieldError className="field-error">{error}</FieldError>
      <Popover className="popover">
        <ListBox className="listbox">
          {options.map((option) => (
            <ListBoxItem key={option.key} id={option.key} className="listbox-item" textValue={option.name}>
              {renderOption ? renderOption(option.key) : option.name}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}

function CalendarPopover() {
  return (
    <Popover className="popover">
      <Dialog className="calendar" aria-label="Choose a date">
        <Calendar>
          <header>
            <Button slot="previous" className="icon-btn" aria-label="Previous month">
              <Icon name="chevronLeft" size={16} />
            </Button>
            <Heading />
            <Button slot="next" className="icon-btn" aria-label="Next month">
              <Icon name="chevronRight" size={16} />
            </Button>
          </header>
          <CalendarGrid>{(date) => <CalendarCell date={date} />}</CalendarGrid>
        </Calendar>
      </Dialog>
    </Popover>
  );
}

/** Null when there's no date, or when it can't be read as one. */
function toCalendarDate(value: string | null): CalendarDate | null {
  try {
    return value ? parseCalendarDate(value) : null;
  } catch {
    return null;
  }
}

/** The same for a date and time, to the minute. */
function toCalendarDateTime(value: string | null): CalendarDateTime | null {
  try {
    return value ? parseCalendarDateTime(value.slice(0, 16)) : null;
  } catch {
    return null;
  }
}

/** A date field. Typed as 11/24/2026, the usual US form for typing (plan, risk 13). */
export function DateField({
  label,
  value,
  onChange,
  error,
  isDisabled,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
  isDisabled?: boolean;
}) {
  return (
    <DatePicker
      className="field"
      value={toCalendarDate(value)}
      onChange={(next) => onChange(next ? next.toString() : null)}
      isInvalid={!!error}
      isDisabled={isDisabled}
      shouldForceLeadingZeros
    >
      <Label>{label}</Label>
      <Group className="date-group">
        <DateInput className="date-input">
          {(segment) => <DateSegment segment={segment} className="date-segment" />}
        </DateInput>
        <Button className="icon-btn" aria-label="Open the calendar">
          <Icon name="calendar" size={16} />
        </Button>
      </Group>
      <FieldError className="field-error">{error}</FieldError>
      <CalendarPopover />
    </DatePicker>
  );
}

/** A date and time, for when an activity happened. */
export function DateTimeField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
}) {
  return (
    <DatePicker
      className="field"
      value={toCalendarDateTime(value)}
      granularity="minute"
      onChange={(next) => onChange(next ? `${next.toString().slice(0, 16)}:00` : null)}
      isInvalid={!!error}
      hideTimeZone
    >
      <Label>{label}</Label>
      <Group className="date-group">
        <DateInput className="date-input">
          {(segment) => <DateSegment segment={segment} className="date-segment" />}
        </DateInput>
        <Button className="icon-btn" aria-label="Open the calendar">
          <Icon name="calendar" size={16} />
        </Button>
      </Group>
      <FieldError className="field-error">{error}</FieldError>
      <CalendarPopover />
    </DatePicker>
  );
}

/** The Save and Cancel buttons at the bottom of a form. */
export function FormActions({
  saving,
  label = 'Save',
  onCancel,
}: {
  saving: boolean;
  label?: string;
  onCancel: () => void;
}) {
  return (
    <div className="dialog-actions">
      <button type="button" className="btn quiet" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn primary" disabled={saving}>
        {saving ? 'Saving…' : label}
      </button>
    </div>
  );
}
