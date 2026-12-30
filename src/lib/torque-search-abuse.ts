// Server-side only: node:net, node:crypto and PostgreSQL are never client dependencies.
import { isIP } from "node:net";
import { createPostgresCrmPool } from "./crm-postgres-adapter";
import {
  evaluatePublicAbuse,
  extractPublicNetworkSubject,
  MemoryPublicAbuseCounterStore,
  parsePublicNetworkSubjectHeader,
  TRUSTED_PROXY_NETWORK_HEADERS_ACTIVATION,
  type PublicAbuseCounterStore,
} from "./public-abuse-control";
import { PostgresPublicAbuseCounterStore } from "./public-abuse-postgres";

export const TORQUE_SEARCH_ABUSE_BUCKET = "public-torque-search";
export const TORQUE_SEARCH_ABUSE_LIMIT = 20;
export const TORQUE_SEARCH_ABUSE_WINDOW_SECONDS = 300;
const DEVELOPMENT_SECRET = "development-only-norautomatch-torque-abuse-v1";
const DEVELOPMENT_BUCKET_CAPACITY = 4096;

export type TorqueSearchAdmission =
  | { allowed: true }
  | {
      allowed: false;
      status: 429 | 503;
      body: { message: string; truthState: "RATE_LIMITED" | "ABUSE_PROTECTION_UNAVAILABLE"; matches: [] };
      headers: Record<string, string>;
    };

function unavailable(): TorqueSearchAdmission {
  return {
    allowed: false,
    status: 503,
    body: {
      message: "Torque's request protection is temporarily unavailable. Please try again later.",
      truthState: "ABUSE_PROTECTION_UNAVAILABLE",
      matches: [],
    },
    headers: {},
  };
}

function canonicalNetworkSubject(raw: string | null): string | null {
  if (!raw || raw.includes("%")) return null;
  const family = isIP(raw);
  if (family === 4) return raw;
  if (family !== 6) return null;
  // Normalize equivalent IPv6 spellings; collapse IPv4-mapped IPv6 as well.
  const host = new URL("http://[" + raw + "]/").hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host);
  if (!mapped) return host;
  const first = parseInt(mapped[1], 16);
  const second = parseInt(mapped[2], 16);
  return [first >> 8, first & 255, second >> 8, second & 255].join(".");
}

function createDatabaseStore(connectionString: string): PublicAbuseCounterStore {
  const pool = createPostgresCrmPool(connectionString, {
    statementTimeoutMs: 3_000,
    queryTimeoutMs: 5_000,
  });
  // Idle connection errors must not crash the process or log credentials.
  // Subsequent admissions still go through PostgreSQL and fail closed on error.
  pool.on("error", () => {});
  return new PostgresPublicAbuseCounterStore(pool);
}

// Test injection is local to the factory. The route uses the default instance,
// whose production store is always the existing PostgreSQL implementation.
export function createTorqueSearchAdmissionGate({
  env = process.env,
  databaseStoreFactory = createDatabaseStore,
  developmentStore = new MemoryPublicAbuseCounterStore(DEVELOPMENT_BUCKET_CAPACITY),
  now = () => new Date(),
}: {
  env?: Readonly<Record<string, string | undefined>>;
  databaseStoreFactory?: (connectionString: string) => PublicAbuseCounterStore;
  developmentStore?: PublicAbuseCounterStore;
  now?: () => Date;
} = {}) {
  let databaseStore: PublicAbuseCounterStore | undefined;
  let databaseUrl: string | undefined;

  return async (request: Request): Promise<TorqueSearchAdmission> => {
    try {
      let store: PublicAbuseCounterStore;
      let subject: string;
      let secret: string;
      let previousSecret: string | undefined;
      // Only explicit dev/test may use memory, including when demo mode is set.
      if (env.NODE_ENV === "development" || env.NODE_ENV === "test") {
        store = developmentStore;
        subject = canonicalNetworkSubject(extractPublicNetworkSubject(request, "x-forwarded-for")) ?? "local-development";
        secret = DEVELOPMENT_SECRET;
      } else {
        if (env.NORAUTO_TRUST_PROXY_NETWORK_HEADERS?.trim() !== TRUSTED_PROXY_NETWORK_HEADERS_ACTIVATION) return unavailable();
        const header = parsePublicNetworkSubjectHeader(env.NORAUTO_PUBLIC_NETWORK_SUBJECT_HEADER);
        const current = env.NORAUTO_PUBLIC_ABUSE_HMAC_SECRET?.trim();
        const previous = env.NORAUTO_PUBLIC_ABUSE_HMAC_PREVIOUS_SECRET?.trim();
        const url = env.NORAUTO_CRM_DATABASE_URL?.trim();
        if (!header || !current || current.length < 32 || !url ||
          (previous && (previous.length < 32 || previous === current))) return unavailable();
        const networkSubject = canonicalNetworkSubject(extractPublicNetworkSubject(request, header));
        if (!networkSubject) return unavailable();
        // Do not silently change databases or fall back to process-local counters.
        if (databaseStore && databaseUrl !== url) return unavailable();
        if (!databaseStore) {
          databaseStore = databaseStoreFactory(url);
          databaseUrl = url;
        }
        store = databaseStore;
        subject = networkSubject;
        secret = current;
        previousSecret = previous || undefined;
      }
      const checkedAt = now();
      const decision = await evaluatePublicAbuse({
        store,
        networkSubject: subject,
        hmacSecret: secret,
        previousHmacSecret: previousSecret,
        now: checkedAt,
        bucketKey: TORQUE_SEARCH_ABUSE_BUCKET,
        limit: TORQUE_SEARCH_ABUSE_LIMIT,
        windowSeconds: TORQUE_SEARCH_ABUSE_WINDOW_SECONDS,
      });
      if (!Number.isSafeInteger(decision.count) || decision.count < 1 ||
        !Number.isFinite(Date.parse(decision.resetAt))) return unavailable();
      if (decision.allowed) return { allowed: true };
      return {
        allowed: false,
        status: 429,
        body: { message: "Too many requests to Torque. Please wait a moment before trying again.", truthState: "RATE_LIMITED", matches: [] },
        headers: {
          "Retry-After": String(Math.max(1, Math.ceil((Date.parse(decision.resetAt) - now().getTime()) / 1000))),
          "X-RateLimit-Limit": String(decision.limit),
          "X-RateLimit-Remaining": String(decision.remaining),
        },
      };
    } catch {
      // Do not expose network identifiers, secrets, SQL errors, or database URLs.
      return unavailable();
    }
  };
}

export const admitTorqueSearch = createTorqueSearchAdmissionGate();
