import React from 'react';
import { RegistroControl } from '../types';
import { Tablero1View } from './Tablero1View';

interface AreaDashboardProps {
  data: RegistroControl[];
  onSelectArea: (area: string) => void;
  selectedArea: string;
  onImportClick?: () => void;
  isCustomData?: boolean;
  onResetData?: () => void;
}

export const AreaDashboard: React.FC<AreaDashboardProps> = ({
  data,
  onSelectArea,
  selectedArea,
  onImportClick,
  isCustomData,
  onResetData,
}) => {
  return (
    <div className="space-y-6" id="area-dashboard-view">
      {/* TABLERO 1: Matriz de Control por Área y Sociedades con Gráficas de KPI Global */}
      <Tablero1View 
        selectedArea={selectedArea} 
        onSelectArea={onSelectArea} 
        data={data}
        onImportClick={onImportClick}
        isCustomData={isCustomData}
        onResetData={onResetData}
      />
    </div>
  );
};

