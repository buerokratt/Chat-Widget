import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { AddressInfo, Socket } from 'net';
import { existsSync, promises as fs } from 'fs';
import { extname, join, normalize, resolve } from 'path';
import { CHAT_ID, FIXED_NOW, NOTIFICATIONS_EVENTS_PATH, RUUTER_PREFIX } from './constants';
import { defaultWidgetConfig, emergencyNoticeOff, greetingMessage, WidgetEnv } from './defaults';

export interface RecordedRequest {
  method: string;
  path: string;
  query: Record<string, string | string[]>;
  body: unknown;
}

export interface MockMessage {
  id: string;
  chatId: string;
  content?: string;
  event?: string;
  buttons?: string;
  options?: string;
  authorRole: string;
  authorTimestamp: string;
  authorFirstName?: string;
  authorLastName?: string;
  created: string;
  updated?: string;
  rating?: string;
}

interface ChatRecord {
  id: string;
  status: 'OPEN' | 'ENDED' | 'IDLE';
  customerSupportId: string;
  created: string;
  updated: string;
  ended?: string;
  domain?: string;
  messages: MockMessage[];
  unread: MockMessage[];
}

type Handler = (request: RecordedRequest, backend: MockBackend) => unknown | Promise<unknown>;

interface HandlerResult {
  status: number;
  body: unknown;
}

const ROOT = resolve(__dirname, '..', '..');
const PAGES_DIR = resolve(__dirname, '..', 'pages');
const BUNDLE_DIR = resolve(ROOT, process.env.PARITY_BUNDLE_DIR ?? '../dist');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
};

export class HttpError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`HTTP ${status}`);
  }
}

const randomUUID = (): string => crypto.randomUUID();

const offsetTime = (seconds: number): string => new Date(Date.parse(FIXED_NOW) + seconds * 1000).toISOString();

export class MockBackend {
  private server: Server;
  private sseClients = new Map<ServerResponse, string | null>();
  private sockets = new Set<Socket>();
  private overrides = new Map<string, Handler>();
  private messageCounter = 0;
  private lastRequestAt = 0;

  readonly requests: RecordedRequest[] = [];
  readonly chats = new Map<string, ChatRecord>();

  chatIdQueue: string[] = [CHAT_ID];
  widgetConfig: Record<string, string> = { ...defaultWidgetConfig };
  greeting: unknown = greetingMessage;
  emergencyNotice: unknown = emergencyNoticeOff;
  autoReply: string | null = 'Tere! Kuidas saan aidata?';

  origin = '';

  constructor() {
    this.server = createServer((req, res) => {
      this.handle(req, res).catch((error) => {
        res.statusCode = 500;
        res.end(String(error?.stack ?? error));
      });
    });
    this.server.on('connection', (socket: Socket) => {
      this.sockets.add(socket);
      socket.on('close', () => this.sockets.delete(socket));
    });
  }

  async start(): Promise<void> {
    await new Promise<void>((done) => this.server.listen(0, '127.0.0.1', done));
    const { port } = this.server.address() as AddressInfo;
    this.origin = `http://127.0.0.1:${port}`;
  }

  async stop(): Promise<void> {
    this.sseClients.forEach((_chatId, client) => client.end());
    this.sseClients.clear();
    this.sockets.forEach((socket) => socket.destroy());
    await new Promise<void>((done) => this.server.close(() => done()));
  }

  get port(): number {
    return (this.server.address() as AddressInfo).port;
  }

  env(overrides: Partial<WidgetEnv> = {}, origin = this.origin): WidgetEnv {
    return {
      RUUTER_API_URL: `${origin}${RUUTER_PREFIX}`,
      NOTIFICATION_NODE_URL: origin,
      NOTIFICATIONS_VAPID_PUBLIC_KEY:
        'BGtr18_RnioZdJqSdhw3tHEKwklwzm-er3gnHWYolmx0GW-WhAhT-xu46acxbhRZN3_JTyqkFJPI8kFLkyONsGs',
      ENVIRONMENT: 'development',
      TIM_AUTHENTICATION_URL: `${origin}/tim/oauth2/authorization/tara`,
      ORGANIZATION_NAME: 'TTJA',
      OFFICE_HOURS: { TIMEZONE: 'Europe/Tallinn', BEGIN: 0, END: 24, DAYS: [1, 2, 3, 4, 5, 6, 7] },
      ENABLE_HIDDEN_FEATURES: 'TRUE',
      SMAX_INTEGRATION: { enabled: false },
      FEEDBACK_RATING_COLORS_ENABLED: 'FALSE',
      ENABLE_MULTI_DOMAIN: 'TRUE',
      WIDGET_DOMAIN: 'https://widget.test/',
      WIDGET_HEIGHT: 450,
      WIDGET_WIDTH: 400,
      STREAM_TYPING_SPEED: 30,
      IFRAME_TARGET_OIRGIN: '*',
      FALLBACK_LANGUAGE: 'et',
      ...overrides,
    };
  }

