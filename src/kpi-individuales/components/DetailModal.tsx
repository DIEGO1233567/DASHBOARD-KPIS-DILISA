import React from 'react';
import { 
  X, 
  Calendar, 
  Building2, 
  UserCheck, 
  Clock, 
  DollarSign, 
  MapPin, 
  FileText, 
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import { RegistroControl } from '../types';

interface DetailModalProps {
  record: RegistroControl | null;
  onClose: () => void;
  onUpdateStatus?: (id: number, newStatus: RegistroControl['estatus'], newAvance: number) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  record,
  onClose,
  onUpdateStatus,
}) => {
  if (!record) return null;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="fixed inset-0 z-[1000] overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold bg-white/10 px-2.5 py-1 rounded-md border border-white/20">
              {record.codigo}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
              record.nivelRiesgo === 'Crítico'
                ? 'bg-red-500 text-white'
                : record.nivelRiesgo === 'Alto'
                ? 'bg-orange-500 text-white'
                : record.nivelRiesgo === 'Medio'
                ? 'bg-amber-400 text-slate-900'
                : 'bg-emerald-500 text-white'
            }`}>
              Riesgo {record.nivelRiesgo}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div>
            <h3 className="text-lg font-bold text-slate-900 leading-snug">
              {record.titulo}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Tipo de Revisión: <span className="font-semibold text-slate-700">{record.tipoRevision}</span>
            </p>
          </div>

          {/* 3 Core requested fields grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl">
              <div className="flex items-center gap-1.5 text-xs text-blue-700 font-semibold mb-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>PERIODO</span>
              </div>
              <p className="text-sm font-bold text-slate-900">{record.periodo}</p>
            </div>

            <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-xl">
              <div className="flex items-center gap-1.5 text-xs text-purple-700 font-semibold mb-1">
                <Building2 className="w-3.5 h-3.5" />
                <span>ÁREA RESPONSABLE</span>
              </div>
              <p className="text-sm font-bold text-slate-900 truncate" title={record.areaResponsable}>
                {record.areaResponsable}
              </p>
            </div>

            <div className="p-3 bg-amber-50/70 border border-amber-100 rounded-xl">
              <div className="flex items-center gap-1.5 text-xs text-amber-700 font-semibold mb-1">
                <UserCheck className="w-3.5 h-3.5" />
                <span>CONTRALOR RESPONSABLE</span>
              </div>
              <p className="text-sm font-bold text-slate-900 truncate" title={record.contralorResponsable}>
                {record.contralorResponsable}
              </p>
            </div>
          </div>

          {/* Financial & Status Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-slate-400 block mb-1">Impacto Financiero</span>
              <span className="font-extrabold text-purple-900 text-sm">
                {formatCurrency(record.impactoFinanciero)}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-slate-400 block mb-1">Antigüedad</span>
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                {record.diasAbierto} días
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-slate-400 block mb-1">Fecha Compromiso</span>
              <span className="font-bold text-slate-900 text-sm">
                {record.fechaCompromiso}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-slate-400 block mb-1">Sede / Sucursal</span>
              <span className="font-semibold text-slate-800 text-xs flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                {record.sedeOUnidad || 'Corporativo'}
              </span>
            </div>
          </div>

          {/* Progress and status */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>Estatus actual: <span className="text-emerald-700 font-extrabold">{record.estatus}</span></span>
              <span>Avance: {record.porcentajeAvance}%</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${record.porcentajeAvance}%` }}
              />
            </div>

            {onUpdateStatus && (
              <div className="pt-2 flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">Cambiar Estatus:</span>
                {(['Solventado', 'En Proceso', 'En Revisión', 'Pendiente'] as RegistroControl['estatus'][]).map((st) => (
                  <button
                    key={st}
                    onClick={() => onUpdateStatus(record.id, st, st === 'Solventado' ? 100 : record.porcentajeAvance)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      record.estatus === st
                        ? 'bg-red-800 text-white shadow-2xs'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Observations & Remediation Plan */}
          <div className="p-4 bg-amber-50/50 rounded-xl border border-amber-200/80">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 mb-1">
              <FileText className="w-4 h-4 text-amber-700" />
              <span>Observaciones y Plan de Acción</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
              {record.observaciones}
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors"
          >
            Cerrar Detalle
          </button>
        </div>
      </div>
    </div>
  );
};
