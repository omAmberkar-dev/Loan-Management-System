import logo from '../../assets/fs-logo.png';
import LoginPreview from '../LoginPreview';

/* The left side of the sign-in page: brand, headline, three promises, a workspace preview and the loan journey. */
const PROMISES: [title: string, text: string][] = [
  ['Customers', 'KYC and documents in one record'],
  ['Sanction & drawdown', 'Limits and drawing power from SAP'],
  ['Independent', 'Maker and checker, never the same person'],
];

const JOURNEY = ['Onboard', 'Sanction', 'Drawdown', 'Service'];

export default function LoginIntro() {
  return (
    <section className="relative flex min-h-0 min-w-0 flex-col justify-center gap-[clamp(0.75rem,2.2vh,1.5rem)] overflow-hidden px-2 py-2 lg:px-8 lg:py-4">
      {/* A faint ring behind the headline, as a quiet brand accent. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-40 size-[30rem] rounded-full border border-primary/10"
      />

      <div className="relative flex shrink-0 items-center gap-3">
        <img src={logo} alt="Fourth Signal" className="h-9 w-auto" />
        <div>
          <strong className="block text-lg font-extrabold leading-tight text-ink">LMS</strong>
          <small className="block text-sm text-ink-secondary">Lending operations</small>
        </div>
      </div>

      <div className="relative shrink-0">
        <h1 className="text-[clamp(1.75rem,min(4vw,7vh),3.4rem)] font-bold leading-[1.04] tracking-tight text-dark-blue">
          Run the loan book.
          <span className="block text-primary">Every step on record.</span>
        </h1>
        <p className="mt-[clamp(0.5rem,1.6vh,1rem)] max-w-xl text-[clamp(0.8rem,1.9vh,1.05rem)] leading-relaxed text-ink-secondary">
          The Loan Management System takes a customer from onboarding through sanction and drawdown to receipts,
          charges and closure. SAP holds the data and enforces the rules; this workspace shows the results.
        </p>
      </div>

      <ul className="relative grid shrink-0 gap-2.5 sm:grid-cols-3">
        {PROMISES.map(([title, text]) => (
          <li key={title} className="grid gap-0.5 rounded-lg border border-line bg-surface px-3.5 py-3">
            <strong className="text-md text-ink">{title}</strong>
            <span className="text-sm leading-snug text-ink-secondary">{text}</span>
          </li>
        ))}
      </ul>

      {/* The preview gives way first: on a short window it is cut off at the foot and fades out. */}
      <div className="relative hidden min-h-0 shrink overflow-hidden lg:block">
        <LoginPreview />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-canvas to-transparent"
        />
      </div>

      <div className="relative hidden shrink-0 flex-wrap items-center gap-2 text-xs text-ink-secondary sm:flex">
        <span className="font-semibold">From onboarding to closure</span>
        {JOURNEY.map((step, i) => (
          <span key={step} className="rounded-full border border-line bg-surface px-3 py-1 font-semibold text-ink">
            <b className="mr-1.5 text-primary">{String(i + 1).padStart(2, '0')}</b>
            {step}
          </span>
        ))}
      </div>
    </section>
  );
}
