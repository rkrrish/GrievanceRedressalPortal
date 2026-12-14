/**
 * OpenAPI 3.0 document for the Resolve-with-0 API.
 *
 * The paths mirror the routers in `src/routes/v1` and the request bodies mirror
 * the Zod schemas in each module. Role/status/priority/audit enums are imported
 * from the same constants the runtime uses, so a new status or role shows up in
 * the docs automatically.
 *
 * This is intentionally a hand-maintained contract: it documents only shapes
 * the API actually returns (including the role-dependent ticket DTO variants).
 */

const { ROLE_VALUES } = require('../constants/roles');
const { TICKET_STATUS_VALUES, TICKET_PRIORITY_VALUES } = require('../constants/ticketStatus');
const { AUDIT_ACTION_VALUES } = require('../constants/auditActions');

const AUDIT_TARGET_TYPES = ['USER', 'TICKET', 'COMMITTEE', 'CATEGORY', 'ATTACHMENT', 'AUTH'];
const TRANSITION_REQUIREMENTS = ['reason', 'resolutionSummary'];

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });

function jsonBody(schema, description = 'Successful response.') {
  return {
    description,
    content: {
      'application/json': {
        schema,
      },
    },
  };
}

function envelope(dataSchema, { paginated = false } = {}) {
  return {
    type: 'object',
    required: ['success', 'data'],
    properties: {
      success: { type: 'boolean', example: true },
      data: dataSchema,
      ...(paginated ? { meta: ref('PaginationMeta') } : {}),
    },
  };
}

function ok(schema, description = 'Successful response.') {
  return jsonBody(envelope(schema), description);
}

function paginated(itemSchema, description = 'Paginated response.') {
  return jsonBody(envelope({ type: 'array', items: itemSchema }, { paginated: true }), description);
}

function requestBody(schema, description = 'Request body.', example) {
  return {
    required: true,
    description,
    content: {
      'application/json': {
        schema,
        ...(example ? { example } : {}),
      },
    },
  };
}

function pathId(name, description) {
  return {
    name,
    in: 'path',
    required: true,
    description,
    schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
  };
}

const pageParam = {
  name: 'page',
  in: 'query',
  required: false,
  description: '1-based page number.',
  schema: { type: 'integer', minimum: 1, default: 1 },
};

const limitParam = {
  name: 'limit',
  in: 'query',
  required: false,
  description: 'Page size (1–50).',
  schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
};

const errorResponse = (description) => jsonBody(ref('ErrorEnvelope'), description);

const commonResponses = {
  BadRequest: errorResponse('Malformed request or validation failure (`VALIDATION_ERROR`).'),
  Unauthorized: errorResponse('Missing, expired or invalid bearer token.'),
  Forbidden: errorResponse('Authenticated caller lacks the required role or scope.'),
  NotFound: errorResponse('The requested resource does not exist.'),
  Conflict: errorResponse('The request conflicts with the current resource state.'),
  TooLarge: errorResponse('Upload or request body exceeds the configured limit.'),
  RateLimited: errorResponse('Too many requests (`RATE_LIMIT_EXCEEDED`).'),
  ServerError: errorResponse('Unexpected server error.'),
};

