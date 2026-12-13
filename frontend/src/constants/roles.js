export const ROLES = Object.freeze({
  STUDENT: 'STUDENT',
  FACULTY_STAFF: 'FACULTY_STAFF',
  COMMITTEE_STUDENT: 'COMMITTEE_STUDENT',
  COMMITTEE_FACULTY: 'COMMITTEE_FACULTY',
  ADMIN: 'ADMIN',
});

export const ROLE_LABELS = Object.freeze({
  STUDENT: 'Student',
  FACULTY_STAFF: 'Faculty / Staff',
  COMMITTEE_STUDENT: 'Student Committee',
  COMMITTEE_FACULTY: 'Faculty Committee',
  ADMIN: 'Administrator',
});

export const COMMITTEE_ROLES = Object.freeze([ROLES.COMMITTEE_STUDENT, ROLES.COMMITTEE_FACULTY]);

export const COMPLAINANT_ROLES = Object.freeze([ROLES.STUDENT, ROLES.FACULTY_STAFF]);
