import React from 'react';
import { RawCuentasMayorRecord, DetalleCuentaMayorRow } from '../types';
import { 
  FormattedAccountingNumber, 
  FormattedPartidasCount, 
  formatAccountingString, 
  formatPartidasString,
  cleanSociedadValue 
} from './FormattedAmount';
import { 
  X, 
  Copy, 
  Check, 
  Building2, 
  Briefcase, 
  CreditCard, 
  Clock, 
  Layers, 
  Coins, 
  Download, 
  ExternalLink,
  ShieldAlert,
  CheckCircle2,
  TrendingDown,
  TrendingUp
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Cell, 
  CartesianGrid 
} from 'recharts';
import * as XLSX from 'xlsx';

interface AccountDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  accountNumber: string | null;
  accountRow?: DetalleCuentaMayorRow | null;
  rawRecords?: RawCuentasMayorRecord[];
  inThousands?: boolean;
  highlightNegatives?: boolean;
  onFilterOnlyThisAccount?: (account: string) => void;
}

export const AccountDetailDrawer: React.FC<AccountDetailDrawerProps> = ({
  isOpen,
  onClose,
  accountNumber,
  accountRow,
  rawRecords = [],
  inThousands = true,
  highlightNegatives = true,
  onFilterOnlyThisAccount,
}) => {
  const [copied, setCopied] = React.useState(false);

  if (!isOpen || !accountNumber) return null;

  // Filter all raw records matching this account number
  const relatedRecords = rawRecords.filter(r => r.cuentaMayor === accountNumber);

  // Compute aggregated stats
  const totalPartidas = relatedRecords.length > 0
    ? relatedRecords.reduce((s, r) => s + (Number(r.partidas) || 0), 0)
    : (accountRow?.noPartidas || 0);

  const totalImporte = relatedRecords.length > 0
    ? relatedRecords.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0)
    : (accountRow?.importeTotal || 0);

  const sociedadesList = Array.from(new Set(
    relatedRecords.length > 0 
      ? relatedRecords.map(r => cleanSociedadValue(r.sociedad)) 
      : accountRow ? [cleanSociedadValue(accountRow.sociedad)] : []
  ));

  const areasList = Array.from(new Set(
    relatedRecords.length > 0 
      ? relatedRecords.map(r => r.areaResponsable) 
      : accountRow ? [accountRow.areaResponsable] : []
  ));

  const contraloresList = Array.from(new Set(
    relatedRecords.map(r => r.contralor).filter(Boolean)
  ));

  // Average per partida
  const avgPerPartida = totalPartidas !== 0 
    ? Math.round(totalImporte / Math.abs(totalPartidas)) 
    : 0;

  // Breakdown by Antigüedad for chart
  const antiguedadBuckets = [
    'Menor a 90 días',
    'Menor a 120 días',
    'Menor a 180 días',
    'Mayor a 180 días'
  ];

  const chartData = antiguedadBuckets.map(bucket => {
    const bucketRecords = relatedRecords.filter(r => 
      r.antiguedad.toLowerCase().includes(bucket.toLowerCase().replace('días', '').trim()) ||
      r.antiguedad === bucket
    );
    const partidas = bucketRecords.reduce((s, r) => s + (Number(r.partidas) || 0), 0);
    const importe = bucketRecords.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0);
    const displayImporte = inThousands ? Math.round(importe / 1000) : importe;

    return {
      name: bucket.replace('Menor a ', '< ').replace('Mayor a ', '> '),
      fullBucket: bucket,
      partidas,
      importe,
      displayImporte,
      isNegative: importe < 0,
    };
  });

  const hasHighRiskAntiguedad = relatedRecords.some(r => 
    r.antiguedad.toLowerCase().includes('mayor a 180') || 
    r.antiguedad.toLowerCase().includes('mayor a 90')
  );

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportAccountSheet = () => {
    const rows = relatedRecords.map(r => ({
      'Cuenta de Mayor': r.cuentaMayor,
      'Sociedad': cleanSociedadValue(r.sociedad),
      'Área Responsable': r.areaResponsable,
      'Contralor': r.contralor,
      'Antigüedad': r.antiguedad,
      'Partidas': formatPartidasString(r.partidas),
      [`Importe ${inThousands ? '($k MXN)' : '($ MXN)'}`]: formatAccountingString(r.sumaTotal, { inThousands }),
      'Calificación': typeof r.calificacion === 'number' && !isNaN(r.calificacion) ? r.calificacion : '',
    }));

    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{
      'Cuenta de Mayor': accountNumber,
      'Sociedad': accountRow ? cleanSociedadValue(accountRow.sociedad) : '',
      'Área Responsable': accountRow ? accountRow.areaResponsable : '',
      'Partidas': formatPartidasString(totalPartidas),
      [`Importe ${inThousands ? '($k MXN)' : '($ MXN)'}`]: formatAccountingString(totalImporte, { inThousands }),
    }]);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Cuenta_${accountNumber}`);
    XLSX.writeFile(wb, `LIVERPOOL_FICHA_CUENTA_${accountNumber}.xlsx`);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-fade-in"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <aside 
        className="relative w-full max-w-xl bg-white shadow-2xl z-10 flex flex-col h-full border-l border-rose-200/80 animate-in slide-in-from-right duration-250 ease-out"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-[#8A185B] text-white px-6 py-5 shrink-0 flex items-start justify-between border-b border-rose-900/50">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-200">
              <CreditCard className="w-3.5 h-3.5 text-amber-300" />
              <span>Ficha Técnica Contable</span>
              <span className="text-white/40">·</span>
              <span className="text-amber-300 font-mono">Liverpool ERP</span>
            </div>
            <div className="flex items-center gap-3 mt-1.5">
              <h2 className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white">
                {accountNumber}
              </h2>
              <button
                onClick={handleCopyAccount}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 transition-colors cursor-pointer"
                title="Copiar número de cuenta"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-rose-100 text-xs mt-1">
              Desglose analítico de antigüedad, partidas e impacto monetario consolidado
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-rose-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Cerrar panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#FAF5F7]/40">
          
          {/* Main Financial Metrics */}
          <div className="grid grid-cols-2 gap-3">
            
            {/* Importe Total Card */}
            <div className="bg-white rounded-2xl p-4 border border-rose-200/80 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-1">
                <span className="uppercase text-[11px] text-[#8A185B] font-bold">Importe Consolidado</span>
                <Coins className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                <FormattedAccountingNumber 
                  value={totalImporte} 
                  inThousands={inThousands} 
                  highlightNegative={highlightNegatives}
                />
              </div>
              <div className="text-[11px] mt-1 flex items-center gap-1 font-semibold">
                {totalImporte < 0 ? (
                  <span className="text-rose-700 flex items-center gap-0.5">
                    <TrendingDown className="w-3.5 h-3.5" />
                    Saldo Acreedor (Haber)
                  </span>
                ) : (
                  <span className="text-emerald-700 flex items-center gap-0.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Saldo Deudor (Debe)
                  </span>
                )}
                <span className="text-slate-400">· {inThousands ? '$k MXN' : '$ MXN'}</span>
              </div>
            </div>

            {/* Total Partidas Card */}
            <div className="bg-white rounded-2xl p-4 border border-rose-200/80 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-1">
                <span className="uppercase text-[11px] text-[#8A185B] font-bold">Total Partidas</span>
                <Layers className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                <FormattedPartidasCount 
                  value={totalPartidas} 
                  highlightNegative={highlightNegatives}
                />
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-semibold">
                Promedio: <strong className="font-mono text-slate-800">{formatAccountingString(avgPerPartida, { inThousands })}</strong> / partida
              </div>
            </div>

          </div>

          {/* Context Badges / Metadata */}
          <div className="bg-white rounded-2xl p-4 border border-rose-200/80 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A185B]">
              Contexto Organizacional
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block mb-1">Sociedades Asociadas:</span>
                <div className="flex flex-wrap gap-1.5">
                  {sociedadesList.map(soc => (
                    <span key={soc} className="px-2.5 py-1 bg-rose-50 text-[#8A185B] font-bold font-mono rounded-lg border border-rose-200">
                      Soc. {soc}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-slate-500 block mb-1">Áreas Responsables:</span>
                <div className="flex flex-wrap gap-1.5">
                  {areasList.map(area => (
                    <span key={area} className="px-2.5 py-1 bg-slate-100 text-slate-800 font-semibold rounded-lg border border-slate-200">
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              {contraloresList.length > 0 && (
                <div className="sm:col-span-2 pt-2 border-t border-rose-100">
                  <span className="text-slate-500 block mb-1">Contralor(es):</span>
                  <div className="text-slate-800 font-medium">
                    {contraloresList.join(', ')}
                  </div>
                </div>
              )}
            </div>

            {hasHighRiskAntiguedad ? (
              <div className="pt-2 border-t border-rose-100 flex items-center gap-2 text-xs font-bold text-amber-800">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Atención requerida: Esta cuenta registra partidas con antigüedad mayor a 180 días.</span>
              </div>
            ) : (
              <div className="pt-2 border-t border-rose-100 flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Estado operativo: Partidas dentro de rangos normales de rotación.</span>
              </div>
            )}
          </div>

          {/* Interactive Chart: Antigüedad Distribution */}
          <div className="bg-white rounded-2xl p-5 border border-rose-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Distribución de Importe por Antigüedad
                </h3>
                <p className="text-xs text-slate-500">
                  Desglose monetario en {inThousands ? 'Miles de pesos ($k MXN)' : 'Pesos ($ MXN)'}
                </p>
              </div>
              <Clock className="w-4 h-4 text-[#8A185B]" />
            </div>

            <div className="h-48 w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1E5EB" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis 
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'monospace' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}M`}
                  />
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload;
                      return (
                        <div className="bg-white p-3 rounded-xl shadow-lg border border-rose-200 text-xs space-y-1">
                          <p className="font-bold text-[#8A185B]">{item.fullBucket}</p>
                          <p className="text-slate-600">
                            Partidas: <span className="font-mono font-bold text-slate-900">{formatPartidasString(item.partidas)}</span>
                          </p>
                          <p className="text-slate-600">
                            Importe: <span className="font-mono font-bold text-slate-900">{formatAccountingString(item.importe, { inThousands })} {inThousands ? '$k' : '$'}</span>
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="displayImporte" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.isNegative ? '#9B1D4E' : '#059669'} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-center gap-4 text-xs font-semibold text-slate-600 mt-2">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
                Saldo Deudor (+)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#9B1D4E]" />
                Saldo Acreedor (-)
              </span>
            </div>
          </div>

          {/* Individual Detailed Line Items */}
          <div className="bg-white rounded-2xl p-5 border border-rose-200/80 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              Registros Contables Individuales ({relatedRecords.length})
            </h3>
            
            {relatedRecords.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                Registro agregado consolidado (sin filas crudas adicionales).
              </p>
            ) : (
              <div className="overflow-x-auto max-h-56 divide-y divide-rose-100 text-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-slate-500 font-bold uppercase text-[10px] bg-rose-50/50">
                      <th className="py-2 px-2.5">Soc.</th>
                      <th className="py-2 px-2.5">Antigüedad</th>
                      <th className="py-2 px-2.5 text-right">Partidas</th>
                      <th className="py-2 px-2.5 text-right">Importe ({inThousands ? '$k' : '$'})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-50">
                    {relatedRecords.map((r, idx) => (
                      <tr key={`rec-${idx}`} className="hover:bg-rose-50/40">
                        <td className="py-2 px-2.5 font-mono font-bold text-slate-800">
                          {cleanSociedadValue(r.sociedad)}
                        </td>
                        <td className="py-2 px-2.5 font-medium text-slate-700">
                          {r.antiguedad}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">
                          <FormattedPartidasCount value={r.partidas} highlightNegative={highlightNegatives} />
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold tabular-nums">
                          <FormattedAccountingNumber 
                            value={r.sumaTotal} 
                            inThousands={inThousands} 
                            highlightNegative={highlightNegatives} 
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t border-rose-200/80 shrink-0 flex items-center justify-between gap-3">
          {onFilterOnlyThisAccount && (
            <button
              onClick={() => {
                onFilterOnlyThisAccount(accountNumber);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-50 text-[#8A185B] hover:bg-rose-100 transition-colors cursor-pointer border border-rose-200"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Aislar en Tabla</span>
            </button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={handleExportAccountSheet}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#8A185B] text-white hover:bg-[#60002c] transition-colors cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar Ficha Excel</span>
            </button>

            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>

      </aside>
    </div>
  );
};
