import 'dotenv/config';
import { app } from './app.js';
import { prisma } from './lib/prisma.js';
import { validateSecrets } from './lib/token.js';

validateSecrets();

const port = Number(process.env.PORT ?? 3000);

const server = app.listen(port, () => console.log(`Library API listening on http://localhost:${port}`));

async function shutdown() {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
