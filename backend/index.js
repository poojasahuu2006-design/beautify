const path = require('node:path');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const { rateLimit } = require('express-rate-limit');
const User = require('./models/User');

async function createApp({ MONGO_URI, SESSION_SECRET, NODE_ENV }) {
    if (!MONGO_URI || !SESSION_SECRET || SESSION_SECRET.length < 32) {
        throw new Error('Set MONGO_URI and a SESSION_SECRET of at least 32 characters.');
    }
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    await User.init();
    const app = express();
    const production = NODE_ENV === 'production';
    if (production) app.set('trust proxy', 1);
    app.disable('x-powered-by');
    app.use((req, res, next) => {
        res.set('X-Content-Type-Options', 'nosniff');
        res.set('X-Frame-Options', 'DENY');
        next();
    });
    app.get(['/health', '/api/status'], (req, res) => {
        const ready = mongoose.connection.readyState === 1;
        res.status(ready ? 200 : 503).json({ success: ready, status: ready ? 'ok' : 'unavailable' });
    });
    app.use('/api', (req, res, next) => {
        res.set('Cache-Control', 'no-store');
        if (req.method === 'POST' && !req.is('application/json')) return res.sendStatus(415);
        next();
    }, express.json({ limit: '8kb' }), session({
        store: MongoStore.create({ client: mongoose.connection.getClient(), dbName: mongoose.connection.name }),
        name: 'beautify.sid',
        secret: SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: { httpOnly: true, secure: production, sameSite: 'lax', maxAge: 86400000 }
    }));

    app.use(['/api/login', '/api/signup'], rateLimit({
        windowMs: 900000, limit: 30,
        message: { success: false, message: 'Too many attempts. Try again in 15 minutes.' }
    }), (req, res, next) => {
        const { email, password } = req.body || {};
        if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
            || typeof password !== 'string' || !password) {
            return res.status(400).json({ message: 'Enter a valid email and password.' });
        }
        req.body.email = email.trim().toLowerCase();
        next();
    });

    app.post('/api/signup', async (req, res) => {
        const { name, email, password } = req.body;
        if (typeof name !== 'string' || !name.trim() || name.length > 100 || password.length < 8 || bcrypt.truncates(password)) {
            return res.status(400).json({ message: 'Enter a name up to 100 characters and a password of at least 8 characters (maximum 72 bytes).' });
        }
        try {
            await User.create({ name: name.trim(), email, password: await bcrypt.hash(password, 12) });
            res.status(201).json({ success: true, message: 'Account created.' });
        } catch (err) {
            if (err.code !== 11000) throw err;
            res.status(409).json({ message: 'Email already registered.' });
        }
    });

    app.post('/api/login', async (req, res, next) => {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user || !await bcrypt.compare(password, user.password)) {
            return res.status(401).json({ message: 'Incorrect email or password.' });
        }
        req.session.regenerate(err => {
            if (err) return next(err);
            req.session.userId = user.id;
            req.session.save(error => error ? next(error) : res.json({ success: true }));
        });
    });
    app.get('/api/session', async (req, res) => {
        const id = req.session.userId;
        if (!id || !await User.exists({ _id: id })) return res.status(401).json({ success: false });
        res.json({ success: true });
    });
    app.post('/api/logout', (req, res, next) => {
        req.session.destroy(err => {
            if (err) return next(err);
            res.clearCookie('beautify.sid').sendStatus(204);
        });
    });
    app.use('/api', (req, res) => res.sendStatus(404));
    const dist = path.resolve(__dirname, '../frontend/dist');
    app.use(express.static(dist));
    app.get(['/login', '/cart', '/wishlist'], (req, res) => res.sendFile(path.join(dist, 'index.html')));
    app.use((err, req, res, next) => {
        console.error('Request failed', err.name);
        res.status(err.status || 500).json({ success: false, message: 'Request failed. Please try again.' });
    });
    return app;
}

module.exports = createApp;
if (require.main === module) {
    require('dotenv').config({ path: path.join(__dirname, '.env') });
    createApp(process.env).then(app => app.listen(process.env.PORT || 5000, '0.0.0.0'))
        .catch(err => {
            console.error('Startup failed. Check MongoDB and session configuration.', err.name);
            process.exit(1);
        });
}
