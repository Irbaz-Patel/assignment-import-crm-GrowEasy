export const CRM_FIELDS = [
  'created_at',
  'name',
  'email',
  'country_code',
  'mobile_without_country_code',
  'company',
  'city',
  'state',
  'country',
  'lead_owner',
  'crm_status',
  'crm_note',
  'data_source',
  'possession_time',
  'description',
];

export const CRM_FIELD_LABELS = {
  created_at: 'Created At',
  name: 'Name',
  email: 'Email',
  country_code: 'Country Code',
  mobile_without_country_code: 'Mobile',
  company: 'Company',
  city: 'City',
  state: 'State',
  country: 'Country',
  lead_owner: 'Lead Owner',
  crm_status: 'Status',
  crm_note: 'Note',
  data_source: 'Data Source',
  possession_time: 'Possession Time',
  description: 'Description',
};

export const ALLOWED_STATUSES = [
  'GOOD_LEAD_FOLLOW_UP',
  'DID_NOT_CONNECT',
  'BAD_LEAD',
  'SALE_DONE',
];

export const ALLOWED_DATA_SOURCES = [
  'leads_on_demand',
  'meridian_tower',
  'eden_park',
  'varah_swamy',
  'sarjapur_plots',
];

export const CRM_FIELD_DESCRIPTIONS = {
  created_at: 'Lead creation date. Must be a valid date that can be parsed by JavaScript new Date(). Format as YYYY-MM-DD HH:mm:ss when possible.',
  name: 'Full name of the lead (first name + last name combined).',
  email: 'Primary email address. If multiple emails exist, use the first one.',
  country_code: 'Phone country code including the + sign, e.g. +91, +1, +44.',
  mobile_without_country_code: 'Mobile/phone number without the country code. Digits only or standard phone formatting.',
  company: 'Company or organization name.',
  city: 'City name.',
  state: 'State or province name.',
  country: 'Country name.',
  lead_owner: 'Lead owner - the person responsible for this lead (name or email).',
  crm_status: 'CRM status. MUST be one of: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE. If unsure, leave blank.',
  crm_note: 'Notes, remarks, follow-up comments, extra phone numbers, extra email addresses, or any useful info that does not fit another field.',
  data_source: 'Source of the lead. MUST be one of: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots. If none match confidently, leave blank.',
  possession_time: 'Property possession time / timeframe (e.g. "Immediate", "3 months", "2024-12").',
  description: 'Additional description or details about the lead.',
};

export function createEmptyCrmRecord() {
  const record = {};
  for (const field of CRM_FIELDS) {
    record[field] = '';
  }
  return record;
}