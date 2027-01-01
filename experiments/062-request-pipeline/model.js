// The steps are real Express middleware. test.mjs runs the same functions in an Express server, in every order.
export const LIMIT = 5;
export const middleware = (hits) => ({
  limit: (req, res, next) => (++hits > LIMIT ? res.status(429).json({ error: 'Too many requests' }) : next()),
  login: (req, res, next) => { if (!req.headers.authorization) return res.status(401).json({ error: 'Log in first' }); req.user = 'mira'; next(); },
  check: (req, res, next) => (req.body.name ? next() : res.status(400).json({ error: 'Name is missing' })),
});
export const create = (req, res) => res.status(201).json({ name: req.body.name });
export const START = ['limit', 'login', 'check', 'json'];
const BODY = '{"name":"docs-site"}', token = { authorization: 'Bearer 1f9c' };
export const REQUESTS = {
  valid: { headers: token, body: BODY, hits: 0 },
  anon: { headers: {}, body: BODY, hits: 0 },
  sixth: { headers: token, body: BODY, hits: LIMIT },
};
export const REASON = { 201: 'Created', 400: 'Bad Request', 401: 'Unauthorized', 429: 'Too Many Requests', 500: 'Internal Server Error' };

// Runs one request through the steps the way Express does: in order, until one answers or throws.
export function send(order, { headers, body, hits }) {
  const steps = { ...middleware(hits), json: (req, res, next) => { req.body = JSON.parse(body); next(); }, create }, req = { headers }, trace = [];
  let out = null; const res = { status(code) { out = { status: code }; return res; }, json(data) { out.data = data; } };
  for (const id of [...order, 'create']) {
    let on = false;
    try { steps[id](req, res, () => { on = true; }); } catch (e) { out = { status: 500, data: { error: e.message } }; }
    trace.push({ id, body: req.body?.name ?? null, user: req.user ?? null }); if (!on) break;
  }
  return { ...out, trace };
}
