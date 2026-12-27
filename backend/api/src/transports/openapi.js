import { greetingSchema } from '../features/discovery/controller.js'
import {
  chatMessageSchema,
  meetingDecisionSchema,
  meetingSchema,
  startChatSchema,
} from '../features/chat/controller.js'
import { listingSchema, roomSchema } from '../features/listings/index.js'
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, PHOTO_VARIANTS } from '../utils/constants.js'
import { z } from 'zod'
import { profileSchema, reportSchema } from '../utils/validation.js'

const object = { type: 'object', additionalProperties: true }
const json = (schema) => ({ 'application/json': { schema } })
const schema = (model) => z.toJSONSchema(model, { io: 'input' })
const credentials = {
  type: 'object',
  required: ['email', 'password'],
  properties: {
    email: { type: 'string', format: 'email' },
    password: { type: 'string', minLength: 10, maxLength: 128 },
  },
}
const binary = { type: 'string', format: 'binary' }
const upload = {
  type: 'object',
  required: ['roomId', 'position', ...PHOTO_VARIANTS],
  properties: {
    roomId: { type: 'string' },
    position: { type: 'integer' },
    caption: { type: 'string' },
    ...Object.fromEntries(PHOTO_VARIANTS.map((variant) => [variant, binary])),
  },
}
const listing = {
  type: 'object',
  required: ['id', 'kind', 'title', 'district', 'price'],
  properties: {
    id: { type: 'string' },
    kind: { type: 'string', enum: ['rooms', 'roommates'] },
    title: { type: 'string' },
    district: { type: 'string' },
    price: { type: 'integer' },
    depositAmount: { type: ['integer', 'null'], minimum: 0, maximum: 100000000 },
    utilities: { type: ['string', 'null'], enum: ['included', 'excluded', 'partial', 'negotiable', null] },
    description: { type: 'string' },
    ...Object.fromEntries(
      ['bills', 'deposit', 'propertyType', 'furnishing', 'preferredGender', 'stayLength'].map((name) => [
        name,
        { type: 'string', maxLength: 100 },
      ]),
    ),
    image: { type: 'string' },
    available: { type: 'string' },
    location: { type: ['array', 'null'], minItems: 2, maxItems: 2, items: { type: 'number' } },
  },
}
const listingRef = { $ref: '#/components/schemas/Listing' }
const listingList = { type: 'array', items: listingRef }
const envelope = (data) => ({ type: 'object', required: ['data'], properties: { data } })
const responseSchemas = {
  'GET /api/v1/listings': {
    ...envelope(listingList),
    required: ['data', 'pagination'],
    properties: {
      data: listingList,
      pagination: {
        type: 'object',
        required: ['nextCursor'],
        properties: { nextCursor: { type: ['string', 'null'] } },
      },
    },
  },
  'GET /api/v1/listings/{id}': envelope(listingRef),
  'GET /api/v1/me/listings': envelope(listingList),
  'GET /api/v1/saved': envelope(listingList),
  'POST /api/graphql': {
    type: 'object',
    properties: { data: { type: ['object', 'null'] }, errors: { type: 'array', items: object } },
  },
}
const operations = [
  [
    'POST',
    '/api/auth/email-otp/request-email-change',
    'Send a code to a phone user’s first email',
    true,
    schema(z.object({ newEmail: z.email() })),
  ],
  [
    'POST',
    '/api/auth/email-otp/change-email',
    'Verify and attach the first email',
    true,
    schema(z.object({ newEmail: z.email(), otp: z.string().regex(/^[0-9]{6}$/) })),
  ],
  ['GET', '/api/v1/chats', 'List conversations', true],
  ['GET', '/api/v1/chats/blocks', 'List people blocked by this account', true],
  ['GET', '/api/v1/chats/leases', 'List my rental agreements', true],
  ['POST', '/api/v1/chats/{id}/leases/{deal}/ending', 'Request or respond to early termination', true],
  ['GET', '/api/v1/chats/meetings', 'List upcoming accepted chat meetings', true],
  ['POST', '/api/v1/chats/discovery', 'Greet the listing owner once', true, schema(greetingSchema), 201],
  ['POST', '/api/v1/chats', 'Open a conversation', true, schema(startChatSchema), 201],
  ['PUT', '/api/v1/chats/{id}/block', 'Block the other participant across conversations', true],
  ['DELETE', '/api/v1/chats/{id}/block', 'Remove your block on the other participant', true],
  ['PUT', '/api/v1/chats/{id}/identity', 'Set owner identity sharing for this chat', true],
  ['GET', '/api/v1/chats/{id}/avatar', 'Get an authorized profile picture', true],
  ['POST', '/api/v1/chats/{id}/attachments', 'Send a private attachment', true, null, 201],
  ['GET', '/api/v1/chats/{id}/attachments/{messageId}', 'Read a private attachment', true],
  ['PUT', '/api/v1/me/details', 'Save profile highlights and interests', true],
  ['GET', '/api/v1/me/avatar', 'Read a profile photo', true],
  ['PUT', '/api/v1/me/avatar', 'Replace a profile photo', true, null, 204],
  ['DELETE', '/api/v1/me/avatar', 'Remove a profile photo', true, null, 204],
  ['GET', '/api/v1/chats/{id}/messages', 'Read a conversation', true],
  ['POST', '/api/v1/chats/{id}/messages', 'Send a message', true, schema(chatMessageSchema), 201],
  ['POST', '/api/v1/chats/{id}/meetings', 'Propose a viewing time', true, schema(meetingSchema), 201],
  [
    'POST',
    '/api/v1/chats/{id}/meetings/{meetingId}/decision',
    'Respond to a viewing proposal',
    true,
    schema(meetingDecisionSchema),
  ],
  [
    'POST',
    '/api/auth/phone-number/send-otp',
    'Start a Verify.mn session for a user-sent SMS',
    false,
    {
      type: 'object',
      required: ['phoneNumber'],
      properties: { phoneNumber: { type: 'string', pattern: '^[1-9][0-9]{7}$' } },
    },
  ],
  [
    'POST',
    '/api/auth/phone-number/verify',
    'Confirm the Verify.mn session and redeem its single-use proof',
    false,
    {
      type: 'object',
      required: ['phoneNumber', 'code'],
      properties: {
        phoneNumber: { type: 'string' },
        code: { type: 'string', description: 'Verify.mn session proof returned by send-otp' },
      },
    },
  ],
  ['GET', '/api/v1/health', 'Read API readiness'],
  ['GET', '/api/v1/listings', 'Search published listings'],
  ['GET', '/api/v1/listings/{id}', 'Get a published listing'],
  ['GET', '/api/v1/me/listings', 'Get owned listings', true],
  ['POST', '/api/v1/listings', 'Create a draft', true, schema(listingSchema), 201],
  ['PUT', '/api/v1/listings/{id}', 'Update a listing and return it to draft', true, schema(listingSchema)],
  ['POST', '/api/v1/listings/{id}/rooms', 'Add or replace a room by position', true, schema(roomSchema), 201],
  ['POST', '/api/v1/listings/{id}/publish', 'Publish a complete draft', true],
  ['DELETE', '/api/v1/listings/{id}', 'Archive an owned listing', true, null, 204],
  ['POST', '/api/v1/listings/{id}/photos', 'Upload detail, card, and map variants', true, upload, 201],
  ['GET', '/api/v1/media/{id}', 'Download a published or owned photo'],
  ['DELETE', '/api/v1/media/{id}', 'Delete a draft photo and its variants', true, null, 204],
  ['GET', '/api/v1/me', 'Get the current profile', true],
  ['PATCH', '/api/v1/me', 'Update the current profile', true, schema(profileSchema)],
  ['GET', '/api/v1/saved', 'Get saved listings', true],
  ['PUT', '/api/v1/saved/{id}', 'Save a listing', true, null, 204],
  ['DELETE', '/api/v1/saved/{id}', 'Remove a saved listing', true, null, 204],
  ['POST', '/api/v1/reports', 'Report a listing', true, schema(reportSchema), 201],
  ['PUT', '/api/v1/me/advertiser', 'Activate an advertiser profile for the current account', true],
  ['GET', '/api/v1/me/sessions', 'List active devices without session credentials', true],
  ['DELETE', '/api/v1/me/sessions/{id}', 'Revoke another session on the current account', true, null, 204],
  ['POST', '/api/v1/me/access-token', 'Issue a short-lived token from an active cookie session', true],
  ['GET', '/api/v1/me/viewer-matches', 'Rank viewers of owned rooms against saved searches', true],
  ['GET', '/api/v1/me/analytics', 'Read owned property activity summaries', true],
  ['GET', '/api/v1/me/notifications', 'Read recent account notifications', true],
  ['PUT', '/api/v1/me/notifications/{id}/read', 'Mark an owned notification as read', true, null, 204],
  ['GET', '/api/v1/me/notification-preferences', 'Read notification delivery settings', true],
  ['PUT', '/api/v1/me/notification-preferences/{kind}', 'Update a notification category', true, object, 204],
  ['POST', '/api/v1/listings/{id}/views', 'Record a signed-in property view', true, null, 204],
  ['GET', '/api/v1/media/public/{id}', 'Read a published listing card photo'],
  ['GET', '/api/v1/me/verification', 'Read account verification and provider availability', true],
  ['POST', '/api/v1/me/verification/{category}/{action}', 'Start or refresh hosted verification', true],
  ['GET', '/api/v1/admin/reports', 'Get open reports (admin)', true],
  ['POST', '/api/v1/admin/listings/{id}/archive', 'Archive a reported listing (admin)', true],
  [
    'POST',
    '/api/auth/sign-up/email',
    'Register and start a session',
    false,
    {
      ...credentials,
      required: [...credentials.required, 'name'],
      properties: { ...credentials.properties, name: { type: 'string' } },
    },
  ],
  ['POST', '/api/auth/sign-in/email', 'Start a session', false, credentials],
  ['GET', '/api/auth/get-session', 'Read the current session'],
  ['POST', '/api/auth/sign-out', 'End the current session', true, object],
  ['GET', '/api/liveness/health', 'Read local selfie prototype readiness'],
  ['POST', '/api/liveness/sessions', 'Start a local selfie prototype check', true],
  [
    'POST',
    '/api/liveness/verify',
    'Submit three frames to the local selfie prototype',
    true,
    {
      type: 'object',
      required: ['session_id', 'frames'],
      properties: {
        session_id: { type: 'string' },
        frames: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string', format: 'byte' } },
      },
    },
  ],
  [
    'POST',
    '/api/graphql',
    'Query published listings using GraphQL',
    false,
    {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', example: '{ listings(limit: 5) { data { id title price } } }' },
        variables: object,
        operationName: { type: 'string' },
      },
    },
  ],
]
const paths = {}
for (const [method, path, summary, authenticated, body, status = 200] of operations) {
  const parameters = [
    {
      name: 'Accept-Language',
      in: 'header',
      schema: { type: 'string', default: 'mn' },
      description: 'Select Mongolian (mn) or English (en).',
    },
  ]
  for (const [, name] of path.matchAll(/\{(\w+)\}/g))
    parameters.push({ name, in: 'path', required: true, schema: { type: 'string' } })
  if (method === 'GET' && path === '/api/v1/listings') {
    for (const name of ['kind', 'district', 'maxPrice', 'q', 'conditions', 'bbox', 'cursor', 'limit']) {
      parameters.push({
        name,
        in: 'query',
        schema:
          name === 'limit'
            ? { type: 'integer', minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE }
            : { type: 'string' },
      })
    }
  }
  const success = { description: 'Success' }
  if (status !== 204)
    success.content =
      method === 'GET' && path.startsWith('/api/v1/media/')
        ? { 'image/*': { schema: binary } }
        : json(responseSchemas[`${method} ${path}`] || object)
  const operation = {
    summary,
    parameters,
    ...(authenticated ? { security: [{ session: {} }, { secureSession: {} }] } : {}),
    responses: {
      [status]: success,
      default: { description: 'Request failed', content: json({ $ref: '#/components/schemas/Error' }) },
    },
  }
  if (body)
    operation.requestBody = {
      required: true,
      content: body === upload ? { 'multipart/form-data': { schema: body } } : json(body),
    }
  ;(paths[path] ??= {})[method.toLowerCase()] = operation
}
export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Hamtry API',
    version: '1.0.0',
    description:
      'Browser POST, PUT, PATCH, and DELETE requests require an allowed Origin. ' +
      'Error messages default to Mongolian. GraphQL execution errors can also appear in the GraphQL errors array.',
  },
  paths,
  components: {
    securitySchemes: {
      session: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token' },
      secureSession: { type: 'apiKey', in: 'cookie', name: '__Secure-better-auth.session_token' },
    },
    schemas: {
      Listing: listing,
      Error: {
        type: 'object',
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              requestId: { type: 'string' },
              fields: object,
            },
          },
        },
      },
    },
  },
}
