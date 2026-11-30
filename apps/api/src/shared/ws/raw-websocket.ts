import crypto from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_PAYLOAD_BYTES = 16 * 1024;
const HEARTBEAT_INTERVAL_MS = 25_000;
const MAX_WS_CLIENTS = 2000;

export interface RawWebSocketConnection {
  readonly isOpen: boolean;
  sendJson: (payload: unknown) => void;
  close: (code?: number, reason?: string) => void;
  onMessage: (listener: (text: string) => void) => void;
  onClose: (listener: () => void) => void;
}

export interface UpgradeWebSocketOptions {
  allowedOrigins?: readonly string[] | undefined;
  hub?: RawWebSocketHub | undefined;
}

function isOriginAllowed(
  originHeader: string | undefined,
  allowedOrigins: readonly string[] | undefined,
): boolean {
  if (!originHeader) {
    return true;
  }
  const normalized = originHeader.trim().replace(/\/+$/, "");
  if (
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
  ) {
    return true;
  }
  if (!allowedOrigins || allowedOrigins.length === 0) {
    return true;
  }
  return allowedOrigins.some(
    (entry) => entry.trim().replace(/\/+$/, "") === normalized,
  );
}

function buildFrame(opcode: number, payload: Buffer): Buffer {
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function buildClosePayload(code: number, reason: string): Buffer {
  const reasonBuf = reason ? Buffer.from(reason, "utf8") : Buffer.alloc(0);
  const buf = Buffer.allocUnsafe(2 + reasonBuf.length);
  buf.writeUInt16BE(code, 0);
  if (reasonBuf.length > 0) {
    reasonBuf.copy(buf, 2);
  }
  return buf;
}

export class RawWebSocketHub {
  private readonly clients = new Set<RawWebSocketConnection>();

  get size(): number {
    return this.clients.size;
  }

  track(conn: RawWebSocketConnection): () => void {
    this.clients.add(conn);
    return () => {
      this.clients.delete(conn);
    };
  }

  closeAll(code = 1001, reason = "Server shutting down"): void {
    for (const conn of Array.from(this.clients)) {
      conn.close(code, reason);
    }
    this.clients.clear();
  }
}

export function rejectUpgrade(
  socket: Duplex,
  statusCode: number,
  statusText: string,
): void {
  try {
    if (!socket.destroyed && socket.writable) {
      socket.write(
        `HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
      );
    }
  } catch {
    // Ignore socket write errors on teardown
  }
  socket.destroy();
}

export function upgradeToWebSocket(
  req: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  options: UpgradeWebSocketOptions = {},
): RawWebSocketConnection | null {
  const upgradeHeader = req.headers.upgrade?.toLowerCase();
  const wsKey = req.headers["sec-websocket-key"];
  const wsVersion = req.headers["sec-websocket-version"];

  if (
    upgradeHeader !== "websocket" ||
    typeof wsKey !== "string" ||
    wsKey.trim().length === 0 ||
    wsVersion !== "13"
  ) {
    rejectUpgrade(socket, 400, "Bad Request");
    return null;
  }

  const originHeader =
    typeof req.headers.origin === "string" ? req.headers.origin : undefined;
  if (!isOriginAllowed(originHeader, options.allowedOrigins)) {
    rejectUpgrade(socket, 403, "Forbidden");
    return null;
  }

  if (options.hub && options.hub.size >= MAX_WS_CLIENTS) {
    rejectUpgrade(socket, 503, "Service Unavailable");
    return null;
  }

  const acceptKey = crypto
    .createHash("sha1")
    .update(wsKey.trim() + WS_MAGIC_GUID)
    .digest("base64");

  try {
    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${acceptKey}`,
        "",
        "",
      ].join("\r\n"),
    );
  } catch {
    socket.destroy();
    return null;
  }

  if ("setNoDelay" in socket && typeof socket.setNoDelay === "function") {
    socket.setNoDelay(true);
  }

  let closed = false;
  let awaitingPong = false;
  let buffer: Buffer<ArrayBufferLike> =
    head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
  let fragmentedChunks: Buffer[] = [];
  let fragmentedOpcode: number | null = null;
  let fragmentedBytes = 0;

  const messageListeners = new Set<(text: string) => void>();
  const closeListeners = new Set<() => void>();

  const sendFrameSafe = (opcode: number, payload: Buffer) => {
    if (closed || socket.destroyed || !socket.writable) return;
    try {
      socket.write(buildFrame(opcode, payload));
    } catch {
      teardown();
    }
  };

  let untrack: (() => void) | null = null;

  const heartbeat = setInterval(() => {
    if (closed) return;
    if (awaitingPong) {
      teardown();
      return;
    }
    awaitingPong = true;
    sendFrameSafe(0x9, Buffer.alloc(0));
  }, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref?.();

  const teardown = () => {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    socket.off("data", onData);
    socket.off("error", teardown);
    socket.off("end", teardown);
    socket.off("close", teardown);
    untrack?.();
    untrack = null;
    fragmentedChunks = [];
    buffer = Buffer.alloc(0);
    for (const listener of closeListeners) {
      try {
        listener();
      } catch {
        // Isolate listener teardown errors
      }
    }
    if (!socket.destroyed) {
      socket.destroy();
    }
  };

  const close = (code = 1000, reason = "") => {
    if (closed) return;
    try {
      if (!socket.destroyed && socket.writable) {
        socket.write(buildFrame(0x8, buildClosePayload(code, reason)));
      }
    } catch {
      // Ignore write error while closing
    }
    teardown();
  };

  const emitMessage = (text: string) => {
    for (const listener of messageListeners) {
      try {
        listener(text);
      } catch {
        // Isolate application message handler errors
      }
    }
  };

  const processBuffer = () => {
    while (!closed && buffer.length >= 2) {
      const byte0 = buffer[0]!;
      const byte1 = buffer[1]!;
      const fin = (byte0 & 0x80) !== 0;
      const rsv = byte0 & 0x70;
      const opcode = byte0 & 0x0f;
      const masked = (byte1 & 0x80) !== 0;
      let payloadLen = byte1 & 0x7f;
      let offset = 2;

      if (rsv !== 0) {
        close(1002, "Protocol error");
        return;
      }

      if (payloadLen === 126) {
        if (buffer.length < offset + 2) return;
        payloadLen = buffer.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (buffer.length < offset + 8) return;
        const bigLen = buffer.readBigUInt64BE(offset);
        if (bigLen > BigInt(MAX_PAYLOAD_BYTES)) {
          close(1009, "Message too big");
          return;
        }
        payloadLen = Number(bigLen);
        offset += 8;
      }

      if (payloadLen > MAX_PAYLOAD_BYTES) {
        close(1009, "Message too big");
        return;
      }

      // RFC 6455 requires client-to-server frames to be masked
      if (!masked) {
        close(1002, "Client frames must be masked");
        return;
      }

      const maskOffset = offset;
      offset += 4;
      if (buffer.length < offset + payloadLen) {
        return;
      }

      const rawPayload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
      for (let i = 0; i < payloadLen; i += 1) {
        rawPayload[i] = rawPayload[i]! ^ buffer[maskOffset + (i % 4)]!;
      }

      buffer = buffer.subarray(offset + payloadLen);

      if (opcode === 0x8) {
        close(1000, "");
        return;
      }
      if (opcode === 0x9) {
        // Ping -> Pong
        sendFrameSafe(0xa, rawPayload);
        continue;
      }
      if (opcode === 0xa) {
        // Pong
        awaitingPong = false;
        continue;
      }

      if (opcode === 0x0) {
        if (fragmentedOpcode === null) {
          close(1002, "Unexpected continuation frame");
          return;
        }
        fragmentedBytes += rawPayload.length;
        if (fragmentedBytes > MAX_PAYLOAD_BYTES) {
          close(1009, "Message too big");
          return;
        }
        fragmentedChunks.push(rawPayload);
        if (fin) {
          const full = Buffer.concat(fragmentedChunks);
          const originalOpcode = fragmentedOpcode;
          fragmentedChunks = [];
          fragmentedOpcode = null;
          fragmentedBytes = 0;
          if (originalOpcode === 0x1) {
            emitMessage(full.toString("utf8"));
          }
        }
        continue;
      }

      if (opcode === 0x1 || opcode === 0x2) {
        if (fragmentedOpcode !== null) {
          close(1002, "Fragmentation sequence error");
          return;
        }
        if (fin) {
          if (opcode === 0x1) {
            emitMessage(rawPayload.toString("utf8"));
          }
        } else {
          fragmentedOpcode = opcode;
          fragmentedChunks = [rawPayload];
          fragmentedBytes = rawPayload.length;
        }
        continue;
      }

      close(1003, "Unsupported opcode");
      return;
    }
  };

  const onData = (chunk: Buffer) => {
    if (closed) return;
    buffer = buffer.length > 0 ? Buffer.concat([buffer, chunk]) : chunk;
    processBuffer();
  };

  const connection: RawWebSocketConnection = {
    get isOpen() {
      return !closed;
    },
    sendJson(payload: unknown) {
      sendFrameSafe(0x1, Buffer.from(JSON.stringify(payload), "utf8"));
    },
    close,
    onMessage(listener) {
      messageListeners.add(listener);
    },
    onClose(listener) {
      closeListeners.add(listener);
    },
  };

  untrack = options.hub ? options.hub.track(connection) : null;

  socket.on("data", onData);
  socket.on("error", teardown);
  socket.on("end", teardown);
  socket.on("close", teardown);

  if (buffer.length > 0) {
    queueMicrotask(processBuffer);
  }

  return connection;
}
