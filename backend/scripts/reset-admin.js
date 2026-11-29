require('../config/env');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
async function main() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!process.env.MONGO_URI || !email.includes('@') || password.length < 12 || /^(replace|your[-_])/i.test(password)) {
    throw new Error('Set a real MONGO_URI, ADMIN_EMAIL and a unique ADMIN_PASSWORD (12+ characters) in backend/.env.');
  }
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existing = await Admin.findOne({ email: { $regex: `^${escaped}$`, $options: 'i' } });
  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    existing.email = email; existing.passwordHash = passwordHash; existing.isActive = true;
    await existing.save();
  } else await Admin.create({ name: 'CoffeeCODEHub Admin', email, passwordHash, role: 'admin', isActive: true });
  console.log('Admin credentials synchronized with backend/.env. Sign in with ADMIN_EMAIL and ADMIN_PASSWORD. No password was printed.');
}
main().catch(e => { console.error('Admin reset failed:', e.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
