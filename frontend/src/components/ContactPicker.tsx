// Picks a deal's main contact. Only the chosen organization's contacts are offered
// (DEAL-2), and a deal with no organization can't have one yet.

import { useMemo, useState } from 'react';
import {
  Button,
  ComboBox,
  FieldError,
  Group,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  useFilter,
} from 'react-aria-components';
import { useContactSearch } from '../api/contacts';
import { useDebounced } from '../lib/useDebounced';
import { Icon } from './Icon';
import type { Picked } from './OrganizationPicker';

export interface PickedContact extends Picked {
  organization_id: number | null;
}

export function ContactPicker({
  organization,
  value,
  onChange,
  error,
}: {
  organization: Picked | null;
  value: PickedContact | null;
  onChange: (value: PickedContact | null) => void;
  error?: string;
}) {
  // React Aria keeps the text in the field; this follows it to search with.
  const [input, setInput] = useState(value?.name ?? '');
  // The server searches after a short pause; until it answers, the list is also
  // narrowed here, so an older list never offers a choice that doesn't match.
  const { contains } = useFilter({ sensitivity: 'base' });
  const typed = input === value?.name ? '' : input;
  const settled = useDebounced(typed, 200);
  const search = useContactSearch(organization?.id ?? null, settled);
  const searching = settled !== typed || search.isFetching;
  const items = useMemo(() => {
    const found = (search.data?.items ?? [])
      .map((c) => ({ id: c.id, name: c.name, sub: c.job_title, organization_id: c.organization_id }))
      .filter((c) => !typed || contains(c.name, typed.trim()) || contains(c.sub ?? '', typed.trim()));
    if (value && !found.some((c) => c.id === value.id) && (!typed || contains(value.name, typed.trim()))) {
      found.unshift({ ...value, sub: null });
    }
    return found;
  }, [search.data, value, typed, contains]);

  return (
    <ComboBox
      className="field"
      items={items}
      selectedKey={value?.id ?? null}
      defaultInputValue={value?.name ?? ''}
      onInputChange={setInput}
      onSelectionChange={(key) => {
        if (key === null) return;
        const item = items.find((i) => i.id === Number(key));
        if (item) onChange({ id: item.id, name: item.name, organization_id: item.organization_id });
      }}
      allowsEmptyCollection
      isInvalid={!!error}
      isDisabled={organization === null}
    >
      <Label>
        Main contact<span className="optional"> (optional)</span>
      </Label>
      <Group className="combo">
        <Input placeholder={organization ? 'Type to search' : 'Choose an organization first'} />
        {value ? (
          <Button aria-label={`Remove ${value.name}`} onPress={() => onChange(null)}>
            <Icon name="close" size={14} />
          </Button>
        ) : null}
        <Button aria-label="Show contacts">
          <Icon name="chevronDown" size={16} />
        </Button>
      </Group>
      <FieldError className="field-error">{error}</FieldError>
      <Popover className="popover">
        <ListBox
          className="listbox"
          renderEmptyState={() => (
            <div className="listbox-empty">
              {searching ? 'Searching…' : `No contacts at ${organization?.name ?? 'this organization'} match.`}
            </div>
          )}
        >
          {(item: { id: number; name: string; sub: string | null }) => (
            <ListBoxItem id={item.id} className="listbox-item" textValue={item.name}>
              <span>{item.name}</span>
              {item.sub ? <small>{item.sub}</small> : null}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}
