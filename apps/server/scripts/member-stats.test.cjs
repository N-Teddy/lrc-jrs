const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
// Use the MongoDB predicate evaluator already shipped with Mongoose.
const sift = require(
  require.resolve('sift', {
    paths: [require.resolve('mongoose')],
  }),
);

function load(relativePath, dependencies = {}) {
  const filename = path.join(__dirname, '../src', relativePath);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      experimentalDecorators: true,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require: (name) => {
      if (!(name in dependencies))
        throw new Error(`Unexpected dependency: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

const { AccountStatus, IntakeStatus } = load('shared/enums.ts');
const { MemberQueryService } = load(
  'modules/users/services/member-query.service.ts',
  {
    '@jrs/shared': { UserRole: { PC: 'PC' } },
    '@nestjs/common': { Injectable: () => (value) => value },
    '@nestjs/mongoose': { InjectModel: () => () => {} },
    '../../../core/utils/query-filter.util': {
      QueryFilterUtil: { townIdentifier: (id) => ({ code: id }) },
    },
    '../../../database/schemas': {
      AccountStatus,
      IntakeStatus,
      User: { name: 'User' },
      Town: { name: 'Town' },
    },
  },
);

function member(overrides = {}) {
  return {
    homeTownId: 'DLA',
    intakeStatus: IntakeStatus.APPROVED,
    account: {
      status: AccountStatus.ACTIVE,
      hasAppAccess: true,
      isAccessRevoked: false,
    },
    ...overrides,
  };
}
function service(members) {
  return new MemberQueryService(
    {
      countDocuments: (filter) => ({
        exec: async () => members.filter(sift(filter)).length,
      }),
    },
    {},
    { require: async (_, filter) => ({ _id: filter.code }) },
    {},
  );
}

test('pending activations include reviews and invited accounts, excluding directory-only and revoked members', async () => {
  const cases = [
    [
      member({
        intakeStatus: IntakeStatus.PENDING_REVIEW,
        account: {
          status: AccountStatus.PENDING_ACTIVATION,
          hasAppAccess: false,
        },
      }),
      1,
    ],
    [
      member({
        account: {
          status: AccountStatus.MUST_CHANGE_PASSWORD,
          hasAppAccess: true,
        },
      }),
      1,
    ],
    [
      member({
        account: {
          status: AccountStatus.PENDING_ACTIVATION,
          hasAppAccess: true,
        },
      }),
      1,
    ],
    [
      member({
        account: {
          status: AccountStatus.PENDING_ACTIVATION,
          hasAppAccess: false,
        },
      }),
      0,
    ],
    [
      member({
        account: {
          status: AccountStatus.MUST_CHANGE_PASSWORD,
          hasAppAccess: true,
          isAccessRevoked: true,
        },
      }),
      0,
    ],
    [
      member({
        account: { status: AccountStatus.REVOKED, hasAppAccess: true },
      }),
      0,
    ],
    [
      member({
        intakeStatus: IntakeStatus.REJECTED,
        account: {
          status: AccountStatus.PENDING_ACTIVATION,
          hasAppAccess: true,
        },
      }),
      0,
    ],
    [member(), 0],
    [member({ account: undefined }), 0],
  ];
  for (const [candidate, expected] of cases) {
    const stats = await service([candidate]).getStats('DLA');
    assert.equal(
      stats.pendingActivationCount,
      expected,
      JSON.stringify(candidate),
    );
  }
});

test('reviews are counted once and stats remain scoped to the requested town', async () => {
  const pending = member({
    intakeStatus: IntakeStatus.PENDING_REVIEW,
    account: { hasAppAccess: true, status: AccountStatus.PENDING_ACTIVATION },
  });
  const query = service([pending, { ...pending, homeTownId: 'YDE' }, member()]);
  assert.equal((await query.getStats('DLA')).pendingActivationCount, 1);
  assert.equal((await query.getStats('YDE')).pendingActivationCount, 1);
  assert.equal((await query.getStats('BAF')).pendingActivationCount, 0);
  assert.equal((await query.getStats('all')).pendingActivationCount, 2);
});

test('granting access and completing setup update the count', async () => {
  const candidate = member({
    account: { hasAppAccess: false, status: AccountStatus.PENDING_ACTIVATION },
  });
  const query = service([candidate]);
  assert.equal((await query.getStats('DLA')).pendingActivationCount, 0);
  candidate.account = {
    hasAppAccess: true,
    status: AccountStatus.MUST_CHANGE_PASSWORD,
  };
  assert.equal((await query.getStats('DLA')).pendingActivationCount, 1);
  candidate.account.status = AccountStatus.ACTIVE;
  assert.equal((await query.getStats('DLA')).pendingActivationCount, 0);
});
