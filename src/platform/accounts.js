'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { hashPassword, verifyPassword, signToken, verifyToken, encryptJson, decryptJson } = require('./crypto');

const emailOk = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''));
const uuidOk = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ''));
const httpError = (message, statusCode) => Object.assign(new Error(message), { statusCode });

function loadAccountConfig(env = process.env) {
  const databaseUrl = env.DATABASE_URL || '';
  const tokenSecret = env.AUTH_TOKEN_SECRET || '';
  const keyText = env.FIELD_ENCRYPTION_KEY || '';
  const encryptionKey = keyText ? Buffer.from(keyText, 'base64') : null;
  const problems = [];
  if (!databaseUrl) problems.push('DATABASE_URL');
  if (tokenSecret.length < 32) problems.push('AUTH_TOKEN_SECRET (32+ characters)');
  if (!encryptionKey || encryptionKey.length !== 32) problems.push('FIELD_ENCRYPTION_KEY (base64, 32 bytes)');
  return {
    databaseUrl, tokenSecret, encryptionKey, problems,
    enabled: problems.length === 0,
    tokenTtlSeconds: Number(env.AUTH_TOKEN_TTL_SECONDS || 60 * 60 * 24 * 7),
    ssl: env.DB_SSL === 'require'
  };
}

function createRateLimiter() {
  const hits = new Map();
  return (key, limit, windowSeconds) => {
    const now = Date.now(), entry = hits.get(key);
    if (!entry || entry.reset < now) { hits.set(key, { count: 1, reset: now + windowSeconds * 1000 }); return true; }
    entry.count += 1;
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return entry.count <= limit;
  };
}

