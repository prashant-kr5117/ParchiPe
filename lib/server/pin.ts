import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db } from "./db";

/**
 * Login PIN: the free guard used while SMS login is not set up.
 * Each mobile number sets a 6-digit PIN on its first login; later logins need it.
 * Once MSG91 keys are added, logins use SMS codes and the PIN is no longer asked.
 */

const WEAK = new Set(["000000", "111111", "123456", "654321", "123123", "112233", "121212", "999999", "222222", "555555"]);

export function pinProblem(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return "The PIN must be 6 digits.";
  if (WEAK.has(pin) || /^(\d)\1+$/.test(pin)) return "This PIN is too easy to guess. Choose another.";
  return null;
}

function hash(pin: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pin, salt, 32).toString("hex")}`;
}

function matches(pin: string, stored: string) {
  const [s, h] = stored.split(":");
  const want = Buffer.from(h, "hex");
  const got = scryptSync(pin, Buffer.from(s, "hex"), 32);
  return want.length === got.length && timingSafeEqual(want, got);
}

export async function hasPin(phone: string) {
  const sql = (await db())!;
  return ((await sql`select 1 from login_pins where phone = ${phone}`) as unknown[]).length > 0;
}

export async function setPin(phone: string, pin: string) {
  const sql = (await db())!;
  await sql`insert into login_pins (phone, hash) values (${phone}, ${hash(pin)})
    on conflict (phone) do update set hash = excluded.hash, set_at = now()`;
}

export async function checkPin(phone: string, pin: string) {
  const sql = (await db())!;
  const row = ((await sql`select hash from login_pins where phone = ${phone}`) as { hash: string }[])[0];
  return !!row && /^\d{6}$/.test(pin) && matches(pin, row.hash);
}

export async function clearPin(phone: string) {
  const sql = (await db())!;
  await sql`delete from login_pins where phone = ${phone}`;
}
