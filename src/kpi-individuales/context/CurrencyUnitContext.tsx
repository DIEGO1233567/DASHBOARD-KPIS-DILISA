import React, { createContext, useContext, useState, ReactNode } from 'react';
import { CurrencyUnit } from '../utils/currencyFormatters';

interface CurrencyUnitContextType {
  unit: CurrencyUnit;
  setUnit: (unit: CurrencyUnit) => void;
  toggleUnit: () => void;
}

const CurrencyUnitContext = createContext<CurrencyUnitContextType>({
  unit: 'exactos',
  setUnit: () => {},
  toggleUnit: () => {},
});

export const CurrencyUnitProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // 'exactos' (Pesos exactos) es la opción predeterminada
  const [unit, setUnit] = useState<CurrencyUnit>('exactos');

  const toggleUnit = () => {
    setUnit((prev) => (prev === 'exactos' ? 'miles' : 'exactos'));
  };

  return (
    <CurrencyUnitContext.Provider value={{ unit, setUnit, toggleUnit }}>
      {children}
    </CurrencyUnitContext.Provider>
  );
};

export const useCurrencyUnit = (): CurrencyUnitContextType => {
  return useContext(CurrencyUnitContext);
};
