import { useAppContext } from '../store/AppContext';

export function useAnomalies() {
  const { anomalies, dismissAnomaly } = useAppContext();
  
  // Count active unresolved anomalies
  const activeCount = anomalies.filter(a => !a.resolved).length;

  return {
    anomalies,
    activeCount,
    dismissAnomaly
  };
}
