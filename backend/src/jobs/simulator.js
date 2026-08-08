const simulatorService = require('../services/simulatorService');

// The simulator job is started/stopped via REST APIs dynamically.
// This file acts as a job module wrapper.

function initSimulatorJob() {
  console.log('Simulator background job initialized (idle, waiting for REST start command)');
}

module.exports = {
  initSimulatorJob,
  start: simulatorService.startSimulator,
  stop: simulatorService.stopSimulator,
  reset: simulatorService.resetSimulator,
  status: simulatorService.getSimulatorStatus
};
