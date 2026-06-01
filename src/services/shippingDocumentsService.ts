import type { PostgrestError } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type ShippingDocumentInsertRow = {
  designation: string;
  mode_transport: string;
  created_by?: string | null;
};

export type InsertShippingDocumentsResult = {
  inserted: number;
  skipped: number;
  ids: number[];
};

function shippingDocKey(designation: string, mode_transport: string) {
  return `${designation.trim().toLowerCase()}|${mode_transport.trim().toLowerCase()}`;
}

export function isShippingDocumentsPkeyError(error: PostgrestError | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '23505') return true;
  return /shipping_documents_pkey|duplicate key/i.test(error.message || '');
}

async function syncShippingDocumentsIdSequence(): Promise<void> {
  const { error } = await supabase.rpc('ensure_shipping_documents_id_seq');
  if (!error) return;
  if (/Could not find the function|42883|PGRST202/i.test(error.message || '')) return;
  console.warn('ensure_shipping_documents_id_seq:', error.message);
}

async function insertOneRow(payload: {
  designation: string;
  mode_transport: string;
  created_by: string | null;
}): Promise<number> {
  const basePayload = {
    designation: payload.designation.trim(),
    mode_transport: payload.mode_transport.trim(),
    created_by: payload.created_by,
  };

  const tryInsert = async (withId?: number) => {
    const row = withId != null ? { ...basePayload, id: withId } : basePayload;
    return supabase.from('shipping_documents').insert(row).select('id').single();
  };

  let { data, error } = await tryInsert();
  if (error && isShippingDocumentsPkeyError(error)) {
    await syncShippingDocumentsIdSequence();
    ({ data, error } = await tryInsert());
  }
  if (error && isShippingDocumentsPkeyError(error)) {
    const { data: maxRow, error: maxErr } = await supabase
      .from('shipping_documents')
      .select('id')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (maxErr) throw maxErr;
    const nextId = Number(maxRow?.id ?? 0) + 1;
    ({ data, error } = await tryInsert(nextId));
    if (!error) void syncShippingDocumentsIdSequence();
  }
  if (error) throw error;
  if (data?.id == null) throw new Error('Insertion sans identifiant retourné');
  return Number(data.id);
}

/** Insère des lignes shipping_documents en évitant les doublons (désignation + mode). */
export async function insertShippingDocuments(
  rows: ShippingDocumentInsertRow[],
): Promise<InsertShippingDocumentsResult> {
  if (rows.length === 0) return { inserted: 0, skipped: 0, ids: [] };

  const { data: existing, error: fetchErr } = await supabase
    .from('shipping_documents')
    .select('id, designation, mode_transport');
  if (fetchErr) throw fetchErr;

  const existingKeys = new Set(
    (existing || []).map((r) =>
      shippingDocKey(String(r.designation ?? ''), String(r.mode_transport ?? '')),
    ),
  );

  const ids: number[] = [];
  let skipped = 0;

  for (const row of rows) {
    const des = row.designation.trim();
    const mode = row.mode_transport.trim();
    if (!des || !mode) continue;

    const key = shippingDocKey(des, mode);
    if (existingKeys.has(key)) {
      skipped += 1;
      continue;
    }

    const id = await insertOneRow({
      designation: des,
      mode_transport: mode,
      created_by: row.created_by?.trim() || null,
    });
    ids.push(id);
    existingKeys.add(key);
  }

  return { inserted: ids.length, skipped };
}
