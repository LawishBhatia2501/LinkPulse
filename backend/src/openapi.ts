const json = (schema: object) => ({ 'application/json': { schema } })
const str = { type: 'string' }
const body = (properties: object, required: string[] = []) => ({
  required: true,
  content: json({ type: 'object', required, properties }),
})
const fields = {
  url: { type: 'string', format: 'uri', example: 'https://example.org/sale' },
  description: str,
  tags: { type: 'array', items: str },
  password: { ...str, writeOnly: true },
  expires: { ...str, format: 'date-time' },
  limit: { type: 'integer' },
  enabled: { type: 'boolean' },
  campaign: str,
}
const query = (...names: string[]) => names.map((name) => ({ in: 'query', name, schema: str }))
function op(summary: string, requestBody?: object, status = 200, parameters: object[] = []) {
  return {
    summary,
    parameters,
    requestBody,
    responses: {
      [status]: {
        description: 'Success',
        content: json({ type: 'object', additionalProperties: true }),
      },
      400: { description: 'Validation error' },
      401: { description: 'Invalid key' },
      409: { description: 'Alias taken' },
      429: { description: 'Rate limited' },
    },
  }
}
const code = [{ in: 'path', name: 'code', required: true, schema: str }]
export const spec = {
  openapi: '3.0.3',
  info: {
    title: 'LinkPulse developer API',
    version: '1.0.0',
    description: 'Use a bearer key from Developer API. Short links open at /r/{code}. Dates are UTC.',
  },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { key: { type: 'http', scheme: 'bearer' } } },
  security: [{ key: [] }],
  paths: {
    '/links': {
      get: op(
        'List owned links',
        undefined,
        200,
        query('q', 'tag', 'campaign', 'status', 'sort', 'page', 'size', 'from', 'to'),
      ),
      post: op('Create link', body({ ...fields, code: str }, ['url']), 201),
      delete: op('Delete owned links', body({ codes: { type: 'array', items: str } }, ['codes'])),
    },
    '/links/{code}': { parameters: code, get: op('Find link'), patch: op('Edit link', body(fields)) },
    '/links/{code}/check': { parameters: code, post: op('Check destination') },
    '/analytics': {
      get: op(
        'Click summary, series and distributions',
        undefined,
        200,
        query('code', 'from', 'to', 'unit'),
      ),
    },
  },
}
