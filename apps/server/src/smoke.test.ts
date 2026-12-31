import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { io as ioClient, type Socket } from 'socket.io-client';
import type { ContactRequest, Message } from '@vela/shared';
import { createVelaServer, type VelaServerInstance } from './index.js';

let server: VelaServerInstance;
let baseUrl: string;
let tempDir: string;

async function json<T>(
  urlPath: string,
  init?: RequestInit,
  token?: string,
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, { ...init, headers });
  const text = await res.text();
  let data: T;
  try {
    data = (text ? JSON.parse(text) : {}) as T;
  } catch {
    data = text as T;
  }
  return { status: res.status, data };
}

function connectSocket(token?: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
      reconnection: false,
      timeout: 4000,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => {
      socket.close();
      reject(err);
    });
  });
}

describe('Vela real multi-user SQLite backend & Socket.IO E2E tests', () => {
  let aliceToken = '';
  let aliceId = '';
  let bobToken = '';
  let bobId = '';
  let charlieToken = '';
  let directChatId = '';

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vela-rt-test-'));
    server = createVelaServer({
      port: 0,
      sqlitePath: path.join(tempDir, 'vela.sqlite'),
      uploadsDir: path.join(tempDir, 'uploads'),
      geminiApiKey: '',
    });
    await new Promise<void>((resolve) => server.httpServer.listen(0, resolve));
    const addr = server.httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await server.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('GET /api/health works publicly and /api/wallet returns 404', async () => {
    const health = await json<{ ok: boolean; version: string; database: { mode: string } }>('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.database.mode, 'sqlite');

    const wallet = await json('/api/wallet');
    assert.equal(wallet.status, 404);
  });

  it('rejects unauthenticated access to protected endpoints and Socket.IO', async () => {
    assert.equal((await json('/api/chats')).status, 401);
    assert.equal((await json('/api/contacts')).status, 401);
    assert.equal((await json('/api/auth/me')).status, 401);

    await assert.rejects(connectSocket(undefined), /Unauthorized/i);
    await assert.rejects(connectSocket('invalid_token_xyz'), /Unauthorized/i);
  });

  it('registers Alice, Bob & Charlie with scrypt passwords, rejects duplicates & wrong password', async () => {
    const alice = await json<{ ok: boolean; token: string; user: { id: string; handle: string; passwordHash?: string } }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({
          displayName: 'Alice Carter',
          handle: '@alice_rt',
          email: 'alice@vela.test',
          password: 'AlicePassword123!',
          avatarColor: '#1E3A8A',
        }),
      },
    );
    assert.equal(alice.status, 201);
    assert.equal(alice.data.ok, true);
    assert.equal(alice.data.user.handle, 'alice_rt');
    assert.equal('passwordHash' in alice.data.user, false);
    aliceToken = alice.data.token;
    aliceId = alice.data.user.id;

    // Reject duplicate handle
    const dup = await json<{ ok: boolean; error: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        displayName: 'Alice Clone',
        handle: 'alice_rt',
        email: 'alice2@vela.test',
        password: 'Password123!',
      }),
    });
    assert.equal(dup.status, 409);

    // Wrong password returns 401
    const badLogin = await json('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: '@alice_rt', password: 'WrongPassword!' }),
    });
    assert.equal(badLogin.status, 401);

    // Valid login works by email or @handle
    const goodLogin = await json<{ ok: boolean; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'alice@vela.test', password: 'AlicePassword123!', deviceLabel: 'Alice Laptop' }),
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.data.token);

    // Register Bob & Charlie
    const bob = await json<{ token: string; user: { id: string } }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        displayName: 'Bob Lin',
        handle: 'bob_rt',
        phone: '+15550002222',
        password: 'BobPassword123!',
      }),
    });
    assert.equal(bob.status, 201);
    bobToken = bob.data.token;
    bobId = bob.data.user.id;

    const charlie = await json<{ token: string; user: { id: string } }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        displayName: 'Charlie Park',
        handle: 'charlie_rt',
        email: 'charlie@vela.test',
        password: 'CharliePassword123!',
      }),
    });
    assert.equal(charlie.status, 201);
    charlieToken = charlie.data.token;

    // Verify new users start with 0 contacts and 0 chats
    assert.equal((await json<unknown[]>('/api/contacts', undefined, aliceToken)).data.length, 0);
    assert.equal((await json<unknown[]>('/api/chats', undefined, aliceToken)).data.length, 0);
  });

  it('supports real user search, contact request -> accept -> mutual direct chat, and live Socket.IO messaging with ticks', async () => {
    const aliceSocket = await connectSocket(aliceToken);
    const bobSocket = await connectSocket(bobToken);

    try {
      // Alice searches Bob by @handle
      const search = await json<Array<{ id: string; handle: string; relation: string }>>(
        '/api/users/search?q=@bob_rt',
        undefined,
        aliceToken,
      );
      assert.equal(search.status, 200);
      assert.equal(search.data.length, 1);
      assert.equal(search.data[0].id, bobId);
      assert.equal(search.data[0].relation, 'none');

      // Alice sends contact request; Bob receives live event
      const reqEventPromise = new Promise<ContactRequest>((resolve) => {
        bobSocket.once('contact:request', (req) => resolve(req));
      });
      const sendReq = await json<{ status: string; request: ContactRequest }>(
        '/api/contacts',
        {
          method: 'POST',
          body: JSON.stringify({ targetUserId: bobId, message: 'Hey Bob, add me on Vela!' }),
        },
        aliceToken,
      );
      assert.equal(sendReq.status, 201);
      assert.equal(sendReq.data.status, 'requested');

      const liveReq = await reqEventPromise;
      assert.equal(liveReq.fromUserId, aliceId);

      // Bob fetches incoming requests and accepts
      const bobReqs = await json<{ incoming: ContactRequest[] }>('/api/contacts/requests', undefined, bobToken);
      assert.equal(bobReqs.data.incoming.length, 1);

      const acceptedPromise = new Promise<{ chat?: { id: string } }>((resolve) => {
        aliceSocket.once('contact:accepted', (payload) => resolve(payload));
      });
      const respond = await json<{ ok: boolean; chat: { id: string } }>(
        `/api/contacts/requests/${liveReq.id}/respond`,
        { method: 'POST', body: JSON.stringify({ action: 'accept' }) },
        bobToken,
      );
      assert.equal(respond.status, 200);
      assert.ok(respond.data.chat?.id);
      directChatId = respond.data.chat.id;

      const acceptedEvent = await acceptedPromise;
      assert.equal(acceptedEvent.chat?.id, directChatId);

      // Alice sends real message via Socket.IO; Bob receives it live
      const bobMsgPromise = new Promise<Message>((resolve) => {
        bobSocket.once('message:receive', (m) => resolve(m));
      });

      const sendAck = await new Promise<{ ok: boolean; message?: Message }>((resolve) => {
        aliceSocket.emit(
          'message:send',
          { chatId: directChatId, body: 'Hello Bob — real Socket.IO message!' },
          (res) => resolve(res),
        );
      });
      assert.equal(sendAck.ok, true);
      const sentMsg = sendAck.message!;
      assert.equal(sentMsg.senderId, aliceId);

      const bobReceived = await bobMsgPromise;
      assert.equal(bobReceived.id, sentMsg.id);
      assert.equal(bobReceived.body, 'Hello Bob — real Socket.IO message!');

      // Bob emits delivered + read; Alice receives live read receipt tick
      const deliveredPromise = new Promise<{ messageIds: string[]; userId: string }>((resolve) => {
        aliceSocket.once('message:delivered', (p) => resolve(p));
      });
      bobSocket.emit('message:delivered', { chatId: directChatId, messageIds: [sentMsg.id], userId: bobId });
      const delivered = await deliveredPromise;
      assert.equal(delivered.userId, bobId);
      assert.ok(delivered.messageIds.includes(sentMsg.id));

      const readPromise = new Promise<{ messageIds: string[]; userId: string }>((resolve) => {
        aliceSocket.once('message:read', (p) => resolve(p));
      });
      bobSocket.emit('message:read', { chatId: directChatId, messageIds: [sentMsg.id], userId: bobId });
      const read = await readPromise;
      assert.equal(read.userId, bobId);
      assert.ok(read.messageIds.includes(sentMsg.id));

      // Charlie tries to read Alice-Bob chat -> STRICT 403 Forbidden!
      const charlieRead = await json(`/api/chats/${directChatId}/messages`, undefined, charlieToken);
      assert.equal(charlieRead.status, 403);
      const charliePost = await json(
        `/api/chats/${directChatId}/messages`,
        { method: 'POST', body: JSON.stringify({ body: 'Let me in!' }) },
        charlieToken,
      );
      assert.equal(charliePost.status, 403);
    } finally {
      aliceSocket.close();
      bobSocket.close();
    }
  });

  it('enforces Bearer auth strictly on QR login approval and issues real token after approval', async () => {
    const created = await json<{ id: string; qrPayload: string; status: string }>('/api/auth/qr/create', {
      method: 'POST',
    });
    assert.equal(created.status, 200);
    assert.ok(created.data.qrPayload.startsWith('VELA:LINK:'));
    assert.equal(created.data.status, 'pending');

    // Unauthenticated approval MUST fail with 401
    const unauthApprove = await json('/api/auth/qr/approve', {
      method: 'POST',
      body: JSON.stringify({ id: created.data.id }),
    });
    assert.equal(unauthApprove.status, 401);

    // Status is still pending
    const beforeApprove = await json<{ status: string; token?: string }>(`/api/auth/qr/status/${created.data.id}`);
    assert.equal(beforeApprove.data.status, 'pending');
    assert.equal(beforeApprove.data.token, undefined);

    // Authenticated Alice approves QR login
    const approve = await json<{ ok: boolean; approved: boolean }>(
      '/api/auth/qr/approve',
      { method: 'POST', body: JSON.stringify({ qrPayload: created.data.qrPayload }) },
      aliceToken,
    );
    assert.equal(approve.status, 200);
    assert.equal(approve.data.approved, true);

    // Polling now returns a real working Bearer token for Alice
    const afterApprove = await json<{ status: string; token: string; user: { id: string } }>(
      `/api/auth/qr/status/${created.data.id}`,
    );
    assert.equal(afterApprove.data.status, 'approved');
    assert.ok(afterApprove.data.token);
    assert.equal(afterApprove.data.user.id, aliceId);

    const me = await json<{ ok: boolean; user: { id: string } }>('/api/auth/me', undefined, afterApprove.data.token);
    assert.equal(me.status, 200);
    assert.equal(me.data.user.id, aliceId);
  });

  it('saves and serves uploaded files cleanly, persists sessions & supports logout revocation', async () => {
    const payload = Buffer.from('Hello Vela Upload Bytes!').toString('base64');
    const uploaded = await json<{ ok: boolean; url: string; mimeType: string; size: number }>(
      '/api/uploads',
      {
        method: 'POST',
        body: JSON.stringify({
          dataUrl: `data:text/plain;base64,${payload}`,
          filename: 'note.txt',
        }),
      },
      aliceToken,
    );
    assert.equal(uploaded.status, 201);
    assert.ok(uploaded.data.url.startsWith('/api/uploads/'));

    const fetched = await fetch(`${baseUrl}${uploaded.data.url}`);
    assert.equal(fetched.status, 200);
    assert.equal(await fetched.text(), 'Hello Vela Upload Bytes!');

    // Sessions list & logout revocation
    const sessions = await json<Array<{ id: string }>>('/api/sessions', undefined, aliceToken);
    assert.equal(sessions.status, 200);
    assert.ok(sessions.data.length >= 2);

    await json('/api/auth/logout', { method: 'POST' }, charlieToken);
    assert.equal((await json('/api/auth/me', undefined, charlieToken)).status, 401);
  });

  it('supports real statuses, moments, calls & non-user catalog metadata', async () => {
    const st = await json<{ id: string; caption: string }>(
      '/api/statuses',
      { method: 'POST', body: JSON.stringify({ caption: 'Live on Vela!' }) },
      aliceToken,
    );
    assert.equal(st.status, 201);

    // Bob is Alice's mutual contact -> sees Alice's status
    const bobStatuses = await json<Array<{ id: string }>>('/api/statuses', undefined, bobToken);
    assert.ok(bobStatuses.data.some((s) => s.id === st.data.id));

    const mom = await json<{ id: string }>(
      '/api/moments',
      { method: 'POST', body: JSON.stringify({ body: 'First real moment!' }) },
      aliceToken,
    );
    assert.equal(mom.status, 201);

    const liked = await json<{ likedBy: string[] }>(`/api/moments/${mom.data.id}/like`, { method: 'POST' }, bobToken);
    assert.ok(liked.data.likedBy.includes(bobId));

    const oas = await json<unknown[]>('/api/official-accounts', undefined, aliceToken);
    assert.ok(oas.data.length >= 3);
  });
});
