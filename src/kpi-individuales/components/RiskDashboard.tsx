import React from 'react';
import { 
  ShieldAlert, 
  AlertTriangle, 
  DollarSign, 
  Clock, 
  Layers, 
  CalendarClock,
  CheckCircle
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  Cell 
} from 'recharts';
import { RegistroControl } from '../types';

interface RiskDashboardProps {
  data: RegistroControl[];
  onSelectRecord: (record: RegistroControl) => void;
}

export const RiskDashboard: React.FC<RiskDashboardProps> = ({
  data,
  onSelectRecord,
}) => {
  // Aging breakdown
  const agingBuckets = [
    { label: '0 a 15 días', min: 0, max: 15, count: 0, monto: 0, color: '#10b981' },
    { label: '16 a 30 días', min: 16, max: 30, count: 0, monto: 0, color: '#3b82f6' },
    { label: '31 a 45 días', min: 31, max: 45, count: 0, monto: 0, color: '#f59e0b' },
    { label: 'Más de 45 días', min: 46, max: 9999, count: 0, monto: 0, color: '#ef4444' },
  ];

  data.forEach((item) => {
    const bucket = agingBuckets.find((b) => item.diasAbierto >= b.min && item.diasAbierto <= b.max);
    if (bucket) {
      bucket.count += 1;
      bucket.monto += item.impactoFinanciero;
    }
  });

  // Type of review breakdown
  const tiposUnicos = Array.from(new Set<string>(data.map((d) => d.tipoRevision)));
  const tipoData = tiposUnicos.map((tipo) => {
    const items = data.filter((d) => d.tipoRevision === tipo);
    return {
      tipo,
      total: items.length,
      solventados: items.filter((d) => d.estatus === 'Solventado').length,
      pendientes: items.filter((d) => d.estatus !== 'Solventado').length,
      monto: items.reduce((acc, curr) => acc + curr.impactoFinanciero, 0),
    };
  }).sort((a, b) => b.total - a.total);

  // Top financial risk findings
  const topMontoFindings = [...data]
    .sort((a, b) => b.impactoFinanciero - a.impactoFinanciero)
    .slice(0, 6);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="space-y-6" id="risk-dashboard-view">
      {/* Header */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-red-700" />
          <h3 className="text-lg font-bold text-slate-900">Matriz de Riesgos, Exposición Financiera y Antigüedad</h3>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Evaluación preventiva del impacto económico potencial, severidad de vulnerabilidades y rezago en días de solventación.
        </p>
      </div>

      {/* Top 2 charts: Aging & Review Types */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Antigüedad de revisiones */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-base font-bold text-[#D4006E]">Antigüedad de Revisiones (Días Abierto)</h4>
              <p className="text-xs text-slate-500">Distribución de revisiones según tiempo transcurrido</p>
            </div>
            <CalendarClock className="w-5 h-5 text-[#D4006E]" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingBuckets} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip 
                  formatter={(val: number) => [`${val} revisiones`, 'Cantidad']}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {agingBuckets.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-center text-xs">
            {agingBuckets.map((b) => (
              <div key={b.label} className="p-2 bg-slate-50 rounded-lg">
                <span className="text-slate-500 block text-2xs truncate">{b.label}</span>
                <span className="font-bold text-slate-900 block text-sm">{b.count}</span>
                <span className="text-2xs text-slate-400 truncate block">{formatCurrency(b.monto)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Tipos de Revisión */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-base font-bold text-[#D4006E]">Revisiones por Rubro de Control</h4>
              <p className="text-xs text-slate-500">Volumen clasificado por tipo de auditoría o revisión</p>
            </div>
            <Layers className="w-5 h-5 text-[#D4006E]" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={tipoData} 
                layout="vertical"
                margin={{ top: 5, right: 20, left: 60, bottom: 5 }}
              >
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis dataKey="tipo" type="category" tick={{ fontSize: 10, fill: '#334155' }} width={100} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="solventados" name="Solventados" fill="#10b981" stackId="t" />
                <Bar dataKey="pendientes" name="En Proceso / Pend." fill="#ef4444" stackId="t" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Financial Exposure Findings */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900">Revisiones con Mayor Impacto Financiero Auditado</h4>
            <p className="text-xs text-slate-500">Hallazgos con montos más significativos para supervisión de tesorería y contraloría</p>
          </div>
          <DollarSign className="w-5 h-5 text-purple-700" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {topMontoFindings.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelectRecord(item)}
              className="p-4 rounded-xl border border-slate-200 hover:border-red-300 hover:shadow-xs transition-all cursor-pointer bg-slate-50/50 hover:bg-white"
            >
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-mono font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {item.codigo}
                </span>
                <span className={`px-2 py-0.5 rounded-full font-semibold ${
                  item.nivelRiesgo === 'Crítico' ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-800'
                }`}>
                  Riesgo {item.nivelRiesgo}
                </span>
              </div>

              <h5 className="font-bold text-slate-900 text-sm line-clamp-2 mb-2">
                {item.titulo}
              </h5>

              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-400 block text-2xs">Monto Asociado:</span>
                  <span className="font-extrabold text-purple-800 text-sm">{formatCurrency(item.impactoFinanciero)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-2xs">Estatus:</span>
                  <span className={`font-semibold ${
                    item.estatus === 'Solventado' ? 'text-emerald-700' : 'text-blue-700'
                  }`}>
                    {item.estatus}
                  </span>
                </div>
              </div>

              <div className="mt-2 text-2xs text-slate-500 truncate">
                {item.areaResponsable} &bull; {item.contralorResponsable}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
