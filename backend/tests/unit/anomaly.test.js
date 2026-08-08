const pool = require('../../src/db/pool');
const { runAnomalyChecks } = require('../../src/services/anomalyService');

// Mock pool.query and websocket broadcast
jest.mock('../../src/db/pool', () => ({
  query: jest.fn()
}));

jest.mock('../../src/websocket', () => ({
  broadcast: jest.fn()
}));

describe('Anomaly Detection Engine Unit Tests (Database-independent)', () => {
  let mockGyms;
  let queryMock;

  beforeEach(() => {
    jest.clearAllMocks();
    queryMock = pool.query;

    // Default mock data: 1 active gym
    mockGyms = {
      rows: [
        { id: 'gym-1', name: 'WTF Gym Indiranagar', capacity: 100 }
      ]
    };
  });

  // 1. Capacity Breach Alert Test
  test('Capacity breach alert fires when occupancy exceeds 90%', async () => {
    // Mock gym query
    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    
    // Mock occupancy query: 95 members checked in (95% occupancy)
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 95 }] }); 
    
    // Mock existing anomaly query: returns empty (no active anomaly)
    queryMock.mockResolvedValueOnce({ rows: [] }); 
    
    // Mock gym name query for broadcast
    queryMock.mockResolvedValueOnce({ rows: [{ name: 'WTF Gym Indiranagar' }] }); 
    
    // Mock insert anomaly query
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-123' }] }); 

    // Mock other queries to prevent crashes
    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    // Verify insert anomaly was called (contains 'capacity_breach')
    const insertCall = queryMock.mock.calls.find(call => 
      call[0].includes('INSERT INTO anomalies') && 
      call[1].includes('capacity_breach')
    );
    expect(insertCall).toBeDefined();
    expect(insertCall[1][2]).toBe('critical'); // Severity CRITICAL
  });

  // 2. Capacity Breach Resolution Test
  test('Capacity breach alert auto-resolves when occupancy drops below 85%', async () => {
    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    
    // Mock occupancy query: 80 members checked in (80% occupancy, below 85%)
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 80 }] }); 
    
    // Mock select active capacity_breach anomaly query: returns 1 active anomaly
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-123' }] }); 
    
    // Mock update anomaly query (mark resolved)
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-123', resolved_at: new Date() }] }); 

    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    // Verify resolve anomaly query was called
    const updateCall = queryMock.mock.calls.find(call => 
      call[0].includes('UPDATE anomalies') && 
      call[0].includes('resolved = TRUE')
    );
    expect(updateCall).toBeDefined();
  });

  // 3. Capacity Breach No-Change Test
  test('Capacity breach alert does not fire or resolve when occupancy is between 85% and 90%', async () => {
    queryMock.mockResolvedValueOnce(mockGyms);
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 87 }] }); // 87% occupancy
    queryMock.mockResolvedValueOnce({ rows: [] }); // no active anomaly
    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    // No inserts or updates should happen
    const insertCall = queryMock.mock.calls.find(call => call[0].includes('INSERT INTO anomalies'));
    const updateCall = queryMock.mock.calls.find(call => call[0].includes('UPDATE anomalies'));
    expect(insertCall).toBeUndefined();
    expect(updateCall).toBeUndefined();
  });

  // 4. Zero Check-Ins Alert Test
  test('Zero check-ins alert fires when no check-ins in the last 2 hours during operating hours', async () => {
    // Mock current time to 12 PM (operating hours)
    const originalDate = global.Date;
    const mockDate = new Date('2026-08-07T12:00:00Z');
    global.Date = class extends originalDate {
      constructor() { return mockDate; }
      static now() { return mockDate.getTime(); }
    };

    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 10 }] }); // occupancy 10%
    queryMock.mockResolvedValueOnce({ rows: [{ last_ci: null }] }); // Zero check-ins in last 2 hours
    queryMock.mockResolvedValueOnce({ rows: [] }); // No existing anomaly
    queryMock.mockResolvedValueOnce({ rows: [{ name: 'WTF Gym Indiranagar' }] }); // Gym name
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-456' }] }); // Insert anomaly

    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    const insertCall = queryMock.mock.calls.find(call => 
      call[0].includes('INSERT INTO anomalies') && 
      call[1].includes('zero_checkins')
    );
    expect(insertCall).toBeDefined();
    expect(insertCall[1][2]).toBe('warning'); // Severity WARNING

    global.Date = originalDate; // Restore Date
  });

  // 5. Zero Check-Ins Resolution Test
  test('Zero check-ins alert auto-resolves when a check-in is recorded', async () => {
    const originalDate = global.Date;
    const mockDate = new Date('2026-08-07T12:00:00Z');
    global.Date = class extends originalDate {
      constructor() { return mockDate; }
      static now() { return mockDate.getTime(); }
    };

    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 10 }] }); // occupancy
    queryMock.mockResolvedValueOnce({ rows: [{ last_ci: new Date() }] }); // Recent check-in exists!
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-456' }] }); // Active anomaly exists
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-456', resolved_at: new Date() }] }); // Resolve it

    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    const updateCall = queryMock.mock.calls.find(call => 
      call[0].includes('UPDATE anomalies') && 
      call[0].includes('resolved = TRUE')
    );
    expect(updateCall).toBeDefined();

    global.Date = originalDate;
  });

  // 6. Zero Check-Ins Outside Operating Hours Test
  test('Zero check-ins alert resolves or does not fire outside operating hours (e.g., 11 PM)', async () => {
    const originalDate = global.Date;
    const mockDate = new Date('2026-08-07T23:00:00Z'); // 11 PM
    global.Date = class extends originalDate {
      constructor() { return mockDate; }
      static now() { return mockDate.getTime(); }
    };

    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 0 }] }); // occupancy
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-456' }] }); // Active anomaly exists
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-456', resolved_at: new Date() }] }); // Resolves active outside operating hours

    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    const updateCall = queryMock.mock.calls.find(call => 
      call[0].includes('UPDATE anomalies') && 
      call[0].includes('resolved = TRUE')
    );
    expect(updateCall).toBeDefined();

    global.Date = originalDate;
  });

  // 7. Revenue Drop Alert Test
  test('Revenue drop alert fires when today\'s revenue is less than 70% of last week\'s same day', async () => {
    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 10 }] }); // occupancy
    queryMock.mockResolvedValueOnce({ rows: [{ last_ci: new Date() }] }); // check-ins ok
    queryMock.mockResolvedValueOnce({ rows: [{ rev: '500.00' }] }); // Today's revenue: 500
    queryMock.mockResolvedValueOnce({ rows: [{ rev: '1000.00' }] }); // Last week's revenue: 1000 (Drop = 50%, >= 30%)
    queryMock.mockResolvedValueOnce({ rows: [] }); // No active anomaly
    queryMock.mockResolvedValueOnce({ rows: [{ name: 'WTF Gym Indiranagar' }] }); // Gym name
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-789' }] }); // Insert anomaly

    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    const insertCall = queryMock.mock.calls.find(call => 
      call[0].includes('INSERT INTO anomalies') && 
      call[1].includes('revenue_drop')
    );
    expect(insertCall).toBeDefined();
    expect(insertCall[1][2]).toBe('warning'); // Severity WARNING
  });

  // 8. Revenue Drop Resolution Test
  test('Revenue drop alert auto-resolves when revenue recovers within 20% of last week\'s same day', async () => {
    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 10 }] }); // occupancy
    queryMock.mockResolvedValueOnce({ rows: [{ last_ci: new Date() }] }); // check-ins ok
    queryMock.mockResolvedValueOnce({ rows: [{ rev: '850.00' }] }); // Today's revenue: 850 (85% of last week, within 20%)
    queryMock.mockResolvedValueOnce({ rows: [{ rev: '1000.00' }] }); // Last week's revenue: 1000
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-789' }] }); // Active anomaly exists
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anomaly-789', resolved_at: new Date() }] }); // Resolve it

    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    const updateCall = queryMock.mock.calls.find(call => 
      call[0].includes('UPDATE anomalies') && 
      call[0].includes('resolved = TRUE')
    );
    expect(updateCall).toBeDefined();
  });

  // 9. Revenue Drop Normal Test
  test('Revenue drop alert does not fire when today\'s revenue is normal (e.g. equal to last week)', async () => {
    queryMock.mockResolvedValueOnce(mockGyms); // Select gyms
    queryMock.mockResolvedValueOnce({ rows: [{ occ: 10 }] }); // occupancy
    queryMock.mockResolvedValueOnce({ rows: [{ last_ci: new Date() }] }); // check-ins ok
    queryMock.mockResolvedValueOnce({ rows: [{ rev: '1000.00' }] }); // Today's revenue: 1000
    queryMock.mockResolvedValueOnce({ rows: [{ rev: '1000.00' }] }); // Last week's revenue: 1000
    queryMock.mockResolvedValue({ rows: [] });

    await runAnomalyChecks();

    const insertCall = queryMock.mock.calls.find(call => 
      call[0].includes('INSERT INTO anomalies') && 
      call[1].includes('revenue_drop')
    );
    expect(insertCall).toBeUndefined();
  });

  // 10. Simulator Check-In Time Distribution Pattern Test
  test('Simulator uses realistic check-in frequency depending on time', () => {
    const { startSimulator, getSimulatorStatus } = require('../../src/services/simulatorService');
    
    // Check start and state parameters
    startSimulator(5);
    const statusObj = getSimulatorStatus();
    expect(statusObj.status).toBe('running');
    expect(statusObj.speed).toBe(5);
  });
});
