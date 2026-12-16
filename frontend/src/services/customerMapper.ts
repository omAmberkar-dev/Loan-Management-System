/*
 * The form works on a flat object; the stored record (and later the SAP payload) uses the nested
 * shape of the reference HTML's collectPayload(). These two functions are the only place that knows both.
 */
import type { CustomerForm, CustomerPayload, KeyIndividual } from '../types/customer.ts';
import { isRegisteredEntity } from '../utils/customerValidation.ts';
import { LOCAL_MASTER_DATA } from './masterDataService.ts';

export const blankPerson = (): KeyIndividual => ({ pan: '', name: '', aadhaar: '', mobile: '', addressLine1: '', addressLine2: '', addressLine3: '', pinCode: '', district: '', city: '', state: '' });

export const emptyForm = (): CustomerForm => ({
  customerNo: '', partnerType: '', clientName1: '',
  p_address1: '', p_district: '', p_city: '', p_stateCode: '', p_postalCode: '', p_country: 'IN',
  s_same: false, s_address1: '', s_city: '', s_stateCode: '', s_postalCode: '', s_country: 'IN',
  c_rm: '', c_telephone: '', c_phoneCode: '+91', c_mobile1: '', c_email1: '', c_emailIntimation: false, c_phones: [], c_emails: [],
  cp_name: '', cp_mobile1: '', cp_email: '', cp_phones: [], cp_emails: [],
  cu_aadhaar: '', cu_dob: '', cu_year: '', cu_msme: '', cu_udyam: '',
  t_pan: '', t_tan: '', t_lei: '', gstRows: [{ gstNo: '' }],
  o_coiDate: '', o_doi: '', o_legal: '', o_category: '', o_cin: '', o_regNo: '', o_ucic: '',
  b_account: '', b_bank: '', b_branch: '', b_ifsc: '', b_holder: '',
  people: [],
  verified: {},
  r_score: '', r_agency: '', sg_list: '', sg_tagging: '', sg_bizType: '', sg_industry: '', sg_classOfAct1: '',
});

const stateName = (code: string): string => LOCAL_MASTER_DATA.state.find((s) => s.code === code)?.desc ?? '';
const clean = (list: string[] | undefined): string[] => (list ?? []).map((v) => String(v).trim()).filter(Boolean);

export function formToPayload(f: CustomerForm): CustomerPayload {
  const same = f.s_same;
  const sec = same
    ? { address1: f.p_address1, city: f.p_city, postalCode: f.p_postalCode, stateCode: f.p_stateCode, countryCode: f.p_country }
    : { address1: f.s_address1, city: f.s_city, postalCode: f.s_postalCode, stateCode: f.s_stateCode, countryCode: f.s_country };
  const trim = (v: unknown): string => String(v ?? '').trim();
  const registered = isRegisteredEntity(f.o_legal);
  return {
    customerNo: f.customerNo,
    partnerType: f.partnerType,
    clientName1: trim(f.clientName1),
    primaryAddress: {
      address1: trim(f.p_address1), district: trim(f.p_district), city: trim(f.p_city), postalCode: trim(f.p_postalCode),
      stateCode: f.p_stateCode, stateName: stateName(f.p_stateCode), countryCode: f.p_country,
    },
    secondaryAddress: {
      sameAsPrimary: same, address1: trim(sec.address1), city: trim(sec.city), postalCode: trim(sec.postalCode),
      stateCode: sec.stateCode, stateName: stateName(sec.stateCode), countryCode: sec.countryCode,
    },
    communication: {
      relationshipManager: f.c_rm, telephone: trim(f.c_telephone), phoneCode: f.c_phoneCode, mobile1: trim(f.c_mobile1), email1: trim(f.c_email1),
      emailIntimation: !!f.c_emailIntimation, additionalPhones: clean(f.c_phones), additionalEmails: clean(f.c_emails),
    },
    contactPerson: {
      contactPerson: trim(f.cp_name), mobile1: trim(f.cp_mobile1), emailId: trim(f.cp_email),
      additionalPhones: clean(f.cp_phones), additionalEmails: clean(f.cp_emails),
    },
    customerInfo: {
      aadhaar: String(f.cu_aadhaar ?? '').replace(/\s/g, ''), dateOfBirth: f.cu_dob, yearEstablished: trim(f.cu_year),
      msmeStatus: f.cu_msme, udyamNumber: f.cu_msme === 'Registered' ? trim(f.cu_udyam).toUpperCase() : '',
    },
    bank: {
      accountNumber: trim(f.b_account), bankName: trim(f.b_bank), branchName: trim(f.b_branch),
      ifsc: trim(f.b_ifsc).toUpperCase(), accountHolderName: trim(f.b_holder),
    },
    verification: { ...(f.verified ?? {}) },
    keyIndividuals: (f.people ?? []).map((p) => ({ ...p, pan: trim(p.pan).toUpperCase(), name: trim(p.name), aadhaar: String(p.aadhaar ?? '').replace(/\s/g, ''), mobile: trim(p.mobile) })),
    tax: {
      pan: trim(f.t_pan).toUpperCase(), tan: trim(f.t_tan).toUpperCase(), lei: trim(f.t_lei).toUpperCase(), gstApplicable: true,
      gstRows: f.gstRows.filter((r) => trim(r.gstNo)).map((r) => ({ gstNo: trim(r.gstNo).toUpperCase() })),
    },
    other: {
      coiDate: f.o_coiDate, dateOfIncorporation: f.o_doi, cin: registered ? trim(f.o_cin) : '', companyRegNo: registered ? trim(f.o_regNo) : '',
      legalConstitution: f.o_legal, businessCategory: f.o_category, ucic: trim(f.o_ucic), ucicMaintained: true,
    },
    rating: { ratingScore: f.r_score, ratingAgency: f.r_agency },
    segment: {
      segmentList: f.sg_list, segmentTagging: f.sg_tagging, businessType: f.sg_bizType,
      industryType: f.sg_industry, classOfAct1: f.sg_classOfAct1,
    },
  };
}

