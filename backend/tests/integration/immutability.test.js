const mongoose = require('mongoose');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const enforceImmutability = require('../../src/shared/enforceImmutability');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { AUDIT_ACTIONS } = require('../../src/constants/auditActions');

const IMMUTABLE_MATCHER = {
  name: 'ImmutableRecordError',
  code: 'IMMUTABLE_RECORD',
  httpStatus: 409,
};

function auditPayload(overrides = {}) {
  return {
    action: AUDIT_ACTIONS.USER_UPDATED,
    targetType: 'USER',
    ...overrides,
  };
}

async function expectImmutable(operation) {
  await expect(operation()).rejects.toMatchObject(IMMUTABLE_MATCHER);
}

describe('BE-01 enforceImmutability plugin', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  test('AC-3: AuditLog query update/replace hooks all throw IMMUTABLE_RECORD', async () => {
    const seed = await AuditLog.create(auditPayload());

    await expectImmutable(() =>
      AuditLog.updateOne({ _id: seed._id }, { $set: { actorRole: 'SYSTEM' } })
    );
    await expectImmutable(() => AuditLog.updateMany({}, { $set: { actorRole: 'SYSTEM' } }));
    await expectImmutable(() =>
      AuditLog.findOneAndUpdate({ _id: seed._id }, { $set: { actorRole: 'SYSTEM' } })
    );
    await expectImmutable(() => AuditLog.findOneAndReplace({ _id: seed._id }, auditPayload()));
    await expectImmutable(() => AuditLog.replaceOne({ _id: seed._id }, auditPayload()));
  });

  test('AC-3: AuditLog query delete hooks all throw IMMUTABLE_RECORD', async () => {
    const seed = await AuditLog.create(auditPayload());

    await expectImmutable(() => AuditLog.deleteOne({ _id: seed._id }));
    await expectImmutable(() => AuditLog.deleteMany({}));
    await expectImmutable(() => AuditLog.findOneAndDelete({ _id: seed._id }));
  });

  test('AC-3: AuditLog document save/updateOne/deleteOne throw IMMUTABLE_RECORD', async () => {
    const seed = await AuditLog.create(auditPayload());

    const forSave = await AuditLog.findById(seed._id);
    forSave.actorRole = 'ADMIN';
    await expectImmutable(() => forSave.save());

    const forUpdate = await AuditLog.findById(seed._id);
    await expectImmutable(() => forUpdate.updateOne({ $set: { actorRole: 'ADMIN' } }));

    const forDelete = await AuditLog.findById(seed._id);
    await expectImmutable(() => forDelete.deleteOne());
  });

  test('AC-3: AuditLog bulkWrite with update/delete throws IMMUTABLE_RECORD', async () => {
    const seed = await AuditLog.create(auditPayload());

    await expectImmutable(() =>
      AuditLog.bulkWrite([
        {
          updateOne: {
            filter: { _id: seed._id },
            update: { $set: { actorRole: 'SYSTEM' } },
          },
        },
      ])
    );
    await expectImmutable(() => AuditLog.bulkWrite([{ deleteOne: { filter: { _id: seed._id } } }]));
    await expectImmutable(() => AuditLog.bulkWrite([{ deleteMany: { filter: {} } }]));
  });

  test('AC-3: AuditLog create/insertMany and insert-only bulkWrite still work', async () => {
    await expect(AuditLog.create(auditPayload())).resolves.toBeDefined();
    await expect(AuditLog.insertMany([auditPayload(), auditPayload()])).resolves.toHaveLength(2);
    await expect(
      AuditLog.bulkWrite([{ insertOne: { document: auditPayload() } }])
    ).resolves.toBeDefined();
  });

  test('AC-4: the plugin is generic and can protect any throw-away schema', async () => {
    const probeSchema = new mongoose.Schema({ value: String });
    probeSchema.plugin(enforceImmutability);
    const Probe =
      mongoose.models.BE01ImmutabilityProbe || mongoose.model('BE01ImmutabilityProbe', probeSchema);

    const created = await Probe.create({ value: 'original' });

    await expectImmutable(() =>
      Probe.updateOne({ _id: created._id }, { $set: { value: 'changed' } })
    );

    const loaded = await Probe.findById(created._id);
    loaded.value = 'changed';
    await expectImmutable(() => loaded.save());

    await expectImmutable(() => Probe.deleteOne({ _id: created._id }));

    const stillOriginal = await Probe.findById(created._id).lean();
    expect(stillOriginal.value).toBe('original');
  });

  test('AC-4: the plugin accepts a custom message option', async () => {
    const probeSchema = new mongoose.Schema({ value: String });
    probeSchema.plugin(enforceImmutability, { message: 'History is append-only.' });
    const Probe =
      mongoose.models.BE01CustomMessageProbe ||
      mongoose.model('BE01CustomMessageProbe', probeSchema);

    await Probe.create({ value: 'original' });

    await expect(() => Probe.updateMany({}, { $set: { value: 'changed' } })).rejects.toMatchObject({
      code: 'IMMUTABLE_RECORD',
      message: 'History is append-only.',
    });
  });
});
