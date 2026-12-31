import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import { describe, expect, it, vi } from 'vitest';
import {
  DateField,
  DateTimeField,
  FormActions,
  MoneyField,
  SelectField,
  TextAreaField,
  TextField,
} from '../src/components/fields';

/** A date field that keeps what's chosen, as a form does, and reports each change. */
function showDate(Field: typeof DateField | typeof DateTimeField, start: string | null) {
  const onChange = vi.fn();
  function Kept() {
    const [value, setValue] = useState(start);
    return (
      <Field
        label="When"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    );
  }
  render(
    <I18nProvider locale="en-US">
      <Kept />
    </I18nProvider>,
  );
  return onChange;
}

function part(name: RegExp) {
  return screen.getByRole('spinbutton', { name });
}

describe('text fields', () => {
  it('names the input, marks it optional and describes it with its hint', () => {
    render(<TextField label="Website" optional hint="Such as example.com" />);
    const input = screen.getByRole('textbox', { name: /^Website ?\(optional\)$/ });
    expect(input).toHaveAccessibleDescription('Such as example.com');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('shows an error in place of the hint, and ties it to the input (GEN-14)', () => {
    render(<TextField label="Website" hint="Such as example.com" error="Enter a web address." />);
    const input = screen.getByRole('textbox', { name: 'Website' });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Enter a web address.');
    expect(screen.queryByText('Such as example.com')).toBeNull();
  });

  it('ties the errors of a text area and a money field to them too', () => {
    render(
      <>
        <TextAreaField label="Notes" error="Too long." />
        <MoneyField label="Value" error="Enter a value of $0 or more." />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveAccessibleDescription('Too long.');
    expect(screen.getByRole('textbox', { name: 'Value' })).toHaveAccessibleDescription('Enter a value of $0 or more.');
  });
});

describe('the select', () => {
  const options = [
    { key: 'lead' as const, name: 'Lead' },
    { key: 'customer' as const, name: 'Customer' },
  ];

  it('shows the chosen option and reports a new one', async () => {
    const onChange = vi.fn();
    render(<SelectField label="Status" value="lead" onChange={onChange} options={options} />);
    const select = screen.getByRole('button', { name: /Status$/ });
    expect(select).toHaveTextContent('Lead');
    await userEvent.click(select);
    await userEvent.click(await screen.findByRole('option', { name: 'Customer' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('customer');
  });

  it('shows its error', () => {
    render(<SelectField label="Status" value="lead" onChange={vi.fn()} options={options} error="Pick one." />);
    expect(screen.getByText('Pick one.')).toBeInTheDocument();
  });
});

describe('the date field', () => {
  it('shows a date the way it is typed in the US (GEN-10)', () => {
    showDate(DateField, '2026-11-04');
    expect(screen.getByRole('group', { name: 'When' })).toHaveTextContent('11/04/2026');
  });

  it('reports a typed date once it is complete', async () => {
    const onChange = showDate(DateField, null);
    await userEvent.click(part(/month/));
    await userEvent.keyboard('12022026');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-02');
  });

  it('reports a day picked from the calendar', async () => {
    const onChange = showDate(DateField, '2026-11-24');
    await userEvent.click(screen.getByRole('button', { name: /Open the calendar/ }));
    const calendar = await screen.findByRole('dialog', { name: /Choose a date/ });
    await userEvent.click(within(calendar).getByRole('button', { name: 'Next month' }));
    await userEvent.click(within(calendar).getByRole('button', { name: /December 15, 2026/ }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-15');
  });

  it('is empty when its value is not a date', () => {
    showDate(DateField, 'soon');
    expect(screen.getByRole('group', { name: 'When' })).toHaveTextContent('mm/dd/yyyy');
  });
});

describe('the date and time field', () => {
  it('shows both, US style', () => {
    showDate(DateTimeField, '2026-11-24T15:30:00');
    expect(part(/month/)).toHaveTextContent('11');
    expect(part(/day/)).toHaveTextContent('24');
    expect(part(/hour/)).toHaveTextContent('3');
    expect(part(/minute/)).toHaveTextContent('30');
    expect(part(/AM\/PM/)).toHaveTextContent('PM');
  });

  it('reports a new time to the minute, as the API takes it', async () => {
    const onChange = showDate(DateTimeField, '2026-11-24T15:30:00');
    await userEvent.click(part(/minute/));
    await userEvent.keyboard('{ArrowUp}');
    expect(onChange).toHaveBeenLastCalledWith('2026-11-24T15:31:00');
  });

  it('is empty when its value is not a time', () => {
    showDate(DateTimeField, 'yesterday');
    expect(part(/month/)).toHaveTextContent('mm');
    expect(part(/hour/)).toHaveTextContent('––');
  });
});

describe('the form buttons', () => {
  it("can't save twice at once, but can still cancel", async () => {
    const onCancel = vi.fn();
    const { rerender } = render(<FormActions saving={false} onCancel={onCancel} />);
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    rerender(<FormActions saving onCancel={onCancel} />);
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
