const path=require('node:path');
const root=path.resolve(__dirname,'..');
module.exports={apps:[
 {name:'cch-backend',cwd:path.join(root,'backend'),script:'server.js',instances:1,env:{NODE_ENV:'production',OWNER_NOTIFY_WORKER:'in-process',EMAIL_OUTBOX_WORKER:'in-process'}},
 {name:'cch-frontend',cwd:path.join(root,'frontend'),script:'node_modules/next/dist/bin/next',args:'start -p 3000',instances:1,env:{NODE_ENV:'production'}}
]};
