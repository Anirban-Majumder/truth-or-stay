import type { ClientMessage, ServerMessage } from './shared/protocol.ts';

/** The server sends something every five seconds. After this long without a word the line is dead, whatever the browser says. */
const SILENCE_MS = 20_000;
const LISTEN_MS = 4_000;

type Listeners = {
  message(message: ServerMessage): void;
  /** What to say to get the same seat back after a dropped connection, or null to stay disconnected. */
  rejoin(): ClientMessage | null;
  status(connected: boolean): void;
  /** The server could not be reached and there is no seat to go back to. */
  failed(): void;
};

export class Net {
  private socket: WebSocket | null = null;
  private waiting: ClientMessage | null = null;
  private attempts = 0;
  private retry = 0;
  private heard = 0;
  private checked = 0;
  private listeners: Listeners;

  constructor(listeners: Listeners) {
    this.listeners = listeners;
    // No need to sit out the delay once the network is back.
    window.addEventListener('online', () => this.again());
    setInterval(() => this.listen(), LISTEN_MS);
  }

  /** False when there is no connection and the message is lost. */
  send(message: ClientMessage): boolean {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
      return true;
    }
    // Positions and lock attempts go stale, so only the request that opens a room is kept.
    const opens = message.t === 'create' || message.t === 'join' || message.t === 'resume';
    if (opens) this.waiting = message;
    if (opens && !this.socket) this.connect();
    return opens;
  }

  /** The page is back in front. `stale`: it was away so long that the line cannot be trusted, though it may still look open. */
  wake(stale: boolean): void {
    if (!this.listeners.rejoin()) return;
    const { socket } = this;
    if (stale && socket) {
      this.socket = null;
      socket.close();
      this.listeners.status(false);
    }
    this.attempts = 0;
    this.again();
  }

  /** A lost network often leaves the socket open for minutes, with nothing coming through. */
  private listen(): void {
    const now = performance.now();
    // This page was asleep or busy: what arrived meanwhile has not been read yet, so give it a moment.
    if (now - this.checked > LISTEN_MS * 2) this.heard = Math.max(this.heard, now - SILENCE_MS + LISTEN_MS * 2);
    this.checked = now;
    const { socket } = this;
    if (socket?.readyState !== WebSocket.OPEN || now - this.heard < SILENCE_MS || !this.listeners.rejoin()) return;
    this.socket = null;
    socket.close();
    this.listeners.status(false);
    this.again();
  }

  private again(): void {
    clearTimeout(this.retry);
    const seat = this.listeners.rejoin();
    if (seat && !this.socket) this.send(seat);
  }

  private connect(): void {
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.socket = socket;
    let opened = false;
    socket.onopen = () => {
      opened = true;
      this.heard = performance.now();
      this.attempts = 0;
      if (this.waiting) socket.send(JSON.stringify(this.waiting));
      this.waiting = null;
    };
    socket.onmessage = (event) => {
      if (this.socket !== socket) return;
      this.heard = performance.now();
      this.listeners.message(JSON.parse(String(event.data)) as ServerMessage);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (!this.listeners.rejoin()) {
        // Asked while the old line was closing: that takes a new one.
        if (this.waiting && opened) return this.connect();
        // Only news to somebody who is waiting for an answer.
        if (this.waiting) this.listeners.failed();
        this.waiting = null;
        return;
      }
      this.listeners.status(false);
      this.retry = window.setTimeout(() => this.again(), Math.min(500 * 2 ** this.attempts++, 5000));
    };
  }
}
