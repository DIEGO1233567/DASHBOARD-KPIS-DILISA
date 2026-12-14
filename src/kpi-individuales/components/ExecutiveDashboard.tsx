import React from 'react';
import { 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  DollarSign, 
  TrendingUp, 
  ShieldAlert,
  ArrowUpRight
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { RegistroControl } from '../types';

interface ExecutiveDashboardProps {
  data: RegistroControl[];
  onSelectRecord: (record: RegistroControl) => void;
  onFilterByStatus: (status: string) => void;
  onFilterByRisk: (risk: string) => void;
}

const ESTATUS_COLORS: Record<string, string> = {
  'Solventado': '#10b981', // emerald-500
  'En Proceso': '#3b82f6', // blue-500
  'En Revisión': '#f59e0b', // amber-500
  'Pendiente': '#ef4444', // rose-500
};

const RIESGO_COLORS: Record<string, string> = {
  'Crítico': '#b91c1c', // red-700
  'Alto': '#ea580c', // orange-600
  'Medio': '#eab308', // yellow-500
  'Bajo': '#10b981', // emerald-500
};

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  data,
  onSelectRecord,
  onFilterByStatus,
  onFilterByRisk,
}) => {
  const total = data.length;
  const solventados = data.filter((d) => d.estatus === 'Solventado').length;
  const enProceso = data.filter((d) => d.estatus === 'En Proceso').length;
  const enRevision = data.filter((d) => d.estatus === 'En Revisión').length;
  const pendientes = data.filter((d) => d.estatus === 'Pendiente').length;

  const tasaCumplimiento = total > 0 ? Math.round((solventados / total) * 100) : 0;
  const totalImpacto = data.reduce((sum, d) => sum + (d.impactoFinanciero || 0), 0);
  const diasPromedio = total > 0 ? Math.round(data.reduce((sum, d) => sum + d.diasAbierto, 0) / total) : 0;
  const criticosOAltos = data.filter((d) => d.nivelRiesgo === 'Crítico' || d.nivelRiesgo === 'Alto').length;

  // Estatus Pie Data
  const estatusData = [
    { name: 'Solventado', value: solventados, color: ESTATUS_COLORS['Solventado'] },
    { name: 'En Proceso', value: enProceso, color: ESTATUS_COLORS['En Proceso'] },
    { name: 'En Revisión', value: enRevision, color: ESTATUS_COLORS['En Revisión'] },
    { name: 'Pendiente', value: pendientes, color: ESTATUS_COLORS['Pendiente'] },
  ].filter((item) => item.value > 0);

  // Period Trend Bar Data
  const periodosUnicos = Array.from(new Set<string>(data.map((d) => d.periodo))).sort();
  const periodoData = periodosUnicos.map((p) => {
    const itemsPeriodo = data.filter((d) => d.periodo === p);
    return {
      periodo: p,
      Solventados: itemsPeriodo.filter((d) => d.estatus === 'Solventado').length,
      'En Proceso': itemsPeriodo.filter((d) => d.estatus === 'En Proceso').length,
      Pendientes: itemsPeriodo.filter((d) => d.estatus === 'Pendiente' || d.estatus === 'En Revisión').length,
      Total: itemsPeriodo.length,
    };
  });

  // Riesgo Bar Data
  const riesgos = ['Crítico', 'Alto', 'Medio', 'Bajo'];
  const riesgoData = riesgos.map((r) => {
    const itemsRiesgo = data.filter((d) => d.nivelRiesgo === r);
    return {
      riesgo: r,
      cantidad: itemsRiesgo.length,
      monto: itemsRiesgo.reduce((acc, curr) => acc + curr.impactoFinanciero, 0),
      color: RIESGO_COLORS[r],
    };
  });

  // Critical/Urgent attention items
  const itemsCriticos = data
    .filter((d) => (d.nivelRiesgo === 'Crítico' || d.nivelRiesgo === 'Alto') && d.estatus !== 'Solventado')
    .slice(0, 5);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="space-y-6" id="executive-dashboard-view">
      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revisiones */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex items-center justify-between" id="kpi-total">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total de Revisiones</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{total}</h3>
            <p className="text-xs text-slate-500 mt-1">Registros en el alcance seleccionado</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Tasa de Cumplimiento */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex items-center justify-between" id="kpi-cumplimiento">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Eficacia de Cierre</p>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="text-3xl font-extrabold text-emerald-600">{tasaCumplimiento}%</h3>
              <span className="text-xs text-emerald-700 font-medium">{solventados} solventados</span>
            </div>
            <div className="w-36 bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${tasaCumplimiento}%` }}
              ></div>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Impacto Financiero Auditado */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex items-center justify-between" id="kpi-impacto">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Monto Bajo Control</p>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{formatCurrency(totalImpacto)}</h3>
            <p className="text-xs text-slate-500 mt-1">Impacto financiero acumulado</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Hallazgos Críticos / Altos */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex items-center justify-between" id="kpi-criticos">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Riesgo Crítico y Alto</p>
            <h3 className="text-3xl font-extrabold text-red-600 mt-1">{criticosOAltos}</h3>
            <p className="text-xs text-slate-500 mt-1">Promedio: {diasPromedio} días abierto</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Distribución de Estatus (Donut) */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-base font-bold text-[#D4006E]">Estatus de Revisiones</h4>
              <p className="text-xs text-slate-500">Distribución porcentual por etapa</p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{total} registros</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={estatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {estatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(val: number, name: string) => [
                    `${val} (${Math.round((val / total) * 100)}%)`,
                    name
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Custom interactive legend */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
            {estatusData.map((item) => (
              <button
                key={item.name}
                onClick={() => onFilterByStatus(item.name)}
                className="flex items-center justify-between p-1.5 rounded-md hover:bg-pink-50 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-1.5 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="font-medium text-slate-700 truncate">{item.name}</span>
                </div>
                <span className="font-bold text-slate-900 ml-1">{item.value}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Chart 2: Evolución y Volumen por Periodo */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-base font-bold text-[#D4006E]">Comportamiento por Periodo</h4>
              <p className="text-xs text-slate-500">Volumen de revisiones solventadas vs pendientes a lo largo del tiempo</p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodoData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <XAxis dataKey="periodo" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="Solventados" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="En Proceso" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Pendientes" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Second Row: Risk Distribution & Priority Attention Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk Distribution Chart */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-base font-bold text-slate-900">Severidad de Riesgo</h4>
              <p className="text-xs text-slate-500">Clasificación de hallazgos por criticidad</p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {riesgoData.map((r) => {
              const pct = total > 0 ? Math.round((r.cantidad / total) * 100) : 0;
              return (
                <div key={r.riesgo} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="flex items-center gap-1.5 text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: r.color }} />
                      Riesgo {r.riesgo}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">{formatCurrency(r.monto)}</span>
                      <span className="font-bold text-slate-900">{r.cantidad} ({pct}%)</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: r.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <span className="font-semibold">Recomendación Contraloría:</span> Los hallazgos clasificados como Críticos deben contar con plan de remediación en menos de 15 días hábiles.
            </div>
          </div>
        </div>

        {/* Priority Attention Findings (Actionable Items) */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-base font-bold text-slate-900">Hallazgos Prioritarios por Atender</h4>
              <p className="text-xs text-slate-500">Revisiones de mayor riesgo aún no concluidas</p>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
              {itemsCriticos.length} pendientes clave
            </span>
          </div>

          {itemsCriticos.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
              No hay revisiones críticas pendientes en el filtro seleccionado.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {itemsCriticos.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectRecord(item)}
                  className="py-3 px-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                        {item.codigo}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        item.nivelRiesgo === 'Crítico'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-orange-100 text-orange-800'
                      }`}>
                        {item.nivelRiesgo}
                      </span>
                      <span className="text-xs text-slate-500">&bull; {item.areaResponsable}</span>
                      <span className="text-xs text-slate-500">&bull; {item.periodo}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-800 group-hover:text-red-700 truncate mt-1">
                      {item.titulo}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-xs">
                    <div className="text-right">
                      <div className="font-bold text-slate-900">{formatCurrency(item.impactoFinanciero)}</div>
                      <div className="text-slate-500 flex items-center gap-1 justify-end">
                        <Clock className="w-3 h-3" /> {item.diasAbierto} días
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-red-700 transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
