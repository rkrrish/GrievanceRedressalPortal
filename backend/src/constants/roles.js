/**
 * Canonical role codes (ADD D-04, spec 01 §1.2).
 * Never use display names or legacy aliases in the API/storage layer.
 */
const ROLES = Object.freeze({
  STUDENT: 'STUDENT',
  FACULTY_STAFF: 'FACULTY_STAFF',
  COMMITTEE_STUDENT: 'COMMITTEE_STUDENT',
  COMMITTEE_FACULTY: 'COMMITTEE_FACULTY',
  ADMIN: 'ADMIN',
});

const ROLE_VALUES = Object.freeze(Object.values(ROLES));

const COMMITTEE_ROLES = Object.freeze([ROLES.COMMITTEE_STUDENT, ROLES.COMMITTEE_FACULTY]);

const COMPLAINANT_ROLES = Object.freeze([ROLES.STUDENT, ROLES.FACULTY_STAFF]);

module.exports = {
  ROLES,
  ROLE_VALUES,
  COMMITTEE_ROLES,
  COMPLAINANT_ROLES,
};