async function createAccounts({ readJson, json, env = process.env, logger = console }) {
  const config = loadAccountConfig(env);
  const allow = createRateLimiter();
  let pool = null;
  if (config.enabled) {
    const { Pool } = require('pg');
    pool = new Pool({
      connectionString: config.databaseUrl, max: Number(env.DB_POOL_MAX || 5), connectionTimeoutMillis: 5000,
      ssl: config.ssl ? { rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } : false
    });
    pool.on('error', error => logger.error('PostgreSQL pool error', error.message));
    try {
      const dir = path.resolve(__dirname, '..', '..', 'migrations');
      const client = await pool.connect();
      try {
        // Same lock, table and file names as the Vedic service: whichever starts first migrates the shared database.
        await client.query('SELECT pg_advisory_lock(727001)');
        await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
        for (const file of fs.readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) {
          if ((await client.query('SELECT 1 FROM schema_migrations WHERE version=$1', [file])).rowCount) continue;
          await client.query('BEGIN');
          try { await client.query(fs.readFileSync(path.join(dir, file), 'utf8')); await client.query('INSERT INTO schema_migrations(version) VALUES($1)', [file]); await client.query('COMMIT'); }
          catch (error) { await client.query('ROLLBACK'); throw error; }
        }
      } finally { try { await client.query('SELECT pg_advisory_unlock(727001)'); } catch { /* connection closing */ } client.release(); }
    } catch (error) {
      logger.error('Shared database migration failed; accounts disabled:', error.message);
      config.enabled = false; config.problems.push('database migration'); pool = null;
    }
  } else if (config.databaseUrl || env.AUTH_TOKEN_SECRET || env.FIELD_ENCRYPTION_KEY) {
    logger.warn(`Western accounts disabled; missing or invalid: ${config.problems.join(', ')}`);
  }

  const ipKey = req => crypto.createHash('sha256').update(`${req.socket.remoteAddress || ''}:${config.tokenSecret}`).digest('hex');
  const auth = req => verifyToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''), config.tokenSecret);
  const publicUser = row => ({ id: row.id, email: row.email, role: row.role });
  const issue = user => signToken({ sub: user.id, role: user.role }, config.tokenSecret, config.tokenTtlSeconds);

  async function saveConsultation(userId, value) {
    const id = value.id;
    if (!uuidOk(id)) throw httpError('Consultation id must be a UUID', 422);
    const title = String(value.title || 'New consultation').slice(0, 240);
    const messages = (Array.isArray(value.messages) ? value.messages : []).slice(-500)
      .map(m => ({ role: m && m.role === 'user' ? 'user' : 'guide', content: String((m && m.text) || '').slice(0, 20000) })).filter(m => m.content);
    const memory = { history: Array.isArray(value.history) ? value.history.slice(-40) : [] };
    const hasProfile = Boolean(value.payload || value.chart);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existing = (await client.query('SELECT user_id,philosophy,profile_id FROM consultations WHERE id=$1 FOR UPDATE', [id])).rows[0];
      if (existing && (existing.user_id !== userId || existing.philosophy !== 'western')) throw httpError('Consultation belongs to another account or mode', 409);
      let profileId = existing ? existing.profile_id : null;
      if (hasProfile) {
        const encrypted = encryptJson(value.payload || {}, config.encryptionKey);
        if (profileId) await client.query('UPDATE birth_profiles SET label=$2,encrypted_data=$3,chart_data=$4,updated_at=now() WHERE id=$1', [profileId, title, encrypted, value.chart || null]);
        else profileId = (await client.query("INSERT INTO birth_profiles(user_id,label,encrypted_data,chart_data,philosophy) VALUES($1,$2,$3,$4,'western') RETURNING id", [userId, title, encrypted, value.chart || null])).rows[0].id;
      }
      await client.query(
        `INSERT INTO consultations(id,user_id,profile_id,title,memory,philosophy) VALUES($1,$2,$3,$4,$5,'western')
         ON CONFLICT(id) DO UPDATE SET profile_id=EXCLUDED.profile_id,title=EXCLUDED.title,memory=EXCLUDED.memory,updated_at=now()`, [id, userId, profileId, title, memory]);
      await client.query('DELETE FROM messages WHERE consultation_id=$1', [id]);
      for (const m of messages) await client.query('INSERT INTO messages(consultation_id,role,content) VALUES($1,$2,$3)', [id, m.role, m.content]);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    const stamp = (await pool.query('SELECT updated_at FROM consultations WHERE id=$1', [id])).rows[0];
    return { id, updatedAt: stamp ? stamp.updated_at : null };
  }

  async function listConsultations(userId) {
    const rows = (await pool.query(`SELECT c.id,c.title,c.philosophy,c.created_at,c.updated_at FROM consultations c WHERE c.user_id=$1
      AND (c.profile_id IS NOT NULL OR EXISTS(SELECT 1 FROM messages m WHERE m.consultation_id=c.id AND m.role='user')) ORDER BY c.updated_at DESC LIMIT 200`, [userId])).rows;
    return rows.map(row => ({ id: row.id, title: row.title, philosophy: row.philosophy, updatedAt: row.updated_at, createdAt: row.created_at }));
  }

  async function getConsultation(userId, id) {
    const row = (await pool.query(`SELECT c.id,c.title,c.philosophy,c.memory,c.created_at,c.updated_at,p.encrypted_data,p.chart_data
      FROM consultations c LEFT JOIN birth_profiles p ON p.id=c.profile_id WHERE c.id=$1 AND c.user_id=$2`, [id, userId])).rows[0];
    if (!row) throw httpError('Consultation not found', 404);
    if (row.philosophy !== 'western') throw httpError('This consultation belongs to Vedic mode', 409);
    let payload = null;
    try { if (row.encrypted_data) payload = decryptJson(row.encrypted_data, config.encryptionKey); } catch { /* unreadable profile is skipped */ }
    const messages = (await pool.query('SELECT role,content FROM messages WHERE consultation_id=$1 ORDER BY id', [id])).rows.map(m => ({ role: m.role === 'user' ? 'user' : 'guide', text: m.content }));
    return { id: row.id, title: row.title, philosophy: row.philosophy, updatedAt: row.updated_at, createdAt: row.created_at, payload, chart: row.chart_data || null, history: (row.memory && row.memory.history) || [], messages };
  }

  async function deleteConsultation(userId, id) {
    const row = (await pool.query('DELETE FROM consultations WHERE id=$1 AND user_id=$2 RETURNING profile_id,philosophy', [id, userId])).rows[0];
    if (row && row.profile_id && row.philosophy === 'western') await pool.query('DELETE FROM birth_profiles WHERE id=$1 AND user_id=$2', [row.profile_id, userId]);
  }

  async function health() {
    if (!config.enabled) return { enabled: false, database: config.databaseUrl ? 'misconfigured' : 'not configured', missing: config.problems };
    try { await pool.query('SELECT 1'); return { enabled: true, database: 'connected' }; }
    catch (error) { return { enabled: true, database: 'unreachable', error: error.code || error.message }; }
  }

  const handle = async function handle(req, res, url) {
    if (!url.pathname.startsWith('/api/auth/') && url.pathname !== '/api/me' && !url.pathname.startsWith('/api/consultations') && url.pathname !== '/api/account' && url.pathname !== '/api/accounts/status') return false;
    try {
      if (req.method === 'GET' && url.pathname === '/api/accounts/status') { json(res, 200, { ok: true, enabled: config.enabled }); return true; }
      if (!config.enabled) throw httpError('Accounts are not enabled on this server yet. Your chats stay saved on this browser.', 503);
      if (req.method === 'POST' && url.pathname === '/api/auth/register') {
        if (!allow(`register:${ipKey(req)}`, 5, 300)) throw httpError('Too many attempts. Try again later.', 429);
        const body = await readJson(req);
        if (!emailOk(body.email)) throw httpError('Valid email is required', 422);
        const hash = hashPassword(body.password);
        let row;
        try { row = (await pool.query('INSERT INTO users(email,password_hash) VALUES(lower($1),$2) RETURNING id,email,role', [body.email, hash])).rows[0]; }
        catch (error) { if (error.code === '23505') throw httpError('An account with this email already exists', 409); throw error; }
        json(res, 201, { ok: true, user: publicUser(row), token: issue(row) }); return true;
      }
      if (req.method === 'POST' && url.pathname === '/api/auth/login') {
        if (!allow(`login:${ipKey(req)}`, 10, 300)) throw httpError('Too many attempts. Try again later.', 429);
        const body = await readJson(req);
        const row = (await pool.query('SELECT * FROM users WHERE email=lower($1)', [String(body.email || '')])).rows[0];
        if (!row || row.status !== 'active' || !verifyPassword(String(body.password || ''), row.password_hash)) throw httpError('Invalid email or password', 401);
        json(res, 200, { ok: true, user: publicUser(row), token: issue(row) }); return true;
      }
      const user = auth(req);
      if (req.method === 'GET' && url.pathname === '/api/me') {
        const row = (await pool.query('SELECT id,email,role FROM users WHERE id=$1 AND status=$2', [user.sub, 'active'])).rows[0];
        if (!row) throw httpError('Account not found', 401);
        json(res, 200, { ok: true, user: publicUser(row) }); return true;
      }
      if (req.method === 'POST' && url.pathname === '/api/auth/logout') { json(res, 200, { ok: true }); return true; }
      if (req.method === 'GET' && url.pathname === '/api/consultations') { json(res, 200, { ok: true, consultations: await listConsultations(user.sub) }); return true; }
      if (req.method === 'PUT' && url.pathname === '/api/consultations') { json(res, 200, { ok: true, consultation: await saveConsultation(user.sub, await readJson(req)) }); return true; }
      const match = url.pathname.match(/^\/api\/consultations\/([0-9a-f-]+)$/i);
      if (match && req.method === 'GET') { json(res, 200, { ok: true, consultation: await getConsultation(user.sub, match[1]) }); return true; }
      if (match && req.method === 'DELETE') { await deleteConsultation(user.sub, match[1]); json(res, 200, { ok: true }); return true; }
      if (req.method === 'DELETE' && url.pathname === '/api/account') { await pool.query('DELETE FROM users WHERE id=$1', [user.sub]); json(res, 200, { ok: true }); return true; }
      return false;
    } catch (error) {
      const status = error.statusCode || 500;
      if (status === 500) logger.error('Western account API error', error);
      json(res, status, { ok: false, error: status === 500 ? 'Internal server error' : error.message });
      return true;
    }
  };
  handle.health = health;
  return handle;
}

module.exports = { createAccounts, loadAccountConfig };
