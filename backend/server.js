const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

require('./config/env');

// Environment Validation
const requiredEnv = ['MONGO_URI', 'JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];
const missing = requiredEnv.filter((key) => !process.env[key] || process.env[key].trim().length < 1);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32 || /^(?:replace-with|YOUR_)/i.test(process.env.JWT_SECRET)) {
  console.error('JWT_SECRET must be at least 32 characters long.');
  process.exit(1);
}
if (process.env.ADMIN_PASSWORD.length < 12 || /^(?:replace-with|YOUR_)/i.test(process.env.ADMIN_PASSWORD)) {
  console.error('ADMIN_PASSWORD must be at least 12 characters long.');
  process.exit(1);
}

const app = express();

// Allowed Origins: Default Production + Localhost + CLIENT_URL from env
const defaultOrigins = [
  'https://coffeecodehub.com',
  'https://www.coffeecodehub.com',
  ...(process.env.NODE_ENV==='production'?[]:['http://localhost:3000','http://localhost:5173'])
];

const envOrigins = ([process.env.CLIENT_URL, process.env.FRONTEND_URL].filter(Boolean).join(','))
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(cors({
  origin: (origin, callback) => {
    // Postman, server-to-server ya mobile requests allow karne ke liye !origin
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Application-Token', 'X-Assistant-Token', 'X-Support-Token']
}));

app.use(express.json({ limit: '1mb', verify: (req, res, buffer) => {
  if (req.originalUrl.split('?')[0].replace(/\/$/, '') === '/api/whatsapp/webhook') req.rawBody = Buffer.from(buffer);
} }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use('/api', (req, res, next) => {
  // Public GET responses can be reused briefly by the browser/CDN.
  // Admin/authenticated requests and mutations must always be fresh.
  const isPublicGet = req.method === 'GET' &&
    !req.headers.authorization &&
    !req.path.startsWith('/auth') && !req.path.startsWith('/assistant') && !req.path.startsWith('/whatsapp') &&
    !req.path.includes('/admin') &&
    !req.path.startsWith('/dashboard') && !req.path.startsWith('/quiz-templates') && !req.path.startsWith('/media') &&
    !req.path.startsWith('/reviews') && !req.path.startsWith('/applications') && !req.path.startsWith('/employee-cards') && !req.path.startsWith('/certificates');

  if (isPublicGet) {
    // CMS documents should never be stale in an already-open public browser.
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  } else {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
  }

  res.setHeader('Vary', 'Origin, Authorization');
  next();
});

app.use('/uploads', express.static(require('./services/mediaConfig').mediaConfig().uploadDir, {
  maxAge: '1d',
  immutable: true
}));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  // Support polling/SSE have dedicated read and write budgets in supportRoutes.
  skip: req => req.path.startsWith('/api/support/') || req.path.startsWith('/api/sales-workspace/') || req.path.startsWith('/api/sales-agent/'),
  standardHeaders: true,
  legacyHeaders: false
}));

// Root Route (Render Service Status / Browser Check)
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'CoffeeCODEHub API',
    status: 'running',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString()
  });
});

// Health Route
app.get('/api/health', (req, res) => res.json({
  success: true,
  service: 'CoffeeCODEHub API',
  database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  time: new Date().toISOString()
}));