  on(route: string, handler: Handler): void {
    this.overrides.set(route, handler);
  }

  requestsTo(route?: string): RecordedRequest[] {
    return route ? this.requests.filter((r) => `${r.method} ${r.path}` === route) : this.requests;
  }

  seedChat(id: string, messages: Array<Partial<MockMessage>> = [], status: ChatRecord['status'] = 'OPEN'): ChatRecord {
    const chat: ChatRecord = {
      id,
      status,
      customerSupportId: '',
      created: offsetTime(-120),
      updated: offsetTime(-60),
      messages: [],
      unread: [],
    };
    messages.forEach((message) => chat.messages.push(this.makeMessage(id, message)));
    this.chats.set(id, chat);
    return chat;
  }

  pushMessage(chatId: string, message: Partial<MockMessage>): MockMessage {
    const chat = this.chats.get(chatId);
    if (!chat) throw new Error(`No chat ${chatId}`);
    const stored = this.makeMessage(chatId, { authorRole: 'buerokratt', ...message });
    chat.messages.push(stored);
    chat.unread.push(stored);
    this.notify(chatId, 'message', { type: 'message', messageId: stored.id });
    return stored;
  }

  sendEvent(event: string, data: unknown): void {
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    this.sseClients.forEach((_chatId, client) => client.write(frame));
  }

  notify(chatId: string, event: string, payload: Record<string, unknown>): void {
    this.sendEvent(event, {
      eventUuid: randomUUID(),
      type: event,
      recipient: 'CHAT',
      recipientUuid: chatId,
      payload,
    });
  }

  get openStreams(): number {
    return this.sseClients.size;
  }

  async waitForStream(chatId: string, timeoutMs = 10_000): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if ([...this.sseClients.values()].includes(chatId)) return true;
      await new Promise((done) => setTimeout(done, 25));
    }
    return false;
  }

  async waitForQuiet(quietMs = 750, timeoutMs = 10_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const idleFor = Date.now() - this.lastRequestAt;
      if (idleFor >= quietMs) return;
      await new Promise((done) => setTimeout(done, quietMs - idleFor));
    }
    throw new Error(`Ruuter traffic did not settle within ${timeoutMs} ms`);
  }

  makeMessage(chatId: string, message: Partial<MockMessage>): MockMessage {
    this.messageCounter += 1;
    const created = message.created ?? offsetTime(this.messageCounter);
    return {
      id: message.id ?? `msg-${String(this.messageCounter).padStart(4, '0')}`,
      chatId,
      authorRole: 'end-user',
      authorTimestamp: created,
      created,
      ...message,
    };
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');

    if (url.pathname === NOTIFICATIONS_EVENTS_PATH) {
      return this.handleNotifications(req, res);
    }
    if (url.pathname.startsWith(`${RUUTER_PREFIX}/`)) {
      return this.handleRuuter(req, res, url);
    }
    return this.handleStatic(req, res, url);
  }

  private handleNotifications(req: IncomingMessage, res: ServerResponse): void {
    this.cors(req, res);
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(': connected\n\n');
    this.sseClients.set(res, new URL(req.url ?? '/', 'http://localhost').searchParams.get('chatUuid'));
    req.on('close', () => this.sseClients.delete(res));
  }

  private cors(req: IncomingMessage, res: ServerResponse): void {
    const origin = req.headers.origin;
    if (!origin) return;
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] ?? '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Vary', 'Origin');
  }

  private async readBody(req: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    if (!chunks.length) return undefined;
    const text = Buffer.concat(chunks).toString('utf8');
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  private async handleRuuter(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
    this.cors(req, res);
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    const query: Record<string, string | string[]> = {};
    url.searchParams.forEach((value, key) => {
      const existing = query[key];
      if (existing === undefined) query[key] = value;
      else query[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
    });

    const request: RecordedRequest = {
      method: req.method ?? 'GET',
      path: url.pathname.slice(RUUTER_PREFIX.length),
      query,
      body: await this.readBody(req),
    };
    this.requests.push(request);
    this.lastRequestAt = Date.now();

    const route = `${request.method} ${request.path}`;
    let result: HandlerResult;
    try {
      const handler = this.overrides.get(route) ?? defaultRuuter[route];
      if (!handler) throw new HttpError(404, `No mock for ${route}`);
      result = { status: 200, body: await handler(request, this) };
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      result = { status: error.status, body: error.body };
    }

    res.statusCode = result.status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ response: result.body }));
  }

  private async handleStatic(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/single.html';

    const pageFile = join(PAGES_DIR, normalize(pathname));
    if (pathname.endsWith('.html') && pageFile.startsWith(PAGES_DIR) && existsSync(pageFile)) {
      const host = req.headers.host ?? `127.0.0.1:${this.port}`;
      const origin = `http://${host}`;
      const overrides = url.searchParams.get('env');
      const env = this.env(overrides ? JSON.parse(overrides) : {}, origin);
      const html = (await fs.readFile(pageFile, 'utf8'))
        .replace('<!-- ENV -->', `<script>window._env_ = ${JSON.stringify(env)};</script>`)
        .replaceAll('{{port}}', String(this.port));
      res.setHeader('Content-Type', MIME['.html']);
      res.end(html);
      return;
    }

    const file = join(BUNDLE_DIR, normalize(pathname));
    if (!file.startsWith(BUNDLE_DIR) || !existsSync(file)) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
    res.end(await fs.readFile(file));
  }
}

