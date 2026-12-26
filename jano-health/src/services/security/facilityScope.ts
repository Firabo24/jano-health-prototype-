import { Patient, RoleType } from '../../domain/types';

/**
 * Patient visibility is facility-scoped by default.
 * Cross-facility visibility is reserved for the system administrator until an
 * explicit, auditable referral/consent sharing grant is implemented.
 */
export const isPatientInFacilityScope = (
  patient: Patient,
  facilityId: string,
  role: RoleType
): boolean => {
  if (role === 'system_administrator') return true;
  return patient.primaryFacilityId === facilityId || patient.registrationFacilityId === facilityId;
};

export const filterPatientsForFacility = (
  patients: Patient[],
  facilityId: string,
  role: RoleType
): Patient[] => patients.filter((patient) => isPatientInFacilityScope(patient, facilityId, role));
