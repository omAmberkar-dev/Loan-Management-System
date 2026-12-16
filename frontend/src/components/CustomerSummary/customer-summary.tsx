import { describe } from '../../services/masterDataService.ts';
import type { CustomerPayload, MasterData } from '../../types/customer.ts';

/* The read-only summary shown in the confirm dialog (the reference HTML's pdSection blocks). */
type Cell = [label: string, value: string | undefined] | null;

function Section({ title, cells }: { title: string; cells: Cell[] }) {
  const live = cells.filter((c): c is [string, string | undefined] => c !== null);
  if (!live.length) return null;
  return (
    <section className="mb-4 last:mb-0">
      <h3 className="mb-2 border-b border-divider pb-1 text-xs font-semibold uppercase tracking-wide text-ink-tertiary">{title}</h3>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-3">
        {live.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-ink-secondary">{label}</dt>
            <dd className="break-words text-md font-medium text-ink">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function CustomerSummary({ payload: p, md }: { payload: CustomerPayload; md: MasterData }) {
  const pa = p.primaryAddress;
  return (
    <>
      <Section
        title="Customer details"
        cells={[
          p.customerNo ? ['Customer No', p.customerNo] : null,
          ['Customer legal name', p.clientName1],
          ['Customer type', describe(md.partnerType, p.partnerType)],
          p.customerInfo?.aadhaar ? ['Aadhaar', `XXXX XXXX ${p.customerInfo.aadhaar.slice(-4)}`] : null,
          p.customerInfo?.dateOfBirth ? ['Date of birth', p.customerInfo.dateOfBirth] : null,
          p.customerInfo?.yearEstablished ? ['Year of establishment', p.customerInfo.yearEstablished] : null,
          ['MSME status', p.customerInfo?.msmeStatus],
          p.customerInfo?.udyamNumber ? ['Udyam number', p.customerInfo.udyamNumber] : null,
          ['Primary address', pa.address1],
          ['District', pa.district],
          ['City', `${pa.city} (${pa.postalCode})`],
          ['State', `${pa.stateCode} - ${pa.stateName}`],
        ]}
      />
      <Section
        title="Contact details"
        cells={[
          ['Relationship manager', describe(md.relationshipManager, p.communication.relationshipManager)],
          ['Phone number', `${p.communication.phoneCode ?? ''} ${p.communication.mobile1}`.trim()],
          ['Email', p.communication.email1],
          ['Contact person', p.contactPerson.contactPerson],
          ['Contact mobile', p.contactPerson.mobile1],
          ['Contact email', p.contactPerson.emailId],
        ]}
      />
      {(p.keyIndividuals?.length ?? 0) > 0 && (
        <Section
          title="Key individuals"
          cells={p.keyIndividuals.map((k, i): Cell => [`${i + 1}. ${k.name}`, `PAN ${k.pan} · ${k.mobile}`])}
        />
      )}
      {p.bank && Object.values(p.bank).some(Boolean) && (
        <Section
          title="Bank details"
          cells={[
            ['Account number', p.bank.accountNumber ? `XXXXXX${p.bank.accountNumber.slice(-4)}` : ''],
            ['Bank name', p.bank.bankName],
            ['Branch name', p.bank.branchName],
            ['IFSC code', p.bank.ifsc],
            ['Account holder name', p.bank.accountHolderName],
          ]}
        />
      )}
      <Section
        title="Tax & compliance"
        cells={[
          ['PAN', p.tax.pan],
          ['TAN', p.tax.tan],
          ['LEI', p.tax.lei],
          ['GST', p.tax.gstRows.map((g) => g.gstNo).join(', ')],
          ['Legal constitution', describe(md.legalConstitution, p.other.legalConstitution)],
          ['UCIC', p.other.ucic],
        ]}
      />
    </>
  );
}
