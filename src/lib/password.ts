export type PasswordRuleKey = "length" | "upper" | "lower" | "digit" | "symbol";

export const PASSWORD_RULES: { key: PasswordRuleKey; label: string; test: (pw: string) => boolean }[] = [
  { key: "length", label: "At least 8 characters", test: (pw) => pw.length >= 8 },
  { key: "upper", label: "One uppercase letter (A–Z)", test: (pw) => /[A-Z]/.test(pw) },
  { key: "lower", label: "One lowercase letter (a–z)", test: (pw) => /[a-z]/.test(pw) },
  { key: "digit", label: "One number (0–9)", test: (pw) => /[0-9]/.test(pw) },
  { key: "symbol", label: "One symbol (e.g. ! @ # $ %)", test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

export function passwordChecks(pw: string): Record<PasswordRuleKey, boolean> {
  return {
    length: PASSWORD_RULES[0].test(pw),
    upper: PASSWORD_RULES[1].test(pw),
    lower: PASSWORD_RULES[2].test(pw),
    digit: PASSWORD_RULES[3].test(pw),
    symbol: PASSWORD_RULES[4].test(pw),
  };
}

export function passwordIsValid(pw: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(pw));
}
