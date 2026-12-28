import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';

const PAUSE_MS = 300;

/** Finds rows as you type, after a short pause (TAB-1). */
export function SearchBox({
  value,
  onSearch,
  label,
}: {
  value: string;
  onSearch: (value: string) => void;
  label: string;
}) {
  const id = useId();
  const [text, setText] = useState(value);
  const [followed, setFollowed] = useState(value);

  // Follow the address when it changes from elsewhere, such as the Back button.
  if (value !== followed) {
    setFollowed(value);
    setText(value);
  }

  const latestOnSearch = useRef(onSearch);
  useEffect(() => {
    latestOnSearch.current = onSearch;
  }, [onSearch]);

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div className="search">
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <Icon name="search" size={16} />
      <input
        id={id}
        type="search"
        placeholder="Search"
        value={text}
        autoComplete="off"
        onChange={(event) => {
          const typed = event.target.value;
          setText(typed);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => latestOnSearch.current(typed), PAUSE_MS);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            window.clearTimeout(timer.current);
            latestOnSearch.current(text);
          }
        }}
      />
    </div>
  );
}
