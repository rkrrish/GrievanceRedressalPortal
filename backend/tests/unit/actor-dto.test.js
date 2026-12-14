/**
 * BE-07 actor DTO unit tests (ADD D.1/D-19).
 *
 * Pure logic only: masking is driven by the viewer role, never by the actor.
 */
const { ROLES } = require('../../src/constants/roles');
const { maskActor, toActor } = require('../../src/modules/tickets/actor.dto');

const facultyActor = Object.freeze({
  _id: '675c000000000000000000aa',
  name: 'Prof. Rao',
  designation: 'Professor',
  role: ROLES.COMMITTEE_FACULTY,
  email: 'rao@example.edu',
  phone: '9999999999',
  department: 'Physics',
  institutionalId: 'FAC-001',
  passwordHash: 'never-returned',
});

describe('BE-07 actor DTO', () => {
  test('AC-2/AC-7: toActor keeps the id for non-COMMITTEE_STUDENT viewers', () => {
    expect(toActor(facultyActor, { viewerRole: ROLES.COMMITTEE_FACULTY })).toEqual({
      id: '675c000000000000000000aa',
      name: 'Prof. Rao',
      designation: 'Professor',
      role: ROLES.COMMITTEE_FACULTY,
    });
    expect(toActor(facultyActor, { viewerRole: ROLES.STUDENT }).id).toBe(
      '675c000000000000000000aa'
    );
  });

  test('AC-1/AC-7: toActor masks the id and contact fields for COMMITTEE_STUDENT viewers', () => {
    const masked = toActor(facultyActor, { viewerRole: ROLES.COMMITTEE_STUDENT });

    expect(masked).toEqual({
      name: 'Prof. Rao',
      designation: 'Professor',
      role: ROLES.COMMITTEE_FACULTY,
    });
    expect(masked.id).toBeUndefined();
    expect(masked.email).toBeUndefined();
    expect(masked.phone).toBeUndefined();
    expect(masked.department).toBeUndefined();
    expect(masked.institutionalId).toBeUndefined();
  });

  test('AC-1: maskActor always strips the id regardless of the actor role', () => {
    expect(maskActor({ ...facultyActor, role: ROLES.COMMITTEE_STUDENT })).toEqual({
      name: 'Prof. Rao',
      designation: 'Professor',
      role: ROLES.COMMITTEE_STUDENT,
    });
  });

  test('AC-7: system actors render as { name: "System", role: "SYSTEM" }', () => {
    const system = { name: 'System', role: 'SYSTEM' };

    expect(toActor(system, { viewerRole: ROLES.COMMITTEE_STUDENT })).toEqual(system);
    expect(toActor(system, { viewerRole: ROLES.ADMIN })).toEqual(system);
  });

  test('AC-7: a missing or unpopulated actor renders as null', () => {
    expect(toActor(null)).toBeNull();
    expect(toActor(undefined)).toBeNull();
    expect(maskActor(null)).toBeNull();
  });
});
