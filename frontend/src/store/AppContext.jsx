import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AppContext = createContext();

export function AppContextProvider({ children }) {
  const [gyms, setGyms] = useState([]);
  const [activeGymId, setActiveGymId] = useState(null);
  const [activeGymData, setActiveGymData] = useState(null); // live snapshot
  const [analyticsData, setAnalyticsData] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [activities, setActivities] = useState([]); // Last 20 events
  const [wsConnected, setWsConnected] = useState(false);
  const [simulatorStatus, setSimulatorStatus] = useState({ status: 'paused', speed: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [dateRange, setDateRange] = useState('30d');
  const [toasts, setToasts] = useState([]);

  // Fetch all gyms summary
  const fetchGyms = async () => {
    try {
      const res = await fetch('/api/gyms');
      const data = await res.json();
      setGyms(data);
      if (data.length > 0 && !activeGymId) {
        setActiveGymId(data[0].id);
      }
    } catch (err) {
      console.error('Error fetching gyms:', err);
    }
  };

  // Fetch active anomalies
  const fetchAnomalies = async () => {
    try {
      const res = await fetch('/api/anomalies');
      const data = await res.json();
      setAnomalies(data);
    } catch (err) {
      console.error('Error fetching anomalies:', err);
    }
  };

  // Fetch simulator status
  const fetchSimulatorStatus = async () => {
    try {
      const res = await fetch('/api/simulator/status');
      const data = await res.json();
      setSimulatorStatus(data);
    } catch (err) {
      console.error('Error fetching simulator status:', err);
    }
  };

  // Fetch live snapshot for selected gym
  const fetchGymLiveSnapshot = useCallback(async (gymId) => {
    if (!gymId) return;
    try {
      const res = await fetch(`/api/gyms/${gymId}/live`);
      const data = await res.json();
      setActiveGymData(data);
    } catch (err) {
      console.error(`Error fetching live snapshot for gym ${gymId}:`, err);
    }
  }, []);

  // Fetch analytics for selected gym
  const fetchGymAnalytics = useCallback(async (gymId, range) => {
    if (!gymId) return;
    setIsLoadingAnalytics(true);
    try {
      const res = await fetch(`/api/gyms/${gymId}/analytics?dateRange=${range}`);
      const data = await res.json();
      setAnalyticsData(data);
    } catch (err) {
      console.error(`Error fetching analytics for gym ${gymId}:`, err);
    } finally {
      setIsLoadingAnalytics(false);
    }
  }, []);

  // Load initial data
  useEffect(() => {
    const initLoad = async () => {
      setIsLoading(true);
      await Promise.all([fetchGyms(), fetchAnomalies(), fetchSimulatorStatus()]);
      setIsLoading(false);
    };
    initLoad();
  }, []);

  // Sync snapshot and analytics on gym switch or date range change
  useEffect(() => {
    if (activeGymId) {
      fetchGymLiveSnapshot(activeGymId);
      fetchGymAnalytics(activeGymId, dateRange);
    }
  }, [activeGymId, dateRange, fetchGymLiveSnapshot, fetchGymAnalytics]);

  // Handle toast popups
  const showToast = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  // Dismiss Toast manual click
  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Dismiss an anomaly
  const dismissAnomaly = async (anomalyId) => {
    try {
      const res = await fetch(`/api/anomalies/${anomalyId}/dismiss`, {
        method: 'PATCH'
      });
      if (res.ok) {
        showToast('Warning anomaly dismissed successfully', 'success');
        // Refresh local anomaly list
        fetchAnomalies();
        if (activeGymId) fetchGymLiveSnapshot(activeGymId);
      } else {
        const errData = await res.json();
        showToast(errData.error || 'Failed to dismiss anomaly', 'error');
      }
    } catch (err) {
      console.error('Error dismissing anomaly:', err);
      showToast('Connection error dismissing anomaly', 'error');
    }
  };

  // Handle Simulator Control Actions
  const controlSimulator = async (action, speedVal = 1) => {
    try {
      let endpoint = `/api/simulator/${action}`;
      let config = { method: 'POST' };
      if (action === 'start') {
        config.headers = { 'Content-Type': 'application/json' };
        config.body = JSON.stringify({ speed: speedVal });
      }

      const res = await fetch(endpoint, config);
      const data = await res.json();
      
      if (action === 'reset') {
        showToast('Simulator reset: active check-ins cleared, anomalies resolved', 'info');
        // Refresh UI state completely
        fetchGyms();
        fetchAnomalies();
        if (activeGymId) {
          fetchGymLiveSnapshot(activeGymId);
          fetchGymAnalytics(activeGymId, dateRange);
        }
      } else {
        showToast(`Simulator ${action === 'start' ? `started at ${speedVal}x speed` : 'paused'}`, 'info');
      }
      
      // Update local simulator status
      fetchSimulatorStatus();
    } catch (err) {
      console.error(`Simulator ${action} error:`, err);
      showToast('Failed to contact simulator service', 'error');
    }
  };

  // WebSocket connection & event router
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    // Match host: backend runs on 3001, so in dev mode it is localhost:3001. In docker with proxy it can go to the same origin.
    // Let's connect directly to port 3001 of the current hostname to bypass proxy issues with WebSocket.
    const wsUrl = `${protocol}//${window.location.hostname}:3001`;
    let ws;

    function connect() {
      console.log(`Connecting to WebSocket at ${wsUrl}...`);
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log('WebSocket Connection Opened');
        setWsConnected(true);
      };

      ws.onmessage = (messageEvent) => {
        try {
          const event = JSON.parse(messageEvent.data);
          
          // Add to live activity feed
          if (['CHECKIN_EVENT', 'CHECKOUT_EVENT', 'PAYMENT_EVENT'].includes(event.type)) {
            setActivities((prev) => {
              const updated = [event, ...prev];
              return updated.slice(0, 20); // Keep last 20 events
            });
          }

          // Handle specific events
          switch (event.type) {
            case 'CHECKIN_EVENT': {
              // Update general gyms array
              setGyms((prev) =>
                prev.map((g) =>
                  g.id === event.gym_id
                    ? { ...g, current_occupancy: event.current_occupancy }
                    : g
                )
              );
              // If active gym matches, update live snapshot
              if (activeGymId === event.gym_id) {
                setActiveGymData((prev) => {
                  if (!prev) return null;
                  return {
                    ...prev,
                    occupancy: event.current_occupancy,
                    recentEvents: [
                      {
                        event_type: 'check-in',
                        member_name: event.member_name,
                        timestamp: event.timestamp
                      },
                      ...prev.recentEvents
                    ].slice(0, 20)
                  };
                });
              }
              break;
            }

            case 'CHECKOUT_EVENT': {
              setGyms((prev) =>
                prev.map((g) =>
                  g.id === event.gym_id
                    ? { ...g, current_occupancy: event.current_occupancy }
                    : g
                )
              );
              if (activeGymId === event.gym_id) {
                setActiveGymData((prev) => {
                  if (!prev) return null;
                  return {
                    ...prev,
                    occupancy: event.current_occupancy,
                    recentEvents: [
                      {
                        event_type: 'check-out',
                        member_name: event.member_name,
                        timestamp: event.timestamp
                      },
                      ...prev.recentEvents
                    ].slice(0, 20)
                  };
                });
              }
              break;
            }

            case 'PAYMENT_EVENT': {
              setGyms((prev) =>
                prev.map((g) =>
                  g.id === event.gym_id
                    ? { ...g, today_revenue: event.today_total }
                    : g
                )
              );
              if (activeGymId === event.gym_id) {
                setActiveGymData((prev) => {
                  if (!prev) return null;
                  return {
                    ...prev,
                    revenueToday: event.today_total,
                    recentEvents: [
                      {
                        event_type: 'payment',
                        member_name: event.member_name,
                        timestamp: new Date().toISOString()
                      },
                      ...prev.recentEvents
                    ].slice(0, 20)
                  };
                });
              }
              break;
            }

            case 'ANOMALY_DETECTED': {
              showToast(`New Anomaly! ${event.gym_name}: ${event.message}`, 'error');
              setAnomalies((prev) => [
                {
                  id: event.anomaly_id,
                  gym_id: event.gym_id,
                  gym_name: event.gym_name,
                  type: event.anomaly_type,
                  severity: event.severity,
                  message: event.message,
                  resolved: false,
                  dismissed: false,
                  detected_at: new Date().toISOString()
                },
                ...prev
              ]);
              if (activeGymId === event.gym_id) {
                fetchGymLiveSnapshot(activeGymId);
              }
              break;
            }

            case 'ANOMALY_RESOLVED': {
              showToast(`Anomaly Resolved at gym.`, 'success');
              setAnomalies((prev) =>
                prev.filter((anom) => anom.id !== event.anomaly_id)
              );
              if (activeGymId === event.gym_id) {
                fetchGymLiveSnapshot(activeGymId);
              }
              break;
            }

            default:
              break;
          }
        } catch (err) {
          console.error('Error handling WebSocket message:', err);
        }
      };

      ws.onclose = (closeEvent) => {
        console.log('WebSocket Connection Closed. Retrying in 5 seconds...', closeEvent.reason);
        setWsConnected(false);
        setTimeout(connect, 5000);
      };

      ws.onerror = (err) => {
        console.error('WebSocket Error:', err);
        ws.close();
      };
    }

    connect();

    return () => {
      if (ws) ws.close();
    };
  }, [activeGymId, showToast, fetchGymLiveSnapshot]);

  return (
    <AppContext.Provider
      value={{
        gyms,
        activeGymId,
        setActiveGymId,
        activeGymData,
        analyticsData,
        anomalies,
        activities,
        wsConnected,
        simulatorStatus,
        isLoading,
        isLoadingAnalytics,
        dateRange,
        setDateRange,
        toasts,
        dismissAnomaly,
        controlSimulator,
        removeToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within AppContextProvider');
  }
  return context;
}
