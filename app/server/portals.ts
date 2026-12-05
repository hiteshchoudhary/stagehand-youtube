// What each agent needs to know about its portal: where it lives and which
// (dummy) credentials to use. Data comes from the same file that generates the sites.
// @ts-ignore: plain .mjs data file shared with the site generator
import { PORTALS, TARGET_PERIOD } from "../../scripts/portals.data.mjs";

export type Credential = {
  /** Words that identify the input on the page, e.g. ["email"] or ["vendor"]. */
  matchers: string[];
  /** How we describe the field to Stagehand. */
  label: string;
  value: string;
};

export type PortalTarget = {
  id: string;
  company: string;
  url: string;
  credentials: Credential[];
  /** Shown on the dashboard when this portal asks for a verification code. */
  humanHint?: string;
};

export { TARGET_PERIOD };

const envKey = (id: string) => `PORTAL_URL_${id.toUpperCase().replace(/-/g, "_")}`;

function credentialsFor(login: any): Credential[] {
  switch (login.kind) {
    case "email-password":
    case "two-step":
      return [
        { matchers: ["email"], label: "email address", value: login.email },
        { matchers: ["password"], label: "password", value: login.password },
      ];
    case "vendor-pin":
      return [
        { matchers: ["vendor"], label: "Vendor ID", value: login.vendorId },
        { matchers: ["pin"], label: "PIN", value: login.pin },
      ];
    case "username-password-otp":
      return [
        { matchers: ["user"], label: "username", value: login.username },
        { matchers: ["password"], label: "password", value: login.password },
      ];
    default:
      throw new Error(`Unknown login kind: ${login.kind}`);
  }
}

export function loadPortals(): PortalTarget[] {
  return (PORTALS as any[]).map((p, i) => {
    const url = process.env[envKey(p.id)];
    return {
      id: p.id,
      company: p.company,
      // Demo mode falls back to the local previews from `npm run portal`.
      url: url || (process.env.DEMO === "1" ? `http://localhost:${5101 + i}` : ""),
      credentials: credentialsFor(p.login),
      humanHint: p.login.otp ? `Code sent to your phone: ${p.login.otp.replace(/(\d{3})(\d{3})/, "$1 $2")}` : undefined,
    };
  });
}

export function missingUrls(portals: PortalTarget[]): string[] {
  return portals.filter((p) => !p.url).map((p) => envKey(p.id));
}
