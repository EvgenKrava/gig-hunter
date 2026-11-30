/**
 * A call from another Only Tools service that acts for one signed-in person.
 *
 * It arrives as a direct Lambda invoke, so IAM is the only gate: only roles that are given
 * `lambda:InvokeFunction` on this function can send one (today the Assistant worker). The caller
 * names the person (`sub`) and passes that person's groups from the shared pool. GigHunter keeps its
 * own rules on top: only the routes below, and only search settings (no tokens, models or Telegram).
 */
export interface ServiceCall {
  kind: 'onlytools.service-call'
  v: 1
  caller: string
  sub: string
  groups: string[]
  method: string
  path: string
  query?: Record<string, string>
  body?: unknown
}

export interface ServiceResult { status: number; body: unknown }

const REF = '(freelancer|freelancehunt|upwork)/[A-Za-z0-9_-]{1,64}'

export const SERVICE_ROUTES: { method: string; pattern: RegExp }[] = [
  { method: 'GET', pattern: /^\/matches$/ },
  { method: 'GET', pattern: new RegExp(`^/matches/${REF}$`) },
  { method: 'POST', pattern: new RegExp(`^/matches/${REF}/feedback$`) },
  { method: 'GET', pattern: /^\/runs$/ },
  { method: 'POST', pattern: /^\/runs$/ },
  { method: 'GET', pattern: /^\/settings$/ },
  { method: 'PATCH', pattern: /^\/settings$/ },
]

/** Settings another service may change: the search, not models, tokens or Telegram. */
const SETTINGS_KEYS = new Set(['active', 'notifyThreshold', 'maxJobAgeHours', 'pollIntervalMinutes', 'platforms'])

export const isServiceCall = (e: unknown): e is ServiceCall =>
  typeof e === 'object' && e !== null && (e as { kind?: unknown }).kind === 'onlytools.service-call'

export function allowed(call: ServiceCall): boolean {
  if (call.v !== 1 || typeof call.sub !== 'string' || !call.sub) return false
  const method = String(call.method).toUpperCase()
  if (!SERVICE_ROUTES.some((r) => r.method === method && r.pattern.test(call.path))) return false
  if (method === 'PATCH') {
    const body = call.body
    if (!body || typeof body !== 'object' || Array.isArray(body)) return false
    if (!Object.keys(body).every((k) => SETTINGS_KEYS.has(k))) return false
  }
  return true
}

/** Runs the call through the normal app with JWT-shaped claims, so every app rule still applies. */
export async function runServiceCall<E>(
  app: { fetch: (req: Request, env: E) => Response | Promise<Response> },
  call: ServiceCall,
): Promise<ServiceResult> {
  if (!allowed(call)) return { status: 403, body: { error: 'service_route_not_allowed' } }
  const groups = (Array.isArray(call.groups) ? call.groups.map(String) : []).filter((g) => !g.endsWith('-admin'))
  const qs = new URLSearchParams(call.query ?? {}).toString()
  const method = String(call.method).toUpperCase()
  const req = new Request(`https://service.internal${call.path}${qs ? `?${qs}` : ''}`, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(call.body === undefined || method === 'GET' ? {} : { body: JSON.stringify(call.body) }),
  })
  const event = { requestContext: { authorizer: { jwt: { claims: { sub: call.sub, 'cognito:groups': `[${groups.join(' ')}]` } } } } }
  // The same claim shape the API Gateway JWT authorizer passes in `event.requestContext`.
  const res = await app.fetch(req, { event } as E)
  const text = await res.text()
  return { status: res.status, body: parseBody(text) }
}

function parseBody(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
