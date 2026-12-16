import { useEffect, useState } from 'react';
import type { MasterData, MasterItem } from '../types/customer.ts';

/*
 * Drop-down lists for the customer form. The code/description pairs for the first block are copied from
 * the reference HTML. In that file SAP injects industryType, classOfAct1 and relationshipManager at run
 * time and ships them empty, so the values below for those three are PLACEHOLDERS for the prototype.
 * Replace loadMasterData() with a backend call when SAP is connected.
 */
const LOCAL_MASTER_DATA: MasterData = {
  partnerType: [
    { code: '1', desc: 'Individual' },
    { code: '2', desc: 'Organization' },
  ],
  legalConstitution: [
    { code: '01', desc: 'Private Limited' },
    { code: '02', desc: 'Public Limited' },
    { code: '03', desc: 'Business Entities Created by Statute' },
    { code: '04', desc: 'Proprietorship' },
    { code: '05', desc: 'Partnership' },
    { code: '06', desc: 'Trust' },
    { code: '07', desc: 'Hindu Undivided Family (HUF)' },
    { code: '08', desc: 'Co-operative Society' },
    { code: '09', desc: 'Association of Persons' },
    { code: '10', desc: 'Government' },
    { code: '11', desc: 'Self Help Group' },
  ],
  businessCategory: [
    { code: '01', desc: 'MSME' },
    { code: '02', desc: 'SME' },
    { code: '03', desc: 'Micro' },
    { code: '04', desc: 'Small' },
    { code: '05', desc: 'Medium' },
    { code: '06', desc: 'Large' },
    { code: '07', desc: 'Others' },
  ],
  msmeStatus: ['Registered', 'Not registered', 'Not applicable'].map((c) => ({ code: c, desc: c })),
  ratingScore: ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-'].map((c) => ({ code: c, desc: c })),
  ratingAgency: [
    { code: '01', desc: 'CARE' },
    { code: '02', desc: 'CRISIL' },
    { code: '03', desc: 'ICRA' },
    { code: '04', desc: 'ONICRA' },
    { code: '05', desc: 'SMERA' },
    { code: '06', desc: 'Fitch' },
    { code: '07', desc: 'Others' },
  ],
  segmentList: [
    { code: '01', desc: 'Large Corporate' },
    { code: '02', desc: 'Emerging Corporate' },
    { code: '03', desc: 'Mid Corporate' },
    { code: '04', desc: 'Equipment Finance' },
    { code: '05', desc: 'Supply Chain' },
    { code: '06', desc: 'Clean Tech' },
    { code: '07', desc: 'CEQ' },
    { code: '08', desc: 'Construction Equipment' },
    { code: '09', desc: 'Leasing' },
    { code: '10', desc: 'Govt Business' },
    { code: '11', desc: 'Others' },
  ],
  segmentTagging: [
    { code: '01', desc: 'Small Enterprise' },
    { code: '02', desc: 'Micro Enterprise' },
    { code: '03', desc: 'Medium Enterprise' },
    { code: '04', desc: 'Large Enterprise' },
    { code: '05', desc: 'Others' },
  ],
  businessType: [
    { code: '01', desc: 'Manufacturing' },
    { code: '02', desc: 'Distribution' },
    { code: '03', desc: 'Wholesale' },
    { code: '04', desc: 'Trading' },
    { code: '05', desc: 'Broking' },
    { code: '06', desc: 'Service Provider' },
    { code: '07', desc: 'Importing' },
    { code: '08', desc: 'Exporting' },
    { code: '09', desc: 'Agriculture' },
    { code: '10', desc: 'Dealers' },
    { code: '11', desc: 'Others' },
  ],
  // PLACEHOLDERS (empty in the reference HTML; SAP supplies them).
  industryType: [
    { code: '01', desc: 'Manufacturing' },
    { code: '02', desc: 'Services' },
    { code: '03', desc: 'Retail and Trade' },
    { code: '04', desc: 'Agriculture' },
    { code: '05', desc: 'Infrastructure' },
  ],
  classOfAct1: [
    { code: '01', desc: 'Companies Act' },
    { code: '02', desc: 'Partnership Act' },
    { code: '03', desc: 'Societies Registration Act' },
    { code: '04', desc: 'Trusts Act' },
  ],
  relationshipManager: [
    { code: 'RM01', desc: 'Asha Menon' },
    { code: 'RM02', desc: 'Karan Shah' },
    { code: 'RM03', desc: 'Meera Iyer' },
  ],
  country: [{ code: 'IN', desc: 'India' }],
  state: [
    ['01', 'ANDHRA PRADESH'], ['02', 'ARUNACHAL PRADESH'], ['03', 'ASSAM'], ['04', 'BIHAR'],
    ['05', 'GOA'], ['06', 'GUJARAT'], ['07', 'HARYANA'], ['08', 'HIMACHAL PRADESH'],
    ['09', 'JAMMU AND KASHMIR'], ['10', 'KARNATAKA'], ['11', 'KERALA'], ['12', 'MADHYA PRADESH'],
    ['13', 'MAHARASHTRA'], ['14', 'MANIPUR'], ['15', 'MEGHALAYA'], ['16', 'MIZORAM'],
    ['17', 'NAGALAND'], ['18', 'ORISSA'], ['19', 'PUNJAB'], ['20', 'RAJASTHAN'],
    ['21', 'SIKKIM'], ['22', 'TAMIL NADU'], ['23', 'TRIPURA'], ['24', 'UTTAR PRADESH'],
    ['25', 'WEST BENGAL'], ['26', 'ANDAMAN AND NICOBAR ISLANDS'], ['27', 'CHANDIGARH'], ['30', 'DELHI'],
    ['31', 'LAKSHADWEEP'], ['32', 'PUDUCHERRY'], ['33', 'CHHATTISGARH'], ['34', 'JHARKHAND'],
    ['35', 'UTTARAKHAND'], ['36', 'TELANGANA'], ['DH', 'DADRA AND NAGAR HAVELI AND DAMAN AND DIU'], ['LA', 'LADAKH'],
  ].map(([code, desc]) => ({ code, desc })),
};

export function loadMasterData(): Promise<MasterData> {
  return Promise.resolve(LOCAL_MASTER_DATA);
}

/* The lists for a form. Starts with the local lists so the first paint is complete. */
export function useMasterData(): MasterData {
  const [data, setData] = useState<MasterData>(LOCAL_MASTER_DATA);
  useEffect(() => {
    let live = true;
    loadMasterData().then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, []);
  return data;
}

export function describe(list: MasterItem[] | undefined, code: string | undefined): string {
  return list?.find((i) => i.code === code)?.desc ?? code ?? '';
}

export { LOCAL_MASTER_DATA };
