import { test, expect } from '@playwright/test';

test.describe('WTF LivePulse E2E Tests', () => {

  test.beforeEach(async ({ page }) => {
    // 1. Mock all API requests for predictable E2E tests
    await page.route('**/api/gyms', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 'gym-1', name: 'WTF Gym Indiranagar', city: 'Bengaluru', capacity: 150, current_occupancy: 40, today_revenue: '1500', status: 'active' },
          { id: 'gym-2', name: 'WTF Gym Koramangala', city: 'Bengaluru', capacity: 200, current_occupancy: 50, today_revenue: '3000', status: 'active' }
        ])
      });
    });

    await page.route('**/api/anomalies', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([])
      });
    });

    await page.route('**/api/simulator/status', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'paused', speed: 1 })
      });
    });

    await page.route('**/api/gyms/gym-1/live', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          occupancy: 40,
          revenueToday: 1500,
          recentEvents: [],
          activeAnomalies: []
        })
      });
    });

    await page.route('**/api/gyms/gym-2/live', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          occupancy: 50,
          revenueToday: 3000,
          recentEvents: [],
          activeAnomalies: []
        })
      });
    });

    await page.route('**/api/gyms/*/analytics*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          heatmap: [],
          revenueByPlan: [],
          churnRiskMembers: [],
          newVsRenewal: []
        })
      });
    });

    // 2. Add client-side mock WebSocket initializer
    await page.addInitScript(() => {
      window.MockWSInstances = [];
      window.WebSocket = class MockWebSocket extends EventTarget {
        constructor(url) {
          super();
          this.url = url;
          this.readyState = 1; // OPEN
          window.MockWSInstances.push(this);
          setTimeout(() => {
            const openEvent = new Event('open');
            this.dispatchEvent(openEvent);
            if (this.onopen) this.onopen(openEvent);
          }, 20);
        }
        send(data) {}
        close() {}
      };
    });

    // 3. Open index page
    await page.goto('/');
  });

  // Test 1: Dashboard loads and displays gym list without errors
  test('Dashboard loads and displays gym list without errors', async ({ page }) => {
    // Check main title
    await expect(page.locator('h1')).toContainText('WTF LIVEPULSE');
    
    // Check dropdown options
    const dropdown = page.locator('select');
    await expect(dropdown).toBeVisible();
    await expect(dropdown.locator('option')).toHaveCount(3); // Placeholder + 2 gyms
  });

  // Test 2: Switching gym in dropdown updates occupancy count correctly
  test('Switching gym in dropdown updates occupancy count correctly', async ({ page }) => {
    const dropdown = page.locator('select');
    
    // Set to Gym 1 initially
    await dropdown.selectOption({ label: 'WTF Gym Indiranagar (Bengaluru)' });
    await expect(page.locator('h1', { hasText: '40' })).toBeVisible(); // Check absolute occupancy
    
    // Select Gym 2
    await dropdown.selectOption({ label: 'WTF Gym Koramangala (Bengaluru)' });
    await expect(page.locator('h1', { hasText: '50' })).toBeVisible(); // Checks update
  });

  // Test 3: Triggering a check-in event via simulator causes activity feed to update within 2 seconds
  test('Triggering a check-in event via WebSocket updates activity feed and occupancy', async ({ page }) => {
    const dropdown = page.locator('select');
    await dropdown.selectOption({ label: 'WTF Gym Indiranagar (Bengaluru)' });
    
    // Check initial feed state
    await expect(page.locator('text=Listening for network transactions...')).toBeVisible();

    // Trigger mock WebSocket check-in event
    await page.evaluate(() => {
      const ws = window.MockWSInstances[0];
      if (ws) {
        const event = new MessageEvent('message', {
          data: JSON.stringify({
            type: 'CHECKIN_EVENT',
            gym_id: 'gym-1',
            member_name: 'Kabir Sharma',
            timestamp: new Date().toISOString(),
            current_occupancy: 41,
            capacity_pct: 27
          })
        });
        ws.dispatchEvent(event);
        if (ws.onmessage) ws.onmessage(event);
      }
    });

    // Check feed updates to show member name
    await expect(page.locator('text=Kabir Sharma')).toBeVisible({ timeout: 2000 });
    
    // Check occupancy updates from 40 to 41
    await expect(page.locator('h1', { hasText: '41' })).toBeVisible({ timeout: 2000 });
  });

  // Test 4: An anomaly appearing in the database causes the anomaly badge count to increment
  test('An anomaly appearing in the database causes the anomaly badge count to increment', async ({ page }) => {
    // Check initial badge state: should not have a badge
    const anomaliesTab = page.locator('button', { hasText: 'Anomalies' });
    await expect(anomaliesTab.locator('span')).toHaveCount(0);

    // Trigger mock WebSocket anomaly detection event
    await page.evaluate(() => {
      const ws = window.MockWSInstances[0];
      if (ws) {
        const event = new MessageEvent('message', {
          data: JSON.stringify({
            type: 'ANOMALY_DETECTED',
            anomaly_id: 'anom-101',
            gym_id: 'gym-1',
            gym_name: 'WTF Gym Indiranagar',
            anomaly_type: 'capacity_breach',
            severity: 'critical',
            message: 'Gym Indiranagar capacity breached'
          })
        });
        ws.dispatchEvent(event);
        if (ws.onmessage) ws.onmessage(event);
      }
    });

    // Check badge count increments to 1
    const badge = anomaliesTab.locator('span');
    await expect(badge).toBeVisible({ timeout: 2000 });
    await expect(badge).toHaveText('1');
  });

});
