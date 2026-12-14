const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const users = require('../../src/modules/users');
const { User } = require('../../src/modules/users/user.model');
const { Committee } = require('../../src/modules/catalog/committee.model');
const { Category } = require('../../src/modules/catalog/category.model');

function indexFieldSignatures(schema) {
  return schema.indexes().map(([fields]) => JSON.stringify(fields));
}

describe('BE-02 identity models', () => {
  beforeAll(async () => {
    await startTestDb();
    await User.init();
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  test('AC-4: passwordHash is select:false while an explicit select can read it', async () => {
    const created = await users.createUser({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'Str0ng!Pass',
      role: 'STUDENT',
      designation: 'Student',
    });

    expect(created.passwordHash).toMatch(/^\$2[aby]\$12\$/);

    const withoutHash = await User.findById(created._id);
    expect(withoutHash.passwordHash).toBeUndefined();

    const withHash = await User.findById(created._id).select('+passwordHash');
    expect(withHash.passwordHash).toMatch(/^\$2[aby]\$12\$/);
  });

  test('AC-4: email is lowercase and unique, including across case variants', async () => {
    const first = await users.createUser({
      name: 'Rahul Verma',
      email: 'Rahul.Verma@Example.COM',
      password: 'Str0ng!Pass',
      role: 'FACULTY_STAFF',
      designation: 'Assistant Professor',
    });

    const raw = await User.collection.findOne({ _id: first._id });
    expect(raw.email).toBe('rahul.verma@example.com');

    await expect(
      users.createUser({
        name: 'Rahul Verma Two',
        email: 'RAHUL.VERMA@example.com',
        password: 'Str0ng!Pass',
        role: 'STUDENT',
        designation: 'Student',
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  test('AC-4: User/Committee/Category schemas contain no duplicate index declarations', () => {
    const schemas = [
      ['User', User.schema, 4],
      ['Committee', Committee.schema, 2],
      ['Category', Category.schema, 3],
    ];

    for (const [name, schema, expectedCount] of schemas) {
      const signatures = indexFieldSignatures(schema);
      expect(signatures).toHaveLength(expectedCount);
      expect(new Set(signatures).size).toBe(signatures.length);
      expect(name).toBeTruthy();
    }

    // D-07: the old redundant `userSchema.index({email:1})` is gone; the
    // field-level unique option is the single declaration.
    expect(User.schema.path('email').options.unique).toBe(true);
    const emailIndexes = User.schema
      .indexes()
      .filter(([fields]) => Object.keys(fields).length === 1 && fields.email === 1);
    expect(emailIndexes).toHaveLength(1);
  });
});
