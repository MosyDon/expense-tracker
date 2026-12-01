const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createServer } = require('node:http');
const { createApp } = require('../src/app');
const { createDatabase } = require('../src/db');

const databaseFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'expense-tracker-')), 'test.db');
const database = createDatabase(databaseFile);
const server = createServer(createApp(database));
let baseUrl;

test.before(async () => {
  await new Promise(resolve => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  database.close();
});

async function request(method, url, body) {
  const response = await fetch(`${baseUrl}${url}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const text = await response.text();
  return { response, body: text ? JSON.parse(text) : null };
}

test('CRUD, filters, validation, empty results, and current-month summary', async () => {
  let result = await request('POST', '/api/expenses', { title: 'Groceries', amount: 125.5, category: 'Food', date: '2026-12-01', note: 'Weekly shop' });
  assert.equal(result.response.status, 201);
  const groceriesId = result.body.id;
  assert.equal(result.body.amountPaise, 12550);

  result = await request('POST', '/api/expenses', { title: 'Bus pass', amount: '50.00', category: 'Transport', date: '2026-11-30' });
  assert.equal(result.response.status, 201);
  const busId = result.body.id;

  result = await request('GET', '/api/expenses?category=Food&from=2026-12-01&to=2026-12-31&title=GROC');
  assert.equal(result.response.status, 200);
  assert.equal(result.body.length, 1);
  assert.equal(result.body[0].id, groceriesId);

  result = await request('PUT', `/api/expenses/${groceriesId}`, { amount: 200, note: 'Updated' });
  assert.equal(result.response.status, 200);
  assert.equal(result.body.amountPaise, 20000);

  result = await request('GET', '/api/summary');
  assert.equal(result.response.status, 200);
  assert.equal(result.body.month, '2026-12');
  assert.equal(result.body.totalPaise, 20000);
  assert.deepEqual(result.body.categories, [{ category: 'Food', total: '200.00', totalPaise: 20000 }]);

  result = await request('GET', '/api/expenses?from=2026-12-31&to=2026-12-01');
  assert.equal(result.response.status, 400);
  result = await request('POST', '/api/expenses', { title: '', amount: -1, category: 'Invalid', date: '2026-02-30' });
  assert.equal(result.response.status, 400);
  result = await request('GET', '/api/expenses?category=Food&from=2026-01-01&to=2026-01-31');
  assert.deepEqual(result.body, []);

  result = await request('DELETE', `/api/expenses/${busId}`);
  assert.equal(result.response.status, 204);
  result = await request('DELETE', `/api/expenses/${busId}`);
  assert.equal(result.response.status, 404);
});
