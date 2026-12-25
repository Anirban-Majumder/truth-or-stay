/** What the browser and the server agree on about the connection itself. The messages on it are in protocol.ts. */

/** Sent by the browser now and then, and answered at once: it shows both sides that the line is not dead. */
export const PING = 'ping';
export const PONG = 'pong';

/** Room codes as people type them: any case, with spaces or dashes. */
export const tidyCode = (v: string): string => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
