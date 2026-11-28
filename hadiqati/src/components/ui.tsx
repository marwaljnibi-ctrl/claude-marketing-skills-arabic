import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, X } from 'lucide-react';
import type { Confidence } from '../db/types';
import { CONFIDENCE_LABEL } from '../data/species';

export const ICON = { size: 20, strokeWidth: 1.6 } as const;

// ——— Toast ———
interface ToastItem { id: number; text: string; action?: { label: string; run: () => void } }
const ToastCtx = createContext<(t: Omit<ToastItem, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-1), { ...t, id }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), t.action ? 5200 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-4" style={{ bottom: 'calc(var(--tabbar-h) + var(--safe-bottom) + 14px)' }} aria-live="polite">
          {items.map((t) => (
            <div key={t.id} role="status" className="anim-rise pointer-events-auto flex max-w-sm items-center gap-3 rounded-full bg-[#262626]/92 px-4 py-2.5 text-[14px] text-white shadow-[var(--shadow-float)] backdrop-blur-xl">
              <span className="check-draw grid h-5 w-5 place-items-center rounded-full bg-white/15">
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none"><path d="M3.5 8.5 L6.5 11.5 L12.5 5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              <span>{t.text}</span>
              {t.action && (
                <button className="ms-1 font-medium text-[#CFE3D3]" onClick={() => { t.action!.run(); setItems((x) => x.filter((i) => i.id !== t.id)); }}>
                  {t.action.label}
                </button>
              )}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

// ——— Bottom sheet ———
export function Sheet({ open, onClose, title, children, footer, tall }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
      <div className="anim-fade absolute inset-0 bg-black/25" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className={`anim-sheet absolute inset-x-0 bottom-0 mx-auto flex max-w-lg flex-col rounded-t-[28px] bg-white shadow-[var(--shadow-float)] outline-none ${tall ? 'h-[92dvh]' : 'max-h-[90dvh]'}`}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-black/10" />
        <div className="flex items-center justify-between px-5 pb-1 pt-3">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="إغلاق" className="press grid h-8 w-8 place-items-center rounded-full bg-fog text-soft">
            <X size={16} strokeWidth={2} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4 pt-2">{children}</div>
        {footer && <div className="border-t border-line px-5 pt-3" style={{ paddingBottom: 'calc(var(--safe-bottom) + 14px)' }}>{footer}</div>}
        {!footer && <div style={{ height: 'calc(var(--safe-bottom) + 10px)' }} />}
      </div>
    </div>,
    document.body,
  );
}

export function Button({ children, onClick, kind = 'primary', disabled, className = '', type = 'button', full }: {
  children: ReactNode; onClick?: () => void; kind?: 'primary' | 'soft' | 'ghost' | 'danger'; disabled?: boolean; className?: string; type?: 'button' | 'submit'; full?: boolean;
}) {
  const k = {
    primary: 'bg-ink text-white',
    soft: 'bg-fog text-ink',
    ghost: 'bg-transparent text-ink',
    danger: 'bg-[#FBEAEA] text-[#B3261E]',
  }[kind];
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`press min-h-11 rounded-2xl px-4 py-3 text-[15px] font-medium disabled:opacity-40 ${k} ${full ? 'w-full' : ''} ${className}`}>
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-[12px] bg-fog p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-[10px] px-2 py-1.5 text-[13px] transition-all ${value === o.value ? 'bg-white font-medium shadow-sm' : 'text-soft'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SectionTitle({ children, action, className = '' }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={`mb-2.5 mt-7 flex items-end justify-between px-1 ${className}`}>
      <h2 className="text-[19px] font-semibold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function Row({ icon, title, value, onClick, sub, danger }: { icon?: ReactNode; title: ReactNode; value?: ReactNode; onClick?: () => void; sub?: ReactNode; danger?: boolean }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`flex w-full items-center gap-3 px-4 py-3 text-start ${onClick ? 'press-soft' : ''}`}>
      {icon && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-fog text-ink/80">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] ${danger ? 'text-[#B3261E]' : ''}`}>{title}</span>
        {sub && <span className="mt-0.5 block text-[12.5px] leading-5 text-soft">{sub}</span>}
      </span>
      {value != null && <span className="shrink-0 text-[14px] text-soft">{value}</span>}
      {onClick && <ChevronLeft size={16} className="shrink-0 text-faint" />}
    </Tag>
  );
}

export function Group({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card divide-y divide-line overflow-hidden ${className}`}>{children}</div>;
}

export function CheckDot({ done, onClick, label }: { done: boolean; onClick?: () => void; label: string }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={done} className="press grid h-7 w-7 shrink-0 place-items-center">
      <span className={`grid h-[22px] w-[22px] place-items-center rounded-full transition-all duration-300 ${done ? 'bg-sage-deep' : 'border-[1.5px] border-[#CFCFCB]'}`}>
        {done && <span className="check-draw anim-pop"><svg viewBox="0 0 16 16" width="12" height="12" fill="none"><path d="M3.5 8.5 L6.5 11.5 L12.5 5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>}
      </span>
    </button>
  );
}

const CONF_STYLE: Record<Confidence, string> = {
  verified: 'bg-sage text-sage-deep',
  general: 'bg-lilac text-lilac-deep',
  'home-estimate': 'bg-amber text-amber-deep',
  unconfirmed: 'bg-fog text-soft',
};
export function ConfidenceBadge({ level }: { level: Confidence }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] ${CONF_STYLE[level]}`}>{CONFIDENCE_LABEL[level]}</span>;
}

export function Pill({ children, tone = 'fog' }: { children: ReactNode; tone?: 'fog' | 'sage' | 'blush' | 'lilac' | 'amber' }) {
  const t = { fog: 'bg-fog text-soft', sage: 'bg-sage text-sage-deep', blush: 'bg-blush text-blush-deep', lilac: 'bg-lilac text-lilac-deep', amber: 'bg-amber text-amber-deep' }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] ${t}`}>{children}</span>;
}

export function Empty({ art, title, text, action }: { art?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-10 text-center">
      {art}
      <p className="mt-3 text-[16px] font-medium">{title}</p>
      {text && <p className="mt-1 text-[14px] leading-6 text-soft">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1.5 block px-1 text-[13px] text-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block px-1 text-[12px] text-faint">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-300 ${checked ? 'bg-sage-deep' : 'bg-[#E4E4E1]'}`}>
      <span className={`absolute top-[2px] h-[26px] w-[26px] rounded-full bg-white shadow transition-all duration-300 ${checked ? 'start-[22px]' : 'start-[2px]'}`} />
    </button>
  );
}

export { Check };
