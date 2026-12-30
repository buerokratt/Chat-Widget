export const FIXED_NOW = '2026-03-03T08:00:00.000Z';

export const CHAT_ID = '11111111-2222-4333-8444-555555555555';
export const SECOND_CHAT_ID = '66666666-7777-4888-8999-aaaaaaaaaaaa';

export const ORIGIN_PLACEHOLDER = '{{origin}}';

export const RUUTER_PREFIX = '/backoffice';

export const NOTIFICATIONS_EVENTS_PATH = '/public/v1/notifications/events';

export const READ_ENDPOINTS = new Set([
  'GET /chats/config/widget',
  'GET /chats/config/emergency-notice',
  'GET /chats/config/name-visibility',
  'GET /chats/config/title-visibility',
  'GET /chats/greeting',
  'GET /chats/messages/new',
  'GET /chats/users/name',
  'GET /auth/jwt/userinfo',
  'GET /auth/jwt/extend',
  'POST /chats/get',
  'POST /chats/messages/all',
  'POST /chats/estimated-waiting-time',
]);
