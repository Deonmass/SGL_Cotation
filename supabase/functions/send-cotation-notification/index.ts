import nodemailer from "npm:nodemailer@6.9.14";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function getEnv(name: string) {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing environment variable: ${name}`);
  return v;
}

function escapeHtml(input: string) {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function fmtDateTime(value?: string) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa" });
}

function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function fmtMoney(value?: number) {
  return toNumber(value).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtPct(value?: number) {
  return `${toNumber(value).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

function clean(value?: string) {
  const v = String(value ?? "").trim();
  return v || "—";
}

type EventType = "soumission" | "rejet" | "validation" | "gagnee";

type Payload = {
  eventType: EventType | string;
  cotationId?: number;
  cotationCode?: string;
  statut?: string;

  actorEmail?: string;
  actorName?: string;

  managerEmail?: string;
  validatorLevel1Email?: string;
  validatorLevel2Email?: string;
  recipients: string[];

  rejectReason?: string;
  appReference?: string;

  // Détails cotation
  client?: string;
  scope?: string;
  gestionnaire?: string;
  modeTransport?: string;
  referenceEmail?: string;
  vente?: number;
  achat?: number;
  marge?: number;
  margePct?: number;
  logoUrl?: string;

  // Infos complémentaires action
  submissionTime?: string; // soumission
  validatorName?: string; // rejet
  validationTime?: string; // validation
  aoNumber?: string;
  aoClient?: string;
  aoType?: string;
  aoTitle?: string;
  dateReception?: string;
  dateLimite?: string;
  commentaire?: string;
};

function fmtDateOnly(value?: string) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("fr-FR", { timeZone: "Africa/Kinshasa" });
}

function parseReferenceMailLabel(value?: string) {
  const raw = String(value || "").trim();
  if (!raw) return "—";
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const first = parsed[0] as { titre?: string; email?: string } | undefined;
      if (!first) return "—";
      const titre = String(first.titre || "").trim();
      const email = String(first.email || "").trim();
      return [titre, email].filter(Boolean).join(", ") || "—";
    }
    return raw;
  } catch {
    return raw;
  }
}

function isAoNotification(p: Payload) {
  const statut = String(p.statut || "").toLowerCase();
  return Boolean(
    p.aoNumber ||
    p.aoTitle ||
    p.aoType ||
    p.dateReception ||
    p.dateLimite ||
    p.commentaire ||
    statut.includes("ao")
  );
}

function buildAoDeepLinkUrl(p: Payload) {
  const code = String(p.aoNumber || p.cotationCode || p.appReference || "").trim();
  if (!code) return "";
  const appUrl = String(Deno.env.get("APP_URL") || Deno.env.get("SITE_URL") || "").trim();
  if (!appUrl) return "";
  try {
    const url = new URL(appUrl);
    url.pathname = "/";
    url.searchParams.set("openAo", code);
    return url.toString();
  } catch {
    return "";
  }
}

function buildCotationDeepLinkUrl(p: Payload) {
  const code = String(p.cotationCode || p.appReference || "").trim();
  if (!code) return "";
  const appUrl = String(Deno.env.get("APP_URL") || Deno.env.get("SITE_URL") || "").trim();
  if (!appUrl) return "";
  try {
    const url = new URL(appUrl);
    url.pathname = "/";
    url.searchParams.set("openCotation", code);
    return url.toString();
  } catch {
    return "";
  }
}

function buildFrenchSubject(p: Payload) {
  const code = clean(p.cotationCode || p.appReference || "N/A");
  const et = String(p.eventType || "");
  if (isAoNotification(p) && et === "soumission") {
    return `Nouvel appel d'offre - ${code}`;
  }
  switch (et) {
    case "soumission":
      return `Nouvelle soumission - ${code}`;
    case "rejet":
      return `Soumission rejetée - ${code}`;
    case "validation":
      return `Validation - ${code}`;
    case "gagnee":
      return `Cotation marquée gagnée - ${code}`;
    default:
      return `Mise à jour de cotation - ${code}`;
  }
}

