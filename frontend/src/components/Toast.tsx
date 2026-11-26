// Short messages after an action, such as "Northgate renewal won. Dana Ortiz is now
// a customer." A screen reader hears them, and each one goes after a few seconds.

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

type Tone = 'info' | 'error';
interface Message {
  id: number;
  text: string;
  tone: Tone;
}

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setMessages((all) => all.filter((m) => m.id !== id)), []);
  const show = useCallback(
    (text: string, tone: Tone = 'info') => {
      const id = nextId.current++;
      setMessages((all) => [...all.slice(-2), { id, text, tone }]);
      window.setTimeout(() => dismiss(id), tone === 'error' ? 9000 : 6000);
    },
    [dismiss],
  );
  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" role="region" aria-label="Messages">
        <div aria-live="polite" aria-atomic="false">
          {messages
            .filter((m) => m.tone === 'info')
            .map((m) => (
              <ToastItem key={m.id} message={m} onClose={() => dismiss(m.id)} />
            ))}
        </div>
        <div role="alert">
          {messages
            .filter((m) => m.tone === 'error')
            .map((m) => (
              <ToastItem key={m.id} message={m} onClose={() => dismiss(m.id)} />
            ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ message, onClose }: { message: Message; onClose: () => void }) {
  return (
    <div className={message.tone === 'error' ? 'toast error' : 'toast'} data-testid="toast">
      <span>{message.text}</span>
      <button type="button" onClick={onClose} aria-label="Close message">
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
