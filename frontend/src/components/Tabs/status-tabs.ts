/*
 * The status tabs every stage shows, in the same order: All, Approved, Pending, Reversed, Rejected.
 * `statuses` lists the record statuses a tab covers ("Reversed" also covers "Returned"). null means every status.
 */
export const STATUS_TABS: { key: string; label: string; statuses: string[] | null }[] = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'approved', label: 'Approved', statuses: ['Approved'] },
  { key: 'pending', label: 'Pending', statuses: ['Pending'] },
  { key: 'reversed', label: 'Reversed', statuses: ['Reversed', 'Returned'] },
  { key: 'rejected', label: 'Rejected', statuses: ['Rejected'] },
];

export const DEFAULT_STATUS_TAB = 'all';

export const inStatusTab = (key: string, status: string): boolean => {
  const tab = STATUS_TABS.find((t) => t.key === key);
  return !tab || tab.statuses === null || tab.statuses.includes(status);
};
