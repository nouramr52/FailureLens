import { ButtonLink } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="font-mono text-sm text-on-surface-muted">404</p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-sm text-on-surface-muted">The page you requested does not exist.</p>
      <ButtonLink to="/dashboard">Go to Dashboard</ButtonLink>
    </div>
  );
}
