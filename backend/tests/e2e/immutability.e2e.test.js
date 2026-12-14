/**
 * BE-14 immutability proof (ADD D-08, spec 00 §2).
 *
 * The four append-only collections must reject every update/delete path:
 *   AuditLog, TicketStatusHistory, TicketAssignment, TicketMessage.
 *
 * Each model is exercised through query updates, query deletes, a document
 * save on an existing row and a document delete. The original row must still
 * hold its original value afterwards.
 */
const mongoose = require('mongoose');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const {
  TicketStatusHistory,
} = require('../../src/modules/tickets/ticketStatusHistory.model');
const { TicketAssignment } = require('../../src/modules/tickets/ticketAssignment.model');
const { TicketMessage } = require('../../src/modules/conversations/ticketMessage.model');

const IMMUTABLE_MATCHER = {
  name: 'ImmutableRecordError',
  code: 'IMMUTABLE_RECORD',
  httpStatus: 409,
};

function objectId() {
  return new mongoose.Types.ObjectId();
}

/**
 * One fixture per immutable model: a valid payload, a mutable field to try to
 * change, and that field's original value.
 */
function immutableFixtures() {
  return [
    {
      name: 'AuditLog',
      model: AuditLog,
      payload: {
        action: 'USER_UPDATED',
        targetType: 'USER',
        targetId: objectId(),
        actorRole: 'ADMIN',
      },
      changedField: 'actorRole',
      changedValue: 'SYSTEM',
    },
    {
      name: 'TicketStatusHistory',
      model: TicketStatusHistory,
      payload: {
        ticketId: objectId(),
        fromStatus: 'OPEN',
        toStatus: 'UNDER_REVIEW',
        changedById: objectId(),
        changedByRole: 'COMMITTEE_FACULTY',
      },
      changedField: 'toStatus',
      changedValue: 'RESOLVED',
    },
    {
      name: 'TicketAssignment',
      model: TicketAssignment,
      payload: {
        ticketId: objectId(),
        assignedToId: objectId(),
        assignedById: objectId(),
        note: 'Original assignment note.',
      },
      changedField: 'note',
      changedValue: 'Tampered assignment note.',
    },
    {
      name: 'TicketMessage',
      model: TicketMessage,
      payload: {
        ticketId: objectId(),
        senderId: objectId(),
        senderRole: 'STUDENT',
        body: 'Original append-only message.',
        isInternal: false,
      },
      changedField: 'body',
      changedValue: 'Tampered message body.',
    },
  ];
}

async function expectImmutable(operation) {
  await expect(operation()).rejects.toMatchObject(IMMUTABLE_MATCHER);
}

describe('BE-14 immutability proof over all four append-only models', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  test.each(immutableFixtures())(
    'AC-3: $name rejects update/delete/save and keeps its original value',
    async ({ model, payload, changedField, changedValue }) => {
      const created = await model.create(payload);
      const originalValue = created[changedField];

      await expectImmutable(() =>
        model.updateOne({ _id: created._id }, { $set: { [changedField]: changedValue } })
      );
      await expectImmutable(() => model.findOneAndUpdate(
        { _id: created._id },
        { $set: { [changedField]: changedValue } }
      ));
      await expectImmutable(() => model.findOneAndDelete({ _id: created._id }));

      const forSave = await model.findById(created._id);
      forSave[changedField] = changedValue;
      await expectImmutable(() => forSave.save());

      const forDelete = await model.findById(created._id);
      await expectImmutable(() => forDelete.deleteOne());

      const stored = await model.findById(created._id).lean();
      expect(stored).not.toBeNull();
      expect(stored[changedField]).toEqual(originalValue);
    }
  );
});
