import { ChevronRight } from 'lucide-react';

/* Where the page sits: "Lending › Sanctions". The last crumb is the current page. */
interface BreadcrumbProps {
  items: string[];
}

export default function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="mb-0.5">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-ink-tertiary">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${i}-${item}`} className="flex items-center gap-1">
              {last ? <span aria-current="page">{item}</span> : (
                <>
                  <span>{item}</span>
                  <ChevronRight size={13} aria-hidden="true" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
