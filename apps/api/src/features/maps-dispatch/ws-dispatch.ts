import type { FastifyInstance } from "fastify";
import type { Redis } from "ioredis";
import type { Pool } from "pg";
import { z } from "zod";
import {
  DispatchStreamEventSchema,
  DriverPingInputSchema,
  type DispatchRequestSummary,
  type DriverStatus,
  type UserRole,
} from "@medisync/contracts";
import { getRedisPubSubHub } from "../../shared/redis/pubsub-hub.js";
import {
  RawWebSocketHub,
  rejectUpgrade,
  upgradeToWebSocket,
  type RawWebSocketConnection,
} from "../../shared/ws/raw-websocket.js";
import {
  appendAuditLog,
  SESSION_COOKIE_NAME,
  verifyLiveSessionToken,
} from "../foundation/index.js";
import {
  listDispatchRequestsScoped,
} from "./pg-store.js";
import {
  dispatchPubSubChannel,
  driverDirectChannel,
  driverGeoCellChannel,
  findNearbyDrivers,
  isDriverOffDuty,
  upsertDriverLocation,
} from "./redis-geo.js";
import {
  DEFAULT_DRIVER_OFFER_TTL_MS,
  ensureDriverOfferWindow,
  markDriverOfferAutoRefused,
} from "./offer-window.js";
import {
  getSpatialCellsForArea,
  haversineDistanceKm,
} from "./spatial-cells.js";

export function wsTicketRedisKey(ticket: string): string {
  return `medisync:ws:ticket:${ticket}`;
}

const StoredWsTicketSchema = z.object({
  sub: z.string().uuid(),
  role: z.string(),
  countryCode: z.string().regex(/^[A-Z]{2,4}$/),
  credentialVerified: z.boolean().optional(),
  accountStatus: z.string().optional(),
});

const ClientWsMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("subscribe"),
    countryCode: z.string().regex(/^[A-Z]{2,4}$/).default("MA"),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    radiusKm: z.number().min(1).max(100).default(15),
    trackDriverId: z.string().uuid().optional(),
  }),
  z.object({
    type: z.literal("driver.ping"),
    lat: DriverPingInputSchema.shape.lat,
    lng: DriverPingInputSchema.shape.lng,
    headingDeg: DriverPingInputSchema.shape.headingDeg,
    status: DriverPingInputSchema.shape.status,
  }),
  z.object({
    type: z.literal("ping"),
  }),
]);

type WsIdentity =
  | {
      mode: "GUEST";
      sub: null;
      role: "GUEST";
      countryCode: string;
    }
  | {
      mode: "AUTH";
      sub: string;
      role: UserRole;
      countryCode: string;
      credentialVerified: boolean;
      accountStatus: string;
    };

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

const MAX_GUEST_WS_PER_IP = 10;
const SUBSCRIBE_MIN_INTERVAL_MS = 150;

