const Site = require('../models/SiteSettings');
const {fail} = require('../utils/validation');

const DEFAULT_FEATURE_FLAGS = Object.freeze({certificatePortalEnabled:true, applicationQuizEnabled:true});

function normalizeFeatureFlags(value) {
  return Object.fromEntries(Object.entries(DEFAULT_FEATURE_FLAGS).map(([key, fallback]) =>
    [key, value?.[key] === undefined ? fallback : value[key] === true]));
}

async function featureFlags() {
  try {
    const site = await Site.findOne({key:'global'}).select('featureFlags -_id').lean();
    return normalizeFeatureFlags(site?.featureFlags);
  } catch {
    fail('Application settings could not be loaded. Please try again.', 503);
  }
}
module.exports = {DEFAULT_FEATURE_FLAGS, normalizeFeatureFlags, featureFlags};
