import { useAppContext } from '../store/AppContext';

export function useGymData() {
  const { 
    gyms, 
    activeGymId, 
    setActiveGymId, 
    activeGymData, 
    analyticsData, 
    isLoading, 
    isLoadingAnalytics,
    dateRange,
    setDateRange
  } = useAppContext();

  const selectedGym = gyms.find(g => g.id === activeGymId) || null;

  return {
    gyms,
    selectedGymId: activeGymId,
    selectGym: setActiveGymId,
    selectedGym,
    liveData: activeGymData,
    analyticsData,
    isLoading,
    isLoadingAnalytics,
    dateRange,
    setDateRange
  };
}