const spec = {
  openapi: '3.0.3',
  info: {
    title: 'Resolve-with-0 — Grievance Redressal API',
    version: '1.0.0',
    description:
      'Role-controlled REST API for the college grievance redressal prototype. ' +
      'Successful responses use `{ success: true, data, meta? }`; errors use ' +
      '`{ success: false, error: { code, message, details?, requestId } }`.\n\n' +
      'All protected endpoints require `Authorization: Bearer <accessToken>` from ' +
      '`POST /api/v1/auth/login`. The first login of a seeded or admin-created account ' +
      'must call `/api/v1/auth/change-password` before using any other protected route.',
  },
  servers: [
    {
      url: '/',
      description: 'Current origin (recommended)',
    },
    {
      url: 'http://localhost:5000',
      description: 'Local development server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Public liveness probe.' },
    { name: 'Auth', description: 'Login, password rotation, logout and current session.' },
    { name: 'Profile', description: 'The caller’s own profile.' },
    { name: 'Admin — Users', description: 'Administrator account management.' },
    {
      name: 'Admin — Audit & Stats',
      description: 'Immutable audit logs and aggregate statistics.',
    },
    { name: 'Catalog', description: 'Committees, categories and committee members.' },
    { name: 'Tickets', description: 'Grievance lifecycle, assignment, workflow and feedback.' },
    { name: 'Conversations', description: 'Public replies, internal notes and attachments.' },
  ],
  security: [{ bearerAuth: [] }],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Liveness probe',
        operationId: 'getHealth',
        security: [],
        responses: {
          200: ok(
            {
              type: 'object',
              required: ['status', 'uptime'],
              properties: {
                status: { type: 'string', example: 'ok' },
                uptime: { type: 'number', format: 'float', example: 1.234 },
              },
            },
            'API is running.'
          ),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in with email and password',
        operationId: 'login',
        security: [],
        description:
          'Returns a bearer token and the `AuthUser`. A successful login for an account with ' +
          '`mustChangePassword: true` still returns a token, but every route except ' +
          '`/auth/change-password` and `/auth/logout` responds `403 AUTH_PASSWORD_CHANGE_REQUIRED`.',
        requestBody: requestBody(ref('LoginRequest'), 'Institutional credentials.', {
          email: 'admin@example.com',
          password: 'ChangeMe@1234',
        }),
        responses: {
          200: ok(ref('AuthSession'), 'Authenticated session.'),
          400: commonResponses.BadRequest,
          401: errorResponse('Invalid email or password (`AUTH_INVALID_CREDENTIALS`).'),
          403: errorResponse('Account deactivated (`AUTH_ACCOUNT_DEACTIVATED`).'),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: 'Change the current password',
        operationId: 'changePassword',
        description:
          'Rotates the password and token version, then returns a fresh token. This route is ' +
          'available while `mustChangePassword` is true and is how the temporary-password gate is cleared.',
        requestBody: requestBody(ref('ChangePasswordRequest'), 'Current and new password.', {
          currentPassword: 'ChangeMe@1234',
          newPassword: 'Adm1nPassw0rd!2',
        }),
        responses: {
          200: ok(ref('AuthSession'), 'Password changed; use the returned token.'),
          400: commonResponses.BadRequest,
          401: errorResponse(
            'Missing/expired token or wrong current password (`AUTH_CURRENT_PASSWORD_INCORRECT`).'
          ),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke every outstanding token for the caller',
        operationId: 'logout',
        responses: {
          204: { description: 'Logged out; no body.' },
          401: commonResponses.Unauthorized,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Read the current session user',
        operationId: 'getCurrentUser',
        responses: {
          200: ok(ref('AuthUser'), 'Current authenticated user.'),
          401: commonResponses.Unauthorized,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/users/me': {
      patch: {
        tags: ['Profile'],
        summary: 'Update the caller’s own profile',
        operationId: 'updateMyProfile',
        description:
          'Only `phone` and `department` are editable. Email, role, committee assignments and ' +
          'activation state are administrator-only fields.',
        requestBody: requestBody(ref('UpdateProfileRequest'), 'Editable profile fields.', {
          phone: '+91 90000 00000',
          department: 'Examination Cell',
        }),
        responses: {
          200: ok(ref('AuthUser'), 'Updated profile.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/admin/users': {
      get: {
        tags: ['Admin — Users'],
        summary: 'List and filter user accounts',
        operationId: 'listAdminUsers',
        description: 'Administrator only. Search covers name and email.',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string', maxLength: 150 } },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ROLE_VALUES } },
          {
            name: 'committeeId',
            in: 'query',
            schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
          { name: 'isActive', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
          pageParam,
          limitParam,
        ],
        responses: {
          200: paginated(ref('AdminUser'), 'Paginated user accounts.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          429: commonResponses.RateLimited,
        },
      },
      post: {
        tags: ['Admin — Users'],
        summary: 'Create an account with a temporary password',
        operationId: 'createAdminUser',
        description:
          'Administrator only. The new account must change its temporary password at first login. ' +
          'Committee roles require at least one `committeeIds` entry; non-committee roles require an empty array.',
        requestBody: requestBody(ref('CreateAdminUserRequest'), 'New account fields.', {
          name: 'Aarav Sharma',
          email: 'aarav.sharma@example.edu',
          temporaryPassword: 'TempPassw0rd!1',
          role: 'STUDENT',
          designation: 'B.Tech CSE, Semester 5',
          department: 'Computer Science and Engineering',
          institutionalId: '2022CS1045',
          phone: '+91 90000 00001',
          committeeIds: [],
        }),
        responses: {
          201: ok(ref('AdminUser'), 'Account created.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          409: errorResponse('Email already exists (`DUPLICATE_EMAIL`).'),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/admin/users/{userId}': {
      patch: {
        tags: ['Admin — Users'],
        summary: 'Update another account',
        operationId: 'updateAdminUser',
        description:
          'Administrator only. Email is immutable. Deactivating or reactivating an account is ' +
          'expressed through `isActive`. Self-deactivation and removal of the last active admin are rejected.',
        parameters: [pathId('userId', 'User identifier.')],
        requestBody: requestBody(ref('UpdateAdminUserRequest'), 'Fields to change.', {
          designation: 'Senior Student Member',
          committeeIds: ['000000000000000000000000'],
        }),
        responses: {
          200: ok(ref('AdminUser'), 'Updated account.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          409: errorResponse('Self-deactivation or last-active-admin protection was triggered.'),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/admin/users/{userId}/reset-password': {
      post: {
        tags: ['Admin — Users'],
        summary: 'Reset another account’s password',
        operationId: 'resetAdminUserPassword',
        description:
          'Administrator only. Sets a temporary password, forces a change at next login and revokes ' +
          'existing tokens. Returns `204 No Content`.',
        parameters: [pathId('userId', 'User identifier.')],
        requestBody: requestBody(ref('ResetPasswordRequest'), 'Temporary password.', {
          temporaryPassword: 'ResetPassw0rd!2',
        }),
        responses: {
          204: { description: 'Password reset; no body.' },
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/admin/audit-logs': {
      get: {
        tags: ['Admin — Audit & Stats'],
        summary: 'Query immutable audit logs',
        operationId: 'listAuditLogs',
        description:
          'Administrator only. `action` accepts a comma-separated list; `from`/`to` are inclusive ' +
          'ISO-8601 timestamps. Newest rows first.',
        parameters: [
          {
            name: 'action',
            in: 'query',
            description: 'Comma-separated audit action list.',
            schema: { type: 'string' },
            example: 'TICKET_CREATED,TICKET_STATUS_CHANGED',
          },
          {
            name: 'actorId',
            in: 'query',
            schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
          {
            name: 'targetType',
            in: 'query',
            schema: { type: 'string', enum: AUDIT_TARGET_TYPES },
          },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
          pageParam,
          limitParam,
        ],
        responses: {
          200: paginated(ref('AuditLog'), 'Paginated audit rows.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/admin/audit-logs/export': {
      get: {
        tags: ['Admin — Audit & Stats'],
        summary: 'Export audit logs as CSV or JSON',
        operationId: 'exportAuditLogs',
        description:
          'Administrator only. Uses the same filters as the list endpoint. The export is capped ' +
          'at 10,000 rows; `X-Export-Truncated: true` is returned when the cap was hit.',
        parameters: [
          {
            name: 'action',
            in: 'query',
            schema: { type: 'string' },
            description: 'Comma-separated audit action list.',
          },
          {
            name: 'actorId',
            in: 'query',
            schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
          {
            name: 'targetType',
            in: 'query',
            schema: { type: 'string', enum: AUDIT_TARGET_TYPES },
          },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
          {
            name: 'format',
            in: 'query',
            schema: { type: 'string', enum: ['csv', 'json'], default: 'csv' },
          },
        ],
        responses: {
          200: {
            description: 'Downloadable export body (not the JSON success envelope).',
            headers: {
              'Content-Disposition': {
                schema: { type: 'string' },
                description: 'Attachment filename.',
              },
              'X-Export-Truncated': {
                schema: { type: 'string', enum: ['true'] },
                description: 'Present only when the 10,000-row cap was reached.',
              },
            },
            content: {
              'text/csv': { schema: { type: 'string' } },
              'application/json': {
                schema: { type: 'array', items: ref('AuditLog') },
              },
            },
          },
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/admin/stats': {
      get: {
        tags: ['Admin — Audit & Stats'],
        summary: 'Read aggregate system statistics',
        operationId: 'getAdminStats',
        description:
          'Administrator only. Returns counts only: no ticket subject, description or complainant ' +
          'content is exposed (D-12).',
        responses: {
          200: ok(ref('AdminStats'), 'Aggregate ticket and user counts.'),
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/committees': {
      get: {
        tags: ['Catalog'],
        summary: 'List committees',
        operationId: 'listCommittees',
        parameters: [pageParam, limitParam],
        responses: {
          200: paginated(ref('Committee'), 'Paginated committees.'),
          401: commonResponses.Unauthorized,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/committees/{committeeId}/members': {
      get: {
        tags: ['Catalog'],
        summary: 'List assignable members of a committee',
        operationId: 'listCommitteeMembers',
        description:
          'Administrator or a `COMMITTEE_FACULTY` member of that committee. Returns name, ' +
          'designation and role only — never email or phone.',
        parameters: [pathId('committeeId', 'Committee identifier.')],
        responses: {
          200: ok(
            { type: 'array', items: ref('CommitteeMember') },
            'Committee members for the assignment dropdown.'
          ),
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/categories': {
      get: {
        tags: ['Catalog'],
        summary: 'List grievance categories',
        operationId: 'listCategories',
        parameters: [
          pageParam,
          limitParam,
          {
            name: 'includeInactive',
            in: 'query',
            description: 'Administrator only; ignored for other roles.',
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        responses: {
          200: paginated(ref('Category'), 'Paginated categories with their governing committee.'),
          401: commonResponses.Unauthorized,
          429: commonResponses.RateLimited,
        },
      },
      post: {
        tags: ['Catalog'],
        summary: 'Create a category',
        operationId: 'createCategory',
        description:
          'Administrator only. The category is routed to the selected committee; `defaultPriority` ' +
          'sets the minimum/default priority for new tickets in this category.',
        requestBody: requestBody(ref('CreateCategoryRequest'), 'New category fields.', {
          name: 'Hostel & Welfare',
          description: 'Hostel facilities, mess and student welfare.',
          committeeId: '000000000000000000000000',
          defaultPriority: 'MEDIUM',
        }),
        responses: {
          201: ok(ref('Category'), 'Category created.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          409: errorResponse('Category name already exists (`CATEGORY_DUPLICATE`).'),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/categories/{categoryId}': {
      patch: {
        tags: ['Catalog'],
        summary: 'Update a category',
        operationId: 'updateCategory',
        description:
          'Administrator only. The governing committee is immutable; update priority, description, ' +
          'name or activation state instead.',
        parameters: [pathId('categoryId', 'Category identifier.')],
        requestBody: requestBody(ref('UpdateCategoryRequest'), 'Fields to change.', {
          defaultPriority: 'HIGH',
          isActive: true,
        }),
        responses: {
          200: ok(ref('Category'), 'Updated category.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets': {
      get: {
        tags: ['Tickets'],
        summary: 'List grievances visible to the caller',
        operationId: 'listTickets',
        description:
          'Role-scoped: complainants see their own tickets, committee members see their committee ' +
          'scope, and administrators receive metadata-only rows (no subject). `status` and ' +
          '`priority` accept comma-separated values.',
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string' },
            example: 'OPEN,ASSIGNED',
          },
          {
            name: 'priority',
            in: 'query',
            schema: { type: 'string' },
            example: 'HIGH,URGENT',
          },
          {
            name: 'categoryId',
            in: 'query',
            schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
          {
            name: 'committeeId',
            in: 'query',
            schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
          {
            name: 'scope',
            in: 'query',
            description: '`active` excludes RESOLVED and CLOSED.',
            schema: { type: 'string', enum: ['active', 'resolved'] },
          },
          {
            name: 'assignedToMe',
            in: 'query',
            description: 'Committee-only filter; ignored for other roles.',
            schema: { type: 'string', enum: ['true', 'false'] },
          },
          pageParam,
          limitParam,
        ],
        responses: {
          200: paginated(
            {
              oneOf: [ref('TicketListItem'), ref('AdminTicketListItem')],
            },
            'Role-aware paginated ticket list.'
          ),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          429: commonResponses.RateLimited,
        },
      },
      post: {
        tags: ['Tickets'],
        summary: 'Submit a grievance',
        operationId: 'createTicket',
        description:
          'STUDENT or FACULTY_STAFF only. The committee is derived from the category. The ticket ' +
          'receives an atomic `GRV-YYYY-NNNNN` number and starts in `OPEN`. A lower priority is ' +
          'raised to the category default; anti-ragging categories are always `URGENT`.',
        requestBody: requestBody(ref('CreateTicketRequest'), 'Grievance content.', {
          subject: 'Academic exam re-evaluation request',
          description:
            'My internal exam marks were not uploaded correctly for paper 2. I request a re-evaluation and a corrected record.',
          categoryId: '000000000000000000000000',
          priority: 'MEDIUM',
        }),
        responses: {
          201: ok(ref('TicketDetail'), 'Grievance created.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          409: errorResponse('Category is inactive (`CATEGORY_INACTIVE`).'),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/summary': {
      get: {
        tags: ['Tickets'],
        summary: 'Read the caller’s ticket counts',
        operationId: 'getTicketSummary',
        description:
          'Role-scoped counts used by the dashboards. Administrators use `/admin/stats` instead.',
        parameters: [
          {
            name: 'committeeId',
            in: 'query',
            schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
        ],
        responses: {
          200: ok(ref('TicketSummary'), 'Counts by status plus unassigned count.'),
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}': {
      get: {
        tags: ['Tickets'],
        summary: 'Read one grievance',
        operationId: 'getTicket',
        description:
          'Access is role-scoped. Complainants see their own view (no complainant block), committee ' +
          'students see masked actors, committee faculty see the full complainant profile, and ' +
          'administrators cannot read ticket content (`403 RBAC_FORBIDDEN`).',
        parameters: [pathId('ticketId', 'Ticket identifier.')],
        responses: {
          200: ok(ref('TicketDetail'), 'Role-aware ticket detail.'),
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}/history': {
      get: {
        tags: ['Tickets'],
        summary: 'Read the merged status/assignment timeline',
        operationId: 'getTicketHistory',
        parameters: [pathId('ticketId', 'Ticket identifier.'), pageParam, limitParam],
        responses: {
          200: paginated(ref('HistoryEntry'), 'Status changes and assignments, newest first.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}/assignments': {
      post: {
        tags: ['Tickets'],
        summary: 'Assign or reassign a grievance',
        operationId: 'assignTicket',
        description:
          '`COMMITTEE_FACULTY` of the ticket’s committee. The assignee must be an active member of ' +
          'the same committee. Assignment moves the ticket to `ASSIGNED` and records an assignment ' +
          'history row plus an audit row.',
        parameters: [pathId('ticketId', 'Ticket identifier.')],
        requestBody: requestBody(ref('AssignmentRequest'), 'Assignee and optional handover note.', {
          assignedToId: '000000000000000000000000',
          note: 'Please review the exam records before the committee meeting.',
        }),
        responses: {
          200: ok(ref('TicketDetail'), 'Assignment recorded.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          409: errorResponse('Invalid assignee or ticket state (`ASSIGNEE_INVALID`).'),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}/priority': {
      patch: {
        tags: ['Tickets'],
        summary: 'Change a grievance’s priority',
        operationId: 'setTicketPriority',
        description: '`COMMITTEE_FACULTY` of the ticket’s committee.',
        parameters: [pathId('ticketId', 'Ticket identifier.')],
        requestBody: requestBody(ref('PriorityRequest'), 'New priority.', { priority: 'HIGH' }),
        responses: {
          200: ok(ref('TicketDetail'), 'Priority updated.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}/transitions': {
      post: {
        tags: ['Tickets'],
        summary: 'Move a grievance through the workflow',
        operationId: 'transitionTicket',
        description:
          'Driven by the server-side FSM and role/ownership rules. `reason` is required for ' +
          '`WAITING_FOR_INFORMATION` and `REOPENED`; `resolutionSummary` is required for ' +
          '`RESOLVED`. `ASSIGNED` is reached through the assignment endpoint, never here. The ' +
          'response’s `actions.allowedTransitions` lists the caller’s legal next moves.',
        parameters: [pathId('ticketId', 'Ticket identifier.')],
        requestBody: requestBody(ref('TransitionRequest'), 'Target status and required context.', {
          toStatus: 'IN_PROGRESS',
        }),
        responses: {
          200: ok(ref('TicketDetail'), 'Transition applied.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          409: errorResponse(
            'Invalid transition, reopen policy or closed ticket (`TICKET_INVALID_TRANSITION`, ' +
              '`TICKET_REOPEN_POLICY_VIOLATION`, `TICKET_CLOSED`).'
          ),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}/feedback': {
      post: {
        tags: ['Tickets'],
        summary: 'Submit post-resolution feedback',
        operationId: 'submitTicketFeedback',
        description:
          'The owning complainant may rate a `RESOLVED` or `CLOSED` ticket once. A second attempt ' +
          'returns `409 FEEDBACK_ALREADY_SUBMITTED`.',
        parameters: [pathId('ticketId', 'Ticket identifier.')],
        requestBody: requestBody(ref('FeedbackRequest'), 'Rating and optional comment.', {
          rating: 5,
          comment: 'The correction was fast and clearly communicated.',
        }),
        responses: {
          201: ok(ref('TicketDetail'), 'Feedback stored.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          409: errorResponse(
            'Feedback already submitted or ticket is not in a feedback-eligible state.'
          ),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}/messages': {
      get: {
        tags: ['Conversations'],
        summary: 'List the ticket conversation',
        operationId: 'listTicketMessages',
        description:
          'Complainants receive public messages only; internal committee notes are filtered at the ' +
          'database layer. Committee callers see both.',
        parameters: [pathId('ticketId', 'Ticket identifier.'), pageParam, limitParam],
        responses: {
          200: paginated(ref('Message'), 'Messages in ascending creation order.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
      post: {
        tags: ['Conversations'],
        summary: 'Post a public reply or internal note',
        operationId: 'postTicketMessage',
        description:
          'Complainants may post public replies only. Committee members may post internal notes; ' +
          'a complainant reply on `WAITING_FOR_INFORMATION` auto-resumes the ticket to `IN_PROGRESS`.',
        parameters: [pathId('ticketId', 'Ticket identifier.')],
        requestBody: requestBody(ref('PostMessageRequest'), 'Message body and visibility.', {
          body: 'We checked your answer script and the marks will be corrected.',
          isInternal: false,
        }),
        responses: {
          201: ok(ref('PostMessageResult'), 'Message stored.'),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: errorResponse(
            'Role/scope denial or complainant internal note (`INTERNAL_NOTE_FORBIDDEN`).'
          ),
          404: commonResponses.NotFound,
          409: errorResponse('Ticket is closed (`TICKET_CLOSED`).'),
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/tickets/{ticketId}/attachments': {
      post: {
        tags: ['Conversations'],
        summary: 'Upload 1–3 attachments',
        operationId: 'uploadTicketAttachments',
        description:
          'Multipart upload. Allowed types: PDF, JPEG and PNG; maximum 5 MB per file and 3 files ' +
          'per request. `isInternal=true` is committee-only. A CLOSED ticket rejects new uploads.',
        parameters: [pathId('ticketId', 'Ticket identifier.')],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['files'],
                properties: {
                  files: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 3,
                    items: { type: 'string', format: 'binary' },
                    description: 'PDF, JPEG or PNG; max 5 MB each.',
                  },
                  isInternal: {
                    type: 'string',
                    enum: ['true', 'false'],
                    default: 'false',
                    description: 'Committee-only internal evidence flag.',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: ok(
            { type: 'array', items: ref('Attachment') },
            'Attachment metadata for the uploaded files.'
          ),
          400: commonResponses.BadRequest,
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          409: errorResponse('Ticket is closed (`TICKET_CLOSED`).'),
          413: commonResponses.TooLarge,
          429: commonResponses.RateLimited,
        },
      },
    },

    '/api/v1/attachments/{attachmentId}': {
      get: {
        tags: ['Conversations'],
        summary: 'Download an attachment',
        operationId: 'downloadAttachment',
        description:
          'Authenticated binary stream with `Content-Disposition: attachment` and `nosniff`. ' +
          'Access follows the same ticket scope rules as the conversation.',
        parameters: [pathId('attachmentId', 'Attachment identifier.')],
        responses: {
          200: {
            description: 'Attachment file stream.',
            headers: {
              'Content-Disposition': {
                schema: { type: 'string' },
                description: 'Attachment filename (ASCII fallback plus UTF-8 form).',
              },
              'X-Content-Type-Options': {
                schema: { type: 'string', enum: ['nosniff'] },
              },
            },
            content: {
              'application/pdf': { schema: { type: 'string', format: 'binary' } },
              'image/jpeg': { schema: { type: 'string', format: 'binary' } },
              'image/png': { schema: { type: 'string', format: 'binary' } },
            },
          },
          401: commonResponses.Unauthorized,
          403: commonResponses.Forbidden,
          404: commonResponses.NotFound,
          429: commonResponses.RateLimited,
        },
      },
    },
  },

  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Access token from `POST /api/v1/auth/login` or `/auth/change-password`. ' +
          'Click **Authorize** in Swagger UI and paste the token without the `Bearer ` prefix.',
      },
    },
    responses: commonResponses,
    schemas: {
      PaginationMeta: {
        type: 'object',
        required: ['page', 'limit', 'total', 'totalPages'],
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 42 },
          totalPages: { type: 'integer', example: 3 },
        },
      },

      ErrorEnvelope: {
        type: 'object',
        required: ['success', 'error'],
        properties: {
          success: { type: 'boolean', enum: [false] },
          error: {
            type: 'object',
            required: ['code', 'message', 'requestId'],
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string' },
              details: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    field: { type: 'string' },
                    message: { type: 'string' },
                  },
                },
              },
              requestId: { type: 'string', example: 'req_0123456789abcdef' },
            },
          },
        },
      },

      Role: {
        type: 'string',
        enum: ROLE_VALUES,
        example: 'STUDENT',
      },

      AuthUser: {
        type: 'object',
        required: [
          'id',
          'name',
          'email',
          'role',
          'designation',
          'committeeIds',
          'mustChangePassword',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          name: { type: 'string', example: 'Aarav Sharma' },
          email: { type: 'string', format: 'email' },
          role: ref('Role'),
          designation: { type: 'string', example: 'B.Tech CSE, Semester 5' },
          department: { type: 'string', nullable: true },
          institutionalId: { type: 'string', nullable: true },
          phone: { type: 'string', nullable: true },
          committeeIds: {
            type: 'array',
            items: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
          mustChangePassword: { type: 'boolean' },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },

      AdminUser: {
        allOf: [
          ref('AuthUser'),
          {
            type: 'object',
            required: ['isActive', 'createdAt'],
            properties: {
              isActive: { type: 'boolean' },
              createdAt: { type: 'string', format: 'date-time' },
            },
          },
        ],
      },

      AuthSession: {
        type: 'object',
        required: ['accessToken', 'expiresIn', 'user'],
        properties: {
          accessToken: { type: 'string', description: 'JWT access token.' },
          expiresIn: { type: 'integer', description: 'Token lifetime in seconds.' },
          user: ref('AuthUser'),
        },
      },

      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 1, maxLength: 64 },
        },
      },

      ChangePasswordRequest: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string', minLength: 1, maxLength: 64 },
          newPassword: {
            type: 'string',
            minLength: 8,
            maxLength: 64,
            description:
              'At least one uppercase, one lowercase, one number and one special character. ' +
              'Must differ from the current password.',
          },
        },
      },

      UpdateProfileRequest: {
        type: 'object',
        properties: {
          phone: { type: 'string', maxLength: 20, nullable: true },
          department: { type: 'string', maxLength: 100, nullable: true },
        },
        additionalProperties: false,
      },

      CreateAdminUserRequest: {
        type: 'object',
        required: ['name', 'email', 'temporaryPassword', 'role', 'designation'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 100 },
          email: { type: 'string', format: 'email', maxLength: 150 },
          temporaryPassword: { type: 'string', minLength: 1, maxLength: 64 },
          role: ref('Role'),
          designation: { type: 'string', minLength: 2, maxLength: 80 },
          department: { type: 'string', maxLength: 100, nullable: true },
          institutionalId: { type: 'string', maxLength: 50, nullable: true },
          phone: { type: 'string', maxLength: 20, nullable: true },
          committeeIds: {
            type: 'array',
            default: [],
            items: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
            description: 'Non-empty for committee roles; empty for other roles.',
          },
        },
        additionalProperties: false,
      },

      UpdateAdminUserRequest: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 100 },
          role: ref('Role'),
          designation: { type: 'string', minLength: 2, maxLength: 80 },
          department: { type: 'string', maxLength: 100, nullable: true },
          institutionalId: { type: 'string', maxLength: 50, nullable: true },
          phone: { type: 'string', maxLength: 20, nullable: true },
          committeeIds: {
            type: 'array',
            items: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          },
          isActive: { type: 'boolean' },
        },
        additionalProperties: false,
      },

      ResetPasswordRequest: {
        type: 'object',
        required: ['temporaryPassword'],
        properties: {
          temporaryPassword: { type: 'string', minLength: 1, maxLength: 64 },
        },
        additionalProperties: false,
      },

      Committee: {
        type: 'object',
        required: ['id', 'code', 'name', 'description', 'isActive'],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          code: { type: 'string', example: 'COMM_ACAD' },
          name: { type: 'string', example: 'Academic & Examination Committee' },
          description: { type: 'string', nullable: true },
          isActive: { type: 'boolean' },
        },
      },

      CommitteeRef: {
        type: 'object',
        required: ['id', 'code', 'name'],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          code: { type: 'string', example: 'COMM_ACAD' },
          name: { type: 'string', example: 'Academic & Examination Committee' },
        },
      },

      CommitteeMember: {
        type: 'object',
        required: ['id', 'name', 'designation', 'role'],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          name: { type: 'string' },
          designation: { type: 'string' },
          role: ref('Role'),
        },
      },

      Category: {
        type: 'object',
        required: ['id', 'name', 'description', 'committeeId', 'defaultPriority', 'isActive'],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          name: { type: 'string', example: 'Academic/Exam' },
          description: { type: 'string', nullable: true },
          committeeId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          defaultPriority: { type: 'string', enum: TICKET_PRIORITY_VALUES },
          isActive: { type: 'boolean' },
          committee: ref('CommitteeRef'),
        },
      },

      CreateCategoryRequest: {
        type: 'object',
        required: ['name', 'committeeId'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 100 },
          description: { type: 'string', maxLength: 500, nullable: true },
          committeeId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          defaultPriority: { type: 'string', enum: TICKET_PRIORITY_VALUES },
        },
        additionalProperties: false,
      },

      UpdateCategoryRequest: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 100 },
          description: { type: 'string', maxLength: 500, nullable: true },
          defaultPriority: { type: 'string', enum: TICKET_PRIORITY_VALUES },
          isActive: { type: 'boolean' },
        },
        additionalProperties: false,
      },

      Actor: {
        type: 'object',
        required: ['name', 'role'],
        description:
          '`id` is omitted for COMMITTEE_STUDENT callers (identity masking). A SYSTEM actor is ' +
          '`{ name: "System", role: "SYSTEM" }`.',
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          name: { type: 'string' },
          designation: { type: 'string' },
          role: { type: 'string', enum: [...ROLE_VALUES, 'SYSTEM'] },
        },
      },

      Complainant: {
        type: 'object',
        description:
          'Omitted from a complainant’s own ticket view; masked to name/designation for ' +
          'COMMITTEE_STUDENT; full profile (including contact fields) for COMMITTEE_FACULTY.',
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          name: { type: 'string' },
          designation: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string', nullable: true },
          department: { type: 'string', nullable: true },
          institutionalId: { type: 'string', nullable: true },
        },
      },

      TicketStatus: {
        type: 'string',
        enum: TICKET_STATUS_VALUES,
      },

      TicketPriority: {
        type: 'string',
        enum: TICKET_PRIORITY_VALUES,
      },

      CategoryRef: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          name: { type: 'string' },
        },
      },

      TicketListItem: {
        type: 'object',
        required: [
          'id',
          'ticketNumber',
          'subject',
          'category',
          'committee',
          'status',
          'priority',
          'createdAt',
          'updatedAt',
          'lastActivityAt',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          ticketNumber: { type: 'string', example: 'GRV-2026-00001' },
          subject: { type: 'string' },
          category: ref('CategoryRef'),
          committee: ref('CommitteeRef'),
          status: ref('TicketStatus'),
          priority: ref('TicketPriority'),
          assignee: {
            allOf: [ref('Actor')],
            nullable: true,
            description: '`null` while unassigned.',
          },
          complainant: ref('Complainant'),
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          lastActivityAt: { type: 'string', format: 'date-time' },
        },
      },

      AdminTicketListItem: {
        type: 'object',
        description:
          'Administrator list variant: metadata only. Subject, description, complainant and ' +
          'assignee are deliberately absent (D-12).',
        required: [
          'id',
          'ticketNumber',
          'category',
          'committee',
          'status',
          'priority',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          ticketNumber: { type: 'string', example: 'GRV-2026-00001' },
          category: ref('CategoryRef'),
          committee: ref('CommitteeRef'),
          status: ref('TicketStatus'),
          priority: ref('TicketPriority'),
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },

      Resolution: {
        type: 'object',
        required: ['summary', 'resolvedBy', 'resolvedAt'],
        properties: {
          summary: { type: 'string', nullable: true },
          resolvedBy: {
            allOf: [ref('Actor')],
            nullable: true,
          },
          resolvedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },

      Feedback: {
        type: 'object',
        required: ['rating', 'comment', 'submittedAt'],
        properties: {
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          comment: { type: 'string', nullable: true },
          submittedAt: { type: 'string', format: 'date-time' },
        },
      },

      TransitionOption: {
        type: 'object',
        required: ['toStatus', 'requires'],
        properties: {
          toStatus: ref('TicketStatus'),
          requires: {
            type: 'array',
            items: { type: 'string', enum: TRANSITION_REQUIREMENTS },
          },
        },
      },

      TicketActions: {
        type: 'object',
        required: [
          'allowedTransitions',
          'canAssign',
          'canChangePriority',
          'canPostPublicReply',
          'canPostInternalNote',
          'canUploadAttachment',
          'canSubmitFeedback',
        ],
        properties: {
          allowedTransitions: {
            type: 'array',
            items: ref('TransitionOption'),
          },
          canAssign: { type: 'boolean' },
          canChangePriority: { type: 'boolean' },
          canPostPublicReply: { type: 'boolean' },
          canPostInternalNote: { type: 'boolean' },
          canUploadAttachment: { type: 'boolean' },
          canSubmitFeedback: { type: 'boolean' },
        },
      },

      Attachment: {
        type: 'object',
        required: ['id', 'originalName', 'mimeType', 'sizeBytes', 'uploadedBy', 'createdAt'],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          originalName: { type: 'string', example: 'marksheet.pdf' },
          mimeType: { type: 'string', enum: ['application/pdf', 'image/jpeg', 'image/png'] },
          sizeBytes: { type: 'integer' },
          uploadedBy: { allOf: [ref('Actor')], nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          isInternal: {
            type: 'boolean',
            description: 'Only present for committee callers.',
          },
        },
      },

      TicketDetail: {
        allOf: [
          ref('TicketListItem'),
          {
            type: 'object',
            required: [
              'description',
              'resolution',
              'closedAt',
              'reopenCount',
              'feedback',
              'attachments',
              'actions',
            ],
            properties: {
              description: { type: 'string' },
              resolution: { allOf: [ref('Resolution')], nullable: true },
              closedAt: { type: 'string', format: 'date-time', nullable: true },
              reopenCount: { type: 'integer', minimum: 0 },
              feedback: { allOf: [ref('Feedback')], nullable: true },
              attachments: { type: 'array', items: ref('Attachment') },
              actions: ref('TicketActions'),
            },
          },
        ],
      },

      CreateTicketRequest: {
        type: 'object',
        required: ['subject', 'description', 'categoryId'],
        properties: {
          subject: { type: 'string', minLength: 10, maxLength: 150 },
          description: { type: 'string', minLength: 20, maxLength: 5000 },
          categoryId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          priority: { type: 'string', enum: TICKET_PRIORITY_VALUES },
        },
      },

      TicketSummary: {
        type: 'object',
        required: ['total', 'byStatus', 'unassigned'],
        properties: {
          total: { type: 'integer', minimum: 0 },
          byStatus: {
            type: 'object',
            required: TICKET_STATUS_VALUES,
            properties: Object.fromEntries(
              TICKET_STATUS_VALUES.map((status) => [status, { type: 'integer', minimum: 0 }])
            ),
          },
          unassigned: { type: 'integer', minimum: 0 },
        },
      },

      AssignmentRequest: {
        type: 'object',
        required: ['assignedToId'],
        properties: {
          assignedToId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          note: { type: 'string', maxLength: 500 },
        },
      },

      PriorityRequest: {
        type: 'object',
        required: ['priority'],
        properties: {
          priority: { type: 'string', enum: TICKET_PRIORITY_VALUES },
        },
      },

      TransitionRequest: {
        type: 'object',
        required: ['toStatus'],
        properties: {
          toStatus: ref('TicketStatus'),
          reason: {
            type: 'string',
            minLength: 15,
            maxLength: 1000,
            description: 'Required for WAITING_FOR_INFORMATION and REOPENED.',
          },
          resolutionSummary: {
            type: 'string',
            minLength: 20,
            maxLength: 3000,
            description: 'Required for RESOLVED.',
          },
        },
      },

      FeedbackRequest: {
        type: 'object',
        required: ['rating'],
        properties: {
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          comment: { type: 'string', maxLength: 1000 },
        },
      },

      PostMessageRequest: {
        type: 'object',
        required: ['body'],
        properties: {
          body: { type: 'string', minLength: 1, maxLength: 4000 },
          isInternal: {
            type: 'boolean',
            default: false,
            description: 'Committee-only; complainants receive 403 INTERNAL_NOTE_FORBIDDEN.',
          },
        },
      },

      PostMessageResult: {
        type: 'object',
        required: ['message', 'ticketStatus'],
        properties: {
          message: ref('Message'),
          ticketStatus: ref('TicketStatus'),
        },
      },

      Message: {
        type: 'object',
        required: ['id', 'ticketId', 'sender', 'isComplainant', 'body', 'isInternal', 'createdAt'],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          ticketId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          sender: ref('Actor'),
          isComplainant: { type: 'boolean' },
          body: { type: 'string' },
          isInternal: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      HistoryEntry: {
        oneOf: [ref('StatusHistoryEntry'), ref('AssignmentHistoryEntry')],
        discriminator: { propertyName: 'type' },
      },

      StatusHistoryEntry: {
        type: 'object',
        required: ['type', 'at', 'actor', 'fromStatus', 'toStatus', 'reason'],
        properties: {
          type: { type: 'string', enum: ['STATUS_CHANGE'] },
          at: { type: 'string', format: 'date-time' },
          actor: { allOf: [ref('Actor')], nullable: true },
          fromStatus: { type: 'string', enum: TICKET_STATUS_VALUES, nullable: true },
          toStatus: ref('TicketStatus'),
          reason: { type: 'string', nullable: true },
        },
      },

      AssignmentHistoryEntry: {
        type: 'object',
        required: ['type', 'at', 'actor', 'assignedTo', 'note'],
        properties: {
          type: { type: 'string', enum: ['ASSIGNMENT'] },
          at: { type: 'string', format: 'date-time' },
          actor: { allOf: [ref('Actor')], nullable: true },
          assignedTo: { allOf: [ref('Actor')], nullable: true },
          note: { type: 'string', nullable: true },
        },
      },

      AuditLog: {
        type: 'object',
        required: [
          'id',
          'actor',
          'actorRole',
          'action',
          'targetType',
          'targetId',
          'beforeState',
          'afterState',
          'metadata',
          'ipAddress',
          'createdAt',
        ],
        properties: {
          id: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
          actor: { allOf: [ref('Actor')], nullable: true },
          actorRole: { type: 'string', enum: [...ROLE_VALUES, 'SYSTEM'], nullable: true },
          action: { type: 'string', enum: AUDIT_ACTION_VALUES },
          targetType: { type: 'string', enum: AUDIT_TARGET_TYPES },
          targetId: { type: 'string', nullable: true },
          beforeState: { type: 'object', nullable: true, additionalProperties: true },
          afterState: { type: 'object', nullable: true, additionalProperties: true },
          metadata: { type: 'object', nullable: true, additionalProperties: true },
          ipAddress: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      AdminStats: {
        type: 'object',
        required: ['tickets', 'users'],
        properties: {
          tickets: {
            type: 'object',
            required: ['total', 'byStatus', 'byPriority', 'byCommittee'],
            properties: {
              total: { type: 'integer', minimum: 0 },
              byStatus: {
                type: 'object',
                required: TICKET_STATUS_VALUES,
                properties: Object.fromEntries(
                  TICKET_STATUS_VALUES.map((status) => [status, { type: 'integer', minimum: 0 }])
                ),
              },
              byPriority: {
                type: 'object',
                required: TICKET_PRIORITY_VALUES,
                properties: Object.fromEntries(
                  TICKET_PRIORITY_VALUES.map((priority) => [
                    priority,
                    { type: 'integer', minimum: 0 },
                  ])
                ),
              },
              byCommittee: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['committeeId', 'code', 'name', 'count'],
                  properties: {
                    committeeId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
                    code: { type: 'string' },
                    name: { type: 'string' },
                    count: { type: 'integer', minimum: 0 },
                  },
                },
              },
            },
          },
          users: {
            type: 'object',
            required: ['active', 'inactive', 'byRole'],
            properties: {
              active: { type: 'integer', minimum: 0 },
              inactive: { type: 'integer', minimum: 0 },
              byRole: {
                type: 'object',
                required: ROLE_VALUES,
                properties: Object.fromEntries(
                  ROLE_VALUES.map((role) => [role, { type: 'integer', minimum: 0 }])
                ),
              },
            },
          },
        },
      },
    },
  },
};

module.exports = spec;
