import { supabase } from './supabase';

export type CotationNotificationEventType = 'soumission' | 'rejet' | 'validation' | 'gagnee';

export interface CotationNotificationPayload {
  eventType: CotationNotificationEventType;
  cotationId?: number | string;
  cotationCode?: string;
  statut?: string;
  client?: string;
  scope?: string;
  gestionnaire?: string;
  modeTransport?: string;
  referenceEmail?: string;
  vente?: number;
  achat?: number;
  marge?: number;
  margePct?: number;
  submissionTime?: string;
  validationTime?: string;
  validatorName?: string;
  logoUrl?: string;
  actorEmail?: string;
  actorName?: string;
  managerEmail?: string;
  validatorLevel1Email?: string;
  validatorLevel2Email?: string;
  recipients: string[];
  rejectReason?: string;
  aoNumber?: string;
  aoClient?: string;
  aoType?: string;
  aoTitle?: string;
  dateReception?: string;
  dateLimite?: string;
  commentaire?: string;
}

const normalizeEmail = (value?: string): string => String(value || '').trim().toLowerCase();

export const dedupeEmails = (emails: Array<string | undefined | null>): string[] =>
  Array.from(
    new Set(
      emails
        .map((item) => normalizeEmail(item || ''))
        .filter((item) => item.includes('@'))
    )
  );

export async function sendCotationNotification(payload: CotationNotificationPayload): Promise<void> {
  const recipients = dedupeEmails(payload.recipients);
  if (recipients.length === 0) return;

  const { error } = await supabase.functions.invoke('send-cotation-notification', {
    body: {
      ...payload,
      recipients,
      // Pas d'URL publique demandee: on reference le code cotation.
      appReference: payload.cotationCode || payload.cotationId || null,
    },
  });

  if (error) {
    throw error;
  }
}

