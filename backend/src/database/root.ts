/**
 * Manage the platform root account (the one that manages every workspace).
 *
 *   npm run root:create            create it (default it.accounts@segueit.com)
 *   npm run root:reset-password    set a new temporary password
 *
 * ROOT_ADMIN_EMAIL overrides the email. ROOT_ADMIN_PASSWORD sets the password;
 * otherwise a strong temporary one is generated and printed once.
 * Either way the root must choose a new password at first sign-in.
 */
import 'dotenv/config';

process.env.DB_SYNCHRONIZE = 'true';

const { NestFactory } = await import('@nestjs/core');
const { AppModule } = await import('../app.module.js');
const { RootAuthService, DEFAULT_ROOT_EMAIL } = await import('../modules/platform/root-auth.service.js');

const mode = process.argv[2] === 'reset' ? 'reset' : 'create';
const email = (process.env.ROOT_ADMIN_EMAIL ?? DEFAULT_ROOT_EMAIL).trim().toLowerCase();

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
const rootAuth = app.get(RootAuthService);
const password = process.env.ROOT_ADMIN_PASSWORD || rootAuth.generatePassword();
const exists = await rootAuth.isRootEmail(email);

try {
  if (mode === 'create') {
    if (exists) {
      console.log(`Root account ${email} already exists. Use "npm run root:reset-password" to set a new password.`);
    } else {
      await rootAuth.createRoot(email, password, true);
      console.log(`\nRoot account created.\n  Email:    ${email}\n  Password: ${password}\n\nSign in and choose a new password. This password is not shown again.\n`);
    }
  } else {
    if (!exists) throw new Error(`No root account ${email}. Run "npm run root:create" first.`);
    await rootAuth.setPassword(email, password, true);
    console.log(`\nPassword reset.\n  Email:    ${email}\n  Password: ${password}\n\nSign in and choose a new password.\n`);
  }
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = 1;
} finally {
  await app.close();
}