export function payloadToForm(p: Partial<CustomerPayload>): CustomerForm {
  const e = emptyForm();
  const pa: Partial<CustomerPayload['primaryAddress']> = p.primaryAddress ?? {};
  const sa: Partial<CustomerPayload['secondaryAddress']> = p.secondaryAddress ?? {};
  const cm: Partial<CustomerPayload['communication']> = p.communication ?? {};
  const ci: Partial<CustomerPayload['customerInfo']> = p.customerInfo ?? {};
  const bk: Partial<CustomerPayload['bank']> = p.bank ?? {};
  const cp: Partial<CustomerPayload['contactPerson']> = p.contactPerson ?? {};
  const tx: Partial<CustomerPayload['tax']> = p.tax ?? {};
  const ot: Partial<CustomerPayload['other']> = p.other ?? {};
  const rt: Partial<CustomerPayload['rating']> = p.rating ?? {};
  const sg: Partial<CustomerPayload['segment']> = p.segment ?? {};
  return {
    ...e,
    customerNo: p.customerNo ?? '', partnerType: p.partnerType ?? '', clientName1: p.clientName1 ?? '',
    p_address1: pa.address1 ?? '', p_district: pa.district ?? '', p_city: pa.city ?? '', p_stateCode: pa.stateCode ?? '', p_postalCode: pa.postalCode ?? '', p_country: pa.countryCode || 'IN',
    s_same: !!sa.sameAsPrimary, s_address1: sa.address1 ?? '', s_city: sa.city ?? '', s_stateCode: sa.stateCode ?? '', s_postalCode: sa.postalCode ?? '', s_country: sa.countryCode || 'IN',
    c_rm: cm.relationshipManager ?? '', c_telephone: cm.telephone ?? '', c_phoneCode: cm.phoneCode || '+91', c_mobile1: cm.mobile1 ?? '', c_email1: cm.email1 ?? '',
    c_emailIntimation: !!cm.emailIntimation, c_phones: cm.additionalPhones ?? [], c_emails: cm.additionalEmails ?? [],
    cp_name: cp.contactPerson ?? '', cp_mobile1: cp.mobile1 ?? '', cp_email: cp.emailId ?? '', cp_phones: cp.additionalPhones ?? [], cp_emails: cp.additionalEmails ?? [],
    cu_aadhaar: ci.aadhaar ?? '', cu_dob: ci.dateOfBirth ?? '', cu_year: ci.yearEstablished ?? '', cu_msme: ci.msmeStatus ?? '', cu_udyam: ci.udyamNumber ?? '',
    b_account: bk.accountNumber ?? '', b_bank: bk.bankName ?? '', b_branch: bk.branchName ?? '', b_ifsc: bk.ifsc ?? '', b_holder: bk.accountHolderName ?? '',
    verified: { ...(p.verification ?? {}) },
    people: (p.keyIndividuals ?? []).map((x) => ({ ...blankPerson(), ...x })),
    t_pan: tx.pan ?? '', t_tan: tx.tan ?? '', t_lei: tx.lei ?? '',
    gstRows: tx.gstRows?.length ? tx.gstRows.map((r) => ({ gstNo: r.gstNo ?? '' })) : e.gstRows,
    o_coiDate: ot.coiDate ?? '', o_doi: ot.dateOfIncorporation ?? '', o_legal: ot.legalConstitution ?? '', o_category: ot.businessCategory ?? '',
    o_cin: ot.cin ?? '', o_regNo: ot.companyRegNo ?? '', o_ucic: ot.ucic ?? '',
    r_score: rt.ratingScore ?? '', r_agency: rt.ratingAgency ?? '',
    sg_list: sg.segmentList ?? '', sg_tagging: sg.segmentTagging ?? '', sg_bizType: sg.businessType ?? '',
    sg_industry: sg.industryType ?? '', sg_classOfAct1: sg.classOfAct1 ?? '',
  };
}
