import React, { useMemo } from 'react';
import { DetalleCuentaMayorRow, RawCuentasMayorRecord } from '../types';
import { 
  FormattedAccountingNumber, 
  FormattedPartidasCount, 
  formatAccountingString, 
  formatPartidasString,
  cleanSociedadValue 
} from './FormattedAmount';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Cell, 
  CartesianGrid, 
  PieChart, 
  Pie, 
  Legend 
} from 'recharts';
import { 
  CreditCard, 
  Briefcase, 
  Clock, 
  TrendingDown, 
  TrendingUp, 
  AlertTriangle, 
  Layers, 
  Coins, 
  ExternalLink 
} from 'lucide-react';

interface CuentasAnalyticsDashboardProps {
  data: DetalleCuentaMayorRow[];
  rawRecords?: RawCuentasMayorRecord[];
  inThousands?: boolean;
  highlightNegatives?: boolean;
  onSelectAccount: (accountNumber: string) => void;
  onFilterArea?: (area: string) => void;
}

export const CuentasAnalyticsDashboard: React.FC<CuentasAnalyticsDashboardProps> = ({
  data,
  rawRecords = [],
  inThousands = true,
  highlightNegatives = true,
  onSelectAccount,
  onFilterArea,
}) => {
  // 1. Top 10 Accounts by Absolute Amount
  const top10Accounts = useMemo(() => {
    // Group by cuentaMayor across all rows
    const map = new Map<string, { cuentaMayor: string; importeTotal: number; noPartidas: number; sociedades: Set<string> }>();
    data.forEach(d => {
      if (!map.has(d.cuentaMayor)) {
        map.set(d.cuentaMayor, {
          cuentaMayor: d.cuentaMayor,
          importeTotal: 0,
          noPartidas: 0,
          sociedades: new Set(),
        });
      }
      const item = map.get(d.cuentaMayor)!;
      item.importeTotal += Number(d.importeTotal) || 0;
      item.noPartidas += Number(d.noPartidas) || 0;
      item.sociedades.add(cleanSociedadValue(d.sociedad));
    });

    return Array.from(map.values())
      .sort((a, b) => Math.abs(b.importeTotal) - Math.abs(a.importeTotal))
      .slice(0, 10)
      .map(item => ({
        ...item,
        displayImporte: inThousands ? Math.round(item.importeTotal / 1000) : item.importeTotal,
        absImporte: Math.abs(inThousands ? Math.round(item.importeTotal / 1000) : item.importeTotal),
        isNegative: item.importeTotal < 0,
        sociedadesCount: item.sociedades.size,
      }));
  }, [data, inThousands]);

  // 2. Breakdown by Área Responsable
  const areaBreakdown = useMemo(() => {
    const map = new Map<string, { area: string; importe: number; partidas: number; cuentas: Set<string> }>();
    data.forEach(d => {
      if (!map.has(d.areaResponsable)) {
        map.set(d.areaResponsable, {
          area: d.areaResponsable,
          importe: 0,
          partidas: 0,
          cuentas: new Set(),
        });
      }
      const item = map.get(d.areaResponsable)!;
      item.importe += Number(d.importeTotal) || 0;
      item.partidas += Number(d.noPartidas) || 0;
      item.cuentas.add(d.cuentaMayor);
    });

    return Array.from(map.values())
      .sort((a, b) => Math.abs(b.importe) - Math.abs(a.importe))
      .map(item => ({
        ...item,
        displayImporte: inThousands ? Math.round(item.importe / 1000) : item.importe,
        displayPartidas: item.partidas,
        totalCuentas: item.cuentas.size,
      }));
  }, [data, inThousands]);

  // 3. Saldo Deudor vs Acreedor distribution
  const saldoDistribution = useMemo(() => {
    let deudorSum = 0;
    let acreedorSum = 0;
    let deudorCount = 0;
    let acreedorCount = 0;

    data.forEach(d => {
      const imp = Number(d.importeTotal) || 0;
      if (imp > 0) {
        deudorSum += imp;
        deudorCount++;
      } else if (imp < 0) {
        acreedorSum += Math.abs(imp);
        acreedorCount++;
      }
    });

    const displayDeudor = inThousands ? Math.round(deudorSum / 1000) : deudorSum;
    const displayAcreedor = inThousands ? Math.round(acreedorSum / 1000) : acreedorSum;

    return [
      { name: 'Saldos Deudores (+)', value: displayDeudor, count: deudorCount, fill: '#059669' },
      { name: 'Saldos Acreedores (-)', value: displayAcreedor, count: acreedorCount, fill: '#9B1D4E' },
    ];
  }, [data, inThousands]);

  // 4. Antigüedad Global Breakdown from raw records if available
  const antiguedadGlobal = useMemo(() => {
    if (!rawRecords || rawRecords.length === 0) return null;
    const map = new Map<string, { name: string; importe: number; partidas: number }>();
    
    rawRecords.forEach(r => {
      const key = r.antiguedad || 'Sin clasificar';
      if (!map.has(key)) {
        map.set(key, { name: key, importe: 0, partidas: 0 });
      }
      const item = map.get(key)!;
      item.importe += Number(r.sumaTotal) || 0;
      item.partidas += Number(r.partidas) || 0;
    });

    return Array.from(map.values()).map(item => ({
      ...item,
      displayImporte: inThousands ? Math.round(item.importe / 1000) : item.importe,
      isNegative: item.importe < 0,
    }));
  }, [rawRecords, inThousands]);

  return (
    <div className="p-6 bg-white space-y-6">
      
      {/* Top Banner Tip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-rose-50/70 border border-rose-200/80 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-rose-200 text-[#8A185B] flex items-center justify-center shrink-0 shadow-2xs">
            <Coins className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Analítica Visual de Cuentas de Mayor
            </h4>
            <p className="text-xs text-slate-600">
              Haz clic en cualquier barra o elemento para inspeccionar la ficha técnica de la cuenta contable
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#059669]" />
            Saldo Deudor (+)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#9B1D4E]" />
            Saldo Acreedor (-)
          </span>
        </div>
      </div>

      {/* Grid of Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Chart 1: Top 10 Accounts by Absolute Amount */}
        <div className="bg-[#FAF5F7]/30 border border-rose-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A185B]">
                <CreditCard className="w-4 h-4" />
                <span>Top 10 Cuentas Críticas por Importe</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Cuentas con mayor volumen monetario ({inThousands ? '$k MXN' : '$ MXN'})
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-400">Clic para inspeccionar</span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={top10Accounts} 
                layout="vertical"
                margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis 
                  type="number"
                  tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'monospace' }}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}M`}
                />
                <YAxis 
                  dataKey="cuentaMayor" 
                  type="category"
                  tick={{ fontSize: 11, fill: '#0F172A', fontWeight: 700, fontFamily: 'monospace' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  width={75}
                />
                <Tooltip 
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-white p-3 rounded-xl shadow-xl border border-rose-200 text-xs space-y-1">
                        <p className="font-bold text-[#8A185B] font-mono text-sm">Cuenta: {d.cuentaMayor}</p>
                        <p className="text-slate-600">
                          Importe:{' '}
                          <strong className="font-mono text-slate-900">
                            {formatAccountingString(d.importeTotal, { inThousands })} {inThousands ? '$k' : '$'}
                          </strong>
                        </p>
                        <p className="text-slate-600">
                          Partidas:{' '}
                          <strong className="font-mono text-slate-900">
                            {formatPartidasString(d.noPartidas)}
                          </strong>
                        </p>
                        <p className="text-[11px] text-[#8A185B] font-bold mt-1">
                          👆 Haz clic para ver ficha técnica
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar 
                  dataKey="displayImporte" 
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry) => entry && onSelectAccount(entry.cuentaMayor)}
                >
                  {top10Accounts.map((entry, index) => (
                    <Cell 
                      key={`cell-top-${index}`} 
                      fill={entry.isNegative ? '#9B1D4E' : '#059669'} 
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Área Responsable Balance & Partidas */}
        <div className="bg-[#FAF5F7]/30 border border-rose-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A185B]">
                <Briefcase className="w-4 h-4" />
                <span>Concentración por Área Responsable</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Importe acumulado por departamento financiero
              </p>
            </div>
            {onFilterArea && (
              <span className="text-[11px] font-mono text-slate-400">Filtrable</span>
            )}
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={areaBreakdown}
                margin={{ top: 10, right: 20, left: 10, bottom: 25 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis 
                  dataKey="area" 
                  tick={{ fontSize: 11, fill: '#0F172A', fontWeight: 600 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis 
                  tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'monospace' }}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}M`}
                />
                <Tooltip 
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-white p-3 rounded-xl shadow-xl border border-rose-200 text-xs space-y-1">
                        <p className="font-bold text-[#8A185B] text-sm">{d.area}</p>
                        <p className="text-slate-600">
                          Importe:{' '}
                          <strong className="font-mono text-slate-900">
                            {formatAccountingString(d.importe, { inThousands })} {inThousands ? '$k' : '$'}
                          </strong>
                        </p>
                        <p className="text-slate-600">
                          Partidas:{' '}
                          <strong className="font-mono text-slate-900">
                            {formatPartidasString(d.partidas)}
                          </strong>
                        </p>
                        <p className="text-slate-600">
                          Cuentas distintas:{' '}
                          <strong className="font-mono text-slate-900">
                            {d.totalCuentas}
                          </strong>
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar 
                  dataKey="displayImporte" 
                  radius={[4, 4, 0, 0]}
                  cursor={onFilterArea ? 'pointer' : 'default'}
                  onClick={(entry) => entry && onFilterArea && onFilterArea(entry.area)}
                >
                  {areaBreakdown.map((entry, index) => (
                    <Cell 
                      key={`cell-area-${index}`} 
                      fill={entry.displayImporte < 0 ? '#9B1D4E' : '#059669'} 
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Deudores vs Acreedores Distribution (Pie/Donut) */}
        <div className="bg-[#FAF5F7]/30 border border-rose-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A185B]">
                <Coins className="w-4 h-4" />
                <span>Volumen Deudor (+) vs Acreedor (-)</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Proporción de saldo absoluto acumulado
              </p>
            </div>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={saldoDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {saldoDistribution.map((entry, index) => (
                    <Cell key={`cell-pie-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(val: number | string | readonly (string | number)[] | undefined, name: string | undefined, item: any) => [
                    `${typeof val === 'number' ? val.toLocaleString('es-MX') : val} ${inThousands ? '$k' : '$'} (${item?.payload?.count || 0} cuentas)`,
                    name || ''
                  ]}
                />
                <Legend 
                  verticalAlign="bottom" 
                  height={36} 
                  formatter={(val) => <span className="text-xs font-semibold text-slate-700">{val}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Antigüedad Global Status */}
        {antiguedadGlobal && antiguedadGlobal.length > 0 && (
          <div className="bg-[#FAF5F7]/30 border border-rose-200/80 rounded-2xl p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A185B]">
                  <Clock className="w-4 h-4" />
                  <span>Distribución Consolidada por Antigüedad</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Balance en rangos &lt;90d hasta &gt;180 días
                </p>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={antiguedadGlobal} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 10, fill: '#0F172A', fontWeight: 600 }}
                  />
                  <YAxis 
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'monospace' }}
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}M`}
                  />
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-white p-3 rounded-xl shadow-xl border border-rose-200 text-xs space-y-1">
                          <p className="font-bold text-[#8A185B] text-sm">{d.name}</p>
                          <p className="text-slate-600">
                            Importe:{' '}
                            <strong className="font-mono text-slate-900">
                              {formatAccountingString(d.importe, { inThousands })} {inThousands ? '$k' : '$'}
                            </strong>
                          </p>
                          <p className="text-slate-600">
                            Partidas:{' '}
                            <strong className="font-mono text-slate-900">
                              {formatPartidasString(d.partidas)}
                            </strong>
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="displayImporte" radius={[4, 4, 0, 0]}>
                    {antiguedadGlobal.map((entry, index) => (
                      <Cell 
                        key={`cell-antig-${index}`} 
                        fill={entry.isNegative ? '#9B1D4E' : '#059669'} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

      </div>

    </div>
  );
};