function buildActionBlock(p: Payload) {
  const et = String(p.eventType || "");
  if (et === "soumission") {
    return `
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Gestionnaire</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.gestionnaire))}</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Heure de soumission</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(fmtDateTime(p.submissionTime))}</td>
      </tr>
    `;
  }

  if (et === "rejet") {
    return `
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Validateur</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.validatorName || p.actorName))}</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Raison du rejet</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;color:#b91c1c;">${escapeHtml(clean(p.rejectReason))}</td>
      </tr>
    `;
  }

  if (et === "validation") {
    return `
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Heure de validation</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(fmtDateTime(p.validationTime))}</td>
      </tr>
    `;
  }

  if (et === "gagnee") {
    return `
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Information</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;">La cotation a été marquée gagnée.</td>
      </tr>
    `;
  }

  return "";
}

function buildFrenchHtml(p: Payload) {
  const code = escapeHtml(clean(p.cotationCode || p.appReference || "N/A"));
  const eventType = String(p.eventType || "");

  const eventLabel =
    eventType === "soumission"
      ? "Soumission"
      : eventType === "rejet"
      ? "Rejet"
      : eventType === "validation"
      ? "Validation"
      : eventType === "gagnee"
      ? "Marquée gagnée"
      : "Mise à jour";

  const logoUrl = escapeHtml(String(p.logoUrl || "").trim());
  const actionBlock = buildActionBlock(p);
  const cotationDeepLink = buildCotationDeepLinkUrl(p);
  const isNewAoNotification = eventType === "soumission" && isAoNotification(p);
  const headerStyle = isNewAoNotification
    ? "padding:18px 22px;background:linear-gradient(135deg,#7f1d1d,#ef4444);color:#fff;"
    : "padding:18px 22px;background:linear-gradient(135deg,#0f172a,#1d4ed8);color:#fff;";
  const headerTitle = isNewAoNotification ? "Appel d'offre" : eventLabel;
  const aoCode = escapeHtml(clean(p.aoNumber || p.cotationCode || p.appReference || "N/A"));

  if (isNewAoNotification) {
    const aoDeepLink = buildAoDeepLinkUrl(p);
    return `
    <div style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a;">
      <div style="max-width:760px;margin:0 auto;background:#fff;border:1px solid #fecaca;border-radius:14px;overflow:hidden;">
        <div style="${headerStyle}">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="vertical-align:middle;">
                <div style="font-size:32px;font-weight:700;line-height:1;">SGL Appel d'Offres</div>
              </td>
              <td style="text-align:right;vertical-align:middle;">
                <div style="font-size:13px;opacity:.92;">${headerTitle}</div>
                <div style="font-size:18px;font-weight:700;">${aoCode}</div>
              </td>
            </tr>
          </table>
        </div>

        <div style="padding:20px 22px;">
          <p style="margin:0 0 12px;font-size:14px;">
            Nouvelle notification liée à l'<strong>appel d'offre</strong> <strong>${aoCode}</strong>.
          </p>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13px;">
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;width:42%;font-weight:600;">N° Appel d'Offre</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${aoCode}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">Client</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.aoClient || p.client))}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">Type</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.aoType || p.scope))}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">Titre</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.aoTitle))}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">Date de reception</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(fmtDateOnly(p.dateReception))}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">Date limite</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(fmtDateOnly(p.dateLimite))}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">Reference mail (titre, email)</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(parseReferenceMailLabel(p.referenceEmail))}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">Commentaire</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.commentaire))}</td></tr>
            <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#fff1f2;font-weight:600;">BID Manager</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.gestionnaire))}</td></tr>
          </table>
          ${
            aoDeepLink
              ? `<div style="margin-top:16px;">
                  <a href="${escapeHtml(aoDeepLink)}" style="display:inline-block;padding:10px 14px;border-radius:8px;background:#dc2626;color:#fff;text-decoration:none;font-weight:700;">
                    Ouvrir dans SGL Appel d'Offres
                  </a>
                  <div style="margin-top:8px;font-size:12px;color:#64748b;">
                    Si vous n'êtes pas connecté, connectez-vous puis l'AO s'ouvrira automatiquement.
                  </div>
                </div>`
              : ''
          }
        </div>
      </div>
    </div>
    `;
  }

  return `
  <div style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a;">
    <div style="max-width:760px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
      <div style="${headerStyle}">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="vertical-align:middle;">
              ${
                logoUrl
                  ? `<img src="${logoUrl}" alt="Shipping GL" style="height:42px;max-width:180px;display:block;" />`
                  : `<div style="font-size:18px;font-weight:700;">SGL Cotation</div>`
              }
            </td>
            <td style="text-align:right;vertical-align:middle;">
              <div style="font-size:13px;opacity:.92;">${eventLabel}</div>
              <div style="font-size:18px;font-weight:700;">${code}</div>
            </td>
          </tr>
        </table>
      </div>

      <div style="padding:20px 22px;">
        <p style="margin:0 0 12px;font-size:14px;">
          Notification liée à la cotation <strong>${code}</strong>.
        </p>
        <p style="margin:0 0 18px;font-size:13px;color:#334155;">
          <strong>Déclenché par:</strong> ${escapeHtml(clean(p.actorName || "Système"))} (${escapeHtml(clean(p.actorEmail))})
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13px;">
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;width:42%;font-weight:600;">Code</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${code}</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Client</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.client))}</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Scope</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.scope))}</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Gestionnaire</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.gestionnaire))}</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Mode de transport</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.modeTransport))}</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Référence email</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.referenceEmail))}</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Vente</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${fmtMoney(p.vente)} USD</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Achat</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${fmtMoney(p.achat)} USD</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Marge</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${fmtMoney(p.marge)} USD</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">% Marge</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${fmtPct(p.margePct)}</td></tr>
          <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Statut</td><td style="padding:8px 10px;border:1px solid #e2e8f0;">${escapeHtml(clean(p.statut))}</td></tr>
          ${actionBlock}
        </table>
        ${
          cotationDeepLink
            ? `<div style="margin-top:16px;">
                <a href="${escapeHtml(cotationDeepLink)}" style="display:inline-block;padding:10px 14px;border-radius:8px;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:700;">
                  Ouvrir la cotation dans l'application
                </a>
                <div style="margin-top:8px;font-size:12px;color:#64748b;">
                  Si vous n'êtes pas connecté, connectez-vous puis la cotation s'ouvrira automatiquement.
                </div>
              </div>`
            : ''
        }

        <p style="margin:16px 0 0;font-size:12px;color:#475569;">
          Référence application: <strong>${escapeHtml(clean(p.appReference || p.cotationCode || "N/A"))}</strong>
        </p>
      </div>
    </div>
  </div>
  `;
}

