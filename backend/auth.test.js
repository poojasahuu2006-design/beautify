const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const createApp = require('./index');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');

test('production authentication with isolated MongoDB', {timeout: 45000}, async t => {
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'beautify-test-'));
    const port = 30000 + Math.floor(Math.random() * 10000);
    const db = spawn('mongod', ['--dbpath', dir, '--bind_ip', '127.0.0.1', '--port', String(port)], { windowsHide: true });
    let server;
    t.after(async () => {
        server?.close();
        await mongoose.disconnect();
        if (db.pid && db.exitCode === null && db.signalCode === null) {
            const closed = once(db, 'close');
            db.kill();
            await closed;
        }
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    });
    await new Promise((resolve, reject) => {
        db.once('error', reject);
        db.once('exit', () => reject(Error('mongod stopped')));
        db.stdout.on('data', chunk => {
            if (chunk.toString().includes('Waiting for connections')) resolve();
        });
    });
    const app = await createApp({ NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(48),
        MONGO_URI: 'mongodb://127.0.0.1:' + port + '/beautify_test' });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    let cookie = '';
    async function request(route, status, data) {
        const response = await fetch(url + route, {
            method: data ? 'POST' : 'GET',
            headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https', cookie },
            body: JSON.stringify(data)
        });
        assert.equal(response.status, status, route);
        return response;
    }
    const account = { name: 'Test', email: 'test@example.com', password: 'sample-test-only' };
    await request('/health', 200);
    await request('/api/users', 404);
    await request('/api/session', 401);
    await request('/api/signup', 400, {...account, password:'short'});
    await request('/api/signup', 201, account);
    await request('/api/signup', 409, account);
    await request('/api/login', 401, {...account, password:'wrong'});
    const login = await request('/api/login', 200, account);
    const header = login.headers.get('set-cookie');
    for (const flag of ['HttpOnly','Secure','SameSite=Lax']) assert.ok(header.includes(flag));
    cookie = header.split(';')[0];
    await request('/api/session', 200);
    await request('/api/logout', 204, {});
    await request('/api/session', 401);
});