export function registerDispatchWebSocket(
  app: FastifyInstance,
  deps: {
    pool: Pool;
    redis: Redis;
    authSecret: string;
    corsOrigins: readonly string[];
    requireProviderVerification?: boolean | undefined;
    trustProxy?: boolean | undefined;
    driverOfferTtlMs?: number | undefined;
  },
): void {
  const wsHub = new RawWebSocketHub();
  const guestSocketsByIp = new Map<string, number>();
  const pubsubHub = getRedisPubSubHub(deps.redis);
  const offerTtlMs =
    deps.driverOfferTtlMs && deps.driverOfferTtlMs > 0
      ? deps.driverOfferTtlMs
      : DEFAULT_DRIVER_OFFER_TTL_MS;

  app.addHook("preClose", async () => {
    wsHub.closeAll(1001, "Server restarting");
  });

  app.server.on("upgrade", (req, socket, head) => {
    const rawUrl = req.url ?? "/";
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, "http://localhost");
    } catch {
      rejectUpgrade(socket, 400, "Bad Request");
      return;
    }

    if (parsedUrl.pathname !== "/v1/dispatch/ws") {
      return;
    }

    const ignorePreUpgradeError = () => undefined;
    socket.on("error", ignorePreUpgradeError);

    void (async () => {
      let identity: WsIdentity;
      const ticketParam = parsedUrl.searchParams.get("ticket")?.trim();
      const cookies = parseCookieHeader(req.headers.cookie);
      const cookieToken = cookies[SESSION_COOKIE_NAME]?.trim();

      if (ticketParam) {
        const ticketKey = wsTicketRedisKey(ticketParam);
        const multiRes = await deps.redis
          .multi()
          .get(ticketKey)
          .del(ticketKey)
          .exec()
          .catch(() => null);
        const rawTicket =
          multiRes && multiRes[0] && multiRes[0][0] === null
            ? multiRes[0][1]
            : null;
        if (typeof rawTicket !== "string" || !rawTicket) {
          rejectUpgrade(socket, 401, "Unauthorized");
          return;
        }
        try {
          const parsedTicket = StoredWsTicketSchema.parse(JSON.parse(rawTicket));
          identity = {
            mode: "AUTH",
            sub: parsedTicket.sub,
            role: parsedTicket.role as UserRole,
            countryCode: parsedTicket.countryCode,
            credentialVerified: Boolean(parsedTicket.credentialVerified),
            accountStatus: parsedTicket.accountStatus ?? "ACTIVE",
          };
        } catch {
          rejectUpgrade(socket, 401, "Unauthorized");
          return;
        }
      } else if (cookieToken) {
        const authRes = await verifyLiveSessionToken(
          cookieToken,
          { authSecret: deps.authSecret, pool: deps.pool, redis: deps.redis },
          { requireVerifiedProvider: Boolean(deps.requireProviderVerification) },
        );
        if (!authRes.ok) {
          rejectUpgrade(socket, authRes.status, "Unauthorized");
          return;
        }
        identity = {
          mode: "AUTH",
          sub: authRes.claims.sub,
          role: authRes.claims.role,
          countryCode: authRes.claims.countryCode,
          credentialVerified: Boolean(authRes.claims.credentialVerified),
          accountStatus: authRes.claims.accountStatus ?? "ACTIVE",
        };
      } else {
        identity = {
          mode: "GUEST",
          sub: null,
          role: "GUEST",
          countryCode: "MA",
        };
      }

      let trackedGuestIp: string | null = null;
      if (identity.mode === "GUEST") {
        const trustProxyHeaders =
          deps.trustProxy ?? process.env.TRUST_PROXY === "true";
        const forwardedFor = trustProxyHeaders
          ? req.headers["x-forwarded-for"]
          : undefined;
        const firstForwarded =
          typeof forwardedFor === "string"
            ? forwardedFor.split(",")[0]?.trim()
            : undefined;
        const clientIp =
          firstForwarded || req.socket?.remoteAddress || "unknown";
        const currentCount = guestSocketsByIp.get(clientIp) ?? 0;
        if (currentCount >= MAX_GUEST_WS_PER_IP) {
          socket.off("error", ignorePreUpgradeError);
          rejectUpgrade(socket, 429, "Too Many Requests");
          return;
        }
        trackedGuestIp = clientIp;
        guestSocketsByIp.set(clientIp, currentCount + 1);
      }

      if (socket.destroyed) {
        if (trackedGuestIp) {
          const next = (guestSocketsByIp.get(trackedGuestIp) ?? 1) - 1;
          if (next <= 0) guestSocketsByIp.delete(trackedGuestIp);
          else guestSocketsByIp.set(trackedGuestIp, next);
        }
        return;
      }

      const conn: RawWebSocketConnection | null = upgradeToWebSocket(
        req,
        socket,
        head,
        {
          allowedOrigins: deps.corsOrigins,
          hub: wsHub,
        },
      );
      socket.off("error", ignorePreUpgradeError);
      if (!conn) {
        if (trackedGuestIp) {
          const next = (guestSocketsByIp.get(trackedGuestIp) ?? 1) - 1;
          if (next <= 0) guestSocketsByIp.delete(trackedGuestIp);
          else guestSocketsByIp.set(trackedGuestIp, next);
        }
        return;
      }

      const channelUnsubs = new Map<string, () => void>();
      const offerTimers = new Map<string, ReturnType<typeof setTimeout>>();
      const seenDriverIds = new Set<string>();
      let lastPingAtMs = 0;
      let lastSubscribeAtMs = 0;
      let lastObservedDriverStatus: DriverStatus | null = null;
      let subscriptionSeq = 0;

      let activeSub: {
        countryCode: string;
        lat: number;
        lng: number;
        radiusKm: number;
        trackDriverId: string | null;
      } | null = null;

      const clearOfferTimer = (dispatchId: string) => {
        const timer = offerTimers.get(dispatchId);
        if (timer) {
          clearTimeout(timer);
          offerTimers.delete(dispatchId);
        }
      };

      const canViewDispatchBroadcast =
        identity.mode === "AUTH" &&
        (identity.role === "OPS_ADMIN" ||
          identity.role === "DRIVER" ||
          identity.role === "HOSPITAL_ADMIN" ||
          identity.role === "CLINIC_STAFF");

      const scheduleOfferExpiryTimer = (
        dispatchId: string,
        countryCode: string,
        expiresAtMs: number,
        offerWindowSeconds: number,
      ) => {
        if (!conn.isOpen || identity.mode !== "AUTH" || !identity.sub) return;
        const driverId = identity.sub;
        const driverRole = identity.role;
        clearOfferTimer(dispatchId);
        const delayMs = Math.max(25, expiresAtMs - Date.now());
        const timer = setTimeout(() => {
          offerTimers.delete(dispatchId);
          if (!conn.isOpen) return;
          void (async () => {
            const check = await deps.pool.query<{ status: string }>(
              `SELECT status FROM dispatch_requests WHERE id = $1 LIMIT 1`,
              [dispatchId],
            );
            if (!conn.isOpen || check.rows[0]?.status !== "REQUESTED") {
              return;
            }
            const autoRes = await markDriverOfferAutoRefused(
              deps.redis,
              driverId,
              dispatchId,
            );
            if (!autoRes.wasAutoExpired || !conn.isOpen) {
              return;
            }
            if (autoRes.newlyExpired) {
              await appendAuditLog(deps.pool, {
                countryCode,
                actorId: driverId,
                actorRole: driverRole,
                action: "DISPATCH_AUTO_REFUSED_TIMEOUT",
                resourceType: "dispatch_request",
                resourceId: dispatchId,
                metadata: {
                  offerWindowSeconds,
                  reason: "AUTO_TIMEOUT_60S",
                },
              }).catch(() => undefined);
            }
            conn.sendJson({
              type: "dispatch.offer_expired",
              dispatchId,
              reason: "AUTO_TIMEOUT_60S",
              expiredAtIso: new Date().toISOString(),
            });
          })().catch(() => undefined);
        }, delayMs);
        timer.unref?.();
        offerTimers.set(dispatchId, timer);
      };

      const hydrateDriverOfferTimers = async () => {
        if (!conn.isOpen || identity.mode !== "AUTH" || identity.role !== "DRIVER") {
          return;
        }
        const driverId = identity.sub;
        const offDuty = await isDriverOffDuty(deps.redis, driverId).catch(
          () => false,
        );
        if (!conn.isOpen) return;
        if (offDuty) {
          lastObservedDriverStatus = "OFF_DUTY";
          return;
        }

        const activeTrip = await deps.pool
          .query<{ id: string }>(
            `SELECT id FROM dispatch_requests
             WHERE driver_user_id = $1
               AND status IN ('ASSIGNED', 'EN_ROUTE', 'ARRIVED')
             LIMIT 1`,
            [driverId],
          )
          .catch(() => null);
        if (!conn.isOpen) return;
        if (activeTrip && activeTrip.rowCount && activeTrip.rowCount > 0) {
          lastObservedDriverStatus = "EN_ROUTE";
          return;
        }
        lastObservedDriverStatus = "AVAILABLE";

        const openRequests = await listDispatchRequestsScoped(
          deps.pool,
          { status: "REQUESTED", limit: 25 },
          {
            userId: driverId,
            role: identity.role,
            countryCode: identity.countryCode,
          },
        ).catch(() => []);
        if (!conn.isOpen) return;

        for (const item of openRequests) {
          if (!conn.isOpen || item.status !== "REQUESTED") continue;
          const offer = await ensureDriverOfferWindow(
            deps.redis,
            driverId,
            item.id,
            offerTtlMs,
          ).catch(() => null);
          if (!conn.isOpen || !offer) continue;
          if (offer.status === "ACTIVE") {
            scheduleOfferExpiryTimer(
              item.id,
              item.countryCode,
              offer.expiresAtMs,
              offer.offerWindowSeconds,
            );
          } else if (offer.status === "EXPIRED") {
            if (offer.newlyExpired) {
              await appendAuditLog(deps.pool, {
                countryCode: item.countryCode,
                actorId: driverId,
                actorRole: identity.role,
                action: "DISPATCH_AUTO_REFUSED_TIMEOUT",
                resourceType: "dispatch_request",
                resourceId: item.id,
                metadata: {
                  offerWindowSeconds: Math.max(1, Math.ceil(offerTtlMs / 1000)),
                  reason: "AUTO_TIMEOUT_60S",
                },
              }).catch(() => undefined);
            }
            conn.sendJson({
              type: "dispatch.offer_expired",
              dispatchId: item.id,
              reason: "AUTO_TIMEOUT_60S",
              expiredAtIso: new Date().toISOString(),
            });
          }
        }
      };

      const handleGeoLocationMessage = (rawMessage: string) => {
        if (!conn.isOpen || !activeSub) return;
        try {
          const parsed = DispatchStreamEventSchema.safeParse(
            JSON.parse(rawMessage),
          );
          if (!parsed.success || parsed.data.type !== "driver.location") {
            return;
          }
          const driver = parsed.data.driver;

          if (
            identity.mode === "AUTH" &&
            identity.role === "DRIVER" &&
            driver.driverId === identity.sub
          ) {
            const prevStatus = lastObservedDriverStatus;
            const nextStatus = driver.status;
            lastObservedDriverStatus = nextStatus;
            if (nextStatus === "OFF_DUTY") {
              for (const timer of offerTimers.values()) {
                clearTimeout(timer);
              }
              offerTimers.clear();
            } else if (nextStatus === "AVAILABLE" && prevStatus !== "AVAILABLE") {
              void hydrateDriverOfferTimers().catch(() => undefined);
            }
          }

          const distKm = Number(
            haversineDistanceKm(
              activeSub.lat,
              activeSub.lng,
              driver.lat,
              driver.lng,
            ).toFixed(3),
          );
          const isTrackedDriver =
            activeSub.trackDriverId !== null &&
            driver.driverId === activeSub.trackDriverId;
          const isLocal = distKm <= activeSub.radiusKm * 1.25;
          const isRemovalOfSeen =
            driver.status === "OFF_DUTY" && seenDriverIds.has(driver.driverId);

          if (!isTrackedDriver && !isLocal && !isRemovalOfSeen) {
            return;
          }

          if (driver.status === "OFF_DUTY") {
            seenDriverIds.delete(driver.driverId);
          } else {
            seenDriverIds.add(driver.driverId);
          }

          conn.sendJson({
            type: "driver.location",
            driver: {
              ...driver,
              distanceKm: distKm,
            },
          });
        } catch {
          // Ignore malformed location frame
        }
      };

      const handleDispatchChannelMessage = (rawMessage: string) => {
        if (!conn.isOpen || identity.mode !== "AUTH") return;
        try {
          const parsed = DispatchStreamEventSchema.safeParse(
            JSON.parse(rawMessage),
          );
          if (!parsed.success) return;

          // Geo/direct channels already handle location events strictly scoped to the viewer
          if (parsed.data.type === "driver.location") {
            return;
          }

          if (parsed.data.type === "dispatch.updated") {
            const isPatientRole =
              identity.role === "PATIENT" || identity.role === "CAREGIVER";
            if (isPatientRole) {
              if (parsed.data.dispatch.patientUserId !== identity.sub) {
                return;
              }
            } else if (!canViewDispatchBroadcast) {
              return;
            }

            if (identity.role === "DRIVER") {
              const dispatch: DispatchRequestSummary = parsed.data.dispatch;
              if (dispatch.status !== "REQUESTED") {
                clearOfferTimer(dispatch.id);
                conn.sendJson(parsed.data);
                return;
              }

              void (async () => {
                if (!conn.isOpen || !identity.sub) return;
                const offDuty = await isDriverOffDuty(
                  deps.redis,
                  identity.sub,
                ).catch(() => false);
                if (!conn.isOpen || offDuty) {
                  return;
                }
                const activeTrip = await deps.pool
                  .query<{ id: string }>(
                    `SELECT id FROM dispatch_requests
                     WHERE driver_user_id = $1
                       AND status IN ('ASSIGNED', 'EN_ROUTE', 'ARRIVED')
                     LIMIT 1`,
                    [identity.sub],
                  )
                  .catch(() => null);
                if (
                  !conn.isOpen ||
                  (activeTrip && activeTrip.rowCount && activeTrip.rowCount > 0)
                ) {
                  return;
                }

                const offer = await ensureDriverOfferWindow(
                  deps.redis,
                  identity.sub,
                  dispatch.id,
                  offerTtlMs,
                ).catch(() => null);
                if (!conn.isOpen) return;
                if (!offer) {
                  conn.sendJson(parsed.data);
                  return;
                }
                if (offer.status === "DECLINED") {
                  return;
                }
                if (offer.status === "EXPIRED") {
                  if (offer.newlyExpired) {
                    await appendAuditLog(deps.pool, {
                      countryCode: dispatch.countryCode,
                      actorId: identity.sub,
                      actorRole: identity.role,
                      action: "DISPATCH_AUTO_REFUSED_TIMEOUT",
                      resourceType: "dispatch_request",
                      resourceId: dispatch.id,
                      metadata: {
                        offerWindowSeconds: Math.max(
                          1,
                          Math.ceil(offerTtlMs / 1000),
                        ),
                        reason: "AUTO_TIMEOUT_60S",
                      },
                    }).catch(() => undefined);
                  }
                  return;
                }

                conn.sendJson({
                  type: "dispatch.updated",
                  dispatch: {
                    ...dispatch,
                    offerExpiresAtIso: offer.offerExpiresAtIso,
                    offerWindowSeconds: offer.offerWindowSeconds,
                    offerRemainingMs: offer.offerRemainingMs,
                  },
                });

                scheduleOfferExpiryTimer(
                  dispatch.id,
                  dispatch.countryCode,
                  offer.expiresAtMs,
                  offer.offerWindowSeconds,
                );
              })().catch(() => undefined);
              return;
            }
          }

          conn.sendJson(parsed.data);
        } catch {
          // Ignore malformed dispatch frame
        }
      };

      const canTrackDriver = async (targetDriverId: string): Promise<boolean> => {
        if (identity.mode !== "AUTH") {
          return false;
        }
        if (identity.role === "OPS_ADMIN") {
          return true;
        }
        if (identity.role === "DRIVER") {
          return identity.sub === targetDriverId;
        }
        if (
          identity.role === "CLINIC_STAFF" ||
          identity.role === "HOSPITAL_ADMIN"
        ) {
          if (
            !identity.credentialVerified ||
            identity.accountStatus !== "ACTIVE"
          ) {
            return false;
          }
          const driverRes = await deps.pool.query<{ id: string }>(
            `SELECT id
             FROM users
             WHERE id = $1 AND role = 'DRIVER' AND country_code = $2
             LIMIT 1`,
            [targetDriverId, identity.countryCode],
          );
          return (driverRes.rowCount ?? 0) > 0;
        }
        if (identity.role === "PATIENT" || identity.role === "CAREGIVER") {
          const activeAssignment = await deps.pool.query<{ allowed: boolean }>(
            `SELECT (
               EXISTS (
                 SELECT 1 FROM dispatch_requests
                 WHERE driver_user_id = $1
                   AND patient_user_id = $2
                   AND status IN ('ASSIGNED', 'EN_ROUTE', 'ARRIVED')
               )
               OR EXISTS (
                 SELECT 1
                 FROM pharmacy_orders po
                 JOIN dispatch_requests dr ON dr.id = po.dispatch_request_id
                 WHERE dr.driver_user_id = $1
                   AND po.patient_user_id = $2
                   AND po.status IN ('PAID', 'PREPARING', 'OUT_FOR_DELIVERY')
                   AND dr.status IN ('ASSIGNED', 'EN_ROUTE', 'ARRIVED')
               )
             ) AS "allowed"`,
            [targetDriverId, identity.sub],
          );
          return Boolean(activeAssignment.rows[0]?.allowed);
        }
        return false;
      };

      const applySubscription = async (subMsg: {
        countryCode: string;
        lat: number;
        lng: number;
        radiusKm: number;
        trackDriverId?: string | undefined;
      }) => {
        const seq = ++subscriptionSeq;
        const isConsumer =
          identity.mode === "GUEST" ||
          identity.role === "PATIENT" ||
          identity.role === "CAREGIVER";
        const clampedRadiusKm = isConsumer
          ? Math.min(25, Math.max(1, subMsg.radiusKm))
          : Math.min(50, Math.max(1, subMsg.radiusKm));
        const targetCountry =
          identity.mode === "GUEST" || identity.role === "OPS_ADMIN"
            ? subMsg.countryCode
            : identity.countryCode;

        let authorizedTrackDriverId: string | null = null;
        if (subMsg.trackDriverId) {
          const allowed = await canTrackDriver(subMsg.trackDriverId);
          if (!conn.isOpen || seq !== subscriptionSeq) return;
          if (!allowed) {
            conn.sendJson({
              type: "error",
              error: "TRACK_DRIVER_FORBIDDEN",
            });
            return;
          }
          authorizedTrackDriverId = subMsg.trackDriverId;
        }

        activeSub = {
          countryCode: targetCountry,
          lat: subMsg.lat,
          lng: subMsg.lng,
          radiusKm: clampedRadiusKm,
          trackDriverId: authorizedTrackDriverId,
        };

        const cells = getSpatialCellsForArea(
          subMsg.lat,
          subMsg.lng,
          clampedRadiusKm,
          25,
        );
        const desiredChannels = new Map<string, (raw: string) => void>();
        for (const cell of cells) {
          desiredChannels.set(
            driverGeoCellChannel(targetCountry, cell),
            handleGeoLocationMessage,
          );
        }
        if (authorizedTrackDriverId) {
          desiredChannels.set(
            driverDirectChannel(targetCountry, authorizedTrackDriverId),
            handleGeoLocationMessage,
          );
        }
        if (identity.mode === "AUTH") {
          desiredChannels.set(
            dispatchPubSubChannel(targetCountry),
            handleDispatchChannelMessage,
          );
        }

        // Remove stale channels no longer overlapping the user's area
        for (const [channel, unsub] of Array.from(channelUnsubs.entries())) {
          if (!desiredChannels.has(channel)) {
            unsub();
            channelUnsubs.delete(channel);
          }
        }

        // Subscribe only to newly entered cells/channels
        await Promise.all(
          Array.from(desiredChannels.entries()).map(async ([channel, handler]) => {
            if (channelUnsubs.has(channel) || !conn.isOpen || seq !== subscriptionSeq) {
              return;
            }
            const unsub = await pubsubHub.subscribe(channel, handler);
            if (!conn.isOpen || seq !== subscriptionSeq) {
              unsub();
              return;
            }
            channelUnsubs.set(channel, unsub);
          }),
        );

        if (!conn.isOpen || seq !== subscriptionSeq) return;

        const nearby = await findNearbyDrivers(deps.redis, {
          countryCode: targetCountry,
          lat: subMsg.lat,
          lng: subMsg.lng,
          radiusKm: clampedRadiusKm,
          limit: 35,
        });
        if (!conn.isOpen || seq !== subscriptionSeq) return;

        seenDriverIds.clear();
        for (const drv of nearby.drivers) {
          seenDriverIds.add(drv.driverId);
        }

        conn.sendJson({
          type: "drivers.snapshot",
          drivers: nearby.drivers,
          lat: subMsg.lat,
          lng: subMsg.lng,
          radiusKm: clampedRadiusKm,
          cellCount: cells.length,
          timestampIso: new Date().toISOString(),
        });
      };

      conn.onMessage((rawText) => {
        if (!conn.isOpen) return;
        let json: unknown;
        try {
          json = JSON.parse(rawText);
        } catch {
          conn.sendJson({ type: "error", error: "INVALID_JSON" });
          return;
        }
        const parsed = ClientWsMessageSchema.safeParse(json);
        if (!parsed.success) {
          conn.sendJson({ type: "error", error: "INVALID_WS_MESSAGE" });
          return;
        }

        const msg = parsed.data;
        if (msg.type === "ping") {
          conn.sendJson({ type: "pong", ts: Date.now() });
          return;
        }

        if (msg.type === "subscribe") {
          const nowMs = Date.now();
          if (nowMs - lastSubscribeAtMs < SUBSCRIBE_MIN_INTERVAL_MS) {
            return;
          }
          lastSubscribeAtMs = nowMs;
          void applySubscription(msg).catch(() => {
            if (conn.isOpen) {
              conn.sendJson({ type: "error", error: "SUBSCRIBE_FAILED" });
            }
          });
          return;
        }

        if (msg.type === "driver.ping") {
          if (identity.mode !== "AUTH" || identity.role !== "DRIVER") {
            conn.sendJson({ type: "error", error: "FORBIDDEN_DRIVER_PING" });
            return;
          }
          const driverId = identity.sub;
          const driverCountry = identity.countryCode;
          const nowMs = Date.now();
          if (nowMs - lastPingAtMs < 1500) {
            return;
          }
          lastPingAtMs = nowMs;

          void (async () => {
            if (msg.status === "OFF_DUTY") {
              const activeTripRes = await deps.pool.query<{ id: string }>(
                `SELECT id
                 FROM dispatch_requests
                 WHERE driver_user_id = $1
                   AND status IN ('ASSIGNED', 'EN_ROUTE', 'ARRIVED')
                 LIMIT 1`,
                [driverId],
              );
              if (activeTripRes.rowCount && activeTripRes.rowCount > 0) {
                conn.sendJson({
                  type: "error",
                  error: "ACTIVE_MISSION_DUTY_LOCK",
                });
                return;
              }
            }

            const marker = await upsertDriverLocation(deps.redis, {
              driverId,
              countryCode: driverCountry,
              lat: msg.lat,
              lng: msg.lng,
              headingDeg: msg.headingDeg,
              status: msg.status,
            });
            if (msg.status === "OFF_DUTY") {
              lastObservedDriverStatus = "OFF_DUTY";
              for (const timer of offerTimers.values()) {
                clearTimeout(timer);
              }
              offerTimers.clear();
            }
            if (conn.isOpen) {
              conn.sendJson({ type: "driver.ping.ack", driver: marker });
            }
          })().catch(() => {
            if (conn.isOpen) {
              conn.sendJson({ type: "error", error: "DRIVER_PING_FAILED" });
            }
          });
        }
      });

      conn.onClose(() => {
        if (trackedGuestIp) {
          const next = (guestSocketsByIp.get(trackedGuestIp) ?? 1) - 1;
          if (next <= 0) guestSocketsByIp.delete(trackedGuestIp);
          else guestSocketsByIp.set(trackedGuestIp, next);
        }
        for (const unsub of channelUnsubs.values()) {
          unsub();
        }
        channelUnsubs.clear();
        for (const timer of offerTimers.values()) {
          clearTimeout(timer);
        }
        offerTimers.clear();
      });

      conn.sendJson({
        type: "ws.ready",
        mode: identity.mode,
        role: identity.role,
        countryCode: identity.countryCode,
        timestampIso: new Date().toISOString(),
      });

      if (identity.mode === "AUTH" && identity.role === "DRIVER") {
        void hydrateDriverOfferTimers().catch(() => undefined);
      }
    })().catch(() => {
      if (!socket.destroyed) {
        rejectUpgrade(socket, 500, "Internal Server Error");
      }
    });
  });
}
