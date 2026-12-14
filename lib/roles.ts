/** Who can do what. The server checks the same rules (see lib/server/auth.ts). */

export type Role = "Owner" | "Manager" | "Staff" | "Accountant";

export const ROLES: { role: Role; what: string }[] = [
  { role: "Owner", what: "Everything, including plan, team and security" },
  { role: "Manager", what: "Billing, udhaar, items, customers, reports. Not plan or team." },
  { role: "Staff", what: "Scan parchis, make bills and take payments. No reports, settings or deleting." },
  { role: "Accountant", what: "View bills, reports and udhaar, download for GST. Cannot change anything." },
];

export type Can = "edit" | "settings" | "team" | "plan" | "reports" | "deletePayments" | "cancelBills";

const RULES: Record<Role, Can[]> = {
  Owner: ["edit", "settings", "team", "plan", "reports", "deletePayments", "cancelBills"],
  Manager: ["edit", "settings", "reports", "deletePayments", "cancelBills"],
  Staff: ["edit"],
  Accountant: ["reports"],
};

export const can = (role: Role | undefined, what: Can) => RULES[role ?? "Owner"].includes(what);

/** Pages each role may open (prefix match). */
export function pageAllowed(role: Role | undefined, path: string) {
  const r = role ?? "Owner";
  if (r === "Owner" || r === "Manager") return !(r === "Manager" && path.startsWith("/app/security"));
  if (r === "Staff") return !["/app/reports", "/app/insights", "/app/settings", "/app/integrations", "/app/security"].some((p) => path.startsWith(p));
  // Accountant: read-only pages
  return !["/app/capture", "/app/bills/new", "/app/settings", "/app/integrations", "/app/security", "/app/review"].some((p) => path.startsWith(p));
}
