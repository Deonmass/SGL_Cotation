import { useMemo } from 'react';
import baseTemplate from '../Model/GFModel_with_grid.html?raw';

type LineItem = Record<string, unknown>;

type FinancialSheetPdfModalProps = {
  open: boolean;
  onClose: () => void;
  ffCode: string;
  referenceCode: string;
  clientName: string;
  serviceLabel: string;
  regionLabel: string;
  debours: LineItem[];
  prestations: LineItem[];
  summary: {
    totalDeboursAchat: number;
    totalDeboursVente: number;
    margeDebours: number;
    totalPrestations: number;
    totalTva: number;
    margeGlobale: number;
    margePct: number;
    totalAFacturer: number;
  };
};

const fmt2 = (value: unknown) =>
  Number(value || 0).toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const pickFirst = (item: LineItem, keys: string[]) => {
  for (const key of keys) {
    if (item[key] !== undefined && item[key] !== null && String(item[key]).trim() !== '') {
      return item[key];
    }
  }
  return 0;
};

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildRows = (items: LineItem[], typeLabel: 'Débours' | 'Prestation') =>
  items
    .map((item, idx) => {
      const designation = escapeHtml(item.designation || '-');
      const unit = escapeHtml(item.uomSymbol || item.unit || '-');
      const qtyValue = Number(pickFirst(item, ['qty', 'qte', 'QTE', 'quantite']));
      const upValue = Number(pickFirst(item, ['up', 'pu', 'PU', 'PU_VENTE', 'prix_unitaire']));
      const totalHtValue = Number(pickFirst(item, ['totalHt', 'total_ht', 'TOTAL_HT', 'montant_ht']));
      const tvaValue = Number(pickFirst(item, ['vat', 'tva', 'TVA']));
      const ttcValue = Number(pickFirst(item, ['ttc', 'TTC', 'TTC_VENTE', 'total_ttc', 'montant_ttc'])) || totalHtValue;
      const buyValue = Number(pickFirst(item, ['buy', 'BUY', 'PU_ACHAT', 'pu_achat', 'upBuy']));
      const tvaBuyValue = Number(pickFirst(item, ['vatBuy', 'TVA_ACHAT', 'tva_achat']));
      const ttcAchatValue =
        Number(pickFirst(item, ['ttcAchat', 'TTC_ACHAT', 'ttc_achat'])) || (buyValue + tvaBuyValue);
      const margeValue =
        Number(pickFirst(item, ['marge', 'MARGE', 'margin'])) || (ttcValue - ttcAchatValue);
      const qty = fmt2(qtyValue);
      const up = fmt2(upValue);
      const totalHt = fmt2(totalHtValue);
      const tva = fmt2(tvaValue);
      const ttc = fmt2(ttcValue);
      const buy = fmt2(buyValue);
      const tvaBuy = fmt2(tvaBuyValue);
      const ttcAchat = fmt2(ttcAchatValue);
      const marge = fmt2(margeValue);
      const pct = fmt2(
        ttcValue > 0 ? (margeValue / ttcValue) * 100 : 0
      );
      return `<tr>
  <td>${idx + 1}</td>
  <td>${designation}</td>
  <td>${typeLabel}</td>
  <td>${unit}</td>
  <td class="num">${qty}</td>
  <td class="num">${up}</td>
  <td class="num">${totalHt}</td>
  <td class="num">${tva}</td>
  <td class="num">${ttc}</td>
  <td class="num buy-col">${buy}</td>
  <td class="num buy-col">${tvaBuy}</td>
  <td class="num buy-col">${ttcAchat}</td>
  <td class="num">${marge}</td>
  <td class="num">${pct}%</td>
</tr>`;
    })
    .join('');

export default function FinancialSheetPdfModal(props: FinancialSheetPdfModalProps) {
  const html = useMemo(() => {
    const deboursRows = buildRows(props.debours, 'Débours');
    const prestationsRows = buildRows(props.prestations, 'Prestation');
    return baseTemplate
      .replaceAll('{{FF_CODE}}', escapeHtml(props.ffCode || '-'))
      .replaceAll('{{REFERENCE_CODE}}', escapeHtml(props.referenceCode || '-'))
      .replaceAll('{{CLIENT_NAME}}', escapeHtml(props.clientName || '-'))
      .replaceAll('{{SERVICE_LABEL}}', escapeHtml(props.serviceLabel || '-'))
      .replaceAll('{{REGION_LABEL}}', escapeHtml(props.regionLabel || '-'))
      .replaceAll('{{DEBOURS_ROWS}}', deboursRows || '<tr><td colspan="14">Aucun débours</td></tr>')
      .replaceAll('{{PRESTATIONS_ROWS}}', prestationsRows || '<tr><td colspan="14">Aucune prestation</td></tr>')
      .replaceAll('{{TOTAL_DEBOURS_ACHAT}}', fmt2(props.summary.totalDeboursAchat))
      .replaceAll('{{TOTAL_DEBOURS_VENTE}}', fmt2(props.summary.totalDeboursVente))
      .replaceAll('{{MARGE_DEBOURS}}', fmt2(props.summary.margeDebours))
      .replaceAll('{{TOTAL_PRESTATIONS}}', fmt2(props.summary.totalPrestations))
      .replaceAll('{{TOTAL_TVA}}', fmt2(props.summary.totalTva))
      .replaceAll('{{MARGE_GLOBALE}}', fmt2(props.summary.margeGlobale))
      .replaceAll('{{MARGE_PCT}}', fmt2(props.summary.margePct))
      .replaceAll('{{TOTAL_A_FACTURER}}', fmt2(props.summary.totalAFacturer));
  }, [props]);

  if (!props.open) return null;

  return (
    <div className="fixed inset-0 z-[140] bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-[96vw] h-[92vh] bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col">
        <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
          <div className="text-sm font-semibold truncate">Générer le PDF - Fiche Financière</div>
          <button
            type="button"
            onClick={props.onClose}
            className="px-2 py-1 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50"
          >
            Fermer
          </button>
        </div>
        <iframe title="financial-sheet-pdf-preview" className="w-full flex-1" srcDoc={html} />
      </div>
    </div>
  );
}
