import React, { useState, useMemo } from 'react';
import { PivotRowData } from '../../types/interempresas';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { BarChart3, Building2, Users } from 'lucide-react';

interface ImporteVsPartidasChartProps {
  pivotData: PivotRowData[];
  mode?: 'sociedades' | 'contralores';
}

export const ImporteVsPartidasChart: React.FC<ImporteVsPartidasChartProps> = ({
  pivotData,
  mode: initialMode = 'sociedades',
}) => {
  const [viewMode, setViewMode] = useState<'sociedades' | 'contralores'>(initialMode);

  // Preparar datos para la gráfica según el modo
  const chartData = useMemo(() => {
    if (viewMode === 'sociedades') {
      return pivotData.map((d) => ({
        name: d.socNombre.replace(' S.A.B. DE C.V.', '').replace(' S.A. DE C.V.', '').replace(' S. DE R.L. DE C.V.', '').replace(' S.A.', ''),
        fullName: d.socNombre,
        partidas: d.totalPartidas,
        importe: d.importeTotal,
        contralor: d.contralor,
      }));
    }

    // Agrupar por contralor
    const contralorMap = new Map<string, { name: string; partidas: number; importe: number }>();
    pivotData.forEach((d) => {
      const curr = contralorMap.get(d.contralor) || {
        name: d.contralor.split(' ')[0] + ' ' + (d.contralor.split(' ')[1] || ''),
        partidas: 0,
        importe: 0,
      };
      curr.partidas += d.totalPartidas;
      curr.importe += d.importeTotal;
      contralorMap.set(d.contralor, curr);
    });

    return Array.from(contralorMap.values());
  }, [pivotData, viewMode]);

  const formatCurrencyAxis = (value: number) => {
    if (value >= 1_000_000) {
      return `$${(value / 1_000_000).toFixed(1)}M`;
    }
    if (value >= 1_000) {
      return `$${(value / 1_000).toFixed(0)}k`;
    }
    return `$${value}`;
  };

  const formatNumberAxis = (value: number) => {
    if (value >= 1_000) {
      return `${(value / 1_000).toFixed(0)}k`;
    }
    return String(value);
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-sm overflow-hidden p-4 sm:p-6 space-y-4">
      {/* Encabezado de la Sección 3 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b-2 border-pink-100 pb-4">
        <div className="space-y-1">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#D80075] flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[#D80075]" />
            Sección 3 • Gráfica Comparativa
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
            N° de Partidas Abiertas vs Importe Total
          </h3>
          <p className="text-xs text-slate-500">
            Comparativo de concentración de partidas e impacto financiero en millones de pesos (MXN)
          </p>
        </div>

        {/* Selector de Modo */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setViewMode('sociedades')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
              viewMode === 'sociedades'
                ? 'bg-[#8A185B] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Por Sociedad</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('contralores')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
              viewMode === 'contralores'
                ? 'bg-[#8A185B] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Por Contralor</span>
          </button>
        </div>
      </div>

      {/* Gráfica Recharts Dual-Axis */}
      <div className="w-full h-80 sm:h-96 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="name"
              stroke="#64748b"
              fontSize={11}
              fontWeight={700}
              tickLine={false}
              interval={0}
              angle={-20}
              textAnchor="end"
            />
            {/* Eje izquierdo: Importe MXN */}
            <YAxis
              yAxisId="left"
              stroke="#8A185B"
              fontSize={11}
              fontWeight={700}
              tickFormatter={formatCurrencyAxis}
              tickLine={false}
              axisLine={{ stroke: '#8A185B' }}
            />
            {/* Eje derecho: N° Partidas */}
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="#E10098"
              fontSize={11}
              fontWeight={700}
              tickFormatter={formatNumberAxis}
              tickLine={false}
              axisLine={{ stroke: '#E10098' }}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const importe = Number(payload[0]?.value || 0);
                  const partidas = Number(payload[1]?.value || 0);
                  return (
                    <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5">
                      <p className="font-black text-pink-300 border-b border-slate-700 pb-1">
                        {label}
                      </p>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-300">Importe Total:</span>
                        <span className="font-mono font-bold text-emerald-400">
                          {new Intl.NumberFormat('es-MX', {
                            style: 'currency',
                            currency: 'MXN',
                          }).format(importe)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-300">N° de Partidas:</span>
                        <span className="font-mono font-bold text-amber-400">
                          {partidas.toLocaleString('es-MX')}
                        </span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Legend
              verticalAlign="top"
              height={36}
              formatter={(value) => (
                <span className="text-xs font-black text-slate-700 uppercase tracking-wider">
                  {value === 'importe' ? 'Importe Total en Libros (MXN)' : 'N° Partidas Abiertas'}
                </span>
              )}
            />
            <Bar
              yAxisId="left"
              dataKey="importe"
              name="importe"
              fill="#8A185B"
              radius={[6, 6, 0, 0]}
              maxBarSize={45}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="partidas"
              name="partidas"
              stroke="#E10098"
              strokeWidth={3}
              dot={{ fill: '#E10098', stroke: '#fff', strokeWidth: 2, r: 5 }}
              activeDot={{ r: 7 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Nota al pie */}
      <div className="text-[11px] text-slate-500 bg-pink-50/50 p-3 rounded-xl border border-pink-100 flex items-center justify-between">
        <span>
          💡 <strong>El Puerto de Liverpool S.A.B.</strong> y <strong>Operadora Liverpool</strong> concentran el 61.3% del volumen total de partidas abiertas intercompañías.
        </span>
        <span className="font-bold text-[#8A185B] hidden sm:inline">
          Corte al 30 de junio 2026
        </span>
      </div>
    </div>
  );
};
