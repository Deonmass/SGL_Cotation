import React, { useState } from 'react';
import { FileText, Loader2, X } from 'lucide-react';
import logo2 from '../images/logo2.png';

type Row = Record<string, unknown>;

type GrilleFacturationModalProps = {
  isOpen: boolean;
  onClose: () => void;
  data?: Record<string, unknown>;
  /** Classes Tailwind pour le z-index du voile (ex. z-[200] au-dessus d’un autre modal). */
  overlayZClass?: string;
  /** Contenu seul, sans voile modal (onglet intégré). */
  embedded?: boolean;
};

const n = (v: unknown) => Number(v || 0);
const fmt2 = (v: unknown) =>
  n(v).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt2Pdf = (v: unknown) => n(v).toFixed(2).replace('.', ',');

const pick = (row: Row, keys: string[], fallback: unknown = 0) => {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return fallback;
};

const toInternalRows = (rows: unknown[]) =>
  rows.map((raw) => {
    const row = (raw || {}) as Row;
    const qte = n(pick(row, ['qty', 'qte', 'QTE', 'quantite']));
    const puVente = n(pick(row, ['up', 'pu', 'PU', 'PU_VENTE']));
    const ttcVente = n(pick(row, ['ttc', 'TTC', 'TTC_VENTE', 'totalHt', 'TOTAL_HT']));
    const puAchat = n(pick(row, ['upBuy', 'PU_ACHAT', 'buy']));
    const ttcAchat = n(pick(row, ['ttcAchat', 'TTC_ACHAT', 'buy'])) || puAchat;
    const marge = n(pick(row, ['marge', 'MARGE'])) || (ttcVente - ttcAchat);
    const tva = n(pick(row, ['vat', 'tva', 'TVA']));
    return {
      designation: String(pick(row, ['designation', 'label', 'libelle'], '-')),
      categorie: String(pick(row, ['categorie', 'type', 'Type'], '-')),
      uom: String(pick(row, ['uomSymbol', 'unit', 'uom', 'UOM'], '-')),
      tvaChecked: tva > 0,
      qte,
      puAchat,
      puVente,
      ttcAchat,
      ttcVente,
      marge,
    };
  });

const sum = (rows: ReturnType<typeof toInternalRows>, key: keyof ReturnType<typeof toInternalRows>[number]) =>
  rows.reduce((acc, row) => acc + n(row[key]), 0);

