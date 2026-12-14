import React from 'react';
import { 
  UserCheck, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Award,
  ArrowRight,
  Briefcase,
  FileCheck
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend 
} from 'recharts';
import { RegistroControl } from '../types';

interface ContralorDashboardProps {
  data: RegistroControl[];
  onSelectContralor: (contralor: string) => void;
  selectedContralor: string;
}

export const ContralorDashboard: React.FC<ContralorDashboardProps> = ({
  data,
  onSelectContralor,
  selectedContralor,
}) => {
  const uniqueContralores = Array.from(new Set<string>(data.map((d) => d.contralorResponsable))).sort();

  const contralorMetrics = uniqueContralores.map((contralor) => {
    const items = data.filter((d) => d.contralorResponsable === contralor);
    const total = items.length;
    const solventados = items.filter((d) => d.estatus === 'Solventado').length;
    const enProceso = items.filter((d) => d.estatus === 'En Proceso').length;
    const pendientes = items.filter((d) => d.estatus === 'Pendiente' || d.estatus === 'En Revisión').length;
    const criticos = items.filter((d) => d.nivelRiesgo === 'Crítico' || d.nivelRiesgo === 'Alto').length;
    const monto = items.reduce((acc, curr) => acc + curr.impactoFinanciero, 0);
    const eficacia = total > 0 ? Math.round((solventados / total) * 100) : 0;
    const diasProm = total > 0 ? Math.round(items.reduce((acc, curr) => acc + curr.diasAbierto, 0) / total) : 0;
    const areas = Array.from(new Set(items.map((d) => d.areaResponsable)));

    return {
      contralor,
      total,
      solventados,
      enProceso,
      pendientes,
      criticos,
      monto,
      eficacia,
      diasProm,
      areas,
    };
  });

  contralorMetrics.sort((a, b) => b.total - a.total);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="space-y-6" id="contralor-dashboard-view">
      {/* Header info */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-amber-700" />
            <h3 className="text-lg font-bold text-slate-900">Tablero por Contralor Responsable</h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Supervisión del portafolio de revisiones, efectividad de solventación y tiempos de respuesta por auditor líder.
          </p>
        </div>
        {selectedContralor && (
          <div className="flex items-center gap-2">
            <span className="text-xs bg-amber-100 text-amber-800 font-semibold px-3 py-1 rounded-full border border-amber-200">
              Contralor activo: {selectedContralor}
            </span>
            <button
              onClick={() => onSelectContralor('')}
              className="text-xs text-[#D4006E] hover:text-[#96004D] font-semibold underline cursor-pointer"
            >
              Ver todos
            </button>
          </div>
        )}
      </div>

      {/* Comparative Chart */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="text-base font-bold text-[#D4006E]">Volumen y Estatus por Contralor</h4>
            <p className="text-xs text-slate-500">Carga de trabajo y avance en la solventación de observaciones</p>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={contralorMetrics}
              margin={{ top: 10, right: 20, left: 0, bottom: 25 }}
            >
              <XAxis 
                dataKey="contralor" 
                tick={{ fontSize: 11, fill: '#334155' }} 
                interval={0}
                angle={-15}
                textAnchor="end"
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="solventados" name="Solventados" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="enProceso" name="En Proceso" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pendientes" name="Pendientes / En Rev." fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cards per Contralor */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {contralorMetrics.map((item) => {
          const isSelected = selectedContralor === item.contralor;
          return (
            <div
              key={item.contralor}
              onClick={() => onSelectContralor(isSelected ? '' : item.contralor)}
              className={`bg-white rounded-xl p-5 border transition-all cursor-pointer shadow-xs hover:shadow-md ${
                isSelected
                  ? 'border-amber-500 ring-2 ring-amber-100 bg-amber-50/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-sm">
                    {item.contralor.split(' ').slice(1, 3).map((n) => n[0]).join('') || 'CR'}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{item.contralor}</h4>
                    <p className="text-xs text-slate-500">{item.total} revisiones a cargo</p>
                  </div>
                </div>
                <span className={`px-2 py-1 rounded-md text-xs font-bold ${
                  item.eficacia >= 85
                    ? 'bg-emerald-100 text-emerald-800'
                    : item.eficacia >= 60
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {item.eficacia}% Eficacia
                </span>
              </div>

              {/* Stat breakdown */}
              <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-center text-xs">
                <div className="bg-emerald-50/70 p-2 rounded-lg">
                  <span className="text-emerald-700 block text-2xs uppercase font-semibold">Solventados</span>
                  <span className="font-extrabold text-emerald-800 text-sm">{item.solventados}</span>
                </div>
                <div className="bg-blue-50/70 p-2 rounded-lg">
                  <span className="text-blue-700 block text-2xs uppercase font-semibold">En Proceso</span>
                  <span className="font-extrabold text-blue-800 text-sm">{item.enProceso}</span>
                </div>
                <div className="bg-amber-50/70 p-2 rounded-lg">
                  <span className="text-amber-700 block text-2xs uppercase font-semibold">Pendientes</span>
                  <span className="font-extrabold text-amber-800 text-sm">{item.pendientes}</span>
                </div>
              </div>

              {/* Key Indicators */}
              <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Monto total auditado:</span>
                  <span className="font-bold text-slate-900">{formatCurrency(item.monto)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Tiempo prom. abierto:</span>
                  <span className="font-semibold text-slate-800">{item.diasProm} días</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Hallazgos Críticos/Altos:</span>
                  <span className={`font-bold ${item.criticos > 0 ? 'text-red-700' : 'text-slate-700'}`}>
                    {item.criticos}
                  </span>
                </div>
              </div>

              {/* Areas supervised tags */}
              <div className="mt-3 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-400 block mb-1">Áreas atendidas:</span>
                <div className="flex flex-wrap gap-1">
                  {item.areas.slice(0, 3).map((a) => (
                    <span key={a} className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-2xs">
                      {a}
                    </span>
                  ))}
                  {item.areas.length > 3 && (
                    <span className="bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded text-2xs font-semibold">
                      +{item.areas.length - 3} más
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-2 flex items-center justify-between text-xs font-semibold text-amber-800">
                <span>{isSelected ? 'Quitar filtro de contralor' : 'Filtrar por este contralor'}</span>
                <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
