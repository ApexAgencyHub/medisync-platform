import crypto from "node:crypto";
import http from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Redis } from "ioredis";
import type { Pool } from "pg";
import type {
  AdminAuditListResponse,
  AdminUsersListResponse,
  AuthResponse,
  DirectoryDoctorsResponse,
  DirectoryDriversResponse,
  DirectoryPatientsResponse,
  DispatchRequestSummary,
  MedicalInvoiceSummary,
  PharmacyOrderResponse,
  PharmacyProductResponse,
  PrescriptionResponse,
  PrescriptionsListResponse,
  RequestVerificationCodeResponse,
} from "@medisync/contracts";
import { buildApiServer } from "../server.js";
import {
  isDevOtpPreviewEnabled,
  isDevSeedAllowed,
  isOpenMetricsAllowed,
  loadApiEnv,
} from "./env.js";
import { createDbPool } from "./db/pool.js";
import { runMigrations } from "./db/migrate.js";
import { createRedisClient } from "./redis/client.js";
import { hashPassword } from "../features/foundation/index.js";
import {
  driverDirectChannel,
  driverGeoCellChannel,
} from "../features/maps-dispatch/redis-geo.js";

const DEFAULT_TEST_DB_URL =
  "postgresql://medisync:medisync_dev_password@127.0.0.1:5433/medisync";
const DEFAULT_TEST_REDIS_URL = "redis://127.0.0.1:6380";
const TEST_AUTH_SECRET =
  process.env.AUTH_SECRET ??
  "medisync-ci-ephemeral-test-secret-minimum-32-chars";