export default function GrilleFacturationModal({
  isOpen,
  onClose,
  data,
  overlayZClass = 'z-[150]',
  embedded = false,
}: GrilleFacturationModalProps) {
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  if (!isOpen) return null;

  const debours = toInternalRows((data?.debours as unknown[]) || []);
  const prestations = toInternalRows((data?.prestation as unknown[]) || []);

  const totalDeboursAchat = sum(debours, 'ttcAchat');
  const totalDeboursVente = sum(debours, 'ttcVente');
  const margeDebours = totalDeboursVente - totalDeboursAchat;
  const totalPrestations = sum(prestations, 'ttcVente');
  const totalTva = 0;
  const margeGlobale = margeDebours + sum(prestations, 'marge');
  const totalAFacturer = totalDeboursVente + totalPrestations;
  const margePct = totalAFacturer > 0 ? (margeGlobale / totalAFacturer) * 100 : 0;
  const gestionnaireRaw = String(data?.gestionnaire_dossier || '');
  const gestionnaireSimple = gestionnaireRaw
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .trim();

  const handleExportPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 1;
      const contentW = pageWidth - margin * 2;
      const leftW = contentW * 0.5;
      const rightW = contentW - leftW;
      let y = margin + 1;

      // Company header zone
      const topY = y + 2;
      const headerH = 28;
      pdf.setDrawColor(0);
      pdf.rect(margin, topY, leftW, headerH);
      pdf.rect(margin + leftW, topY, rightW, headerH);

      pdf.addImage(logo2, 'PNG', margin + 3, topY + 5, 38, 16);

      const companyRows: Array<[string, string]> = [
        ['Company Name :', 'SHIPPING GL SARL'],
        ['Address :', '157 Avenue du livre Gombe, Immeuble Pauline #302'],
        ['Phone :', '+243 992 000 038'],
        ['RCCM :', 'CD/KNG/RCCM/24-B-02901'],
        ['NIF :', 'A1519206T'],
        ['ID NAT :', '5-9-N05271Z'],
        ['Version :', 'Draft'],
      ];
      pdf.setFontSize(7.5);
      companyRows.forEach((row, idx) => {
        const rowY = topY + 4 + idx * 3.35;
        pdf.setFont('helvetica', 'bold');
        pdf.text(row[0], margin + leftW + 2, rowY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(row[1], margin + leftW + 24, rowY);
      });

      // Red title block + right metadata
      const metaY = topY + headerH;
      const metaH = 30;
      pdf.setFillColor(220, 38, 38);
      pdf.rect(margin, metaY, leftW, metaH, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.text('FICHE FINANCIERE DOSSIER', margin + leftW / 2, metaY + metaH / 2 + 1, { align: 'center' });
      pdf.setTextColor(0, 0, 0);
      pdf.rect(margin + leftW, metaY, rightW, metaH);

      autoTable(pdf, {
        startY: metaY,
        margin: { left: margin + leftW, right: margin },
        tableWidth: rightW,
        head: [[
          'Numéro de grille', 'Type référence', 'N° référence', 'Date fiche', 'PO Number',
        ]],
        body: [[
          String(data?.code || ''),
          String(data?.type_source || ''),
          String(data?.reference_source || ''),
          String(data?.date_fiche || ''),
          String(data?.po_number || ''),
        ], [
          'Service vendu', 'Gestionnaire Dossier', 'Catégorie de nature', 'Mouvement', 'Devise',
        ], [
          String(data?.service_vendu || ''),
          gestionnaireSimple,
          String(data?.categorie_nature || ''),
          String(data?.mouvement || ''),
          String(data?.devise || ''),
        ]],
        styles: { fontSize: 7, cellPadding: 0.6, lineColor: [180, 180, 180], lineWidth: 0.1 },
        headStyles: { fillColor: [245, 245, 245], textColor: [0, 0, 0], fontStyle: 'bold' },
      });

      y = metaY + metaH + 2;

      // Client / instruction
      autoTable(pdf, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Client (nom, adresse, pays)', 'Instruction de facturation']],
        body: [[String(data?.client || ''), String(data?.instruction_facturation || data?.client || '')]],
        styles: { fontSize: 8, cellPadding: 1, lineColor: [180, 180, 180], lineWidth: 0.1 },
        headStyles: { fillColor: [245, 245, 245], textColor: [0, 0, 0], fontStyle: 'bold' },
      });

      const deboursRows = debours.map((row) => [
        row.designation,
        row.categorie,
        row.uom,
        row.tvaChecked ? '☑' : '☐',
        fmt2(row.qte),
        fmt2(row.puAchat),
        fmt2(row.puVente),
        fmt2(row.ttcAchat),
        fmt2(row.ttcVente),
        fmt2(row.marge),
      ]);

      const prestationRows = prestations.map((row) => [
        row.designation,
        row.categorie,
        row.uom,
        row.tvaChecked ? '☑' : '☐',
        fmt2(row.qte),
        fmt2(row.puAchat),
        fmt2(row.puVente),
        fmt2(row.ttcAchat),
        fmt2(row.ttcVente),
        fmt2(row.marge),
      ]);

      y = (pdf as any).lastAutoTable.finalY + 2;
      pdf.setFontSize(11);
      pdf.setTextColor(139, 0, 0);
      pdf.text('Débours Opérationnel', margin, y + 4);

      autoTable(pdf, {
        startY: y + 5,
        margin: { left: margin, right: margin },
        head: [['DÉBOURS', 'CATÉGORIE', 'UOM', 'TVA', 'QTÉ', 'PU ACHAT', 'PU VENTE', 'TTC ACHAT', 'TTC VENTE', 'MARGE']],
        body: deboursRows.length ? deboursRows : [['-', '-', '-', '-', '-', '-', '-', '-', '-', '-']],
        foot: [['', '', '', '', '', '', 'SOUS-TOTAL DÉBOURS', fmt2(totalDeboursAchat), fmt2(totalDeboursVente), fmt2(margeDebours)]],
        styles: { fontSize: 7.8, cellPadding: 0.8, lineColor: [190, 190, 190], lineWidth: 0.1 },
        headStyles: { fillColor: [243, 244, 246], textColor: [0, 0, 0], fontStyle: 'bold' },
        footStyles: { fillColor: [243, 244, 246], textColor: [0, 0, 0], fontStyle: 'bold' },
      });

      y = (pdf as any).lastAutoTable.finalY + 2;
      pdf.setFontSize(11);
      pdf.setTextColor(139, 0, 0);
      pdf.text('Prestations', margin, y + 4);
      pdf.setTextColor(0, 0, 0);

      autoTable(pdf, {
        startY: y + 5,
        margin: { left: margin, right: margin },
        head: [['PRESTATION', 'CATÉGORIE', 'UOM', 'TVA', 'QTÉ', 'PU ACHAT', 'PU VENTE', 'TTC ACHAT', 'TTC VENTE', 'MARGE']],
        body: prestationRows.length ? prestationRows : [['-', '-', '-', '-', '-', '-', '-', '-', '-', '-']],
        foot: [['', '', '', '', '', '', 'SOUS-TOTAL PRESTATIONS', fmt2(sum(prestations, 'ttcAchat')), fmt2(totalPrestations), fmt2(sum(prestations, 'marge'))]],
        styles: { fontSize: 7.8, cellPadding: 0.8, lineColor: [190, 190, 190], lineWidth: 0.1 },
        headStyles: { fillColor: [243, 244, 246], textColor: [0, 0, 0], fontStyle: 'bold' },
        footStyles: { fillColor: [243, 244, 246], textColor: [0, 0, 0], fontStyle: 'bold' },
      });

      y = (pdf as any).lastAutoTable.finalY + 2;
      autoTable(pdf, {
        startY: y,
        margin: { left: margin, right: margin },
        body: [[
          `TOTAL DÉBOURS ACHAT\n${fmt2Pdf(totalDeboursAchat)}`,
          `TOTAL DÉBOURS VENTE\n${fmt2Pdf(totalDeboursVente)}`,
          `MARGE DÉBOURS\n${fmt2Pdf(margeDebours)}`,
          `PRESTATIONS\n${fmt2Pdf(totalPrestations)}`,
        ], [
          `TOTAL TVA\n${fmt2Pdf(totalTva)}`,
          `MARGE GLOBALE\n${fmt2Pdf(margeGlobale)}`,
          `% MARGE\n${fmt2Pdf(margePct)}%`,
          `TOTAL À FACTURER\n${fmt2Pdf(totalAFacturer)}`,
        ]],
        styles: { fontSize: 8.5, halign: 'center', valign: 'middle', cellPadding: 1.5, lineColor: [180, 180, 180], lineWidth: 0.1 },
        didParseCell: (hookData) => {
          const { row, column, cell } = hookData;
          // PRESTATIONS like MARGE DÉBOURS (neutral style)
          if (row.index === 0 && column.index === 3) {
            cell.styles.fillColor = [255, 255, 255];
            cell.styles.textColor = [0, 0, 0];
            cell.styles.fontStyle = 'bold';
          }
          // TOTAL À FACTURER in same red family as title
          if (row.index === 1 && column.index === 3) {
            cell.styles.fillColor = [220, 38, 38];
            cell.styles.textColor = [255, 255, 255];
            cell.styles.fontStyle = 'bold';
          }
        },
      });

      const date = new Date().toISOString().split('T')[0];
      pdf.save(`Grille-Facturation-${String(data?.code || date)}.pdf`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const grilleBody = (
        <div className={`flex-1 overflow-auto p-2 bg-slate-50 ${embedded ? 'h-full' : ''}`}>
          <div className="pdf-container bg-white border border-black w-[1120px] max-w-full mx-auto">
            <div className="grid grid-cols-12 border-b border-slate-300 min-h-[84px]">
              <div className="col-span-6 px-5 py-3 border-r border-slate-300 flex items-center">
                <img src={logo2} alt="SGL Logo" className="h-[82px] object-contain" />
              </div>
              <div className="col-span-6 pl-8 pr-3 py-2 text-[12px] leading-tight">
                <div className="grid grid-cols-[32%_68%] text-right">
                  <div className="font-semibold py-[2px] border-b border-slate-200">Company Name :</div>
                  <div className="py-[2px] border-b border-slate-200 text-right">SHIPPING GL SARL</div>
                  <div className="font-semibold py-[2px] border-b border-slate-200">Address :</div>
                  <div className="py-[2px] border-b border-slate-200 text-right">157 Avenue du livre Gombe, Immeuble Pauline #302</div>
                  <div className="font-semibold py-[2px] border-b border-slate-200">Phone</div>
                  <div className="py-[2px] border-b border-slate-200 text-right">+243 992 000 038</div>
                  <div className="font-semibold py-[2px] border-b border-slate-200">RCCM</div>
                  <div className="py-[2px] border-b border-slate-200 text-right">CD/KNG/RCCM/24-B-02901</div>
                  <div className="font-semibold py-[2px] border-b border-slate-200">NIF</div>
                  <div className="py-[2px] border-b border-slate-200 text-right">A1519206T</div>
                  <div className="font-semibold py-[2px] border-b border-slate-200">ID NAT</div>
                  <div className="py-[2px] border-b border-slate-200 text-right">5-9-N05271Z</div>
                  <div className="font-semibold py-[2px]">Version</div>
                  <div className="py-[2px] text-right">Draft</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-12 border-b border-slate-300">
              <div className="col-span-6 bg-red-600 text-white flex items-center justify-center text-[24px] font-bold min-h-[86px]">
                FICHE FINANCIERE DOSSIER
              </div>
              <div className="col-span-6 text-[11px]">
                <div className="grid grid-cols-5 border-b border-slate-300">
                  <div className="p-1 font-semibold border-r">Numéro de grille</div>
                  <div className="p-1 font-semibold border-r">Type référence</div>
                  <div className="p-1 font-semibold border-r">N° référence</div>
                  <div className="p-1 font-semibold border-r">Date fiche</div>
                  <div className="p-1 font-semibold">PO Number</div>
                </div>
                <div className="grid grid-cols-5 border-b border-slate-300">
                  <div className="p-1 border-r">{String(data?.code || '')}</div>
                  <div className="p-1 border-r">{String(data?.type_source || '')}</div>
                  <div className="p-1 border-r">{String(data?.reference_source || '')}</div>
                  <div className="p-1 border-r">{String(data?.date_fiche || '')}</div>
                  <div className="p-1">{String(data?.po_number || '')}</div>
                </div>
                <div className="grid grid-cols-5 border-b border-slate-300">
                  <div className="p-1 font-semibold border-r">Service vendu</div>
                  <div className="p-1 font-semibold border-r">Gestionnaire Dossier</div>
                  <div className="p-1 font-semibold border-r">Catégorie de nature</div>
                  <div className="p-1 font-semibold border-r">Mouvement</div>
                  <div className="p-1 font-semibold">Devise</div>
                </div>
                <div className="grid grid-cols-5 border-b border-slate-300">
                  <div className="p-1 border-r">{String(data?.service_vendu || '')}</div>
                  <div className="p-1 border-r">{gestionnaireSimple}</div>
                  <div className="p-1 border-r">{String(data?.categorie_nature || '')}</div>
                  <div className="p-1 border-r">{String(data?.mouvement || '')}</div>
                  <div className="p-1">{String(data?.devise || '')}</div>
                </div>
                <div className="grid grid-cols-1">
                  <div className="p-1 font-semibold border-b border-slate-300">Description Nature</div>
                  <div className="p-1">{String(data?.nature || '')}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-slate-300 text-[11px]">
              <div className="p-2 border-r border-slate-300">
                <div className="font-semibold">Client (nom, adresse, pays)</div>
                <div>{String(data?.client || '')}</div>
              </div>
              <div className="p-2">
                <div className="font-semibold">Instruction de facturation</div>
                <div>{String(data?.instruction_facturation || data?.client || '')}</div>
              </div>
            </div>

            <div className="p-2 text-[18px] leading-none font-semibold text-[#8b0000] border-b-2 border-[#8b0000]">Débours Opérationnel</div>
            <table className="w-full text-[11px] border-b border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border p-0.5 text-left">DÉBOURS</th>
                  <th className="border p-0.5 text-left">CATÉGORIE</th>
                  <th className="border p-0.5 text-left">UOM</th>
                  <th className="border p-0.5 text-center">TVA</th>
                  <th className="border p-0.5 text-right">QTÉ</th>
                  <th className="border p-0.5 text-right">PU ACHAT</th>
                  <th className="border p-0.5 text-right">PU VENTE</th>
                  <th className="border p-0.5 text-right">TTC ACHAT</th>
                  <th className="border p-0.5 text-right">TTC VENTE</th>
                  <th className="border p-0.5 text-right">MARGE</th>
                </tr>
              </thead>
              <tbody>
                {debours.length === 0 && (
                  <tr><td className="border p-2 text-center text-slate-500" colSpan={10}>Aucun débours</td></tr>
                )}
                {debours.map((row, idx) => (
                  <tr key={`deb-${idx}`}>
                    <td className="border p-0.5">{row.designation}</td>
                    <td className="border p-0.5">{row.categorie}</td>
                    <td className="border p-0.5">{row.uom}</td>
                    <td className="border p-0.5 text-center">{row.tvaChecked ? '☑' : '☐'}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.qte)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.puAchat)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.puVente)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.ttcAchat)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.ttcVente)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.marge)}</td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-100">
                  <td colSpan={7} className="border p-0.5 text-right">SOUS-TOTAL DÉBOURS</td>
                  <td className="border p-0.5 text-right">{fmt2(totalDeboursAchat)}</td>
                  <td className="border p-0.5 text-right">{fmt2(totalDeboursVente)}</td>
                  <td className="border p-0.5 text-right">{fmt2(margeDebours)}</td>
                </tr>
              </tbody>
            </table>

            <div className="p-2 text-[18px] leading-none font-semibold text-[#8b0000] border-b-2 border-[#8b0000]">Prestations</div>
            <table className="w-full text-[11px] border-b border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border p-0.5 text-left">PRESTATION</th>
                  <th className="border p-0.5 text-left">CATÉGORIE</th>
                  <th className="border p-0.5 text-left">UOM</th>
                  <th className="border p-0.5 text-center">TVA</th>
                  <th className="border p-0.5 text-right">QTÉ</th>
                  <th className="border p-0.5 text-right">PU ACHAT</th>
                  <th className="border p-0.5 text-right">PU VENTE</th>
                  <th className="border p-0.5 text-right">TTC ACHAT</th>
                  <th className="border p-0.5 text-right">TTC VENTE</th>
                  <th className="border p-0.5 text-right">MARGE</th>
                </tr>
              </thead>
              <tbody>
                {prestations.length === 0 && (
                  <tr><td className="border p-2 text-center text-slate-500" colSpan={10}>Aucune prestation</td></tr>
                )}
                {prestations.map((row, idx) => (
                  <tr key={`pre-${idx}`}>
                    <td className="border p-0.5">{row.designation}</td>
                    <td className="border p-0.5">{row.categorie}</td>
                    <td className="border p-0.5">{row.uom}</td>
                    <td className="border p-0.5 text-center">{row.tvaChecked ? '☑' : '☐'}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.qte)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.puAchat)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.puVente)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.ttcAchat)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.ttcVente)}</td>
                    <td className="border p-0.5 text-right">{fmt2(row.marge)}</td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-100">
                  <td colSpan={7} className="border p-0.5 text-right">SOUS-TOTAL PRESTATIONS</td>
                  <td className="border p-0.5 text-right">{fmt2(sum(prestations, 'ttcAchat'))}</td>
                  <td className="border p-0.5 text-right">{fmt2(totalPrestations)}</td>
                  <td className="border p-0.5 text-right">{fmt2(sum(prestations, 'marge'))}</td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-4 text-center text-[11px]">
              <div className="p-2 border-r border-slate-300"><div className="text-slate-500">TOTAL DÉBOURS ACHAT</div><div className="text-[15px] leading-none font-semibold text-rose-700">{fmt2(totalDeboursAchat)}</div></div>
              <div className="p-2 border-r border-slate-300"><div className="text-slate-500">TOTAL DÉBOURS VENTE</div><div className="text-[15px] leading-none font-semibold text-rose-700">{fmt2(totalDeboursVente)}</div></div>
              <div className="p-2 border-r border-slate-300"><div className="text-slate-500">MARGE DÉBOURS</div><div className="text-[15px] leading-none font-semibold text-slate-800">{fmt2(margeDebours)}</div></div>
              <div className="p-2"><div className="text-slate-500">PRESTATIONS</div><div className="text-[15px] leading-none font-semibold text-violet-700">{fmt2(totalPrestations)}</div></div>
              <div className="p-2 border-r border-t border-slate-300"><div className="text-slate-500">TOTAL TVA</div><div className="text-[15px] leading-none font-semibold text-slate-800">{fmt2(totalTva)}</div></div>
              <div className="p-2 border-r border-t border-slate-300"><div className="text-slate-500">MARGE GLOBALE</div><div className="text-[15px] leading-none font-semibold text-slate-800">{fmt2(margeGlobale)}</div></div>
              <div className="p-2 border-r border-t border-slate-300"><div className="text-slate-500">% MARGE</div><div className="text-[15px] leading-none font-semibold text-slate-800">{fmt2(margePct)}%</div></div>
              <div className="p-2 border-t bg-rose-700 text-white"><div className="text-[11px]">TOTAL À FACTURER</div><div className="text-[15px] leading-none font-semibold">{fmt2(totalAFacturer)}</div></div>
            </div>
          </div>
        </div>
  );

  if (embedded) {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-[#e5e7eb] px-3 py-2">
          <div className="min-w-0 truncate text-sm font-semibold text-slate-900">
            Grille {String(data?.code || '')}
          </div>
          <button
            type="button"
            onClick={handleExportPdf}
            className="shrink-0 text-slate-800 hover:text-black"
            title="Exporter PDF"
            disabled={isGeneratingPdf}
          >
            {isGeneratingPdf ? <Loader2 size={20} className="animate-spin" /> : <FileText size={20} />}
          </button>
        </div>
        {grilleBody}
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 ${overlayZClass} bg-black/45 flex items-center justify-center p-4`}>
      <div className="w-full max-w-[1220px] h-[82vh] bg-white rounded-lg border border-slate-300 overflow-hidden flex flex-col shadow-2xl">
        <div className="px-4 py-2 bg-[#e5e7eb] border-b border-slate-300 flex items-center justify-between">
          <div>
            <div className="font-semibold text-[18px] leading-none">Grille de Facturation {String(data?.code || '')}</div>
            <div className="mt-1 flex items-center gap-2 text-[13px]">
              <span className="px-2 py-0.5 rounded-full text-white font-medium shadow bg-gradient-to-r from-slate-600 via-slate-700 to-slate-800">{String(data?.bureau || '-')}</span>
              <span className="px-2 py-0.5 rounded-full text-white font-medium shadow bg-gradient-to-r from-slate-600 via-slate-700 to-slate-800">{String(data?.client || '-')}</span>
              <span className="px-2 py-0.5 rounded-full text-white font-medium shadow bg-gradient-to-r from-slate-600 via-slate-700 to-slate-800">{String(data?.service_vendu || '-')}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleExportPdf}
              className="text-xs text-slate-900 hover:text-black"
              title="PDF"
              disabled={isGeneratingPdf}
            >
              {isGeneratingPdf ? <Loader2 size={22} className="animate-spin" /> : <FileText size={22} />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-900 hover:text-black"
              title="Fermer"
            >
              <X size={24} />
            </button>
          </div>
        </div>
        {grilleBody}
      </div>
    </div>
  );
}