function buildFrenchText(p: Payload) {
  const code = clean(p.cotationCode || p.appReference || "N/A");
  const eventType = String(p.eventType || "");
  const eventLabel =
    eventType === "soumission"
      ? "Soumission"
      : eventType === "rejet"
      ? "Rejet"
      : eventType === "validation"
      ? "Validation"
      : eventType === "gagnee"
      ? "Marquée gagnée"
      : "Mise à jour";

  let actionInfo = "";
  const isNewAoNotification = eventType === "soumission" && isAoNotification(p);
  if (isNewAoNotification) {
    const aoDeepLink = buildAoDeepLinkUrl(p);
    return [
      "Notification Appel d'offre",
      `N° Appel d'Offre: ${clean(p.aoNumber || p.cotationCode || p.appReference || "N/A")}`,
      `Client: ${clean(p.aoClient || p.client)}`,
      `Type: ${clean(p.aoType || p.scope)}`,
      `Titre: ${clean(p.aoTitle)}`,
      `Date de reception: ${fmtDateOnly(p.dateReception)}`,
      `Date limite: ${fmtDateOnly(p.dateLimite)}`,
      `Reference mail (titre, email): ${parseReferenceMailLabel(p.referenceEmail)}`,
      `Commentaire: ${clean(p.commentaire)}`,
      `BID Manager: ${clean(p.gestionnaire)}`,
      ...(aoDeepLink ? [`Ouvrir dans l'application: ${aoDeepLink}`] : []),
    ].join("\n");
  }
  const cotationDeepLink = buildCotationDeepLinkUrl(p);

  if (eventType === "soumission") {
    actionInfo = `Gestionnaire: ${clean(p.gestionnaire)}\nHeure de soumission: ${fmtDateTime(p.submissionTime)}`;
  } else if (eventType === "rejet") {
    actionInfo = `Validateur: ${clean(p.validatorName || p.actorName)}\nRaison du rejet: ${clean(p.rejectReason)}`;
  } else if (eventType === "validation") {
    actionInfo = `Heure de validation: ${fmtDateTime(p.validationTime)}`;
  }

  return [
    `Notification cotation - ${eventLabel}`,
    `Code: ${code}`,
    `Client: ${clean(p.client)}`,
    `Scope: ${clean(p.scope)}`,
    `Gestionnaire: ${clean(p.gestionnaire)}`,
    `Mode de transport: ${clean(p.modeTransport)}`,
    `Référence email: ${clean(p.referenceEmail)}`,
    `Vente: ${fmtMoney(p.vente)} USD`,
    `Achat: ${fmtMoney(p.achat)} USD`,
    `Marge: ${fmtMoney(p.marge)} USD`,
    `% Marge: ${fmtPct(p.margePct)}`,
    `Statut: ${clean(p.statut)}`,
    actionInfo,
    `Déclenché par: ${clean(p.actorName)} (${clean(p.actorEmail)})`,
    `Référence application: ${clean(p.appReference || code)}`,
    ...(cotationDeepLink ? [`Ouvrir dans l'application: ${cotationDeepLink}`] : []),
  ]
    .filter(Boolean)
    .join("\n");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed" }, 405);
  }

  let payload: Payload;
  try {
    payload = (await req.json()) as Payload;
  } catch {
    return jsonResponse({ success: false, error: "Invalid JSON body" }, 400);
  }

  if (!payload || !Array.isArray(payload.recipients) || payload.recipients.length === 0) {
    return jsonResponse({ success: false, error: "recipients must be a non-empty array" }, 400);
  }

  const normalizedRecipients = Array.from(
    new Set(
      payload.recipients
        .map((e) => String(e || "").trim().toLowerCase())
        .filter((e) => e.includes("@")),
    ),
  );

  if (normalizedRecipients.length === 0) {
    return jsonResponse({ success: false, error: "No valid recipient emails" }, 400);
  }

  try {
    const smtpHost = getEnv("SMTP_HOST");
    const smtpPort = Number(getEnv("SMTP_PORT"));
    const smtpUser = getEnv("SMTP_USER");
    const smtpPass = getEnv("SMTP_PASS");
    const smtpFrom = getEnv("SMTP_FROM");
    const smtpFromName = getEnv("SMTP_FROM_NAME");

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    const subject = buildFrenchSubject(payload);
    const html = buildFrenchHtml(payload);
    const text = buildFrenchText(payload);

    const sendResult = await transporter.sendMail({
      from: `"${smtpFromName}" <${smtpFrom}>`,
      to: normalizedRecipients.join(","),
      subject,
      html,
      text,
    });

    return jsonResponse({
      success: true,
      messageId: sendResult?.messageId ?? null,
      recipients: normalizedRecipients,
    });
  } catch (err) {
    return jsonResponse(
      {
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
      },
      500,
    );
  }
});

