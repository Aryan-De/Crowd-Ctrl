import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';

export interface CrowdDataPoint {
  time: string;
  count: number;
}

interface CrowdContextType {
  crowdCount: number;
  setCrowdCount: (count: number) => void;
  crowdHistory: CrowdDataPoint[];
}

const CrowdContext = createContext<CrowdContextType | undefined>(undefined);

export const CrowdProvider = ({ children }: { children: ReactNode }) => {
  const [crowdCount, setCrowdCount] = useState(0);
  const [crowdHistory, setCrowdHistory] = useState<CrowdDataPoint[]>([]);

  // Periodically record history for the charts
  useEffect(() => {
    const interval = setInterval(() => {
      setCrowdHistory(prev => {
        const now = new Date();
        const timeString = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
        const newHistory = [...prev, { time: timeString, count: crowdCount }];
        // Keep the last 20 data points
        if (newHistory.length > 20) {
          return newHistory.slice(newHistory.length - 20);
        }
        return newHistory;
      });
    }, 3000); // Record every 3 seconds for real-time demo

    return () => clearInterval(interval);
  }, [crowdCount]);

  return (
    <CrowdContext.Provider value={{ crowdCount, setCrowdCount, crowdHistory }}>
      {children}
    </CrowdContext.Provider>
  );
};

export const useCrowd = () => {
  const context = useContext(CrowdContext);
  if (context === undefined) {
    throw new Error('useCrowd must be used within a CrowdProvider');
  }
  return context;
};
