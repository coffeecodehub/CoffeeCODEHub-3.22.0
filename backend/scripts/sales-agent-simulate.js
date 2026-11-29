'use strict';
// Does not load .env, connect to MongoDB, read credentials or make network calls.
require('../services/autopilot/simulation').runSimulation().then(result=>{console.log(JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;}).catch(e=>{console.error(e.message);process.exitCode=1;});
