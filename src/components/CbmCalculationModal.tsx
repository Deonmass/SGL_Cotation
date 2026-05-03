import type { Dispatch, SetStateAction } from 'react';

interface CbmRow {
  length: string;
  width: string;
  height: string;
  colis: string;
  poidsBrut: string;
}

interface CbmCalculationModalProps {
  isOpen: boolean;
  rows: CbmRow[];
  onClose: () => void;
  onApply: () => void;
  setRows: Dispatch<SetStateAction<CbmRow[]>>;
}

export default function CbmCalculationModal({
  isOpen,
  rows,
  onClose,
  onApply,
  setRows,
}: CbmCalculationModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[92] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Calcul CBM</h3>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-700">✕</button>
        </div>
        <div className="p-4">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="px-2 py-2 text-left">L (cm)</th>
                <th className="px-2 py-2 text-left">l (cm)</th>
                <th className="px-2 py-2 text-left">H (cm)</th>
                <th className="px-2 py-2 text-left">Colis</th>
                <th className="px-2 py-2 text-left">Poids brut</th>
                <th className="px-2 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`cbm-row-${index}`} className="border-t">
                  <td className="px-2 py-1"><input value={row.length} onChange={(e) => setRows((prev) => prev.map((item, i) => (i === index ? { ...item, length: e.target.value } : item)))} className="w-full border px-2 py-1" /></td>
                  <td className="px-2 py-1"><input value={row.width} onChange={(e) => setRows((prev) => prev.map((item, i) => (i === index ? { ...item, width: e.target.value } : item)))} className="w-full border px-2 py-1" /></td>
                  <td className="px-2 py-1"><input value={row.height} onChange={(e) => setRows((prev) => prev.map((item, i) => (i === index ? { ...item, height: e.target.value } : item)))} className="w-full border px-2 py-1" /></td>
                  <td className="px-2 py-1"><input value={row.colis} onChange={(e) => setRows((prev) => prev.map((item, i) => (i === index ? { ...item, colis: e.target.value } : item)))} className="w-full border px-2 py-1" /></td>
                  <td className="px-2 py-1"><input value={row.poidsBrut} onChange={(e) => setRows((prev) => prev.map((item, i) => (i === index ? { ...item, poidsBrut: e.target.value } : item)))} className="w-full border px-2 py-1" /></td>
                  <td className="px-2 py-1 text-right">
                    <button type="button" className="text-rose-600" onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}>Suppr</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="mt-3 border px-3 py-1 text-xs" onClick={() => setRows((prev) => [...prev, { length: '', width: '', height: '', colis: '1', poidsBrut: '0' }])}>+ Ajouter ligne</button>
        </div>
        <div className="flex justify-end gap-2 border-t px-4 py-3">
          <button type="button" onClick={onClose} className="border px-3 py-1.5 text-xs">Annuler</button>
          <button type="button" onClick={onApply} className="bg-indigo-600 px-3 py-1.5 text-xs text-white">Appliquer</button>
        </div>
      </div>
    </div>
  );
}
