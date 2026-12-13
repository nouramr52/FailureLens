import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/layout/TopNav';

/** Diff → Model A → Verify: the FailureLens idea in one picture (decorative). */
function FlowIllustration() {
  const nodes = [
    { x: 56, label: 'Diff', stroke: '#60a5fa', fill: '#0a1326', r: 26 },
    { x: 228, label: 'Model A', stroke: '#a78bfa', fill: '#3b1f7a', r: 33 },
    { x: 398, label: 'Verify', stroke: '#2dd4bf', fill: '#064e47', r: 28 },
  ];
  return (
    <svg viewBox="0 0 460 90" className="h-auto w-full max-w-[460px]" aria-hidden="true">
      <line x1={84} y1={45} x2={193} y2={45} stroke="#60a5fa" strokeWidth={2} strokeDasharray="6 5" className="animate-dash" />
      <line x1={263} y1={45} x2={368} y2={45} stroke="#22d3ee" strokeWidth={2} strokeDasharray="6 5" className="animate-dash" />
      {nodes.map((n) => (
        <g key={n.label}>
          <circle cx={n.x} cy={45} r={n.r} fill={n.fill} stroke={n.stroke} strokeWidth={2.5} />
          <text x={n.x} y={49} textAnchor="middle" fontSize="12" fill="#e7ecf6" fontFamily="Source Code Pro, monospace">
            {n.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * Two-column layout shared by Login, Signup and Forgot Password (Stitch sign-in design):
 * product message on the left (lg+), glowing form card on the right.
 */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden px-4 py-10 sm:px-8">
      {/* Background glow */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{ background: 'radial-gradient(700px 420px at 30% 45%, rgb(29 78 216 / 0.16), transparent 70%)' }}
      />
      <div className="relative grid w-full max-w-[1000px] items-center gap-10 lg:grid-cols-[1fr_450px] lg:gap-16">
        <section className="hidden animate-fade-up lg:block" aria-label="About FailureLens">
          <BrandMark subtitle="AI Software Reliability Platform" large />
          <p className="mt-8 font-display text-[40px] font-medium leading-[1.15] tracking-tight text-white">
            Understand and prevent failures before release.
          </p>
          <div className="mt-10">
            <FlowIllustration />
          </div>
        </section>

        <main className="mx-auto w-full max-w-[450px]">
          <Link to="/login" className="mb-6 flex justify-center lg:hidden" aria-label="FailureLens">
            <BrandMark subtitle="AI Software Reliability Platform" />
          </Link>
          <div className="animate-fade-up rounded-2xl border border-primary-container/40 bg-surface-bright/95 p-6 shadow-[0_0_60px_-15px_rgb(29_78_216/0.55)] sm:p-8">
            <div className="mb-6 text-center">
              <h1 className="font-display text-2xl font-medium tracking-tight text-white">{title}</h1>
              {subtitle && <div className="mt-1.5 text-[13px] text-accent">{subtitle}</div>}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
