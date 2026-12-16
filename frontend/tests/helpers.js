/* A tiny localStorage stand-in so the service layer runs under Node. */
export function installLocalStorage() {
  const data = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (data.has(k) ? data.get(k) : null),
      setItem: (k, v) => void data.set(k, String(v)),
      removeItem: (k) => void data.delete(k),
      clear: () => data.clear(),
    },
  };
  return data;
}

export const MAKER = { username: 'ananya.ops', grants: ['*:view', '*:create', '*:edit', '*:submit', '*:return'] };
export const CHECKER = { username: 'vikram.fin', grants: ['*:view', '*:approve', '*:reject', '*:return', '*:reverse'] };
export const ADMIN = { username: 'rohan.it', grants: ['*:*'] };

import { emptyForm, formToPayload } from '../src/services/customerMapper.js';

export function validForm(over = {}) {
  return {
    ...emptyForm(),
    partnerType: '2', clientName1: 'Test Foods Pvt Ltd', p_address1: '12 Test Street', p_district: 'Mumbai Suburban', p_city: 'Mumbai',
    p_stateCode: '13', p_postalCode: '400001', s_same: true, c_rm: 'RM01', c_mobile1: '9876543210', c_email1: 'a@test.in',
    cp_name: 'Test Person', cp_mobile1: '9123456780', cp_email: 'p@test.in', t_pan: 'ABCDE1234F', t_tan: 'ABCD12345E',
    t_lei: 'LEI0000000000000001', gstRows: [{ gstNo: '27ABCDE1234F1Z5', gstAddress: '' }], o_coiDate: '2015-02-01',
    o_doi: '2015-02-01', o_legal: '01', o_category: '02', o_cin: 'L12345MH2015PLC123456', o_regNo: 'REG1', o_ucic: 'UC1',
    r_score: 'AA', r_agency: '02', sg_list: '03', sg_bizType: '01',
    cu_msme: 'Not registered', cu_year: '2015',
    people: [{ pan: 'ABCDE1234F', name: 'Test Director', aadhaar: '', mobile: '9123456780', addressLine1: '1 Test Road', addressLine2: '', addressLine3: '', pinCode: '400001', district: '', city: 'Mumbai', state: 'Maharashtra' }],
    ...over,
  };
}
export const validPayload = (over) => formToPayload(validForm(over));
