const express = require('express');
const cors = require('cors');
const http = require('http');
const pool = require('./db/pool');
const seed = require('./db/seeds/seed');
const { initWebSocket } = require('./websocket');
const { startAnomalyDetector } = require('./jobs/anomalyDetector');

// Routes
const gymsRouter = require('./routes/gyms');
const membersRouter = require('./routes/members');
const analyticsRouter = require('./routes/analytics');
const anomaliesRouter = require('./routes/anomalies');
const simulatorRouter = require('./routes/simulator');

const app = express();
const server = http.createServer(app);

// Middlewares
app.use(cors());
app.use(express.json());

// Mount routers
app.use('/api/gyms', gymsRouter);
app.use('/api/members', membersRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/anomalies', anomaliesRouter);
app.use('/api/simulator', simulatorRouter);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 3001;

// Startup function
async function startServer() {
  try {
    // 1. Verify DB Connection and Run Seeds
    console.log('Connecting to database...');
    // Simple retry loop to wait for postgres to be ready in Docker
    let retries = 5;
    let lastError = null;
    while (retries > 0) {
      try {
        await pool.query('SELECT 1');
        break;
      } catch (err) {
        lastError = err;
        console.log('Database not ready yet, retrying in 2 seconds...', err.message);
        retries--;
        if (retries === 0) {
          throw new Error(`Database connection failed: ${lastError.message}`);
        }
        await new Promise(res => setTimeout(res, 2000));
      }
    }

    console.log('Database connected successfully. Running seed check...');
    let seedRetries = 15;
    while (seedRetries > 0) {
      try {
        await seed();
        break;
      } catch (err) {
        // 42P01 is Postgres code for undefined_table (means migration is still running)
        if (err.code === '42P01' || err.message.includes('does not exist')) {
          console.log('Tables are not ready yet (migrations might be running). Retrying seed check in 2 seconds...');
          seedRetries--;
          if (seedRetries === 0) throw err;
          await new Promise(res => setTimeout(res, 2000));
        } else {
          throw err;
        }
      }
    }

    // 2. Initialize Websocket
    initWebSocket(server);

    // 3. Start background anomaly detection
    startAnomalyDetector();

    // 4. Start HTTP Server
    server.listen(PORT, () => {
      console.log(`WTF LivePulse Backend listening on port ${PORT}`);
    });
  } catch (error) {
    console.error('Fatal startup error:', error);
    process.exit(1);
  }
}

startServer();

module.exports = server; // Export server for integration testing