describe("security regressions: C1-C3, H1-H8, M6-M7", () => {
  let pool: Pool;
  let redis: Redis;
  let app: FastifyInstance;
  let baseHttpUrl: string;
  let baseWsUrl: string;

  const runSuffix = crypto.randomBytes(4).toString("hex");
  const licenseBase = Math.floor(500000 + crypto.randomInt(0, 400000));
  const createdUserIds: string[] = [];
  const createdFacilityIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdRxIds: string[] = [];
  const createdInvoiceIds: string[] = [];
  const createdPolicyIds: string[] = [];
  const createdDispatchIds: string[] = [];
  const createdScheduleIds: string[] = [];
  const createdAppointmentIds: string[] = [];
  const redisKeysToDelete: string[] = [];

  const googleMockEmail = `google-prehijack-${runSuffix}@medisync.test`;
  const googleMockSub = `google-sub-${runSuffix}`;

  beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL ?? DEFAULT_TEST_DB_URL;
    const redisUrl = process.env.REDIS_URL ?? DEFAULT_TEST_REDIS_URL;
    pool = createDbPool(databaseUrl);
    redis = createRedisClient(redisUrl);
    await runMigrations(pool);

    app = await buildApiServer({
      databaseUrl,
      redisUrl,
      authSecret: TEST_AUTH_SECRET,
      corsOrigins: ["http://127.0.0.1:3000"],
      pool,
      redis,
      runDbMigrations: false,
      allowSimulatedPayments: false,
      trustProxy: false,
      googleClientId: "test-google-client-id",
      googleTokenVerifier: async (idToken: string) => {
        if (idToken === "valid-google-test-id-token-min20") {
          return {
            sub: googleMockSub,
            email: googleMockEmail,
            emailVerified: true,
            fullName: "Google Verified Victim",
          };
        }
        return null;
      },
    });
    baseHttpUrl = await app.listen({ port: 0, host: "127.0.0.1" });
    baseWsUrl = baseHttpUrl.replace(/^http/, "ws");
  });

  afterAll(async () => {
    for (const key of redisKeysToDelete) {
      await redis.del(key).catch(() => undefined);
    }
    if (createdOrderIds.length > 0) {
      await pool.query(
        "DELETE FROM pharmacy_orders WHERE id = ANY($1::uuid[])",
        [createdOrderIds],
      );
    }
    if (createdProductIds.length > 0) {
      await pool.query(
        "DELETE FROM pharmacy_products WHERE id = ANY($1::uuid[])",
        [createdProductIds],
      );
    }
    if (createdInvoiceIds.length > 0) {
      await pool.query(
        "DELETE FROM medical_invoices WHERE id = ANY($1::uuid[])",
        [createdInvoiceIds],
      );
    }
    if (createdPolicyIds.length > 0) {
      await pool.query(
        "DELETE FROM patient_insurance_policies WHERE id = ANY($1::uuid[])",
        [createdPolicyIds],
      );
    }
    if (createdRxIds.length > 0) {
      await pool.query("DELETE FROM prescriptions WHERE id = ANY($1::uuid[])", [
        createdRxIds,
      ]);
    }
    if (createdAppointmentIds.length > 0) {
      await pool.query("DELETE FROM appointments WHERE id = ANY($1::uuid[])", [
        createdAppointmentIds,
      ]);
    }
    if (createdScheduleIds.length > 0) {
      await pool.query(
        "DELETE FROM doctor_schedules WHERE id = ANY($1::uuid[])",
        [createdScheduleIds],
      );
    }
    if (createdDispatchIds.length > 0) {
      await pool.query(
        "DELETE FROM dispatch_requests WHERE id = ANY($1::uuid[])",
        [createdDispatchIds],
      );
    }
    if (createdUserIds.length > 0) {
      await pool.query(
        "DELETE FROM user_media_documents WHERE user_id = ANY($1::uuid[])",
        [createdUserIds],
      );
      await pool.query(
        "DELETE FROM patient_medical_profiles WHERE user_id = ANY($1::uuid[])",
        [createdUserIds],
      );
      await pool.query(
        "DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])",
        [createdUserIds],
      );
      await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [
        createdUserIds,
      ]);
    }
    if (createdFacilityIds.length > 0) {
      await pool.query("DELETE FROM facilities WHERE id = ANY($1::uuid[])", [
        createdFacilityIds,
      ]);
    }
    await app.close();
    await redis.quit();
    await pool.end();
  });

  async function seedUser(input: {
    email: string;
    role: string;
    countryCode?: string;
    facilityId?: string | null;
    credentialVerified?: boolean;
    accountStatus?: "ACTIVE" | "PENDING_APPROVAL";
    emailVerified?: boolean;
    phone?: string | null;
    phoneVerified?: boolean;
  }): Promise<AuthResponse> {
    const password = "StrongPassword!123";
    const passwordHash = await hashPassword(password);
    const res = await pool.query<{ id: string }>(
      `INSERT INTO users (
         email, password_hash, full_name, role, country_code, facility_id,
         account_status, credential_verified, email_verified, phone, phone_verified
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        input.email,
        passwordHash,
        `SecReg ${input.role} ${runSuffix}`,
        input.role,
        input.countryCode ?? "MA",
        input.facilityId ?? null,
        input.accountStatus ?? "ACTIVE",
        input.credentialVerified ?? true,
        input.emailVerified ?? true,
        input.phone ?? null,
        input.phoneVerified ?? false,
      ],
    );
    const id = res.rows[0]!.id;
    createdUserIds.push(id);
    const login = await app.inject({
      method: "POST",
      url: "/v1/auth/login",
      payload: { email: input.email, password },
    });
    expect(login.statusCode).toBe(200);
    return login.json<AuthResponse>();
  }

  async function seedFacility(input: {
    ownerUserId: string;
    kind: "HOSPITAL" | "CLINIC" | "PHARMACY" | "DIAGNOSTIC_LAB";
    name: string;
    licenseNumber: string;
    countryCode?: string;
  }): Promise<string> {
    const res = await pool.query<{ id: string }>(
      `INSERT INTO facilities (
         country_code, kind, name, license_number, verification_status,
         location, lat, lng, address, owner_user_id, open_status
       )
       VALUES (
         $1, $2, $3, $4, 'VERIFIED',
         ST_SetSRID(ST_MakePoint(-7.61, 33.58), 4326)::geography, 33.58, -7.61,
         'Casablanca Security Ave', $5, 'OPEN'
       )
       RETURNING id`,
      [
        input.countryCode ?? "MA",
        input.kind,
        input.name,
        input.licenseNumber,
        input.ownerUserId,
      ],
    );
    const id = res.rows[0]!.id;
    createdFacilityIds.push(id);
    return id;
  }

  it("C1 + H7: blocks unauthenticated VERIFY_PHONE overwrite, phone-OTP takeover of unverified phone, and Google OAuth takeover of unverified email", async () => {
    const victimEmail = `c1-victim-${runSuffix}@medisync.test`;
    const victimStoredPhone = `+212661${String(licenseBase).slice(0, 6)}`;
    const attackerPhone = `+212662${String(licenseBase).slice(0, 6)}`;
    redisKeysToDelete.push(
      `medisync:otp:rl:VERIFY_PHONE:${victimEmail}`,
      `medisync:phone_otp:rl:${victimStoredPhone}`,
    );

    const victim = await seedUser({
      email: victimEmail,
      role: "PATIENT",
      phone: victimStoredPhone,
      phoneVerified: false,
      emailVerified: true,
    });

    // C1: Unauthenticated attacker tries to issue VERIFY_PHONE to attackerPhone for victimEmail -> 403
    const hijackReq = await app.inject({
      method: "POST",
      url: "/v1/auth/verification/request",
      payload: {
        email: victimEmail,
        purpose: "VERIFY_PHONE",
        phone: attackerPhone,
      },
    });
    expect(hijackReq.statusCode).toBe(403);

    // Account with NO stored phone also rejects unauthenticated VERIFY_PHONE -> 403
    const noPhoneEmail = `c1-nophone-${runSuffix}@medisync.test`;
    await seedUser({
      email: noPhoneEmail,
      role: "PATIENT",
      phone: null,
      phoneVerified: false,
    });
    const noPhoneReq = await app.inject({
      method: "POST",
      url: "/v1/auth/verification/request",
      payload: {
        email: noPhoneEmail,
        purpose: "VERIFY_PHONE",
        phone: attackerPhone,
      },
    });
    expect(noPhoneReq.statusCode).toBe(403);

    // H7a: Phone-OTP login MUST reject existing account whose phone_verified is FALSE
    const otpTakeoverReq = await app.inject({
      method: "POST",
      url: "/v1/auth/phone/request-otp",
      payload: { phone: victimStoredPhone },
    });
    expect(otpTakeoverReq.statusCode).toBe(403);
    expect(otpTakeoverReq.json<{ error: string }>().error).toBe(
      "PHONE_NOT_VERIFIED",
    );

    // Authenticated owner CAN verify their phone -> phone_verified becomes TRUE
    const authPhoneReq = await app.inject({
      method: "POST",
      url: "/v1/auth/verification/request",
      headers: { authorization: `Bearer ${victim.token}` },
      payload: {
        email: victimEmail,
        purpose: "VERIFY_PHONE",
        phone: victimStoredPhone,
      },
    });
    expect(authPhoneReq.statusCode).toBe(200);
    const code = authPhoneReq.json<RequestVerificationCodeResponse>().devPreviewCode!;
    const authPhoneConfirm = await app.inject({
      method: "POST",
      url: "/v1/auth/verification/confirm",
      headers: { authorization: `Bearer ${victim.token}` },
      payload: {
        email: victimEmail,
        purpose: "VERIFY_PHONE",
        phone: victimStoredPhone,
        code,
      },
    });
    expect(authPhoneConfirm.statusCode).toBe(200);
    expect(
      authPhoneConfirm.json<{ user: AuthResponse["user"] }>().user.phoneVerified,
    ).toBe(true);

    // H7b: Google OAuth MUST NOT log into a pre-created unverified password account
    const preCreated = await seedUser({
      email: googleMockEmail,
      role: "PATIENT",
      emailVerified: false,
    });
    const googleBlocked = await app.inject({
      method: "POST",
      url: "/v1/auth/google",
      payload: {
        idToken: "valid-google-test-id-token-min20",
        countryCode: "MA",
      },
    });
    expect(googleBlocked.statusCode).toBe(403);
    expect(googleBlocked.json<{ error: string }>().error).toBe(
      "EMAIL_NOT_VERIFIED",
    );

    // Once email is verified, Google OAuth links cleanly
    await pool.query(`UPDATE users SET email_verified = TRUE WHERE id = $1`, [
      preCreated.user.id,
    ]);
    const googleAllowed = await app.inject({
      method: "POST",
      url: "/v1/auth/google",
      payload: {
        idToken: "valid-google-test-id-token-min20",
        countryCode: "MA",
      },
    });
    expect(googleAllowed.statusCode).toBe(200);
    expect(googleAllowed.json<AuthResponse>().user.id).toBe(preCreated.user.id);
  });

  it("C2: blocks patient/caregiver invoice self-payment on all methods, enforces 402 on CARD/MOBILE_WALLET without PSP, and scopes staff payment to facility", async () => {
    const ops = await seedUser({
      email: `c2-ops-${runSuffix}@medisync.test`,
      role: "OPS_ADMIN",
    });
    const clinicA = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "CLINIC",
      name: `C2 Clinic A ${runSuffix}`,
      licenseNumber: `MA-C2A-${licenseBase}`,
    });
    const clinicB = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "CLINIC",
      name: `C2 Clinic B ${runSuffix}`,
      licenseNumber: `MA-C2B-${licenseBase}`,
    });
    const staffA = await seedUser({
      email: `c2-staff-a-${runSuffix}@medisync.test`,
      role: "CLINIC_STAFF",
      facilityId: clinicA,
      credentialVerified: true,
    });
    const staffB = await seedUser({
      email: `c2-staff-b-${runSuffix}@medisync.test`,
      role: "CLINIC_STAFF",
      facilityId: clinicB,
      credentialVerified: true,
    });
    const patient = await seedUser({
      email: `c2-pat-${runSuffix}@medisync.test`,
      role: "PATIENT",
    });
    const caregiver = await seedUser({
      email: `c2-cg-${runSuffix}@medisync.test`,
      role: "CAREGIVER",
    });

    const invRes = await app.inject({
      method: "POST",
      url: "/v1/billing/invoices",
      headers: { authorization: `Bearer ${ops.token}` },
      payload: {
        patientUserId: patient.user.id,
        facilityId: clinicA,
        sourceType: "SERVICE",
        description: "C2 Security Billing Check",
        subtotalMinor: 30000,
        idempotencyKey: `c2-idem-${runSuffix}`,
      },
    });
    expect(invRes.statusCode).toBe(201);
    const inv = invRes.json<{ invoice: MedicalInvoiceSummary }>().invoice;
    createdInvoiceIds.push(inv.id);

    // Patient and caregiver blocked across ALL 4 payment methods
    for (const method of [
      "CASH_ON_VISIT",
      "INSURANCE_DIRECT",
      "MOBILE_WALLET",
      "CARD",
    ] as const) {
      const patPay = await app.inject({
        method: "POST",
        url: `/v1/billing/invoices/${inv.id}/pay`,
        headers: { authorization: `Bearer ${patient.token}` },
        payload: { paymentMethod: method },
      });
      expect(patPay.statusCode).toBe(403);

      const cgPay = await app.inject({
        method: "POST",
        url: `/v1/billing/invoices/${inv.id}/pay`,
        headers: { authorization: `Bearer ${caregiver.token}` },
        payload: { paymentMethod: method },
      });
      expect(cgPay.statusCode).toBe(403);
    }

    // Wrong-facility verified staff blocked (403)
    const wrongFacilityPay = await app.inject({
      method: "POST",
      url: `/v1/billing/invoices/${inv.id}/pay`,
      headers: { authorization: `Bearer ${staffB.token}` },
      payload: { paymentMethod: "CASH_ON_VISIT" },
    });
    expect(wrongFacilityPay.statusCode).toBe(403);

    // CARD and MOBILE_WALLET return 402 PAYMENT_PROVIDER_REQUIRED when simulated payments are disabled
    for (const electronicMethod of ["CARD", "MOBILE_WALLET"] as const) {
      const cardRes = await app.inject({
        method: "POST",
        url: `/v1/billing/invoices/${inv.id}/pay`,
        headers: { authorization: `Bearer ${staffA.token}` },
        payload: { paymentMethod: electronicMethod },
      });
      expect(cardRes.statusCode).toBe(402);
      expect(cardRes.json<{ error: string }>().error).toBe(
        "PAYMENT_PROVIDER_REQUIRED",
      );
    }

    // Correct-facility verified staff succeeds with CASH_ON_VISIT
    const cashRes = await app.inject({
      method: "POST",
      url: `/v1/billing/invoices/${inv.id}/pay`,
      headers: { authorization: `Bearer ${staffA.token}` },
      payload: { paymentMethod: "CASH_ON_VISIT", paymentReference: "DESK-01" },
    });
    expect(cashRes.statusCode).toBe(200);
    expect(cashRes.json<{ invoice: MedicalInvoiceSummary }>().invoice.status).toBe(
      "PAID",
    );

    // H4: Cross-facility CLINIC_STAFF (staffB) cannot publish schedules at Clinic A
    const docA = await seedUser({
      email: `c2-doc-a-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      facilityId: clinicA,
      credentialVerified: true,
    });
    const crossClinicSched = await app.inject({
      method: "POST",
      url: "/v1/booking/schedules",
      headers: { authorization: `Bearer ${staffB.token}` },
      payload: {
        doctorUserId: docA.user.id,
        facilityId: clinicA,
        dayOfWeek: 2,
        startTimeUtc: "09:00",
        endTimeUtc: "11:00",
        slotDurationMinutes: 30,
        visitMode: "IN_PERSON",
      },
    });
    expect(crossClinicSched.statusCode).toBe(403);
  });

  it("C3 + H1 + H4: enforces active verified insurance policy on INSURANCE_COPAY, blocks non-patient Rx orders & Rx reuse, and scopes pharmacist/driver order mutations", async () => {
    const ops = await seedUser({
      email: `c3-ops-${runSuffix}@medisync.test`,
      role: "OPS_ADMIN",
    });
    const pharmFacA = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "PHARMACY",
      name: `C3 Pharmacy A ${runSuffix}`,
      licenseNumber: `MA-C3A-${licenseBase}`,
    });
    const pharmFacB = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "PHARMACY",
      name: `C3 Pharmacy B ${runSuffix}`,
      licenseNumber: `MA-C3B-${licenseBase}`,
    });
    const pharmA = await seedUser({
      email: `c3-pharm-a-${runSuffix}@medisync.test`,
      role: "PHARMACIST",
      facilityId: pharmFacA,
      credentialVerified: true,
    });
    const pharmB = await seedUser({
      email: `c3-pharm-b-${runSuffix}@medisync.test`,
      role: "PHARMACIST",
      facilityId: pharmFacB,
      credentialVerified: true,
    });
    const doctor = await seedUser({
      email: `c3-doc-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      credentialVerified: true,
    });
    const patientA = await seedUser({
      email: `c3-pat-a-${runSuffix}@medisync.test`,
      role: "PATIENT",
    });
    const patientB = await seedUser({
      email: `c3-pat-b-${runSuffix}@medisync.test`,
      role: "PATIENT",
    });
    const driverAssigned = await seedUser({
      email: `c3-drv-1-${runSuffix}@medisync.test`,
      role: "DRIVER",
      credentialVerified: true,
    });
    const driverIntruder = await seedUser({
      email: `c3-drv-2-${runSuffix}@medisync.test`,
      role: "DRIVER",
      credentialVerified: true,
    });

    // H4: Pharmacist B cannot create products in Pharmacy A
    const crossPharmProd = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/products",
      headers: { authorization: `Bearer ${pharmB.token}` },
      payload: {
        facilityId: pharmFacA,
        sku: `CROSS-${runSuffix}`,
        name: "Unauthorized Product",
        category: "OTC_MEDICATION",
        requiresPrescription: false,
        priceMinor: 5000,
        stockQty: 5,
      },
    });
    expect(crossPharmProd.statusCode).toBe(403);

    // Pharmacist A creates OTC & Rx products
    const rxProdRes = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/products",
      headers: { authorization: `Bearer ${pharmA.token}` },
      payload: {
        facilityId: pharmFacA,
        sku: `RX-C3-${runSuffix}`,
        name: "Azithromycin 500mg",
        category: "PRESCRIPTION_RX",
        requiresPrescription: true,
        priceMinor: 12000,
        stockQty: 10,
      },
    });
    expect(rxProdRes.statusCode).toBe(201);
    const rxProd = rxProdRes.json<PharmacyProductResponse>().product;
    createdProductIds.push(rxProd.id);

    const otcProdRes = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/products",
      headers: { authorization: `Bearer ${pharmA.token}` },
      payload: {
        facilityId: pharmFacA,
        sku: `OTC-C3-${runSuffix}`,
        name: "Digital Blood Pressure Cuff",
        category: "MEDICAL_DEVICE",
        requiresPrescription: false,
        priceMinor: 25000,
        stockQty: 10,
      },
    });
    expect(otcProdRes.statusCode).toBe(201);
    const otcProd = otcProdRes.json<PharmacyProductResponse>().product;
    createdProductIds.push(otcProd.id);

    // Doctor issues Rx for patientA
    const rxRes = await app.inject({
      method: "POST",
      url: "/v1/clinical/prescriptions",
      headers: { authorization: `Bearer ${doctor.token}` },
      payload: {
        patientUserId: patientA.user.id,
        medications: [
          {
            name: "Azithromycin",
            dosage: "500mg",
            frequency: "Once daily",
            durationDays: 3,
          },
        ],
      },
    });
    expect(rxRes.statusCode).toBe(201);
    const rx = rxRes.json<PrescriptionResponse>().prescription;
    createdRxIds.push(rx.id);

    // H1a: Non-patient/caregiver role (DOCTOR) cannot place pharmacy orders (403)
    const doctorOrderRes = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/orders",
      headers: { authorization: `Bearer ${doctor.token}` },
      payload: {
        facilityId: pharmFacA,
        prescriptionId: rx.id,
        items: [{ productId: rxProd.id, quantity: 1 }],
        fulfillmentMode: "PHARMACY_PICKUP",
      },
    });
    expect(doctorOrderRes.statusCode).toBe(403);

    // H1b: Patient B cannot use Patient A's prescription (403)
    const stolenRxOrder = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/orders",
      headers: { authorization: `Bearer ${patientB.token}` },
      payload: {
        facilityId: pharmFacA,
        prescriptionId: rx.id,
        items: [{ productId: rxProd.id, quantity: 1 }],
        fulfillmentMode: "PHARMACY_PICKUP",
      },
    });
    expect(stolenRxOrder.statusCode).toBe(403);

    // H1c: Concurrent & sequential reuse of the same prescriptionId -> exactly one 201 and one 409 PRESCRIPTION_ALREADY_USED
    const [rxOrd1, rxOrd2] = await Promise.all([
      app.inject({
        method: "POST",
        url: "/v1/pharmacy/orders",
        headers: { authorization: `Bearer ${patientA.token}` },
        payload: {
          facilityId: pharmFacA,
          prescriptionId: rx.id,
          items: [{ productId: rxProd.id, quantity: 1 }],
          fulfillmentMode: "PHARMACY_PICKUP",
        },
      }),
      app.inject({
        method: "POST",
        url: "/v1/pharmacy/orders",
        headers: { authorization: `Bearer ${patientA.token}` },
        payload: {
          facilityId: pharmFacA,
          prescriptionId: rx.id,
          items: [{ productId: rxProd.id, quantity: 1 }],
          fulfillmentMode: "PHARMACY_PICKUP",
        },
      }),
    ]);
    expect([rxOrd1.statusCode, rxOrd2.statusCode].sort()).toEqual([201, 409]);
    const winnerRxOrd = (
      rxOrd1.statusCode === 201 ? rxOrd1 : rxOrd2
    ).json<PharmacyOrderResponse>().order;
    createdOrderIds.push(winnerRxOrd.id);
    const conflictRxOrd = rxOrd1.statusCode === 409 ? rxOrd1 : rxOrd2;
    expect(conflictRxOrd.json<{ error: string }>().error).toBe(
      "PRESCRIPTION_ALREADY_USED",
    );

    // C3: INSURANCE_COPAY with non-empty paymentReference MUST still check active VERIFIED policy (user_id column!) -> 400, NOT 200 or 500
    const copayNoPolicy = await app.inject({
      method: "POST",
      url: `/v1/pharmacy/orders/${winnerRxOrd.id}/confirm-payment`,
      headers: { authorization: `Bearer ${patientA.token}` },
      payload: {
        paymentMethod: "INSURANCE_COPAY",
        paymentReference: "FAKE-SPOOFED-REF-123",
      },
    });
    expect(copayNoPolicy.statusCode).toBe(400);
    expect(copayNoPolicy.json<{ error: string }>().error).toBe(
      "INSURANCE_POLICY_REQUIRED",
    );

    // Add a VERIFIED active policy for patientA -> INSURANCE_COPAY succeeds (200)
    const polRes = await pool.query<{ id: string }>(
      `INSERT INTO patient_insurance_policies (
         user_id, country_code, provider_name, policy_number, member_id,
         coverage_percent, verification_status, valid_until, is_primary
       )
       VALUES ($1, 'MA', 'CNOPS', $2, $3, 80, 'VERIFIED', '2029-12-31', TRUE)
       RETURNING id`,
      [patientA.user.id, `POL-C3-${runSuffix}`, `MEM-C3-${runSuffix}`],
    );
    createdPolicyIds.push(polRes.rows[0]!.id);

    const copayWithPolicy = await app.inject({
      method: "POST",
      url: `/v1/pharmacy/orders/${winnerRxOrd.id}/confirm-payment`,
      headers: { authorization: `Bearer ${patientA.token}` },
      payload: {
        paymentMethod: "INSURANCE_COPAY",
        paymentReference: "CNOPS-AUTH-999",
      },
    });
    expect(copayWithPolicy.statusCode).toBe(200);
    expect(
      copayWithPolicy.json<PharmacyOrderResponse>().order.status,
    ).toBe("PAID");

    // C3: CASH_ON_DELIVERY still works on courier order; H4: unassigned driver cannot mark DELIVERED
    const codOrderRes = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/orders",
      headers: { authorization: `Bearer ${patientA.token}` },
      payload: {
        facilityId: pharmFacA,
        items: [{ productId: otcProd.id, quantity: 1 }],
        fulfillmentMode: "COURIER_DELIVERY",
        deliveryAddress: "12 Rue Liberté, Casablanca",
        deliveryLat: 33.582,
        deliveryLng: -7.612,
      },
    });
    expect(codOrderRes.statusCode).toBe(201);
    const codOrder = codOrderRes.json<PharmacyOrderResponse>().order;
    createdOrderIds.push(codOrder.id);

    const codConfirm = await app.inject({
      method: "POST",
      url: `/v1/pharmacy/orders/${codOrder.id}/confirm-payment`,
      headers: { authorization: `Bearer ${patientA.token}` },
      payload: { paymentMethod: "CASH_ON_DELIVERY" },
    });
    expect(codConfirm.statusCode).toBe(200);
    const confirmedCod = codConfirm.json<PharmacyOrderResponse>().order;
    expect(confirmedCod.dispatchRequestId).toBeTruthy();
    createdDispatchIds.push(confirmedCod.dispatchRequestId!);

    // Pharmacist B cannot update Pharmacy A's order status (403)
    const crossPharmStatus = await app.inject({
      method: "PATCH",
      url: `/v1/pharmacy/orders/${codOrder.id}/status`,
      headers: { authorization: `Bearer ${pharmB.token}` },
      payload: { status: "PREPARING" },
    });
    expect(crossPharmStatus.statusCode).toBe(403);

    // Pharmacist A marks PREPARING -> driverAssigned claims dispatch -> driverIntruder blocked from marking DELIVERED (403)
    const prepRes = await app.inject({
      method: "PATCH",
      url: `/v1/pharmacy/orders/${codOrder.id}/status`,
      headers: { authorization: `Bearer ${pharmA.token}` },
      payload: { status: "PREPARING" },
    });
    expect(prepRes.statusCode).toBe(200);

    const claimDisp = await app.inject({
      method: "PATCH",
      url: `/v1/dispatch/requests/${confirmedCod.dispatchRequestId}/status`,
      headers: { authorization: `Bearer ${driverAssigned.token}` },
      payload: { status: "ASSIGNED" },
    });
    expect(claimDisp.statusCode).toBe(200);

    const intruderDeliver = await app.inject({
      method: "PATCH",
      url: `/v1/pharmacy/orders/${codOrder.id}/status`,
      headers: { authorization: `Bearer ${driverIntruder.token}` },
      payload: { status: "DELIVERED" },
    });
    expect(intruderDeliver.statusCode).toBe(403);

    const assignedOut = await app.inject({
      method: "PATCH",
      url: `/v1/pharmacy/orders/${codOrder.id}/status`,
      headers: { authorization: `Bearer ${driverAssigned.token}` },
      payload: { status: "OUT_FOR_DELIVERY" },
    });
    expect(assignedOut.statusCode).toBe(200);

    const assignedDeliver = await app.inject({
      method: "PATCH",
      url: `/v1/pharmacy/orders/${codOrder.id}/status`,
      headers: { authorization: `Bearer ${driverAssigned.token}` },
      payload: { status: "DELIVERED" },
    });
    expect(assignedDeliver.statusCode).toBe(200);
  });

  it("H2 + H3: blocks pharmacist dispensing without facility binding, redacts qrToken on pharmacist Rx list, and blocks unrelated clinician PHI snooping", async () => {
    const ops = await seedUser({
      email: `h3-ops-${runSuffix}@medisync.test`,
      role: "OPS_ADMIN",
    });
    const pharmFacA = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "PHARMACY",
      name: `H3 Pharmacy A ${runSuffix}`,
      licenseNumber: `MA-H3A-${licenseBase}`,
    });
    const pharmFacB = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "PHARMACY",
      name: `H3 Pharmacy B ${runSuffix}`,
      licenseNumber: `MA-H3B-${licenseBase}`,
    });
    const unboundPharm = await seedUser({
      email: `h3-pharm-unbound-${runSuffix}@medisync.test`,
      role: "PHARMACIST",
      facilityId: null,
      credentialVerified: true,
    });
    const unverifiedPharm = await seedUser({
      email: `h3-pharm-unver-${runSuffix}@medisync.test`,
      role: "PHARMACIST",
      facilityId: pharmFacA,
      credentialVerified: false,
      accountStatus: "PENDING_APPROVAL",
    });
    const boundPharmA = await seedUser({
      email: `h3-pharm-a-${runSuffix}@medisync.test`,
      role: "PHARMACIST",
      facilityId: pharmFacA,
      credentialVerified: true,
    });
    const prescribingDoc = await seedUser({
      email: `h3-doc-1-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      credentialVerified: true,
    });
    const unrelatedDoc = await seedUser({
      email: `h3-doc-2-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      credentialVerified: true,
    });
    const patient = await seedUser({
      email: `h3-pat-${runSuffix}@medisync.test`,
      role: "PATIENT",
    });

    const rxRes = await app.inject({
      method: "POST",
      url: "/v1/clinical/prescriptions",
      headers: { authorization: `Bearer ${prescribingDoc.token}` },
      payload: {
        patientUserId: patient.user.id,
        facilityId: pharmFacA,
        medications: [
          {
            name: "Metformin",
            dosage: "500mg",
            frequency: "Twice daily",
            durationDays: 30,
          },
        ],
      },
    });
    expect(rxRes.statusCode).toBe(201);
    const rx = rxRes.json<PrescriptionResponse>().prescription;
    createdRxIds.push(rx.id);

    // H3: Pharmacist listing prescriptions MUST NOT see raw qrToken (redacted to "")
    const pharmRxList = await app.inject({
      method: "GET",
      url: `/v1/clinical/prescriptions?patientUserId=${patient.user.id}`,
      headers: { authorization: `Bearer ${boundPharmA.token}` },
    });
    expect(pharmRxList.statusCode).toBe(200);
    const listedForPharm = pharmRxList
      .json<PrescriptionsListResponse>()
      .prescriptions.find((item) => item.id === rx.id);
    expect(listedForPharm).toBeTruthy();
    expect(listedForPharm!.qrToken).toBe("");
    expect(listedForPharm!.qrSignature).toBe("");

    // Owning patient & prescribing doctor STILL receive qrToken
    const patRxList = await app.inject({
      method: "GET",
      url: "/v1/clinical/prescriptions",
      headers: { authorization: `Bearer ${patient.token}` },
    });
    expect(
      patRxList
        .json<PrescriptionsListResponse>()
        .prescriptions.find((item) => item.id === rx.id)?.qrToken,
    ).toBe(rx.qrToken);

    // H2: Unrelated doctor gets 403 on patient EHR and empty list on clinical Rx
    const snoopEhr = await app.inject({
      method: "GET",
      url: `/v1/clinical/patients/${patient.user.id}/profile`,
      headers: { authorization: `Bearer ${unrelatedDoc.token}` },
    });
    expect(snoopEhr.statusCode).toBe(403);

    const snoopRx = await app.inject({
      method: "GET",
      url: `/v1/clinical/prescriptions?patientUserId=${patient.user.id}`,
      headers: { authorization: `Bearer ${unrelatedDoc.token}` },
    });
    expect(snoopRx.statusCode).toBe(200);
    expect(snoopRx.json<PrescriptionsListResponse>().prescriptions).toEqual([]);

    // H3: Unbound pharmacist, unverified pharmacist, and mismatched pharmacyFacilityId are all blocked (403)
    const unboundDispense = await app.inject({
      method: "POST",
      url: `/v1/clinical/prescriptions/${rx.id}/dispense`,
      headers: { authorization: `Bearer ${unboundPharm.token}` },
      payload: { pharmacyFacilityId: pharmFacA },
    });
    expect(unboundDispense.statusCode).toBe(403);

    const unverifiedDispense = await app.inject({
      method: "POST",
      url: `/v1/clinical/prescriptions/${rx.id}/dispense`,
      headers: { authorization: `Bearer ${unverifiedPharm.token}` },
      payload: { pharmacyFacilityId: pharmFacA },
    });
    expect(unverifiedDispense.statusCode).toBe(403);

    const mismatchedDispense = await app.inject({
      method: "POST",
      url: `/v1/clinical/prescriptions/${rx.id}/dispense`,
      headers: { authorization: `Bearer ${boundPharmA.token}` },
      payload: { pharmacyFacilityId: pharmFacB },
    });
    expect(mismatchedDispense.statusCode).toBe(403);

    // Bound verified pharmacist dispenses cleanly with pharmacyFacilityId forced to actor.facilityId
    const validDispense = await app.inject({
      method: "POST",
      url: `/v1/clinical/prescriptions/${rx.id}/dispense`,
      headers: { authorization: `Bearer ${boundPharmA.token}` },
      payload: { dispensingNote: "Verified at counter" },
    });
    expect(validDispense.statusCode).toBe(200);
    expect(
      validDispense.json<PrescriptionResponse>().prescription.pharmacyFacilityId,
    ).toBe(pharmFacA);
  });

  it("H6 + H8: blocks unverified staff facility attach & media uploads, enforces verified HOSPITAL_ADMIN, and scopes HOSPITAL_ADMIN to own facility only", async () => {
    const ops = await seedUser({
      email: `h8-ops-${runSuffix}@medisync.test`,
      role: "OPS_ADMIN",
    });
    const hospA = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "HOSPITAL",
      name: `H8 Hospital A ${runSuffix}`,
      licenseNumber: `MA-H8A-${licenseBase}`,
    });
    const hospB = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "HOSPITAL",
      name: `H8 Hospital B ${runSuffix}`,
      licenseNumber: `MA-H8B-${licenseBase}`,
    });

    const unverifiedDoc = await seedUser({
      email: `h6-unver-doc-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      facilityId: null,
      credentialVerified: false,
      accountStatus: "PENDING_APPROVAL",
    });
    const unverifiedHospAdmin = await seedUser({
      email: `h8-unver-hosp-${runSuffix}@medisync.test`,
      role: "HOSPITAL_ADMIN",
      facilityId: hospA,
      credentialVerified: false,
      accountStatus: "PENDING_APPROVAL",
    });
    const hospAdminA = await seedUser({
      email: `h8-hosp-a-${runSuffix}@medisync.test`,
      role: "HOSPITAL_ADMIN",
      facilityId: hospA,
      credentialVerified: true,
    });
    const staffA = await seedUser({
      email: `h8-staff-a-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      facilityId: hospA,
      credentialVerified: true,
    });
    const staffB = await seedUser({
      email: `h8-staff-b-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      facilityId: hospB,
      credentialVerified: true,
    });

    // H6: Unverified staff cannot self-attach to a facility via PATCH /v1/auth/profile
    const attachBlocked = await app.inject({
      method: "PATCH",
      url: "/v1/auth/profile",
      headers: { authorization: `Bearer ${unverifiedDoc.token}` },
      payload: { facilityId: hospA },
    });
    expect(attachBlocked.statusCode).toBe(403);

    // H6: Unverified staff (even if facility owner) blocked from /v1/facilities/:id/media/presign-upload
    const unverifiedOwnedFac = await seedFacility({
      ownerUserId: unverifiedDoc.user.id,
      kind: "CLINIC",
      name: `H6 Unverified Owner Clinic ${runSuffix}`,
      licenseNumber: `MA-H6U-${licenseBase}`,
    });
    const unverifiedMediaUpload = await app.inject({
      method: "POST",
      url: `/v1/facilities/${unverifiedOwnedFac}/media/presign-upload`,
      headers: { authorization: `Bearer ${unverifiedDoc.token}` },
      payload: {
        category: "MINISTRY_LICENSE",
        fileName: "license.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      },
    });
    expect(unverifiedMediaUpload.statusCode).toBe(403);

    // H8: Unverified HOSPITAL_ADMIN blocked on admin routes (403)
    for (const url of [
      "/v1/admin/overview",
      "/v1/admin/users",
      "/v1/admin/audit-events",
      "/v1/admin/user-media",
      "/v1/admin/facility-media",
    ]) {
      const res = await app.inject({
        method: "GET",
        url,
        headers: { authorization: `Bearer ${unverifiedHospAdmin.token}` },
      });
      expect(res.statusCode, `Expected 403 on ${url}`).toBe(403);
    }

    // H8: Verified HOSPITAL_ADMIN at Hospital A only sees Hospital A users, NEVER Hospital B
    const usersForA = await app.inject({
      method: "GET",
      url: "/v1/admin/users?limit=100",
      headers: { authorization: `Bearer ${hospAdminA.token}` },
    });
    expect(usersForA.statusCode).toBe(200);
    const listedA = usersForA.json<AdminUsersListResponse>().users;
    expect(listedA.some((u) => u.id === staffA.user.id)).toBe(true);
    expect(listedA.some((u) => u.id === staffB.user.id)).toBe(false);

    const crossFacUsers = await app.inject({
      method: "GET",
      url: `/v1/admin/users?facilityId=${hospB}`,
      headers: { authorization: `Bearer ${hospAdminA.token}` },
    });
    expect(crossFacUsers.statusCode).toBe(403);

    const crossFacMedia = await app.inject({
      method: "GET",
      url: `/v1/admin/users/${staffB.user.id}/media`,
      headers: { authorization: `Bearer ${hospAdminA.token}` },
    });
    expect(crossFacMedia.statusCode).toBe(403);

    const sameFacMedia = await app.inject({
      method: "GET",
      url: `/v1/admin/users/${staffA.user.id}/media`,
      headers: { authorization: `Bearer ${hospAdminA.token}` },
    });
    expect(sameFacMedia.statusCode).toBe(200);

    // H8: Audit logs for Hospital A exclude Hospital B-only events
    await pool.query(
      `INSERT INTO audit_logs (country_code, actor_id, actor_role, action, resource_type, resource_id, metadata)
       VALUES ('MA', $1, 'DOCTOR', 'H8_MARKER_B', 'facility', $2::text, jsonb_build_object('facilityId', $2::text))`,
      [staffB.user.id, hospB],
    );
    const auditA = await app.inject({
      method: "GET",
      url: "/v1/admin/audit-events?action=H8_MARKER_B",
      headers: { authorization: `Bearer ${hospAdminA.token}` },
    });
    expect(auditA.statusCode).toBe(200);
    expect(auditA.json<AdminAuditListResponse>().logs).toHaveLength(0);

    const auditOps = await app.inject({
      method: "GET",
      url: "/v1/admin/audit-events?action=H8_MARKER_B",
      headers: { authorization: `Bearer ${ops.token}` },
    });
    expect(auditOps.statusCode).toBe(200);
    expect(auditOps.json<AdminAuditListResponse>().logs.length).toBeGreaterThanOrEqual(1);
  });

  it("H5: blocks guest & unrelated patient WS trackDriverId, allows assigned patient, skips OFF_DUTY broadcast, ignores spoofed x-forwarded-for, and omits emails from public directories", async () => {
    const driver = await seedUser({
      email: `h5-drv-${runSuffix}@medisync.test`,
      role: "DRIVER",
      credentialVerified: true,
    });
    const doctor = await seedUser({
      email: `h5-doc-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      credentialVerified: true,
    });
    const assignedPatient = await seedUser({
      email: `h5-pat-ok-${runSuffix}@medisync.test`,
      role: "PATIENT",
    });
    const unrelatedPatient = await seedUser({
      email: `h5-pat-no-${runSuffix}@medisync.test`,
      role: "PATIENT",
    });
    redisKeysToDelete.push(
      `medisync:driver:state:MA:${driver.user.id}`,
      `medisync:driver:off_duty:${driver.user.id}`,
    );

    // Public directory omits emails for doctors and drivers
    const [docsDir, drvsDir] = await Promise.all([
      app.inject({ method: "GET", url: "/v1/directory/doctors?countryCode=MA" }),
      app.inject({ method: "GET", url: "/v1/directory/drivers?countryCode=MA" }),
    ]);
    expect(docsDir.statusCode).toBe(200);
    expect(
      docsDir
        .json<DirectoryDoctorsResponse>()
        .doctors.every((d) => d.email === undefined),
    ).toBe(true);
    expect(
      docsDir.json<DirectoryDoctorsResponse>().doctors.some((d) => d.id === doctor.user.id),
    ).toBe(true);

    expect(drvsDir.statusCode).toBe(200);
    expect(
      drvsDir
        .json<DirectoryDriversResponse>()
        .drivers.every((d) => d.email === undefined),
    ).toBe(true);

    // Helper for raw WS test clients
    type WsMsg = Record<string, unknown>;
    const openWs = async (url: string) => {
      const queue: WsMsg[] = [];
      const waiters: Array<() => void> = [];
      const ws = new WebSocket(url);
      ws.addEventListener("message", (ev) => {
        try {
          queue.push(JSON.parse(String(ev.data)) as WsMsg);
          while (waiters.length > 0) waiters.shift()?.();
        } catch {
          // ignore
        }
      });
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("WS open timeout")), 3000);
        ws.addEventListener("open", () => {
          clearTimeout(t);
          resolve();
        }, { once: true });
        ws.addEventListener("error", () => {
          clearTimeout(t);
          reject(new Error("WS open error"));
        }, { once: true });
      });
      const waitFor = async (
        pred: (m: WsMsg) => boolean,
        timeoutMs = 2000,
      ): Promise<WsMsg> => {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
          const idx = queue.findIndex(pred);
          if (idx >= 0) return queue.splice(idx, 1)[0]!;
          await new Promise<void>((r) => {
            const t = setTimeout(r, Math.min(100, Math.max(10, deadline - Date.now())));
            waiters.push(() => {
              clearTimeout(t);
              r();
            });
          });
        }
        throw new Error("Timed out waiting for WS message");
      };
      return { ws, waitFor };
    };

    // 1. GUEST WS blocked from trackDriverId -> TRACK_DRIVER_FORBIDDEN
    const guestWs = await openWs(`${baseWsUrl}/v1/dispatch/ws`);
    try {
      await guestWs.waitFor((m) => m.type === "ws.ready");
      guestWs.ws.send(
        JSON.stringify({
          type: "subscribe",
          countryCode: "MA",
          lat: 33.58,
          lng: -7.61,
          radiusKm: 15,
          trackDriverId: driver.user.id,
        }),
      );
      const errMsg = await guestWs.waitFor((m) => m.type === "error");
      expect(errMsg.error).toBe("TRACK_DRIVER_FORBIDDEN");
    } finally {
      guestWs.ws.close();
    }

    // 2. Unrelated authenticated PATIENT blocked from trackDriverId -> TRACK_DRIVER_FORBIDDEN
    const unrelatedTicket = (
      await app.inject({
        method: "POST",
        url: "/v1/dispatch/ws-ticket",
        headers: { authorization: `Bearer ${unrelatedPatient.token}` },
      })
    ).json<{ ticket: string }>().ticket;
    const unrelatedWs = await openWs(
      `${baseWsUrl}/v1/dispatch/ws?ticket=${encodeURIComponent(unrelatedTicket)}`,
    );
    try {
      await unrelatedWs.waitFor((m) => m.type === "ws.ready");
      unrelatedWs.ws.send(
        JSON.stringify({
          type: "subscribe",
          countryCode: "MA",
          lat: 33.58,
          lng: -7.61,
          radiusKm: 15,
          trackDriverId: driver.user.id,
        }),
      );
      const errMsg = await unrelatedWs.waitFor((m) => m.type === "error");
      expect(errMsg.error).toBe("TRACK_DRIVER_FORBIDDEN");
    } finally {
      unrelatedWs.ws.close();
    }

    // 3. Assigned PATIENT IS allowed to trackDriverId during active dispatch
    const dispCreate = await app.inject({
      method: "POST",
      url: "/v1/dispatch/requests",
      headers: { authorization: `Bearer ${assignedPatient.token}` },
      payload: {
        pickupLat: 33.58,
        pickupLng: -7.61,
        pickupAddress: "H5 Track Test Corner",
        urgency: "URGENT",
      },
    });
    expect(dispCreate.statusCode).toBe(201);
    const disp = dispCreate.json<{ dispatch: DispatchRequestSummary }>().dispatch;
    createdDispatchIds.push(disp.id);

    const claimRes = await app.inject({
      method: "PATCH",
      url: `/v1/dispatch/requests/${disp.id}/status`,
      headers: { authorization: `Bearer ${driver.token}` },
      payload: { status: "ASSIGNED" },
    });
    expect(claimRes.statusCode).toBe(200);

    const assignedTicket = (
      await app.inject({
        method: "POST",
        url: "/v1/dispatch/ws-ticket",
        headers: { authorization: `Bearer ${assignedPatient.token}` },
      })
    ).json<{ ticket: string }>().ticket;
    const assignedWs = await openWs(
      `${baseWsUrl}/v1/dispatch/ws?ticket=${encodeURIComponent(assignedTicket)}`,
    );
    try {
      await assignedWs.waitFor((m) => m.type === "ws.ready");
      assignedWs.ws.send(
        JSON.stringify({
          type: "subscribe",
          countryCode: "MA",
          lat: 33.58,
          lng: -7.61,
          radiusKm: 15,
          trackDriverId: driver.user.id,
        }),
      );
      const snap = await assignedWs.waitFor((m) => m.type === "drivers.snapshot");
      expect(snap.type).toBe("drivers.snapshot");
    } finally {
      assignedWs.ws.close();
    }

    // Complete dispatch cleanly (ASSIGNED -> EN_ROUTE -> ARRIVED -> COMPLETED) so driver can go OFF_DUTY
    for (const nextStatus of ["EN_ROUTE", "ARRIVED", "COMPLETED"] as const) {
      const stepRes = await app.inject({
        method: "PATCH",
        url: `/v1/dispatch/requests/${disp.id}/status`,
        headers: { authorization: `Bearer ${driver.token}` },
        payload: { status: nextStatus },
      });
      expect(stepRes.statusCode).toBe(200);
    }

    // 4. OFF_DUTY ping does NOT broadcast coordinates to direct or geo PubSub channels
    const subRedis = redis.duplicate();
    const receivedOffDuty: string[] = [];
    const directCh = driverDirectChannel("MA", driver.user.id);
    const geoCh = driverGeoCellChannel("MA", "evfx8");
    await subRedis.subscribe(directCh, geoCh);
    subRedis.on("message", (_ch, msg) => {
      receivedOffDuty.push(msg);
    });
    try {
      const offPing = await app.inject({
        method: "POST",
        url: "/v1/dispatch/drivers/ping",
        headers: { authorization: `Bearer ${driver.token}` },
        payload: { lat: 33.58, lng: -7.61, status: "OFF_DUTY" },
      });
      expect(offPing.statusCode).toBe(200);
      await new Promise((r) => setTimeout(r, 200));
      expect(receivedOffDuty).toHaveLength(0);
    } finally {
      await subRedis.quit();
      await redis.zrem("medisync:geo:drivers:MA", driver.user.id);
    }

    // 5. Guest WS per-IP cap ignores spoofed x-forwarded-for when trustProxy is false (max 10 -> 11th rejected with 429)
    const guestSockets: Array<{ ws: WebSocket }> = [];
    try {
      for (let i = 0; i < 10; i++) {
        const opened = await openWs(`${baseWsUrl}/v1/dispatch/ws`);
        guestSockets.push(opened);
      }
      // 11th guest upgrade with a spoofed X-Forwarded-For header MUST still be rejected with 429
      const parsedHttp = new URL(baseHttpUrl);
      const upgradeStatus = await new Promise<number>((resolve, reject) => {
        const req = http.request({
          hostname: parsedHttp.hostname,
          port: Number(parsedHttp.port),
          path: "/v1/dispatch/ws",
          method: "GET",
          headers: {
            Connection: "Upgrade",
            Upgrade: "websocket",
            "Sec-WebSocket-Version": "13",
            "Sec-WebSocket-Key": crypto.randomBytes(16).toString("base64"),
            "X-Forwarded-For": "203.0.113.99",
          },
        });
        req.on("response", (res) => {
          resolve(res.statusCode ?? 0);
          res.resume();
        });
        req.on("upgrade", (_res, socket) => {
          socket.destroy();
          resolve(101);
        });
        req.on("error", reject);
        req.end();
      });
      expect(upgradeStatus).toBe(429);
    } finally {
      for (const s of guestSockets) {
        s.ws.close();
      }
      await new Promise((r) => setTimeout(r, 100));
    }
  });

  it("M6 + M7: normalizes login lockout identifiers across formatting variants and enforces atomic Redis phone-OTP max attempts under concurrency", async () => {
    const rawDigits = `669${String(licenseBase).slice(0, 6)}`;
    const canonicalPhone = `+212${rawDigits}`;
    const email = `m6-lock-${runSuffix}@medisync.test`;
    redisKeysToDelete.push(
      `medisync:auth:login_fail:${canonicalPhone}`,
      `medisync:auth:login_fail:${email}`,
      `medisync:phone_otp:code:${canonicalPhone}`,
      `medisync:phone_otp:rl:${canonicalPhone}`,
    );

    await seedUser({
      email,
      role: "PATIENT",
      phone: canonicalPhone,
      phoneVerified: true,
    });

    // M6: 6 failed logins using different phone whitespace/punctuation formats share ONE canonical lockout key
    const phoneVariants = [
      `+212 ${rawDigits.slice(0, 3)}-${rawDigits.slice(3, 6)}-${rawDigits.slice(6)}`,
      `+212${rawDigits}`,
      `  +212(${rawDigits.slice(0, 3)})${rawDigits.slice(3)}  `,
      `+212 ${rawDigits.slice(0, 3)} ${rawDigits.slice(3)}`,
      `+212-${rawDigits}`,
      `+212.${rawDigits}`,
    ];
    for (const variant of phoneVariants) {
      const bad = await app.inject({
        method: "POST",
        url: "/v1/auth/login",
        payload: { phone: variant, password: "WrongPassword!999" },
      });
      expect(bad.statusCode).toBe(401);
    }
    // 7th attempt with even the CORRECT password and canonical phone is locked out (429)!
    const lockedPhone = await app.inject({
      method: "POST",
      url: "/v1/auth/login",
      payload: { phone: canonicalPhone, password: "StrongPassword!123" },
    });
    expect(lockedPhone.statusCode).toBe(429);

    // M7: Concurrent burst of 10 wrong codes on /v1/auth/phone/verify-otp atomically hits PHONE_OTP_MAX_ATTEMPTS (5)
    const otpPhone = `+212668${String(licenseBase).slice(0, 6)}`;
    redisKeysToDelete.push(
      `medisync:phone_otp:code:${otpPhone}`,
      `medisync:phone_otp:rl:${otpPhone}`,
    );
    const reqOtp = await app.inject({
      method: "POST",
      url: "/v1/auth/phone/request-otp",
      payload: { phone: otpPhone },
    });
    expect(reqOtp.statusCode).toBe(200);
    const realCode = reqOtp.json<{ devPreviewCode?: string }>().devPreviewCode!;
    expect(realCode).toMatch(/^\d{6}$/);
    const wrongCode = realCode === "000000" ? "111111" : "000000";

    const burstResults = await Promise.all(
      Array.from({ length: 10 }, () =>
        app.inject({
          method: "POST",
          url: "/v1/auth/phone/verify-otp",
          payload: {
            phone: otpPhone,
            code: wrongCode,
            countryCode: "MA",
          },
        }),
      ),
    );
    // Exactly 1 attempt returns 429 (OTP_ATTEMPTS_EXCEEDED at attempt 5, atomically deleting the OTP key),
    // and the remaining 9 return 400 (INVALID_OR_EXPIRED_CODE: 4 mismatches before cap + 5 missing after delete).
    expect(burstResults.filter((r) => r.statusCode === 429)).toHaveLength(1);
    expect(
      burstResults.filter(
        (r) => r.json<{ error: string }>().error === "OTP_ATTEMPTS_EXCEEDED",
      ),
    ).toHaveLength(1);
    expect(
      burstResults.filter(
        (r) => r.json<{ error: string }>().error === "INVALID_OR_EXPIRED_CODE",
      ),
    ).toHaveLength(9);

    // Even the real code MUST fail now because the OTP was atomically destroyed at attempt 5
    const afterBurstValid = await app.inject({
      method: "POST",
      url: "/v1/auth/phone/verify-otp",
      payload: {
        phone: otpPhone,
        code: realCode,
        countryCode: "MA",
      },
    });
    expect(afterBurstValid.statusCode).toBe(400);
  });

  it("M8: keeps dev OTP preview, dev seed/demo personas, and /metrics closed by default when NODE_ENV is unset", async () => {
    // 1. Unit helper checks when NODE_ENV and VITEST are both unset
    expect(isDevOtpPreviewEnabled({})).toBe(false);
    expect(isDevOtpPreviewEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(
      isDevOtpPreviewEnabled({ ENABLE_DEV_OTP_PREVIEW: "true" }),
    ).toBe(true);
    expect(
      isDevOtpPreviewEnabled({
        NODE_ENV: "production",
        ENABLE_DEV_OTP_PREVIEW: "true",
      }),
    ).toBe(false);
    expect(
      isDevOtpPreviewEnabled({ VITEST: "true", ENABLE_DEV_OTP_PREVIEW: "false" }),
    ).toBe(false);

    expect(isDevSeedAllowed({})).toBe(false);
    expect(isDevSeedAllowed({ NODE_ENV: "development" })).toBe(false);
    expect(isDevSeedAllowed({ ALLOW_DEV_SEED: "true" })).toBe(true);
    expect(
      isDevSeedAllowed({ NODE_ENV: "production", ALLOW_DEV_SEED: "true" }),
    ).toBe(false);

    expect(isOpenMetricsAllowed({})).toBe(false);
    expect(isOpenMetricsAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(isOpenMetricsAllowed({ NODE_ENV: "development" })).toBe(true);
    expect(isOpenMetricsAllowed({ NODE_ENV: "test" })).toBe(true);
    expect(isOpenMetricsAllowed({ VITEST: "true" })).toBe(true);

    // loadApiEnv with omitted NODE_ENV leaves NODE_ENV undefined (does not silently default to "development")
    const unsetEnv = loadApiEnv({
      DATABASE_URL: DEFAULT_TEST_DB_URL,
      AUTH_SECRET: TEST_AUTH_SECRET,
    });
    expect(unsetEnv.NODE_ENV).toBeUndefined();

    // Production env rejects ALLOW_DEV_SEED=true
    expect(() =>
      loadApiEnv({
        NODE_ENV: "production",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL:
          "postgresql://medisync:prod_secure_db_pass_9876543210@postgres:5432/medisync",
        REDIS_URL: DEFAULT_TEST_REDIS_URL,
        AUTH_SECRET: TEST_AUTH_SECRET,
        S3_ACCESS_KEY_ID: "AKIA_PROD_TEST_KEY_1234",
        S3_SECRET_ACCESS_KEY: "prod-s3-secret-key-minimum-32-chars-ok",
      }),
    ).toThrow(/ALLOW_DEV_SEED/);

    // 2. Live HTTP checks with NODE_ENV and VITEST unset
    const ops = await seedUser({
      email: `m8-ops-${runSuffix}@medisync.test`,
      role: "OPS_ADMIN",
    });
    const patEmail = `m8-pat-${runSuffix}@medisync.test`;
    const patPhone = `+212667${String(licenseBase).slice(0, 6)}`;
    redisKeysToDelete.push(
      `medisync:otp:rl:VERIFY_EMAIL:${patEmail}`,
      `medisync:auth:phone_otp:rl:${patPhone}`,
      `medisync:auth:phone_otp:${patPhone}`,
    );
    await seedUser({ email: patEmail, role: "PATIENT" });

    const prevNodeEnv = process.env.NODE_ENV;
    const prevVitest = process.env.VITEST;
    const prevOtpFlag = process.env.ENABLE_DEV_OTP_PREVIEW;
    const prevSeedFlag = process.env.ALLOW_DEV_SEED;
    try {
      delete process.env.NODE_ENV;
      delete process.env.VITEST;
      delete process.env.ENABLE_DEV_OTP_PREVIEW;
      delete process.env.ALLOW_DEV_SEED;

      const metricsUnauth = await app.inject({
        method: "GET",
        url: "/metrics",
      });
      expect(metricsUnauth.statusCode).toBe(401);

      const v1MetricsUnauth = await app.inject({
        method: "GET",
        url: "/v1/metrics",
      });
      expect(v1MetricsUnauth.statusCode).toBe(401);

      const metricsOps = await app.inject({
        method: "GET",
        url: "/metrics",
        headers: { authorization: `Bearer ${ops.token}` },
      });
      expect(metricsOps.statusCode).toBe(200);

      const demoPersonasRes = await app.inject({
        method: "GET",
        url: "/v1/directory/demo-personas",
      });
      expect(demoPersonasRes.statusCode).toBe(200);
      expect(
        demoPersonasRes.json<{ personas: unknown[] }>().personas,
      ).toEqual([]);

      const emailOtpRes = await app.inject({
        method: "POST",
        url: "/v1/auth/verification/request",
        payload: { email: patEmail, purpose: "VERIFY_EMAIL" },
      });
      expect(emailOtpRes.statusCode).toBe(200);
      expect(
        emailOtpRes.json<RequestVerificationCodeResponse>().devPreviewCode,
      ).toBeUndefined();

      const phoneOtpRes = await app.inject({
        method: "POST",
        url: "/v1/auth/phone/request-otp",
        payload: { phone: patPhone },
      });
      expect(phoneOtpRes.statusCode).toBe(200);
      expect(
        phoneOtpRes.json<{ devPreviewCode?: string }>().devPreviewCode,
      ).toBeUndefined();
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevVitest === undefined) delete process.env.VITEST;
      else process.env.VITEST = prevVitest;
      if (prevOtpFlag === undefined) delete process.env.ENABLE_DEV_OTP_PREVIEW;
      else process.env.ENABLE_DEV_OTP_PREVIEW = prevOtpFlag;
      if (prevSeedFlag === undefined) delete process.env.ALLOW_DEV_SEED;
      else process.env.ALLOW_DEV_SEED = prevSeedFlag;
    }
  });

  it("M9: enforces guest per-IP rate limit (ignoring spoofed X-Forwarded-For), dispatch open-cap & rate limit, and expires stale unpaid pharmacy orders to restore stock & Rx", async () => {
    const databaseUrl = process.env.DATABASE_URL ?? DEFAULT_TEST_DB_URL;
    const redisUrl = process.env.REDIS_URL ?? DEFAULT_TEST_REDIS_URL;
    const m9KeyPrefix = `medisync:test:m9:${runSuffix}`;

    const m9App = await buildApiServer({
      databaseUrl,
      redisUrl,
      authSecret: TEST_AUTH_SECRET,
      corsOrigins: ["http://127.0.0.1:3000"],
      pool,
      redis,
      runDbMigrations: false,
      trustProxy: false,
      guestRateLimitMax: 3,
      maxOpenDispatchesPerPatient: 3,
      dispatchRateLimitMax: 6,
      rateLimitKeyPrefix: m9KeyPrefix,
    });

    try {
      // 1. Guest registration per-IP cap (3 allowed, 4th blocked with 429 RATE_LIMITED even with spoofed X-Forwarded-For)
      for (let i = 0; i < 3; i++) {
        const guestReg = await m9App.inject({
          method: "POST",
          url: "/v1/auth/register",
          headers: { "x-forwarded-for": `198.51.100.${i + 10}` },
          payload: {
            email: `guest-m9-${runSuffix}-${i}@care.medisync.example`,
            password: "GuestPassword!2026",
            fullName: `Guest Visitor ${i}`,
            role: "PATIENT",
            countryCode: "MA",
            acceptedTerms: true,
          },
        });
        expect(guestReg.statusCode).toBe(201);
        const setCookie = String(guestReg.headers["set-cookie"] ?? "");
        expect(setCookie).toContain("medisync_session=");
        expect(setCookie).toContain("HttpOnly");
        createdUserIds.push(guestReg.json<AuthResponse>().user.id);
      }

      const fourthGuest = await m9App.inject({
        method: "POST",
        url: "/v1/auth/register",
        headers: { "x-forwarded-for": "203.0.113.222" },
        payload: {
          email: `guest-m9-${runSuffix}-blocked@care.medisync.example`,
          password: "GuestPassword!2026",
          fullName: "Guest Visitor Blocked",
          role: "PATIENT",
          countryCode: "MA",
          acceptedTerms: true,
        },
      });
      expect(fourthGuest.statusCode).toBe(429);
      expect(fourthGuest.json<{ error: string }>().error).toBe("RATE_LIMITED");

      // 2. Dispatch open-cap spam guard (max 3 active open dispatches per patient -> 4th returns 409 TOO_MANY_ACTIVE_DISPATCHES)
      const spamPatient = await seedUser({
        email: `m9-disp-pat-${runSuffix}@medisync.test`,
        role: "PATIENT",
      });
      const openIds: string[] = [];
      for (let i = 0; i < 3; i++) {
        const dRes = await m9App.inject({
          method: "POST",
          url: "/v1/dispatch/requests",
          headers: { authorization: `Bearer ${spamPatient.token}` },
          payload: {
            pickupLat: 33.58 + i * 0.002,
            pickupLng: -7.61 - i * 0.002,
            pickupAddress: `M9 Dispatch Corner ${i} ${runSuffix}`,
            urgency: "URGENT",
          },
        });
        expect(dRes.statusCode).toBe(201);
        const id = dRes.json<{ dispatch: DispatchRequestSummary }>().dispatch.id;
        openIds.push(id);
        createdDispatchIds.push(id);
      }

      const fourthDispatch = await m9App.inject({
        method: "POST",
        url: "/v1/dispatch/requests",
        headers: { authorization: `Bearer ${spamPatient.token}` },
        payload: {
          pickupLat: 33.591,
          pickupLng: -7.621,
          pickupAddress: `M9 Dispatch Overflow ${runSuffix}`,
          urgency: "URGENT",
        },
      });
      expect(fourthDispatch.statusCode).toBe(409);
      expect(fourthDispatch.json<{ error: string }>().error).toBe(
        "TOO_MANY_ACTIVE_DISPATCHES",
      );

      // Cancel one open dispatch -> creating a replacement succeeds, then rapid burst hits 429 DISPATCH_RATE_LIMITED
      const cancelOne = await m9App.inject({
        method: "PATCH",
        url: `/v1/dispatch/requests/${openIds[0]}/status`,
        headers: { authorization: `Bearer ${spamPatient.token}` },
        payload: { status: "CANCELLED" },
      });
      expect(cancelOne.statusCode).toBe(200);

      const replacement = await m9App.inject({
        method: "POST",
        url: "/v1/dispatch/requests",
        headers: { authorization: `Bearer ${spamPatient.token}` },
        payload: {
          pickupLat: 33.592,
          pickupLng: -7.622,
          pickupAddress: `M9 Dispatch Replacement ${runSuffix}`,
          urgency: "URGENT",
        },
      });
      expect(replacement.statusCode).toBe(201);
      createdDispatchIds.push(
        replacement.json<{ dispatch: DispatchRequestSummary }>().dispatch.id,
      );

      // 6th call hits cap (409), 7th call in 60s window hits per-user Redis rate limit (429 DISPATCH_RATE_LIMITED)
      const sixthCall = await m9App.inject({
        method: "POST",
        url: "/v1/dispatch/requests",
        headers: { authorization: `Bearer ${spamPatient.token}` },
        payload: {
          pickupLat: 33.593,
          pickupLng: -7.623,
          pickupAddress: `M9 Dispatch Sixth ${runSuffix}`,
          urgency: "URGENT",
        },
      });
      expect(sixthCall.statusCode).toBe(409);

      const seventhBurst = await m9App.inject({
        method: "POST",
        url: "/v1/dispatch/requests",
        headers: { authorization: `Bearer ${spamPatient.token}` },
        payload: {
          pickupLat: 33.594,
          pickupLng: -7.624,
          pickupAddress: `M9 Dispatch Seventh ${runSuffix}`,
          urgency: "URGENT",
        },
      });
      expect(seventhBurst.statusCode).toBe(429);
      expect(seventhBurst.json<{ error: string }>().error).toBe(
        "DISPATCH_RATE_LIMITED",
      );

      // 3. Expired unpaid pharmacy order TTL releases held stock AND prescription automatically
      const ops = await seedUser({
        email: `m9-ops-${runSuffix}@medisync.test`,
        role: "OPS_ADMIN",
      });
      const pharmFac = await seedFacility({
        ownerUserId: ops.user.id,
        kind: "PHARMACY",
        name: `M9 TTL Pharmacy ${runSuffix}`,
        licenseNumber: `MA-M9P-${licenseBase}`,
      });
      const pharmacist = await seedUser({
        email: `m9-pharm-${runSuffix}@medisync.test`,
        role: "PHARMACIST",
        facilityId: pharmFac,
        credentialVerified: true,
      });
      const doctor = await seedUser({
        email: `m9-doc-${runSuffix}@medisync.test`,
        role: "DOCTOR",
        credentialVerified: true,
      });
      const pat = await seedUser({
        email: `m9-pat-${runSuffix}@medisync.test`,
        role: "PATIENT",
      });

      const prodRes = await m9App.inject({
        method: "POST",
        url: "/v1/pharmacy/products",
        headers: { authorization: `Bearer ${pharmacist.token}` },
        payload: {
          facilityId: pharmFac,
          sku: `M9-TTL-${runSuffix}`,
          name: "Cefixime 200mg",
          category: "PRESCRIPTION_RX",
          requiresPrescription: true,
          priceMinor: 8500,
          stockQty: 2,
        },
      });
      expect(prodRes.statusCode).toBe(201);
      const prod = prodRes.json<PharmacyProductResponse>().product;
      createdProductIds.push(prod.id);

      const rxRes = await m9App.inject({
        method: "POST",
        url: "/v1/clinical/prescriptions",
        headers: { authorization: `Bearer ${doctor.token}` },
        payload: {
          patientUserId: pat.user.id,
          medications: [
            {
              name: "Cefixime",
              dosage: "200mg",
              frequency: "Twice daily",
              durationDays: 5,
            },
          ],
        },
      });
      expect(rxRes.statusCode).toBe(201);
      const rx = rxRes.json<PrescriptionResponse>().prescription;
      createdRxIds.push(rx.id);

      // First unpaid order holds all 2 units of stock + binds rx.id
      const staleOrdRes = await m9App.inject({
        method: "POST",
        url: "/v1/pharmacy/orders",
        headers: { authorization: `Bearer ${pat.token}` },
        payload: {
          facilityId: pharmFac,
          prescriptionId: rx.id,
          items: [{ productId: prod.id, quantity: 2 }],
          fulfillmentMode: "PHARMACY_PICKUP",
        },
      });
      expect(staleOrdRes.statusCode).toBe(201);
      const staleOrder = staleOrdRes.json<PharmacyOrderResponse>().order;
      createdOrderIds.push(staleOrder.id);

      // Fresh unpaid order still blocks duplicate checkout
      const blockedFresh = await m9App.inject({
        method: "POST",
        url: "/v1/pharmacy/orders",
        headers: { authorization: `Bearer ${pat.token}` },
        payload: {
          facilityId: pharmFac,
          prescriptionId: rx.id,
          items: [{ productId: prod.id, quantity: 1 }],
          fulfillmentMode: "PHARMACY_PICKUP",
        },
      });
      expect(blockedFresh.statusCode).toBe(409);

      // Backdate stale unpaid order past 30-min TTL -> next order lazily sweeps it, restores stock & frees Rx!
      await pool.query(
        `UPDATE pharmacy_orders
         SET created_at = NOW() - INTERVAL '45 minutes'
         WHERE id = $1`,
        [staleOrder.id],
      );

      const recoveredOrdRes = await m9App.inject({
        method: "POST",
        url: "/v1/pharmacy/orders",
        headers: { authorization: `Bearer ${pat.token}` },
        payload: {
          facilityId: pharmFac,
          prescriptionId: rx.id,
          items: [{ productId: prod.id, quantity: 1 }],
          fulfillmentMode: "PHARMACY_PICKUP",
        },
      });
      expect(recoveredOrdRes.statusCode).toBe(201);
      const recoveredOrder = recoveredOrdRes.json<PharmacyOrderResponse>().order;
      createdOrderIds.push(recoveredOrder.id);

      const staleCheck = await pool.query<{ status: string }>(
        `SELECT status FROM pharmacy_orders WHERE id = $1`,
        [staleOrder.id],
      );
      expect(staleCheck.rows[0]?.status).toBe("CANCELLED");

      const stockCheck = await pool.query<{ stock_qty: number }>(
        `SELECT stock_qty FROM pharmacy_products WHERE id = $1`,
        [prod.id],
      );
      expect(stockCheck.rows[0]?.stock_qty).toBe(1);
    } finally {
      const m9Keys = await redis.keys(`${m9KeyPrefix}:*`);
      if (m9Keys.length > 0) {
        await redis.del(...m9Keys).catch(() => undefined);
      }
      await m9App.close();
    }
  });

  it("M4: supports cookie-only auth on /v1/auth/me, /v1/dispatch/ws-ticket, and /v1/auth/logout without Authorization header", async () => {
    const email = `m4-cookie-${runSuffix}@medisync.test`;
    const password = "StrongPassword!123";
    const reg = await app.inject({
      method: "POST",
      url: "/v1/auth/register",
      payload: {
        email,
        password,
        fullName: "Cookie Auth Patient",
        role: "PATIENT",
        countryCode: "MA",
        acceptedTerms: true,
      },
    });
    expect(reg.statusCode).toBe(201);
    const regAuth = reg.json<AuthResponse>();
    createdUserIds.push(regAuth.user.id);

    const setCookieHeader = reg.headers["set-cookie"];
    const cookieStr = Array.isArray(setCookieHeader)
      ? setCookieHeader.find((c) => c.startsWith("medisync_session=")) ?? ""
      : String(setCookieHeader ?? "");
    expect(cookieStr).toContain("medisync_session=");
    expect(cookieStr).toContain("HttpOnly");
    const sessionCookiePair = cookieStr.split(";")[0]!;

    // 1. GET /v1/auth/me works with HttpOnly cookie only (no Authorization header)
    const meCookie = await app.inject({
      method: "GET",
      url: "/v1/auth/me",
      headers: { cookie: sessionCookiePair },
    });
    expect(meCookie.statusCode).toBe(200);
    expect(meCookie.json<{ user: AuthResponse["user"] }>().user.id).toBe(
      regAuth.user.id,
    );

    // 2. POST /v1/dispatch/ws-ticket works with HttpOnly cookie only + trusted Origin (no Authorization header)
    const ticketCookie = await app.inject({
      method: "POST",
      url: "/v1/dispatch/ws-ticket",
      headers: {
        cookie: sessionCookiePair,
        origin: "http://127.0.0.1:3000",
      },
    });
    expect(ticketCookie.statusCode).toBe(200);
    const ticketBody = ticketCookie.json<{
      ticket: string;
      expiresInSeconds: number;
    }>();
    expect(ticketBody.ticket.length).toBeGreaterThan(10);
    redisKeysToDelete.push(`medisync:ws:ticket:${ticketBody.ticket}`);

    // 3. POST /v1/auth/logout with cookie only revokes JWT in Redis and clears cookie
    const logoutCookie = await app.inject({
      method: "POST",
      url: "/v1/auth/logout",
      headers: {
        cookie: sessionCookiePair,
        origin: "http://127.0.0.1:3000",
      },
    });
    expect(logoutCookie.statusCode).toBe(200);
    expect(logoutCookie.json<{ revoked: boolean }>().revoked).toBe(true);
    const clearCookieHeader = String(logoutCookie.headers["set-cookie"] ?? "");
    expect(clearCookieHeader).toContain("medisync_session=");

    // 4. Reusing revoked cookie on /v1/auth/me returns 401 TOKEN_REVOKED
    const meAfterLogout = await app.inject({
      method: "GET",
      url: "/v1/auth/me",
      headers: { cookie: sessionCookiePair },
    });
    expect(meAfterLogout.statusCode).toBe(401);
    expect(meAfterLogout.json<{ error: string }>().error).toBe("TOKEN_REVOKED");
  });

  it("Low Backend: scopes staff patient directory by care relationship + masks phone PII, and cleans up appointments, pending orders, open dispatches, EHR & insurance on account deletion", async () => {
    const ops = await seedUser({
      email: `low-ops-${runSuffix}@medisync.test`,
      role: "OPS_ADMIN",
    });
    const clinic = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "CLINIC",
      name: `Low Cleanup Clinic ${runSuffix}`,
      licenseNumber: `MA-LOWC-${licenseBase}`,
    });
    const pharmFac = await seedFacility({
      ownerUserId: ops.user.id,
      kind: "PHARMACY",
      name: `Low Cleanup Pharmacy ${runSuffix}`,
      licenseNumber: `MA-LOWP-${licenseBase}`,
    });
    const treatingDoc = await seedUser({
      email: `low-doc-treat-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      facilityId: clinic,
      credentialVerified: true,
    });
    const unrelatedDoc = await seedUser({
      email: `low-doc-unrel-${runSuffix}@medisync.test`,
      role: "DOCTOR",
      credentialVerified: true,
    });
    const pharmacist = await seedUser({
      email: `low-pharm-${runSuffix}@medisync.test`,
      role: "PHARMACIST",
      facilityId: pharmFac,
      credentialVerified: true,
    });
    const rawPhone = `+212661${String(licenseBase).slice(0, 2)}8877`;
    const patient = await seedUser({
      email: `low-pat-${runSuffix}@medisync.test`,
      role: "PATIENT",
      phone: rawPhone,
      phoneVerified: true,
    });

    // Seed medical profile + insurance policy for patient
    await pool.query(
      `INSERT INTO patient_medical_profiles (user_id, country_code, blood_type)
       VALUES ($1, 'MA', 'O+')`,
      [patient.user.id],
    );
    const polRes = await pool.query<{ id: string }>(
      `INSERT INTO patient_insurance_policies (
         user_id, country_code, provider_name, policy_number, member_id,
         coverage_percent, verification_status, valid_until, is_primary
       )
       VALUES ($1, 'MA', 'AMO', $2, $3, 70, 'VERIFIED', '2029-12-31', TRUE)
       RETURNING id`,
      [patient.user.id, `POL-LOW-${runSuffix}`, `MEM-LOW-${runSuffix}`],
    );
    createdPolicyIds.push(polRes.rows[0]!.id);

    // Seed future CONFIRMED appointment with treatingDoc
    const futureStart = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    futureStart.setUTCMinutes(0, 0, 0);
    const futureEnd = new Date(futureStart.getTime() + 30 * 60 * 1000);
    const schedRes = await pool.query<{ id: string }>(
      `INSERT INTO doctor_schedules (
         country_code, doctor_user_id, facility_id, day_of_week,
         start_time_utc, end_time_utc, slot_duration_minutes, visit_mode
       )
       VALUES ('MA', $1, $2, $3, '08:00', '18:00', 30, 'IN_PERSON')
       RETURNING id`,
      [treatingDoc.user.id, clinic, futureStart.getUTCDay()],
    );
    const schedId = schedRes.rows[0]!.id;
    createdScheduleIds.push(schedId);

    const apptRes = await pool.query<{ id: string }>(
      `INSERT INTO appointments (
         country_code, schedule_id, facility_id, doctor_user_id, patient_user_id,
         booked_by_user_id, visit_mode, slot_start_at, slot_end_at, status, reason
       )
       VALUES ('MA', $1, $2, $3, $4, $4, 'IN_PERSON', $5::timestamptz, $6::timestamptz, 'CONFIRMED', 'Low cleanup test')
       RETURNING id`,
      [
        schedId,
        clinic,
        treatingDoc.user.id,
        patient.user.id,
        futureStart.toISOString(),
        futureEnd.toISOString(),
      ],
    );
    const apptId = apptRes.rows[0]!.id;
    createdAppointmentIds.push(apptId);

    // Seed unpaid PENDING_PAYMENT pharmacy order (holding 3 of 5 units) + open REQUESTED dispatch
    const prodRes = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/products",
      headers: { authorization: `Bearer ${pharmacist.token}` },
      payload: {
        facilityId: pharmFac,
        sku: `LOW-SKU-${runSuffix}`,
        name: "Saline Nasal Spray",
        category: "OTC_MEDICATION",
        requiresPrescription: false,
        priceMinor: 4500,
        stockQty: 5,
      },
    });
    expect(prodRes.statusCode).toBe(201);
    const prod = prodRes.json<PharmacyProductResponse>().product;
    createdProductIds.push(prod.id);

    const orderRes = await app.inject({
      method: "POST",
      url: "/v1/pharmacy/orders",
      headers: { authorization: `Bearer ${patient.token}` },
      payload: {
        facilityId: pharmFac,
        items: [{ productId: prod.id, quantity: 3 }],
        fulfillmentMode: "PHARMACY_PICKUP",
      },
    });
    expect(orderRes.statusCode).toBe(201);
    const order = orderRes.json<PharmacyOrderResponse>().order;
    createdOrderIds.push(order.id);

    const dispRes = await app.inject({
      method: "POST",
      url: "/v1/dispatch/requests",
      headers: { authorization: `Bearer ${patient.token}` },
      payload: {
        pickupLat: 33.585,
        pickupLng: -7.615,
        pickupAddress: `Low Erasure Pickup ${runSuffix}`,
        urgency: "ROUTINE",
      },
    });
    expect(dispRes.statusCode).toBe(201);
    const disp = dispRes.json<{ dispatch: DispatchRequestSummary }>().dispatch;
    createdDispatchIds.push(disp.id);

    // 1. Staff patient directory privacy:
    //    - unrelatedDoc sees 0 matches for this patient
    const unrelList = await app.inject({
      method: "GET",
      url: `/v1/directory/patients?q=${encodeURIComponent(`low-pat-${runSuffix}`)}`,
      headers: { authorization: `Bearer ${unrelatedDoc.token}` },
    });
    expect(unrelList.statusCode).toBe(200);
    expect(unrelList.json<DirectoryPatientsResponse>().patients).toHaveLength(0);

    //    - treatingDoc sees this patient, with phone masked (never raw E.164)
    const treatList = await app.inject({
      method: "GET",
      url: `/v1/directory/patients?q=${encodeURIComponent(`low-pat-${runSuffix}`)}`,
      headers: { authorization: `Bearer ${treatingDoc.token}` },
    });
    expect(treatList.statusCode).toBe(200);
    const treatMatch = treatList
      .json<DirectoryPatientsResponse>()
      .patients.find((p) => p.id === patient.user.id);
    expect(treatMatch).toBeTruthy();
    expect(treatMatch?.phone).toBe("••••8877");
    expect(treatMatch?.phone).not.toBe(rawPhone);

    //    - OPS_ADMIN still sees full phone
    const opsList = await app.inject({
      method: "GET",
      url: `/v1/directory/patients?q=${encodeURIComponent(`low-pat-${runSuffix}`)}`,
      headers: { authorization: `Bearer ${ops.token}` },
    });
    expect(opsList.statusCode).toBe(200);
    const opsMatch = opsList
      .json<DirectoryPatientsResponse>()
      .patients.find((p) => p.id === patient.user.id);
    expect(opsMatch?.phone).toBe(rawPhone);

    // 2. Account deletion cancels future appointments, pending orders (+ restores stock), open dispatches,
    //    and deletes patient_medical_profiles + patient_insurance_policies atomically
    const deleteRes = await app.inject({
      method: "DELETE",
      url: "/v1/users/me/account",
      headers: { authorization: `Bearer ${patient.token}` },
      payload: { confirmation: "DELETE_MY_ACCOUNT" },
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json<{ deleted: boolean }>().deleted).toBe(true);

    const [apptRow, orderRow, stockRow, dispRow, profRow, polRow] =
      await Promise.all([
        pool.query<{ status: string }>(
          `SELECT status FROM appointments WHERE id = $1`,
          [apptId],
        ),
        pool.query<{ status: string }>(
          `SELECT status FROM pharmacy_orders WHERE id = $1`,
          [order.id],
        ),
        pool.query<{ stock_qty: number }>(
          `SELECT stock_qty FROM pharmacy_products WHERE id = $1`,
          [prod.id],
        ),
        pool.query<{ status: string }>(
          `SELECT status FROM dispatch_requests WHERE id = $1`,
          [disp.id],
        ),
        pool.query(
          `SELECT user_id FROM patient_medical_profiles WHERE user_id = $1`,
          [patient.user.id],
        ),
        pool.query(
          `SELECT id FROM patient_insurance_policies WHERE user_id = $1`,
          [patient.user.id],
        ),
      ]);

    expect(apptRow.rows[0]?.status).toBe("CANCELLED");
    expect(orderRow.rows[0]?.status).toBe("CANCELLED");
    expect(stockRow.rows[0]?.stock_qty).toBe(5);
    expect(dispRow.rows[0]?.status).toBe("CANCELLED");
    expect(profRow.rowCount).toBe(0);
    expect(polRow.rowCount).toBe(0);
  });
});
