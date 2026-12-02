import 'dotenv/config';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { validateSecrets } from '../src/lib/token.js';

const canRunDatabaseTests = Boolean(process.env.DATABASE_URL);
const describeDatabase = canRunDatabaseTests ? describe : describe.skip;
const password = 'correct-horse-battery-staple';
const userEmail = 'session7-user@example.com';
const adminEmail = 'session7-admin@example.com';

describe('Authentication guards without a database', () => {
  it('requires distinct configured secrets', () => {
    const access = process.env.ACCESS_TOKEN_SECRET;
    const refresh = process.env.REFRESH_TOKEN_SECRET;
    try {
      delete process.env.ACCESS_TOKEN_SECRET;
      expect(() => validateSecrets()).toThrow();
      process.env.ACCESS_TOKEN_SECRET = 'same';
      process.env.REFRESH_TOKEN_SECRET = 'same';
      expect(() => validateSecrets()).toThrow();
      process.env.REFRESH_TOKEN_SECRET = 'different';
      expect(() => validateSecrets()).not.toThrow();
    } finally {
      if (access === undefined) delete process.env.ACCESS_TOKEN_SECRET; else process.env.ACCESS_TOKEN_SECRET = access;
      if (refresh === undefined) delete process.env.REFRESH_TOKEN_SECRET; else process.env.REFRESH_TOKEN_SECRET = refresh;
    }
  });
  it('rejects guests and invalid access tokens before database access', async () => {
    expect((await request(app).get('/api/books')).status).toBe(401);
    expect((await request(app).get('/api/books').set('Authorization', 'Bearer invalid')).status).toBe(401);
  });
});

describeDatabase('Session 7 authentication and authorization', () => {
  let categoryId: number;
  let userToken: string;
  let adminToken: string;

  beforeEach(async () => {
    await prisma.book.deleteMany({ where: { isbn: { in: ['9781234567890', '9781234567891'] } } });
    await prisma.user.deleteMany({ where: { email: { in: [userEmail, adminEmail] } } });
    const category = await prisma.category.upsert({ where: { name: 'Session 7 Category' }, update: {}, create: { name: 'Session 7 Category' } });
    categoryId = category.id;

    const registration = await request(app).post('/api/auth/register').send({ fullName: 'Regular User', email: userEmail, password });
    userToken = registration.body.data.tokens.accessToken;
    const hash = await bcrypt.hash(password, 12);
    const admin = await prisma.user.create({ data: { memberNumber: 'MEM-76543210', fullName: 'Admin User', email: adminEmail, passwordHash: hash, role: 'ADMIN' } });
    const adminLogin = await request(app).post('/api/auth/login').send({ email: adminEmail, password });
    adminToken = adminLogin.body.data.tokens.accessToken;
  });

  afterAll(async () => { await prisma.book.deleteMany({ where: { isbn: { in: ['9781234567890', '9781234567891'] } } }); await prisma.user.deleteMany({ where: { email: { in: [userEmail, adminEmail] } } }); await prisma.$disconnect(); });

  it('registers safely, hashes passwords, defaults roles, and rejects duplicate/admin registration', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: userEmail } });
    expect(user.role).toBe('USER');
    expect(user.passwordHash).not.toBe(password);
    expect(await bcrypt.compare(password, user.passwordHash)).toBe(true);
    expect((await request(app).post('/api/auth/register').send({ fullName: 'Again', email: userEmail, password })).status).toBe(409);
    const elevated = await request(app).post('/api/auth/register').send({ fullName: 'No Admin', email: 'no-admin@example.com', password, role: 'ADMIN' });
    expect(elevated.status).toBe(400);
  });

  it('logs in, validates credentials, and refreshes tokens', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: userEmail, password });
    expect(login.status).toBe(200);
    expect(login.body.data.user.passwordHash).toBeUndefined();
    expect((await request(app).post('/api/auth/login').send({ email: userEmail, password: 'wrong-password' })).status).toBe(401);
    const refresh = await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.data.tokens.refreshToken });
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.accessToken).toEqual(expect.any(String));
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: 'bad-token' })).status).toBe(401);
    expect(refresh.body.data.refreshToken).not.toBe(login.body.data.tokens.refreshToken);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.data.tokens.refreshToken })).status).toBe(401);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: refresh.body.data.refreshToken })).status).toBe(401);
    expect((await request(app).get('/api/books').set('Authorization', `Bearer ${refresh.body.data.accessToken}`)).status).toBe(401);
  });

  it('revokes the current session on logout and rejects disabled users and demoted admins immediately', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: userEmail, password });
    const tokens = login.body.data.tokens;
    expect((await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${tokens.accessToken}`)).status).toBe(204);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: tokens.refreshToken })).status).toBe(401);
    expect((await request(app).get('/api/books').set('Authorization', `Bearer ${tokens.accessToken}`)).status).toBe(401);
    await prisma.user.update({ where: { email: userEmail }, data: { isActive: false } });
    expect((await request(app).get('/api/books').set('Authorization', `Bearer ${userToken}`)).status).toBe(401);
    await prisma.user.update({ where: { email: adminEmail }, data: { role: 'USER' } });
    expect((await request(app).post('/api/books').set('Authorization', `Bearer ${adminToken}`).send({})).status).toBe(403);
  });

  it('enforces USER, ADMIN, and guest book permissions through full CRUD', async () => {
    expect((await request(app).get('/api/books')).status).toBe(401);
    expect((await request(app).post('/api/books').send({})).status).toBe(401);
    expect((await request(app).get('/api/books').set('Authorization', `Bearer ${userToken}`)).status).toBe(200);
    expect((await request(app).get('/api/books').set('Authorization', `Bearer ${adminToken}`)).status).toBe(200);
    expect((await request(app).post('/api/books').set('Authorization', `Bearer ${userToken}`).send({})).status).toBe(403);
    const create = await request(app).post('/api/books').set('Authorization', `Bearer ${adminToken}`).send({ categoryId, title: 'Secure API Book', author: 'Test Author', isbn: '9781234567890', totalCopies: 2, availableCopies: 2 });
    expect(create.status).toBe(201);
    const bookId = create.body.data.id;
    expect((await request(app).get(`/api/books/${bookId}`)).status).toBe(401);
    expect((await request(app).patch(`/api/books/${bookId}`).send({})).status).toBe(401);
    expect((await request(app).delete(`/api/books/${bookId}`)).status).toBe(401);
    expect((await request(app).get(`/api/books/${bookId}`).set('Authorization', `Bearer ${userToken}`)).status).toBe(200);
    expect((await request(app).patch(`/api/books/${bookId}`).set('Authorization', `Bearer ${userToken}`).send({ title: 'Denied' })).status).toBe(403);
    expect((await request(app).patch(`/api/books/${bookId}`).set('Authorization', `Bearer ${adminToken}`).send({ availableCopies: 1 })).status).toBe(200);
    expect((await request(app).delete(`/api/books/${bookId}`).set('Authorization', `Bearer ${userToken}`)).status).toBe(403);
    expect((await request(app).delete(`/api/books/${bookId}`).set('Authorization', `Bearer ${adminToken}`)).status).toBe(204);
  });
});
