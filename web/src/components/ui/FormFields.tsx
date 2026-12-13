import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { Icon } from './Icon';
import { cn } from '@/utils/cn';
import { getPasswordStrength } from '@/utils/validation';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

const inputBase =
  'h-10 w-full rounded-lg border bg-surface-bright px-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 disabled:bg-surface-low';

function inputClasses(error?: string) {
  return cn(
    inputBase,
    error
      ? 'border-error focus:border-error focus:ring-error/20'
      : 'border-outline-variant focus:border-primary-container focus:ring-primary-container/20',
  );
}

/** Label + input + error message, wired with aria-invalid/aria-describedby. */
export const TextField = forwardRef<HTMLInputElement, FieldProps>(function TextField(
  { label, error, hint, id, className, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-semibold text-on-surface">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={cn(error ? errorId : null, hint && !error ? hintId : null) || undefined}
        className={inputClasses(error)}
        {...rest}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-on-surface-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
});

/** Password input with a show/hide toggle. */
export const PasswordField = forwardRef<HTMLInputElement, FieldProps & { children?: ReactNode }>(function PasswordField(
  { label, error, id, className, children, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const [visible, setVisible] = useState(false);
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-semibold text-on-surface">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(inputClasses(error), 'pr-10')}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-on-surface-muted hover:text-on-surface"
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} size={17} />
        </button>
      </div>
      {children}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
});

const STRENGTH_COLORS = ['bg-outline-variant', 'bg-error', 'bg-warning', 'bg-info', 'bg-success'];

/** Four-segment strength bar plus a checklist of password rules. */
export function PasswordStrengthMeter({ password }: { password: string }) {
  const strength = getPasswordStrength(password);
  if (!password) return null;
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn('h-1.5 flex-1 rounded-full', i <= strength.score ? STRENGTH_COLORS[strength.score] : 'bg-surface-container')}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-on-surface-muted">
        Password strength: <span className="font-semibold text-on-surface">{strength.label}</span>
      </p>
      <ul className="mt-1 grid grid-cols-1 gap-x-3 gap-y-0.5 text-xs sm:grid-cols-2">
        {strength.checks.map((check) => (
          <li key={check.id} className={cn('flex items-center gap-1', check.met ? 'text-success' : 'text-on-surface-muted')}>
            <Icon name={check.met ? 'check' : 'x'} size={12} />
            {check.label}
            {check.id === 'symbol' && ' (optional)'}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Checkbox({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-on-surface">
      <input type="checkbox" className="h-4 w-4 rounded border-outline-variant accent-[#1d4ed8]" {...rest} />
      {label}
    </label>
  );
}

/** Banner for form-level errors/success (role=alert so screen readers announce it). */
export function FormAlert({ tone, children }: { tone: 'error' | 'success' | 'info' | 'warning'; children: ReactNode }) {
  const styles = {
    error: 'border-error/30 bg-error-container text-error',
    success: 'border-success/30 bg-success-container text-success',
    info: 'border-primary-container/30 bg-primary-soft text-primary',
    warning: 'border-warning/30 bg-warning-container text-warning',
  }[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('rounded-lg border px-3 py-2 text-[13px] font-medium', styles)}>
      {children}
    </div>
  );
}

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

export function TextAreaField({ label, error, hint, id, className, ...rest }: TextAreaFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-semibold text-on-surface">
        {label}
      </label>
      <textarea
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(inputClasses(error), 'h-auto min-h-[88px] py-2')}
        {...rest}
      />
      {hint && !error && <p className="mt-1 text-xs text-on-surface-muted">{hint}</p>}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
