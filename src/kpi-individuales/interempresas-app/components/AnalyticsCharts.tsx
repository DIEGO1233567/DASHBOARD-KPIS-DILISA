import React from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { PivotRowData, IntercoRecord } from '../types';
import { formatCurrency, formatNumber } from '../utils/excelParser';

interface AnalyticsChartsProps {
  pivotData: PivotRowData[];
  records: IntercoRecord[];
}

const COLORS = ['#10b981', '#f59e0b', '#6366f1', '#ec4899', '#8b5cf6', '#06b6d4', '#14b8a6', '#f97316'];

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ pivotData, records }) => {
  // Aggregate data by Sociedad
  const sociedadData = React.useMemo(() => {
    const map = new Map<string, { name: string; deudor: number; acreedor: number; neto: number; partidas: number }>();

    pivotData.forEach(p => {
      // Shorten name for chart legibility
      const shortName = p.sociedad.split(' - ')[0] || p.sociedad.substring(0, 15);
      const existing = map.get(shortName) || { name: shortName, deudor: 0, acreedor: 0, neto: 0, partidas: 0 };
      existing.deudor += p.importeDeudor;
      existing.acreedor += p.importeAcreedor;
      existing.neto += p.importeNeto;
      existing.partidas += p.partidasTotal;
      map.set(shortName, existing);
    });

    return Array.from(map.values()).slice(0, 12);
  }, [pivotData]);

  // Aggregate by Contralor
  const contralorData = React.useMemo(() => {
    const map = new Map<string, { name: string; deudor: number; acreedor: number; neto: number; partidas: number }>();

    pivotData.forEach(p => {
      const existing = map.get(p.contralor) || { name: p.contralor, deudor: 0, acreedor: 0, neto: 0, partidas: 0 };
      existing.deudor += p.importeDeudor;
      existing.acreedor += p.importeAcreedor;
      existing.neto += p.importeNeto;
      existing.partidas += p.partidasTotal;
      map.set(p.contralor, existing);
    });

    return Array.from(map.values()).sort((a, b) => b.partidas - a.partidas);
  }, [pivotData]);

  const pieData = [
    { name: 'Deudor (Activo)', value: records.filter(r => r.tipo === 'Deudor').length },
    { name: 'Acreedor (Pasivo)', value: records.filter(r => r.tipo === 'Acreedor').length },
  ];

  return (
    <div className="space-y-6">
      
      {/* Row 1: Main Bar Chart (Deudor vs Acreedor per Sociedad) */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Comparativo de Importe Deudor vs Acreedor por Sociedad
            </h3>
            <p className="text-xs text-slate-500">
              Valores expresados en Moneda Local (MXN)
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md">
            Al 30 de junio 2026
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sociedadData} margin={{ top: 10, right: 30, left: 20, bottom: 25 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" angle={-15} textAnchor="end" tick={{ fontSize: 16, fill: '#64748b' }} />
              <YAxis 
                tickFormatter={(val) => `$${(val / 1000000).toFixed(1)}M`} 
                tick={{ fontSize: 16, fill: '#64748b' }} 
              />
              <Tooltip 
                formatter={(val: any) => [formatCurrency(Number(val)), '']}
                contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '17px' }}
              />
              <Legend wrapperStyle={{ fontSize: '17px', paddingTop: '10px' }} />
              <Bar dataKey="deudor" name="Importe Deudor (ML)" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="acreedor" name="Importe Acreedor (ML)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 2: Two Columns: Contralores and Partidas Ratio */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Saldo Neto por Contralor */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">
            Partidas Abiertas Gestionadas por Contralor
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Volumen operativo por responsable
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={contralorData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" tick={{ fontSize: 16, fill: '#64748b' }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 16, fill: '#334155' }} width={120} />
                <Tooltip 
                  formatter={(val: any) => [formatNumber(Number(val)) + ' partidas', 'Volumen']}
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '17px' }}
                />
                <Bar dataKey="partidas" name="N° Partidas" fill="#6366f1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Proporción Deudor vs Acreedor */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Distribución de Partidas (Acreedor vs Deudor)
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Total de {records.length.toLocaleString('es-MX')} registros clasificados
            </p>
          </div>

          <div className="h-56 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name.split(' ')[0]} (${(percent * 100).toFixed(1)}%)`}
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#f59e0b" />
                </Pie>
                <Tooltip 
                  formatter={(val: any) => [formatNumber(Number(val)) + ' partidas', 'Partidas']}
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '17px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-center">
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-800">
              <span className="text-xs text-emerald-600 block">Deudor</span>
              <span className="text-base font-bold">{formatNumber(pieData[0].value)} partidas</span>
            </div>
            <div className="p-2 rounded-lg bg-amber-50 text-amber-800">
              <span className="text-xs text-amber-600 block">Acreedor</span>
              <span className="text-base font-bold">{formatNumber(pieData[1].value)} partidas</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