// Routes
app.use('/api', (req,res,next)=>{
  const cms=/^\/(settings|services|projects|reviews|team|blogs|assistant-knowledge)(\/|$)/.test(req.path);
  if(cms && req.headers.authorization && ['POST','PUT','PATCH','DELETE'].includes(req.method)) {
    res.on('finish',()=>{if(res.statusCode>=200&&res.statusCode<300){
      require('./services/supportModel').clearSupportCache();require('./services/supportKnowledge').clearKnowledgeCache();require('./services/websiteSources').clearWebsiteSources();
      const notify=()=>{require('./services/contentEvents').notify(req.path.split('/')[1]||'site');};
      if(process.env.FRONTEND_URL&&process.env.REVALIDATE_SECRET){
        fetch(`${process.env.FRONTEND_URL.replace(/\/+$/,'')}/api/revalidate`,{method:'POST',headers:{'x-revalidate-secret':process.env.REVALIDATE_SECRET},signal:AbortSignal.timeout(5000)})
          .then(r=>{if(!r.ok)console.warn('Frontend cache refresh failed:',r.status);})
          .catch(()=>console.warn('Frontend cache refresh unavailable; the public cache expires automatically.'))
          .finally(notify);
      }else notify();
    }});
  }next();
});
app.use('/api/certificates',require('./routes/certificateRoutes'));
app.use('/api/employee-cards',require('./routes/employeeCardRoutes'));
app.use('/api/assistant', require('./routes/assistantRoutes'));
app.use('/api/support', require('./routes/supportRoutes'));
app.use('/api/assistant-knowledge', require('./routes/assistantKnowledgeRoutes'));
app.use('/api/content', require('./routes/contentEventsRoutes'));
app.use('/api/whatsapp/webhook', require('./routes/whatsappWebhookRoutes'));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/services', require('./routes/serviceRoutes'));
app.use('/api/projects', require('./routes/projectRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/team', require('./routes/teamRoutes'));
app.use('/api/blogs', require('./routes/blogRoutes'));
app.use('/api/leads', require('./routes/leadRoutes'));
app.use('/api/sales', require('./routes/salesRoutes'));
app.use('/api/sales-workspace', require('./routes/salesWorkspaceRoutes'));
app.use('/api/sales-agent', require('./routes/salesAgentRoutes'));
app.use('/api/media', require('./routes/mediaRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/applications/access', require('./routes/portalRecoveryRoutes'));
app.use('/api/applications', require('./routes/applicationRoutes'));
app.use('/api/quiz-templates', require('./routes/quizTemplateRoutes'));

// Sitemap Route
app.get('/sitemap.xml', async (req, res, next) => {
  try {
    const base = process.env.SITE_URL || 'https://coffeecodehub.com';
    const Service = require('./models/Service');
    const Project = require('./models/Project');
    const Blog = require('./models/Blog');
    const [services, projects, blogs] = await Promise.all([
      Service.find({ isActive: true }).select('slug').lean(),
      Project.find({ isPublished: true }).select('slug').lean(),
      Blog.find({ status: 'published' }).select('slug').lean()
    ]);
    const urls = [
      '/', '/about', '/services', '/projects', '/blog', '/contact',
      ...services.map((x) => `/services/${x.slug}`),
      ...projects.map((x) => `/project/${x.slug}`),
      ...blogs.map((x) => `/blog/${x.slug}`)
    ];
    const escapeXml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
        .map((u) => `<url><loc>${escapeXml(base + u)}</loc></url>`).join('')}</urlset>`
    );
  } catch (e) {
    next(e);
  }
});

// Error Handling Middleware
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  const status = err.code===11000 ? 409 : (Number.isInteger(err.status)&&err.status>=400&&err.status<=599) ? err.status : err.name==='ValidationError'||err.name === 'MulterError' || /image|upload|origin|CORS/i.test(err.message || '') ? 400 : 500;
  res.status(status).json({
    success: false,
    message: err.code==='LIMIT_FILE_SIZE' ? 'This file is too large. Image limit: 15 MB; video limit: 50 MB.' : err.code==='LIMIT_UNEXPECTED_FILE' ? 'Upload one file using the file field.' : err.code===11000 ? 'This record already exists. Employee IDs must be unique.' : status < 500 || err.status ? err.message : 'Internal server error'
  });
});

// Database Connection & Server Start
const PORT = Number(process.env.PORT || 5000);
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB connected');
    await require('./config/seed').seed();
    await require('./models/SalesAutomation').ensureIndexes();
    await require('./models/SalesMission').ensureIndexes();
    if(process.env.EMAIL_OUTBOX_WORKER==='in-process'||(!process.env.EMAIL_OUTBOX_WORKER&&process.env.NODE_ENV!=='production'))require('./services/emailOutbox').start();
    // For managed hosting run the durable owner notification queue using cron; on VPS use in-process.
    if(process.env.OWNER_NOTIFY_WORKER==='in-process')require('./services/ownerNotifications').start();
    // Reply jobs and notice-enqueue flags survive restarts. No paid provider is required.
    if (process.env.CCH_BACKGROUND_WORKER !== 'cron') {
      require('./services/supportReplyQueue').start();
      require('./services/supportNotices').start();
      if (process.env.CCH_RESEARCH_ENABLED !== 'false') {
        require('./services/salesResearchWorker').start();
        require('./services/salesCommandCenter').start();
      }
    }
    require('./services/autopilot/engine').start();
    app.listen(PORT, () => console.log(`CoffeeCODEHub API running on ${PORT}`));
  })
  .catch((e) => {
    console.error('MongoDB connection error:', e.message);
    process.exit(1);
  });
