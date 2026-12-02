import 'dotenv/config';
import { issueCredentialSetup } from './services/auth.service.js';
import { prisma } from './lib/prisma.js';

async function main() {
  const userId = Number(process.argv[2]);
  if (!Number.isSafeInteger(userId) || userId < 1) throw new Error('Usage: npm run credentials:issue -- <user-id>');
  const { token, expiresAt } = await issueCredentialSetup(userId);
  process.stdout.write(`Setup token: ${token}\nExpires at: ${expiresAt.toISOString()}\n`);
}

main().catch(() => { process.stderr.write('Credential setup token could not be issued. Check the user ID and account status.\n'); process.exitCode = 1; }).finally(() => prisma.$disconnect());
