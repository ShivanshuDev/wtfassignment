const request = require('supertest');
const pool = require('../../src/db/pool');

// Mock pool.query and websocket broadcast to run independent of actual database
jest.mock('../../src/db/pool', () => ({
  query: jest.fn()
}));

jest.mock('../../src/websocket', () => ({
  broadcast: jest.fn(),
  initWebSocket: jest.fn()
}));

// Mock simulatorService
jest.mock('../../src/services/simulatorService', () => {
  let speed = 1;
  let status = 'paused';
  return {
    startSimulator: jest.fn((s) => {
      speed = s;
      status = 'running';
    }),
    stopSimulator: jest.fn(() => {
      status = 'paused';
    }),
    resetSimulator: jest.fn(() => {
      status = 'paused';
    }),
    getSimulatorStatus: jest.fn(() => ({ status, speed }))
  };
});

// Import Express app *after* mocks are declared
const server = require('../../src/app');

describe('REST API Integration Tests', () => {
  let queryMock;

  beforeEach(() => {
    jest.clearAllMocks();
    queryMock = pool.query;
  });

  afterAll((done) => {
    server.close(done); // Close server after tests complete
  });

  // 1. GET /api/gyms - Success Check
  test('GET /api/gyms returns 200 and list of gyms', async () => {
    queryMock.mockResolvedValueOnce({
      rows: Array.from({ length: 10 }, (_, i) => ({
        id: `gym-${i}`,
        name: `WTF Gym ${i}`,
        city: 'Bengaluru',
        capacity: 100 + i * 10,
        current_occupancy: 20,
        today_revenue: '1500.00',
        status: 'active'
      }))
    });

    const res = await request(server).get('/api/gyms');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(10);
  });

  // 2. GET /api/gyms - Structure Check
  test('GET /api/gyms returns correct data structure fields', async () => {
    queryMock.mockResolvedValueOnce({
      rows: [{
        id: 'gym-123',
        name: 'WTF Elite',
        city: 'Bengaluru',
        capacity: 150,
        current_occupancy: 12,
        today_revenue: '3000.00',
        status: 'active'
      }]
    });

    const res = await request(server).get('/api/gyms');
    expect(res.status).toBe(200);
    const gym = res.body[0];
    expect(gym).toHaveProperty('id');
    expect(gym).toHaveProperty('name');
    expect(gym).toHaveProperty('city');
    expect(gym).toHaveProperty('capacity');
    expect(gym).toHaveProperty('current_occupancy');
    expect(gym).toHaveProperty('today_revenue');
    expect(gym).toHaveProperty('status');
  });

  // 3. GET /api/gyms/:id/live - Success Check
  test('GET /api/gyms/:id/live returns live snapshot data', async () => {
    // Mock occupancy, revenue, recent events, and active anomalies queries
    queryMock.mockResolvedValueOnce({ rows: [{ occupancy: 24 }] });
    queryMock.mockResolvedValueOnce({ rows: [{ revenue: '1500.00' }] });
    queryMock.mockResolvedValueOnce({ rows: [{ event_type: 'check-in', member_name: 'John Doe', timestamp: new Date() }] });
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'anom-1', type: 'capacity_breach', severity: 'critical' }] });

    const res = await request(server).get('/api/gyms/gym-123/live');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('occupancy');
    expect(res.body).toHaveProperty('revenueToday');
    expect(res.body).toHaveProperty('recentEvents');
    expect(res.body).toHaveProperty('activeAnomalies');
  });

  // 4. GET /api/gyms/:id/analytics - Cutoff check
  test('GET /api/gyms/:id/analytics returns peak hours, plan split, ratio, and churn', async () => {
    // Heatmap query
    queryMock.mockResolvedValueOnce({ rows: [{ day_of_week: 1, hour_of_day: 8, checkin_count: 5 }] });
    // Plan revenue query
    queryMock.mockResolvedValueOnce({ rows: [{ plan_type: 'monthly', revenue: '4500.00' }] });
    // Churn query
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'm-1', name: 'Bob Smith', last_checkin_at: new Date() }] });
    // Ratio query
    queryMock.mockResolvedValueOnce({ rows: [{ payment_type: 'new', count: 12 }] });

    const res = await request(server).get('/api/gyms/gym-123/analytics?dateRange=30d');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('heatmap');
    expect(res.body).toHaveProperty('revenueByPlan');
    expect(res.body).toHaveProperty('churnRiskMembers');
    expect(res.body).toHaveProperty('newVsRenewal');
  });

  // 5. GET /api/analytics/cross-gym - Success Check
  test('GET /api/analytics/cross-gym returns all gyms ranked by revenue', async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        { gym_id: 'gym-1', gym_name: 'Gym A', total_revenue: '15000.00', rank: 1 },
        { gym_id: 'gym-2', gym_name: 'Gym B', total_revenue: '12000.00', rank: 2 }
      ]
    });

    const res = await request(server).get('/api/analytics/cross-gym');
    expect(res.status).toBe(200);
    expect(res.body[0]).toHaveProperty('gym_name');
    expect(res.body[0]).toHaveProperty('total_revenue');
    expect(res.body[0]).toHaveProperty('rank');
  });

  // 6. GET /api/anomalies - Return active list
  test('GET /api/anomalies returns array of active anomalies', async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        { id: 'anom-1', gym_id: 'gym-1', gym_name: 'WTF Indiranagar', type: 'capacity_breach', severity: 'critical', message: 'Breached capacity' }
      ]
    });

    const res = await request(server).get('/api/anomalies');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].type).toBe('capacity_breach');
  });

  // 7. PATCH /api/anomalies/:id/dismiss - Dismiss warning successfully
  test('PATCH /api/anomalies/:id/dismiss sets warning dismissed = true', async () => {
    // 1. Check query: returns warning anomaly
    queryMock.mockResolvedValueOnce({
      rows: [{ id: 'anom-warning', severity: 'warning', resolved: false, dismissed: false }]
    });
    // 2. Update query: returns updated record
    queryMock.mockResolvedValueOnce({
      rows: [{ id: 'anom-warning', severity: 'warning', resolved: false, dismissed: true }]
    });

    const res = await request(server).patch('/api/anomalies/anom-warning/dismiss');
    expect(res.status).toBe(200);
    expect(res.body.dismissed).toBe(true);
  });

  // 8. PATCH /api/anomalies/:id/dismiss - Deny critical dismiss
  test('PATCH /api/anomalies/:id/dismiss returns 403 when anomaly severity is critical', async () => {
    queryMock.mockResolvedValueOnce({
      rows: [{ id: 'anom-critical', severity: 'critical', resolved: false, dismissed: false }]
    });

    const res = await request(server).patch('/api/anomalies/anom-critical/dismiss');
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('cannot be dismissed');
  });

  // 9. PATCH /api/anomalies/:id/dismiss - Anomaly not found
  test('PATCH /api/anomalies/:id/dismiss returns 404 if anomaly does not exist', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] }); // Not found

    const res = await request(server).patch('/api/anomalies/non-existent/dismiss');
    expect(res.status).toBe(404);
  });

  // 10. POST /api/simulator/start - Start successfully
  test('POST /api/simulator/start returns running status and speed', async () => {
    const res = await request(server)
      .post('/api/simulator/start')
      .send({ speed: 5 });
    
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('running');
    expect(res.body.speed).toBe(5);
  });

  // 11. POST /api/simulator/start - Invalid speed validation
  test('POST /api/simulator/start returns 400 for invalid speed inputs', async () => {
    const res = await request(server)
      .post('/api/simulator/start')
      .send({ speed: 12 });
    
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Speed must be 1, 5, or 10');
  });

  // 12. POST /api/simulator/stop - Stop successfully
  test('POST /api/simulator/stop returns status paused', async () => {
    const res = await request(server).post('/api/simulator/stop');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('paused');
  });

  // 13. POST /api/simulator/reset - Reset successfully
  test('POST /api/simulator/reset returns status reset', async () => {
    const res = await request(server).post('/api/simulator/reset');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('reset');
  });

  // 14. GET /api/simulator/status - Fetch simulator status
  test('GET /api/simulator/status returns current simulation state', async () => {
    const res = await request(server).get('/api/simulator/status');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('speed');
  });
});
