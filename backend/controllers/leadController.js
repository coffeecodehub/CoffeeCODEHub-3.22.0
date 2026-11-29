const Lead = require('../models/Lead');
const {enqueueOwnerNotice,adminLink}=require('../services/ownerNotifications');
const { validEmail, text, webUrl, validId } = require('../utils/validation');

function requestId() {
  const d = new Date();
  const date = d.toISOString().slice(0, 10).replaceAll('-', '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CCH-${date}-${rand}`;
}

function xml(v = '') {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

exports.create = async (req, res) => {
  try {
    const body=req.body||{};
    // Honeypot: do not store or notify on bot submissions.
    if(body.website||body.honeypot)return res.status(200).json({success:true,message:'Request received'});
    const clientName=text(body.clientName,120);
    const email=text(body.email,254).toLowerCase();
    const phone=text(body.phone,40);
    const companyName=text(body.companyName,150);
    const selectedService=text(body.selectedService,150);
    const estimatedBudget=text(body.estimatedBudget,120);
    const timeline=text(body.timeline,120);
    const projectScopeDetails=text(body.projectScopeDetails,5000);
    if (!clientName || !validEmail(email) || projectScopeDetails.length < 20) {
      return res.status(400).json({ success: false, message: 'Enter a valid name, email and at least 20 characters of project details.' });
    }
    if(phone && (!/^[+()\d\s.-]{7,40}$/.test(phone)||phone.replace(/\D/g,'').length<7)) {
      return res.status(400).json({success:false,message:'Enter a valid phone number.'});
    }
    const selectedServiceId=body.selectedServiceId;
    if(selectedServiceId && !validId(String(selectedServiceId))) return res.status(400).json({success:false,message:'Invalid service selection.'});
    const rawForm=body.formData&&typeof body.formData==='object'&&!Array.isArray(body.formData)?body.formData:{};
    const formData={};
    for(const [key,value] of Object.entries(rawForm).slice(0,30)){
      const safeKey=text(key,80);if(!safeKey||['__proto__','constructor','prototype'].includes(safeKey))continue;
      if(Array.isArray(value))formData[safeKey]=value.slice(0,20).map(v=>text(String(v),500));
      else if(['string','number','boolean'].includes(typeof value))formData[safeKey]=text(String(value),1000);
    }
    const pageUrl=text(body.pageUrl||rawForm.pageUrl||'',600);
    let id = requestId();
    while (await Lead.exists({ requestId: id })) id = requestId();
    const lead = await Lead.create({
      requestId:id,clientName,email,phone,companyName,selectedService,selectedServiceId:selectedServiceId||undefined,
      estimatedBudget,timeline,projectScopeDetails,formData:{...formData,pageUrl}
    });
    // Save notifications durably before responding; sending happens in a separate worker/cron.
    await enqueueOwnerNotice('New contact form',`New inquiry from ${lead.clientName} (${lead.selectedService||'General'})`,adminLink('?section=Leads'),{
      name:lead.clientName,email:lead.email,phone:lead.phone,company:lead.companyName,service:lead.selectedService,
      budget:lead.estimatedBudget,timeline:lead.timeline,projectDetails:lead.projectScopeDetails,...lead.formData,
      pageUrl,submittedAt:lead.createdAt.toISOString()
    },`lead:${lead._id}`);
    return res.status(201).json({success:true,message:'Request received',requestId:lead.requestId});
  } catch (e) {
    console.error('Lead submission error:',e.message);
    res.status(500).json({ success: false, message: 'Could not submit request' });
  }
};

exports.list = async (req, res) => {
  const data = await Lead.find({ source: { $ne: 'assistant' } })
    .sort({ createdAt: -1 })
    .limit(1000)
    .populate('selectedServiceId', 'title');
  res.json({ success: true, data });
};

exports.get = async (req, res) => {
  const data = await Lead.findOne({ _id: req.params.id, source: { $ne: 'assistant' } }).populate('selectedServiceId', 'title');
  if (!data) return res.status(404).json({ success: false, message: 'Lead not found' });
  res.json({ success: true, data });
};

exports.update = async (req, res) => {
  const allowed = ['status', 'adminNotes'];
  const update = {};
  allowed.forEach((k) => {
    if (req.body[k] !== undefined) update[k] = req.body[k];
  });
  const data = await Lead.findOneAndUpdate({ _id: req.params.id, source: { $ne: 'assistant' } }, update, {
    returnDocument:'after',
    runValidators: true,
  });
  res.json({ success: true, data });
};

exports.remove = async (req, res) => {
  await Lead.findOneAndDelete({ _id: req.params.id, source: { $ne: 'assistant' } });
  res.json({ success: true });
};

exports.exportExcel = async (req, res) => {
  const leads = await Lead.find({ source: { $ne: 'assistant' } }).sort({ createdAt: -1 }).lean();
  const headers = [
    'Request ID',
    'Date',
    'Client Name',
    'Email',
    'Phone',
    'Company',
    'Service',
    'Budget',
    'Timeline',
    'Status',
    'Email Status',
    'Project Details',
    'Admin Notes',
    'Custom Form Data',
  ];
  const rows = [
    headers,
    ...leads.map((l) => [
      l.requestId,
      l.createdAt ? new Date(l.createdAt).toISOString() : '',
      l.clientName,
      l.email,
      l.phone || '',
      l.companyName || '',
      l.selectedService || '',
      l.estimatedBudget || '',
      l.timeline || '',
      l.status,
      l.emailStatus,
      l.projectScopeDetails || '',
      l.adminNotes || '',
      JSON.stringify(l.formData || {}),
    ]),
  ];
  const sheetRows = rows
    .map(
      (row) =>
        `<Row>${row
          .map((v) => `<Cell><Data ss:Type="String">${xml(v)}</Data></Cell>`)
          .join('')}</Row>`
    )
    .join('');
  const xls = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="CoffeeCODEHub Leads"><Table>${sheetRows}</Table></Worksheet></Workbook>`;
  res.setHeader('Content-Type', 'application/vnd.ms-excel');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="coffeecodehub-leads-${new Date().toISOString().slice(0, 10)}.xls"`
  );
  res.send(xls);
};