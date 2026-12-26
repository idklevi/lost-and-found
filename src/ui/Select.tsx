import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './Icon';

export interface Option { value: string; label: string }

interface Props {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}

/** A dropdown drawn by the site. Browsers do not let pages style the menu of a native select. */
export function Select({ label, value, options, onChange }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', when: 0 });
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));

  useEffect(() => {
    if (open) list.current?.children[at]?.scrollIntoView({ block: 'nearest' });
  }, [open, at]);

  // iPhones keep focus on the button when you tap elsewhere, so losing focus is not enough.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const show = () => { setAt(chosen); setOpen(true); };
  const pick = (i: number) => { onChange(options[i]!.value); setOpen(false); };

  function onKeyDown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const last = options.length - 1;
    const to = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: last }[e.key];
    if (e.key === 'Tab') { if (open) pick(at); return; }
    if (e.key === 'Escape') { if (open) { e.preventDefault(); setOpen(false); } return; }
    const now = Date.now();
    const typing = now - typed.current.when < 700 && typed.current.text !== '';
    if (e.key === 'Enter' || (e.key === ' ' && !typing)) {
      e.preventDefault();
      if (open) pick(at); else show();
    } else if (to !== undefined) {
      e.preventDefault();
      if (open) setAt(to); else show();
    } else if (e.key.length === 1) {
      e.preventDefault();
      typed.current = { text: (typing ? typed.current.text : '') + e.key.toLowerCase(), when: now };
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (!open) show();
      if (hit >= 0) setAt(hit);
    }
  }

  return (
    <div className="select" ref={box}>
      <button
        type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${at}` : undefined}
        // Safari does not focus a clicked button, and closing depends on losing focus.
        onClick={(e) => { e.currentTarget.focus(); if (open) setOpen(false); else show(); }}
        onKeyDown={onKeyDown} onBlur={() => setOpen(false)}
      >
        <span>{options[chosen]!.label}</span><Icon name="down" />
      </button>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} ref={list} onMouseDown={(e) => e.preventDefault()}>
          {options.map((o, i) => (
            <li
              key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === chosen} data-at={i === at ? '' : undefined}
              onMouseMove={() => at !== i && setAt(i)} onClick={() => pick(i)}
            >
              <span>{o.label}</span>
              {i === chosen && <Icon name="check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
