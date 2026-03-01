require('dotenv').config();
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const JWT_SECRET = process.env.JWT_SECRET || 'secretkey';

// auth middleware
function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'missing token' });
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    res.status(401).json({ error: 'invalid token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  next();
}

// user registration/login
app.post('/api/register', async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'missing fields' });
  const hashed = await bcrypt.hash(password, 10);
  try {
    const [id] = await db('users').insert({ username, password: hashed, role: role || 'user' });
    res.json({ id, username });
  } catch (e) {
    res.status(400).json({ error: 'username taken' });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const user = await db('users').where({ username }).first();
  if (!user) return res.status(400).json({ error: 'invalid credentials' });
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(400).json({ error: 'invalid credentials' });
  const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET);
  res.json({ token });
});

// reports endpoints
app.post('/api/reports', authenticate, async (req, res) => {
  const { type, category, description, location, datetime, contact_info } = req.body;
  if (!type || !description || !location) {
    return res.status(400).json({ error: 'type, description and location required' });
  }
  const [id] = await db('reports').insert({ user_id: req.user.id, type, category, description, location, datetime, contact_info });
  res.json({ id });
});

app.get('/api/reports/verified', async (req, res) => {
  const { type, category, location, search } = req.query;
  let q = db('reports').where('status', 'approved');
  if (type) q.andWhere('type', type);
  if (category) q.andWhere('category', category);
  if (location) q.andWhere('location', 'like', `%${location}%`);
  if (search) q.andWhere('description', 'like', `%${search}%`);
  const list = await q;
  res.json(list);
});

// claim endpoints
app.post('/api/claims', authenticate, async (req, res) => {
  const { report_id, proof } = req.body;
  if (!report_id || !proof) return res.status(400).json({ error: 'missing fields' });
  const [id] = await db('claims').insert({ report_id, user_id: req.user.id, proof });
  res.json({ id });
});

app.get('/api/claims/status', authenticate, async (req, res) => {
  const claims = await db('claims').where({ user_id: req.user.id });
  res.json(claims);
});

// admin actions
app.get('/api/admin/reports/pending', authenticate, requireAdmin, async (req, res) => {
  const reports = await db('reports').where('status', 'pending');
  res.json(reports);
});

app.post('/api/admin/reports/:id/approve', authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;
  await db('reports').where({ id }).update({ status: 'approved' });
  await db('logs').insert({ admin_id: req.user.id, action: `approved report ${id}` });
  res.json({ ok: true });
});

app.post('/api/admin/reports/:id/reject', authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;
  await db('reports').where({ id }).update({ status: 'rejected' });
  await db('logs').insert({ admin_id: req.user.id, action: `rejected report ${id}` });
  res.json({ ok: true });
});

// optional archive after claimed or rejected
app.post('/api/admin/reports/:id/archive', authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;
  console.log('archive route hit for', id);
  await db('reports').where({ id }).update({ status: 'archived' });
  await db('logs').insert({ admin_id: req.user.id, action: `archived report ${id}` });
  res.json({ ok: true });
});

app.get('/api/admin/claims/pending', authenticate, requireAdmin, async (req, res) => {
  const claims = await db('claims').where('status', 'pending');
  res.json(claims);
});

app.post('/api/admin/claims/:id/approve', authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;
  await db('claims').where({ id }).update({ status: 'approved' });
  // mark report claimed
  const claim = await db('claims').where({ id }).first();
  await db('reports').where({ id: claim.report_id }).update({ status: 'claimed' });
  await db('logs').insert({ admin_id: req.user.id, action: `approved claim ${id}` });
  res.json({ ok: true });
});

app.post('/api/admin/claims/:id/reject', authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;
  await db('claims').where({ id }).update({ status: 'rejected' });
  await db('logs').insert({ admin_id: req.user.id, action: `rejected claim ${id}` });
  res.json({ ok: true });
});

// reporting
app.get('/api/admin/logs', authenticate, requireAdmin, async (req, res) => {
  const logs = await db('logs');
  res.json(logs);
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on port ${port}`));
