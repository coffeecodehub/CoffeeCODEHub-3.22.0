#!/usr/bin/env node
'use strict';
// Intentionally does not load .env, Mongoose, SMTP or any external provider.
require('../testing/hiringFixture.cjs').simulate().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error('Hiring simulation failed:',e.message);process.exitCode=1;});
