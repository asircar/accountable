// Picks an organization by typing part of its name. There can be thousands, so
// the server does the searching.

import { useMemo, useState } from 'react';
import { Button, ComboBox, FieldError, Group, Input, Label, ListBox, ListBoxItem, Popover, useFilter } from 'react-aria-components';
import { useOrganizationSearch } from '../api/organizations';
import { useDebounced } from '../lib/useDebounced';
import { Icon } from './Icon';

export interface Picked {
  id: number;
  name: string;
}

export function OrganizationPicker({
  value,
  onChange,
  error,
  label = 'Organization',
  optional = false,
  autoFocus,
}: {
  value: Picked | null;
  onChange: (value: Picked | null) => void;
  error?: string;
  label?: string;
  optional?: boolean;
  autoFocus?: boolean;
}) {
  // React Aria keeps the text in the field; this follows it to search with.
  const [input, setInput] = useState(value?.name ?? '');
  // The server searches after a short pause; until it answers, the list is also
  // narrowed here, so an older list never offers a choice that doesn't match.
  const { contains } = useFilter({ sensitivity: 'base' });
  const typed = input === value?.name ? '' : input;
  const settled = useDebounced(typed, 200);
  const search = useOrganizationSearch(settled);
  const searching = settled !== typed || search.isFetching;
  const items = useMemo(() => {
    const found = (search.data?.items ?? [])
      .map((o) => ({ id: o.id, name: o.name, sub: o.industry }))
      .filter((o) => !typed || contains(o.name, typed.trim()));
    if (value && !found.some((o) => o.id === value.id) && (!typed || contains(value.name, typed.trim()))) {
      found.unshift({ id: value.id, name: value.name, sub: null });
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
        if (item) onChange({ id: item.id, name: item.name });
      }}
      allowsEmptyCollection
      isInvalid={!!error}
      autoFocus={autoFocus}
    >
      <Label>
        {label}
        {optional ? <span className="optional"> (optional)</span> : null}
      </Label>
      <Group className="combo">
        <Input placeholder="Type to search" />
        {optional && value ? (
          <Button aria-label={`Remove ${value.name}`} onPress={() => onChange(null)}>
            <Icon name="close" size={14} />
          </Button>
        ) : null}
        <Button aria-label="Show organizations">
          <Icon name="chevronDown" size={16} />
        </Button>
      </Group>
      <FieldError className="field-error">{error}</FieldError>
      <Popover className="popover">
        <ListBox
          className="listbox"
          renderEmptyState={() => <div className="listbox-empty">{searching ? 'Searching…' : 'No organizations match.'}</div>}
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
