import { useAppContext } from '../store/AppContext';

export function useWebSocket() {
  const { wsConnected, activities } = useAppContext();
  return {
    connected: wsConnected,
    recentEvents: activities
  };
}
