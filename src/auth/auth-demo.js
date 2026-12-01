// Public prototype fixtures, never real credentials. Only a digest survives route changes, in memory.
export const demoAccount = {
  email: "demo@example.com",
  password: "HunterDemo2026!",
  code: "246810",
};
let changedPasswordDigest = null;
const digest = async (value) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  )
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
export const verifyDemoPassword = async (value) =>
  (await digest(value)) ===
  (changedPasswordDigest || (await digest(demoAccount.password)));
export const changeDemoPassword = async (value) => {
  changedPasswordDigest = await digest(value);
};
export const validEmail = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export function passwordIssue(value) {
  if (value.length < 8 || value.length > 128) return "密码需为 8–128 个字符";
  if (
    /^(?:password|12345678|qwerty|hunterbuddy)/i.test(value) ||
    /^(.)\1+$/.test(value)
  )
    return "请避免常见或重复字符组成的弱密码";
  return "";
}
