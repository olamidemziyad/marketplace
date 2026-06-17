'use strict';

require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../models');

const parseArgs = (argv) => {
  const parsed = {};

  for (let i = 0; i < argv.length; i += 1) {
    const current = argv[i];
    if (!current.startsWith('--')) continue;

    const key = current.slice(2);
    const value = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true;
    parsed[key] = value;
  }

  return parsed;
};

const run = async () => {
  const args = parseArgs(process.argv.slice(2));

  const name = String(args.name || process.env.ADMIN_NAME || '').trim();
  const email = String(args.email || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(args.password || process.env.ADMIN_PASSWORD || '');

  if (!name || !email || !password) {
    console.error('Usage: npm run create:admin -- --name "Admin" --email "admin@mail.com" --password "StrongPass123!"');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('Le mot de passe admin doit contenir au moins 8 caracteres.');
    process.exit(1);
  }

  try {
    await db.sequelize.authenticate();

    const existingUser = await db.User.findOne({ where: { email } });
    const hashedPassword = await bcrypt.hash(password, 10);

    if (existingUser) {
      await existingUser.update({
        name,
        password: hashedPassword,
        role: 'admin',
        emailVerifiedAt: existingUser.emailVerifiedAt || new Date(),
        emailVerificationToken: null,
      });

      console.log(`Admin mis a jour: ${email}`);
      return;
    }

    await db.User.create({
      name,
      email,
      password: hashedPassword,
      role: 'admin',
      emailVerifiedAt: new Date(),
      emailVerificationToken: null,
    });

    console.log(`Admin cree: ${email}`);
  } catch (error) {
    console.error('Erreur creation admin:', error.message);
    process.exitCode = 1;
  } finally {
    await db.sequelize.close();
  }
};

run();
