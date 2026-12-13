'use strict';

const { Pool } = require('pg');
const { buildSeed } = require('./seed');
const app = require('../server');

const LOCK_ID = '1245921153';
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 10000 })
  : null;
let schemaPromise = null;

function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = pool.query(`
      CREATE TABLE IF NOT EXISTS cargex_mvp_state (
        id SMALLINT PRIMARY KEY CHECK (id = 1),
        state JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

function captureResponse(req) {
  return new Promise((resolve, reject) => {
    let statusCode = 200;
    const headers = {};
    const chunks = [];
    const response = {
      writeHead(status, values = {}) {
        statusCode = status;
        Object.assign(headers, values);
        return this;
      },
      setHeader(name, value) { headers[name] = value; },
      write(chunk) { chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))); return true; },
      end(chunk) {
        if (chunk != null) this.write(chunk);
        resolve({ statusCode, headers, body: Buffer.concat(chunks) });
      },
    };
    Promise.resolve(app.handleRequest(req, response)).catch(reject);
  });
}

async function handleVercelRequest(req, res) {
  if (!pool) {
    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ error: 'Persistent storage is not configured. Set DATABASE_URL in Vercel.' }));
  }

  let client;
  try {
    await ensureSchema();
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [LOCK_ID]);

    const stored = await client.query('SELECT state FROM cargex_mvp_state WHERE id = 1 FOR UPDATE');
    const state = stored.rows.length ? stored.rows[0].state : buildSeed();
    if (!stored.rows.length) {
      await client.query('INSERT INTO cargex_mvp_state (id, state) VALUES (1, $1::jsonb)', [JSON.stringify(state)]);
    }

    app.replaceDatabase(state);
    app.tickSimulator();
    const result = await captureResponse(req);
    await client.query(
      'UPDATE cargex_mvp_state SET state = $1::jsonb, updated_at = NOW() WHERE id = 1',
      [JSON.stringify(app.getDatabase())],
    );
    await client.query('COMMIT');

    res.writeHead(result.statusCode, result.headers);
    res.end(result.body);
  } catch (error) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (rollbackError) { console.error('Vercel state rollback failed', rollbackError); }
    }
    console.error('Vercel request failed', error);
    if (!res.headersSent) {
      res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'CARGEX storage is temporarily unavailable' }));
    } else {
      res.end();
    }
  } finally {
    if (client) client.release();
  }
}

module.exports = { handleVercelRequest };
