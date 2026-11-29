'use strict';
const express = require('express');
const rateLimit = require('express-rate-limit');
const auth = require('../middleware/auth');
const Admin = require('../models/Admin');
const {createBridge, SalesBridgeError} = require('../services/salesBridge');
const router = express.Router();
const bridge = createBridge();

router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, private, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  next();
});
router.use(auth);
// Recheck active status for this new private integration, without changing other routes.
router.use(async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(String(req.admin?.id || ''))) return res.status(403).json({success:false,message:'Active administrator access required.'});
    const admin = await Admin.findById(req.admin.id).select('_id role isActive').lean();
    if (!admin || !admin.isActive || admin.role !== 'admin') return res.status(403).json({success:false,message:'Active administrator access required.'});
    next();
  } catch (error) { next(error); }
});
router.use(rateLimit({windowMs:60_000,limit:60,standardHeaders:true,legacyHeaders:false,
  message:{success:false,message:'Too many AI Sales requests. Retry shortly.'}}));
function endpoint(action) {
  return async (req, res, next) => {
    try { res.json({success:true,data:await action(req),readAt:new Date().toISOString()}); }
    catch (error) {
      if (error instanceof SalesBridgeError) return res.status(error.status).json({success:false,code:error.code,message:error.message});
      next(error);
    }
  };
}
router.get('/status', endpoint(() => bridge.status()));
router.get('/read/:resource', endpoint(req => bridge.read(req.params.resource)));
router.get('/companies/:id/:view', endpoint(req => bridge.company(req.params.id, req.params.view)));
router.post('/pause', endpoint(req => bridge.pause(req.body?.confirm === true)));
// No approval, send, resume, discovery-purchase, credential-write or arbitrary proxy API.
router.use((req, res) => res.status(405).json({success:false,message:'Phase 1 supports data review and emergency pause only. Sending and approval are not available here.'}));
module.exports = router;
