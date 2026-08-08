const { runAnomalyChecks } = require('../services/anomalyService');

let intervalId = null;

function startAnomalyDetector() {
  if (intervalId) return;

  console.log('Starting background anomaly detector job (every 30 seconds)...');
  
  // Run checks immediately on startup
  runAnomalyChecks().catch(err => {
    console.error('Error running initial anomaly checks:', err);
  });

  // Run every 30 seconds
  intervalId = setInterval(async () => {
    try {
      console.log('Running background anomaly checks...');
      await runAnomalyChecks();
    } catch (err) {
      console.error('Error running background anomaly checks:', err);
    }
  }, 30000);
}

function stopAnomalyDetector() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

module.exports = {
  startAnomalyDetector,
  stopAnomalyDetector
};
