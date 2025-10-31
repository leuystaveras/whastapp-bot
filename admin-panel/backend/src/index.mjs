import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import axios from 'axios';
import { getAdmins, saveAdmins, getConfig, saveConfig } from './storage.mjs';

const app = express();
app.use(cors());
app.use(express.json());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500
});
app.use(limiter);

function issueToken(user) {
  return jwt.sign({ id: user.id, role: user.role, email: user.email }, process.env.ADMIN_JWT_SECRET, {
    expiresIn: '12h'
  });
}

function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, process.env.ADMIN_JWT_SECRET);
    req.user = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function authorize(roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    return next();
  };
}

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const admins = getAdmins();
  const user = admins.find((admin) => admin.email === email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = issueToken(user);
  res.json({ token, role: user.role, email: user.email });
});

app.get('/status', authenticate, async (req, res) => {
  try {
    const botStatus = await axios.get(`${process.env.BOT_SERVICE_URL}/health`, {
      headers: { 'x-api-token': process.env.BOT_SERVICE_TOKEN }
    });
    const aiStatus = await axios.get(`${process.env.AI_SERVICE_URL}/metrics`, {
      headers: { Authorization: `Bearer ${process.env.AI_SERVICE_TOKEN}` }
    });
    res.json({ bot: botStatus.data, ai: aiStatus.data, config: getConfig() });
  } catch (error) {
    res.status(500).json({ error: 'Unable to fetch service status', details: error.message });
  }
});

app.get('/logs', authenticate, async (req, res) => {
  try {
    const response = await axios.get(`${process.env.BOT_SERVICE_URL}/logs`, {
      headers: { 'x-api-token': process.env.BOT_SERVICE_TOKEN }
    });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Unable to load logs' });
  }
});

app.get('/config', authenticate, (req, res) => {
  res.json(getConfig());
});

app.post('/config', authenticate, authorize(['superadmin']), async (req, res) => {
  const updated = { ...getConfig(), ...req.body };
  saveConfig(updated);
  try {
    await axios.post(
      `${process.env.BOT_SERVICE_URL}/config`,
      req.body,
      { headers: { 'x-api-token': process.env.BOT_SERVICE_TOKEN, 'x-actor': req.user.email } }
    );
  } catch (error) {
    // Comentario: en despliegues reales capturar y notificar fallos de sincronización.
  }
  res.json(updated);
});

app.post('/whitelist', authenticate, authorize(['superadmin', 'moderator']), async (req, res) => {
  const { number } = req.body;
  try {
    await axios.post(
      `${process.env.BOT_SERVICE_URL}/whitelist`,
      { number },
      { headers: { 'x-api-token': process.env.BOT_SERVICE_TOKEN, 'x-actor': req.user.email } }
    );
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Unable to update whitelist' });
  }
});

app.delete('/whitelist/:number', authenticate, authorize(['superadmin', 'moderator']), async (req, res) => {
  try {
    await axios.delete(`${process.env.BOT_SERVICE_URL}/whitelist/${req.params.number}`, {
      headers: { 'x-api-token': process.env.BOT_SERVICE_TOKEN, 'x-actor': req.user.email }
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Unable to update whitelist' });
  }
});

app.post('/regex', authenticate, authorize(['superadmin', 'moderator']), async (req, res) => {
  try {
    await axios.post(`${process.env.BOT_SERVICE_URL}/regex`, req.body, {
      headers: { 'x-api-token': process.env.BOT_SERVICE_TOKEN, 'x-actor': req.user.email }
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Unable to update regex' });
  }
});

app.delete('/regex', authenticate, authorize(['superadmin', 'moderator']), async (req, res) => {
  try {
    await axios.delete(`${process.env.BOT_SERVICE_URL}/regex`, {
      data: req.body,
      headers: { 'x-api-token': process.env.BOT_SERVICE_TOKEN, 'x-actor': req.user.email }
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Unable to update regex' });
  }
});

app.post('/ai/feedback', authenticate, authorize(['superadmin', 'moderator']), async (req, res) => {
  try {
    await axios.post(`${process.env.AI_SERVICE_URL}/review/feedback`, req.body, {
      headers: { Authorization: `Bearer ${process.env.AI_SERVICE_TOKEN}` }
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Unable to send feedback' });
  }
});

app.post('/ai/teach', authenticate, authorize(['superadmin', 'moderator']), async (req, res) => {
  try {
    await axios.post(`${process.env.AI_SERVICE_URL}/teach`, req.body, {
      headers: { Authorization: `Bearer ${process.env.AI_SERVICE_TOKEN}` }
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Unable to teach sample' });
  }
});

app.get('/ai/metrics', authenticate, authorize(['superadmin', 'moderator', 'analyst']), async (req, res) => {
  try {
    const response = await axios.get(`${process.env.AI_SERVICE_URL}/metrics`, {
      headers: { Authorization: `Bearer ${process.env.AI_SERVICE_TOKEN}` }
    });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Unable to load metrics' });
  }
});

app.get('/admins', authenticate, authorize(['superadmin']), (req, res) => {
  const admins = getAdmins().map((admin) => ({ id: admin.id, email: admin.email, role: admin.role }));
  res.json(admins);
});

app.post('/admins', authenticate, authorize(['superadmin']), async (req, res) => {
  const { email, password, role } = req.body;
  const admins = getAdmins();
  if (admins.find((admin) => admin.email === email)) {
    return res.status(400).json({ error: 'Admin already exists' });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const newAdmin = { id: Date.now().toString(), email, role, passwordHash };
  admins.push(newAdmin);
  saveAdmins(admins);
  res.json({ id: newAdmin.id, email, role });
});

app.delete('/admins/:id', authenticate, authorize(['superadmin']), (req, res) => {
  const admins = getAdmins();
  const filtered = admins.filter((admin) => admin.id !== req.params.id);
  saveAdmins(filtered);
  res.json({ ok: true });
});

const port = process.env.ADMIN_API_PORT || 5000;
app.listen(port, () => {
  // Comentario: este backend sirve como puerta de entrada segura para el panel.
  console.log(`Admin backend listening on port ${port}`);
});
