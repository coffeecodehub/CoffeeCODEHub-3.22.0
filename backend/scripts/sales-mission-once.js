'use strict';

require('../config/env');
const mongoose = require('mongoose');

async function main() {
  if (process.env.CCH_RESEARCH_ENABLED === 'false') throw new Error('Research is disabled.');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await require('../models/SalesMission').ensureIndexes();
    await require('../models/SalesAutomation').Lock.init();
    const result = await require('../services/salesCommandCenter').getController().tick();
    console.log(JSON.stringify(result));
    if (result.error) process.exitCode = 1;
  } finally { await mongoose.disconnect(); }
}
main().catch(() => {
  console.error('Research mission could not run. Check backend configuration, MongoDB, and Research jobs.');
  process.exitCode = 1;
});
