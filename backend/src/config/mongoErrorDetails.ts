type ErrorRecord = Record<string, unknown>;

const MAX_ERROR_DETAILS = 12;
const MAX_CAUSE_DEPTH = 6;
const AUTHENTICATION_ERROR_CODE = 8000;
const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/;
const SAFE_CODE = /^[A-Za-z0-9_]{1,64}$/;
const SAFE_SYSCALL = /^[A-Za-z][A-Za-z0-9_]{0,31}$/;

const isRecord = (value: unknown): value is ErrorRecord =>
  typeof value === "object" && value !== null;

const getSafeConstructorName = (value: ErrorRecord): string => {
  const constructor = value.constructor;
  if (
    typeof constructor === "function" &&
    typeof constructor.name === "string" &&
    SAFE_NAME.test(constructor.name)
  ) {
    return constructor.name;
  }

  return "Unknown";
};

const getSafeName = (value: ErrorRecord): string => {
  const name = value.name;
  if (typeof name === "string" && SAFE_NAME.test(name)) {
    return name;
  }

  const constructor = value.constructor;
  if (
    typeof constructor === "function" &&
    typeof constructor.name === "string" &&
    SAFE_NAME.test(constructor.name)
  ) {
    return constructor.name;
  }

  return "UnknownError";
};

const getSafeCode = (error: ErrorRecord): string | undefined => {
  const code = error.code;
  if (typeof code === "string" && SAFE_CODE.test(code)) {
    return code;
  }

  if (typeof code === "number" && Number.isSafeInteger(code)) {
    return String(code);
  }

  return undefined;
};

const getSafeErrno = (error: ErrorRecord): string | undefined => {
  const errno = error.errno;
  if (typeof errno === "number" && Number.isSafeInteger(errno)) {
    return String(errno);
  }
  if (typeof errno === "string" && /^-?\d{1,12}$/.test(errno)) {
    return errno;
  }
  return undefined;
};

const getSafeSyscall = (error: ErrorRecord): string | undefined => {
  const syscall = error.syscall;
  return typeof syscall === "string" && SAFE_SYSCALL.test(syscall)
    ? syscall
    : undefined;
};

const getSafePort = (error: ErrorRecord): number | undefined => {
  const port = error.port;
  return typeof port === "number" &&
    Number.isInteger(port) &&
    port >= 0 &&
    port <= 65535
    ? port
    : undefined;
};

const describeStructure = (value: unknown): string => {
  if (value === undefined || value === null) {
    return "absent";
  }
  if (isRecord(value)) {
    return getSafeName(value);
  }
  return typeof value;
};

const describeMetadata = (error: ErrorRecord): string => {
  const name = getSafeName(error);
  const constructor = getSafeConstructorName(error);
  const code = getSafeCode(error);
  const errno = getSafeErrno(error);
  const syscall = getSafeSyscall(error);
  const port = getSafePort(error);
  const cause = describeStructure(error.cause);
  const reason = describeStructure(error.reason);
  const fields = [
    `constructor=${constructor}`,
    `name=${name}`,
    `code=${code ?? "absent"}`,
    `errno=${errno ?? "absent"}`,
    `syscall=${syscall ?? "absent"}`,
    `port=${port ?? "absent"}`,
    `cause=${cause}`,
    `reason=${reason}`,
  ];

  const servers = error.servers;
  if (servers instanceof Map) {
    fields.push(`topologyServers=${servers.size}`);
  } else {
    fields.push("topologyServers=absent");
  }

  return fields.join(", ");
};

export const formatMongoErrorDetails = (error: unknown): string => {
  const pending: Array<{ value: unknown; path: string; depth: number }> = [
    { value: error, path: "root", depth: 0 },
  ];
  const visited = new Set<object>();
  const details: string[] = [];
  let authenticationFailed = false;

  while (pending.length > 0 && details.length < MAX_ERROR_DETAILS) {
    const current = pending.shift();
    if (!current || !isRecord(current.value) || visited.has(current.value)) {
      continue;
    }

    visited.add(current.value);
    if (
      current.value.code === AUTHENTICATION_ERROR_CODE ||
      current.value.codeName === "AuthenticationFailed"
    ) {
      authenticationFailed = true;
    }
    details.push(`${current.path}{${describeMetadata(current.value)}}`);

    if (current.depth >= MAX_CAUSE_DEPTH) {
      continue;
    }

    const addRelatedError = (value: unknown, path: string): void => {
      if (isRecord(value) && !visited.has(value)) {
        pending.push({
          value,
          path,
          depth: current.depth + 1,
        });
      }
    };

    addRelatedError(current.value.cause, `${current.path}.cause`);
    addRelatedError(current.value.reason, `${current.path}.reason`);
    addRelatedError(current.value.error, `${current.path}.error`);

    const errors = current.value.errors;
    if (Array.isArray(errors)) {
      errors.slice(0, MAX_ERROR_DETAILS).forEach((nestedError, index) => {
        addRelatedError(nestedError, `${current.path}.errors[${index}]`);
      });
    }

    const servers = current.value.servers;
    if (servers instanceof Map) {
      let index = 0;
      for (const server of servers.values()) {
        if (index >= MAX_ERROR_DETAILS || details.length + pending.length >= MAX_ERROR_DETAILS) {
          break;
        }

        if (isRecord(server)) {
          addRelatedError(server.error, `${current.path}.servers[${index}].error`);
        }
        index += 1;
      }
    }
  }

  const diagnosis = authenticationFailed
    ? "Authentication failed (MongoDB code 8000). Atlas was reached; check the database user's credentials, percent-encode reserved characters in the URI username/password, and confirm authSource (Atlas database users usually authenticate against admin)."
    : undefined;
  const metadata = details.length > 0
    ? details.join("; ")
    : "no structured error metadata available";

  return `MongoDB connection error details (sanitized): ${[
    diagnosis,
    metadata,
  ]
    .filter(Boolean)
    .join(" ")}`;
};