const chatIdFrom = (request: RecordedRequest): string | undefined => {
  const body = (request.body ?? {}) as { chatId?: string; message?: { chatId?: string } };
  const fromQuery = request.query.chatId;
  return body.chatId || body.message?.chatId || (Array.isArray(fromQuery) ? fromQuery[0] : fromQuery);
};

const requireChat = (backend: MockBackend, request: RecordedRequest): ChatRecord => {
  const id = chatIdFrom(request);
  const chat = id ? backend.chats.get(id) : undefined;
  if (!chat) throw new HttpError(400, false);
  return chat;
};

const publicChat = (chat: ChatRecord) => ({
  id: chat.id,
  status: chat.status,
  customerSupportId: chat.customerSupportId,
  customerSupportDisplayName: '',
  endUserId: '',
  endUserFirstName: '',
  endUserLastName: '',
  created: chat.created,
  updated: chat.updated,
  ended: chat.ended ?? '',
  externalId: '',
  domain: chat.domain ?? '',
});

const storeEndUserMessage = (backend: MockBackend, chat: ChatRecord, message: Record<string, unknown>): void => {
  const stored = backend.makeMessage(chat.id, {
    content: message.content as string,
    event: (message.event as string) || undefined,
    authorRole: 'end-user',
  });
  chat.messages.push(stored);
};

const replyLater = (backend: MockBackend, chat: ChatRecord): void => {
  if (!backend.autoReply) return;
  const reply = backend.autoReply;
  void backend.waitForStream(chat.id).then(() => {
    setTimeout(() => {
      if (chat.status === 'OPEN') backend.pushMessage(chat.id, { content: reply, authorRole: 'buerokratt' });
    }, 100);
  });
};

const defaultRuuter: Record<string, Handler> = {
  'GET /chats/config/widget': (_r, b) => b.widgetConfig,
  'GET /chats/config/emergency-notice': (_r, b) => b.emergencyNotice,
  'GET /chats/greeting': (_r, b) => b.greeting,
  'GET /chats/config/name-visibility': () => 'false',
  'GET /chats/config/title-visibility': () => 'false',
  'GET /auth/jwt/userinfo': () => null,
  'GET /auth/jwt/extend': () => 'mock-jwt-token',
  'GET /chats/users/name': () => null,

  'POST /chats/init': (request, backend) => {
    const id = backend.chatIdQueue.shift() ?? randomUUID();
    const body = request.body as { message: Record<string, unknown>; domain?: string };
    const chat = backend.seedChat(id);
    chat.domain = body.domain;
    storeEndUserMessage(backend, chat, body.message);
    replyLater(backend, chat);
    return publicChat(chat);
  },
  'POST /chats/get': (request, backend) => publicChat(requireChat(backend, request)),
  'POST /chats/messages/all': (request, backend) => {
    const chat = requireChat(backend, request);
    chat.unread = [];
    return chat.messages;
  },
  'GET /chats/messages/new': (request, backend) => {
    const chat = requireChat(backend, request);
    const unread = chat.unread;
    chat.unread = [];
    return unread;
  },
  'POST /chats/messages/add': (request, backend) => {
    const chat = requireChat(backend, request);
    if (chat.status !== 'OPEN') throw new HttpError(400, 'Chat Has Ended');
    storeEndUserMessage(backend, chat, (request.body as { message: Record<string, unknown> }).message);
    replyLater(backend, chat);
    return 'Message Sent Successfully';
  },
  'POST /chats/messages/preview': () => 'Preview Sent',
  'POST /chats/messages/event': () => 'Event Sent',
  'POST /chats/end': (request, backend) => {
    const chat = requireChat(backend, request);
    if (chat.status === 'ENDED') throw new HttpError(400, 'Chat Has Ended');
    chat.status = 'ENDED';
    chat.ended = FIXED_NOW;
    return 'Ended Chat Successfully';
  },
  'POST /chats/feedbacks/rating': () => 'Rating Saved',
  'POST /chats/feedbacks/text': () => 'Feedback Saved',
  'POST /chats/estimated-waiting-time': () => ({ positionInUnassignedChats: '', durationInSeconds: '' }),
  'POST /chats/download': () => 'data:application/pdf;base64,JVBERi0xLjQK',
  'POST /chats/users/contact': () => 'Contacts Saved',
  'POST /tim/add-key': () => 'Key Added',
};
