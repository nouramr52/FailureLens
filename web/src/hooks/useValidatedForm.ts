import { useCallback, useMemo, useState } from 'react';
import { hasErrors, type FieldErrors } from '@/utils/validation';

/**
 * Shared form state for the auth forms.
 *
 * - `errors` are computed on every change from the pure validator in utils/validation.ts.
 * - `visibleErrors` only contains errors for fields the user has left (blur) or for all
 *   fields after a submit attempt, so the form does not shout before the user types.
 * - `isValid` drives the disabled state of the submit button.
 *
 * Values live only in React state: nothing (passwords included) is written to
 * localStorage, sessionStorage or cookies.
 */
export function useValidatedForm<V extends { [K in keyof V]: string }>(
  initial: V,
  validate: (values: V) => FieldErrors<Extract<keyof V, string>>,
  /** Fields whose error shows while typing once they have text (e.g. confirm password). */
  liveFields: Extract<keyof V, string>[] = [],
) {
  type Field = Extract<keyof V, string>;
  const [values, setValues] = useState<V>(initial);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const errors = useMemo(() => validate(values), [validate, values]);
  const isValid = !hasErrors(errors);

  const visibleErrors = useMemo(() => {
    const shown: FieldErrors<Field> = {};
    for (const key of Object.keys(errors) as Field[]) {
      // Show an error once the field was left, after a submit attempt, or while typing
      // in a "live" field that already has text (confirm-password mismatch).
      const live = liveFields.includes(key) && values[key] !== '';
      if (submitAttempted || touched[key] || live) shown[key] = errors[key];
    }
    return shown;
  }, [errors, touched, submitAttempted, liveFields, values]);

  const setField = useCallback((field: Field, value: string) => setValues((v) => ({ ...v, [field]: value })), []);
  const touch = useCallback((field: Field) => setTouched((t) => (t[field] ? t : { ...t, [field]: true })), []);

  /** Props for a TextField / PasswordField bound to `field`. */
  const bind = (field: Field) => ({
    name: field,
    value: values[field],
    error: visibleErrors[field],
    onChange: (e: { target: { value: string } }) => setField(field, e.target.value),
    onBlur: () => touch(field),
  });

  const reset = useCallback(
    (next: V = initial) => {
      setValues(next);
      setTouched({});
      setSubmitAttempted(false);
    },
    [initial],
  );

  return { values, setValues, setField, errors, visibleErrors, isValid, bind, touch, markSubmitted: () => setSubmitAttempted(true), reset };
}
