/*
 * Drop-down lists for the sanction form. Each list comes from SAP through the backend, which calls the
 * OData service named below (the services listed for the Loans Management System). The screen only sees
 * code and description pairs, and nothing is kept in the browser.
 *
 *   company-codes        API_COMPANYCODE_SRV            A_CompanyCode
 *   business-partners    API_BUSINESS_PARTNER           A_BusinessPartner
 *   product-types        zfs_sd_trmmaster (TRM masters) product type, OData V4
 *
 * Interest type, interest calculation method and interest repayment frequency are fixed lists in the form (pages/Sanctions/sanctionOptions.ts).
 */
import type { MasterItem } from '../types/customer.ts';
import { request } from '../utils/apiClient.ts';

export type LookupName =
  | 'company-codes'
  | 'business-partners'
  | 'product-types';

export const getLookup = (name: LookupName): Promise<MasterItem[]> =>
  request<{ items: MasterItem[] }>(`/lookups/${name}`, { cache: 'no-store' }).then((r) => r.items);
