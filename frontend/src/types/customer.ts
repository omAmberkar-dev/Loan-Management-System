// The customer onboarding data: the flat form, the nested record that is saved (and later sent to SAP), and the workflow.

/** The FS TPI identity checks the form can run. */
export type VerificationType = 'GSTIN' | 'PAN' | 'AADHAAR' | 'UDYAM' | 'BANK';

export interface KeyIndividual {
  pan: string;
  name: string;
  aadhaar: string;
  mobile: string;
  addressLine1: string;
  addressLine2: string;
  addressLine3: string;
  pinCode: string;
  district: string;
  city: string;
  state: string;
}

export interface GstRow {
  gstNo: string;
}

/** The form works on this flat object. */
export interface CustomerForm {
  customerNo: string;
  partnerType: string;
  clientName1: string;
  p_address1: string;
  p_district: string;
  p_city: string;
  p_stateCode: string;
  p_postalCode: string;
  p_country: string;
  s_same: boolean;
  s_address1: string;
  s_city: string;
  s_stateCode: string;
  s_postalCode: string;
  s_country: string;
  c_rm: string;
  c_telephone: string;
  c_phoneCode: string;
  c_mobile1: string;
  c_email1: string;
  c_emailIntimation: boolean;
  c_phones: string[];
  c_emails: string[];
  cp_name: string;
  cp_mobile1: string;
  cp_email: string;
  cp_phones: string[];
  cp_emails: string[];
  cu_aadhaar: string;
  cu_dob: string;
  cu_year: string;
  cu_msme: string;
  cu_udyam: string;
  t_pan: string;
  t_tan: string;
  t_lei: string;
  gstRows: GstRow[];
  o_coiDate: string;
  o_doi: string;
  o_legal: string;
  o_category: string;
  o_cin: string;
  o_regNo: string;
  o_ucic: string;
  b_account: string;
  b_bank: string;
  b_branch: string;
  b_ifsc: string;
  b_holder: string;
  people: KeyIndividual[];
  /** For each check that passed, the value it was run for. */
  verified: Partial<Record<VerificationType, string>>;
  r_score: string;
  r_agency: string;
  sg_list: string;
  sg_tagging: string;
  sg_bizType: string;
  sg_industry: string;
  sg_classOfAct1: string;
}

/** The nested shape that is stored and later sent to SAP. Mirrors the reference HTML's collectPayload(). */
export interface CustomerPayload {
  customerNo: string;
  partnerType: string;
  clientName1: string;
  primaryAddress: {
    address1: string;
    district: string;
    city: string;
    postalCode: string;
    stateCode: string;
    stateName: string;
    countryCode: string;
  };
  secondaryAddress: {
    sameAsPrimary: boolean;
    address1: string;
    city: string;
    postalCode: string;
    stateCode: string;
    stateName: string;
    countryCode: string;
  };
  communication: {
    relationshipManager: string;
    telephone: string;
    phoneCode: string;
    mobile1: string;
    email1: string;
    emailIntimation: boolean;
    additionalPhones: string[];
    additionalEmails: string[];
  };
  contactPerson: {
    contactPerson: string;
    mobile1: string;
    emailId: string;
    additionalPhones: string[];
    additionalEmails: string[];
  };
  customerInfo: {
    aadhaar: string;
    dateOfBirth: string;
    yearEstablished: string;
    msmeStatus: string;
    udyamNumber: string;
  };
  bank: {
    accountNumber: string;
    bankName: string;
    branchName: string;
    ifsc: string;
    accountHolderName: string;
  };
  verification: Partial<Record<VerificationType, string>>;
  keyIndividuals: KeyIndividual[];
  tax: {
    pan: string;
    tan: string;
    lei: string;
    gstApplicable: boolean;
    gstRows: GstRow[];
  };
  other: {
    coiDate: string;
    dateOfIncorporation: string;
    cin: string;
    companyRegNo: string;
    legalConstitution: string;
    businessCategory: string;
    ucic: string;
    ucicMaintained: boolean;
  };
  rating: { ratingScore: string; ratingAgency: string };
  segment: {
    segmentList: string;
    segmentTagging: string;
    businessType: string;
    industryType: string;
    classOfAct1: string;
  };
}

export type WorkflowStatus = 'DRAFT' | 'SUBMITTED' | 'PUSHED_BACK' | 'APPROVED' | 'REJECTED' | 'REVERSED';
export type WorkflowAction = 'submit' | 'recall' | 'approve' | 'pushback' | 'reject' | 'reverse';

/** A stored customer: the payload plus its workflow state. */
export interface CustomerRecord extends CustomerPayload {
  wfStatus: WorkflowStatus;
  maker: string;
  checker: string | null;
  lastRemark: string;
  /** SAP's ETag for the record (SAP_LAST_CHANGED_AT). Sent back with a change so a stale write is refused. */
  version: string | number;
  createdBy: string;
  createdAt: string;
  changedBy: string;
  changedAt: string;
}

/** What a screen gets back: the record plus what this user may do with it now. */
export interface CustomerView extends CustomerRecord {
  allowedActions: WorkflowAction[];
  canEdit: boolean;
}

export interface HistoryEntry {
  id: number;
  at: string;
  customerNo: string;
  actor: string;
  action: string;
  from: WorkflowStatus | null;
  to: WorkflowStatus;
  remark: string;
}

/** A code and its description, for the drop-down lists. */
export interface MasterItem {
  code: string;
  desc: string;
}

export type MasterData = Record<string, MasterItem[]>;

/** What a verification check answers. */
export interface VerificationResult {
  verified: boolean;
  message: string;
  fill?: Record<string, string>;
  hidden?: string[];
  masked?: Record<string, string>;
  /** A GSTIN's PAN is checked on its own: whether it is on the PAN records, and why not. */
  panVerified?: boolean;
  panMessage?: string;
}
