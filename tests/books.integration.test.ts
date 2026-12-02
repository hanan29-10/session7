import 'dotenv/config';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const canRunDatabaseTests = Boolean(process.env.DATABASE_URL);
const describeDatabase = canRunDatabaseTests ? describe : describe.skip;
let categoryId: number;
let bookId: number;

describe('Book API validation without a database', () => {
  it('rejects an invalid ID before database access', async () => {
    const response = await request(app).get('/api/books/not-a-number');
    expect(response.status).toBe(401);
  });

  it('rejects an invalid create payload before database access', async () => {
    const response = await request(app).post('/api/books').send({ title: '' });
    expect(response.status).toBe(401);
  });
});

describeDatabase('Book API integration', () => {
  beforeAll(async () => {
    const category = await prisma.category.upsert({
      where: { name: 'API Test Category' },
      update: {},
      create: { name: 'API Test Category', description: 'Created by integration tests' }
    });
    categoryId = category.id;
  });

  beforeEach(async () => {
    await prisma.book.deleteMany({ where: { isbn: '9781234567890' } });
  });

  afterAll(async () => {
    await prisma.book.deleteMany({ where: { isbn: '9781234567890' } });
    await prisma.$disconnect();
  });

  it('creates, reads, updates, lists, and deletes a book', async () => {
    const admin = await prisma.user.upsert({ where: { email: 'books-test-admin@example.com' }, update: { role: 'ADMIN' }, create: { memberNumber: 'MEM-12345678', fullName: 'Books Test Admin', email: 'books-test-admin@example.com', passwordHash: '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinval', role: 'ADMIN' } });
    const { createTokenPair } = await import('../src/lib/token.js');
    const session = await prisma.authSession.create({ data: { id: crypto.randomUUID(), userId: admin.id } });
    const token = createTokenPair({ id: admin.id, email: admin.email, role: 'ADMIN' }, session.id).accessToken;
    const create = await request(app).post('/api/books').set('Authorization', `Bearer ${token}`).send({
      categoryId, title: 'Prisma Test Book', author: 'API Test', isbn: '9781234567890', totalCopies: 2, availableCopies: 2
    });
    expect(create.status).toBe(201);
    bookId = create.body.data.id;

    expect((await request(app).get(`/api/books/${bookId}`).set('Authorization', `Bearer ${token}`)).status).toBe(200);
    expect((await request(app).get('/api/books').set('Authorization', `Bearer ${token}`)).status).toBe(200);

    const update = await request(app).patch(`/api/books/${bookId}`).set('Authorization', `Bearer ${token}`).send({ availableCopies: 1 });
    expect(update.status).toBe(200);
    expect(update.body.data.availableCopies).toBe(1);

    expect((await request(app).delete(`/api/books/${bookId}`).set('Authorization', `Bearer ${token}`)).status).toBe(204);
    bookId = 0;
  });

  it('returns validation, invalid-ID, and not-found errors', async () => {
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'books-test-admin@example.com' } });
    const { createTokenPair } = await import('../src/lib/token.js');
    const session = await prisma.authSession.create({ data: { id: crypto.randomUUID(), userId: admin.id } });
    const token = createTokenPair({ id: admin.id, email: admin.email, role: 'ADMIN' }, session.id).accessToken;
    expect((await request(app).post('/api/books').set('Authorization', `Bearer ${token}`).send({ title: '' })).status).toBe(400);
    expect((await request(app).get('/api/books/not-a-number').set('Authorization', `Bearer ${token}`)).status).toBe(400);
    expect((await request(app).get('/api/books/999999999').set('Authorization', `Bearer ${token}`)).status).toBe(404);
  });
});
