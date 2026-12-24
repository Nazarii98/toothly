import type { TFunction } from "i18next";

const ERROR_KEYS: Record<string, string> = {
  "auth/invalid-email": "errors.invalidEmail",
  "auth/missing-email": "errors.invalidEmail",
  "auth/user-not-found": "errors.userNotFound",
  "auth/wrong-password": "errors.wrongPassword",
  "auth/missing-password": "errors.wrongPassword",
  "auth/invalid-credential": "errors.invalidCredential",
  "auth/invalid-login-credentials": "errors.invalidCredential",
  "auth/too-many-requests": "errors.tooManyRequests",
  "auth/network-request-failed": "errors.networkError",
  "auth/timeout": "errors.networkError",
  unavailable: "errors.networkError",
  "auth/email-already-in-use": "errors.emailAlreadyInUse",
  "auth/weak-password": "errors.weakPassword",
  "auth/password-does-not-meet-requirements": "errors.weakPassword",
  "auth/user-disabled": "errors.userDisabled",
};

export function getErrorCode(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "";
}

export function isWrongPasswordError(e: unknown): boolean {
  return [
    "auth/wrong-password",
    "auth/invalid-credential",
    "auth/invalid-login-credentials",
  ].includes(getErrorCode(e));
}

export function authErrorMessage(
  e: unknown,
  t: TFunction,
  fallbackKey = "errors.unknown",
): string {
  return t(ERROR_KEYS[getErrorCode(e)] ?? fallbackKey);
}
