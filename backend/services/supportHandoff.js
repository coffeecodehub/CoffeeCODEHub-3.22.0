
const Settings = require('../models/SupportSettings');
const Conversation = require('../models/SupportConversation');
const Message = require('../models/SupportMessage');
const EventEmitter = require('node:events');
const {bookingUrl}=require('./supportLinks');

const bus = new EventEmitter();
bus.setMaxListeners(150);

// FIX: Wait for MongoDB query before applying defaults.
async function settings() {
  const current = await Settings.findOne({
    key: 'support'
  }).lean();

  return {
    ...({
    humanAvailable: false,
    holdingMessageEnabled: true,
    holdingDelayMinutes: 3,
    noticeThrottleMinutes: 3,
    notificationEmail: true,
    notificationWhatsApp: true
    }),
    ...(current || {}),
    bookingUrl:bookingUrl(current?.bookingUrl ?? process.env.SUPPORT_BOOKING_URL)
  };
}

function isHuman(conversation, global) {
  return conversation.mode === 'human' ||
    (conversation.mode !== 'ai' && global.humanAvailable === true);
}

function emit(conversationId) {
  if (String(conversationId) !== 'all') bus.emit(String(conversationId));
  bus.emit('all');
}

function controlChanged(conversationId='all') {
  bus.emit('control', String(conversationId));
  emit(conversationId);
}

async function append(conversation, role, text) {
  const m = await Message.create({
    conversation: conversation._id,
    role,
    text
  });

  emit(conversation._id);
  return m;
}

async function holdingMessage(conversation, global) {
  if (
    !global.holdingMessageEnabled ||
    !isHuman(conversation, global) ||
    conversation.holdingSentAt
  ) return;

  const latest = await Message.findOne({
    conversation: conversation._id,
    role: 'visitor'
  }).sort({ createdAt: -1 }).lean();

  if (
    !latest ||
    Date.now() - new Date(latest.createdAt).getTime() <
      (Number(global.holdingDelayMinutes) || 3) * 60000
  ) return;

  const human = await Message.findOne({
    conversation: conversation._id,
    role: 'human',
    createdAt: { $gte: latest.createdAt }
  }).lean();

  if (human) return;

  const claim = await Conversation.findOneAndUpdate(
    {
      _id: conversation._id,
      holdingSentAt: null
    },
    {
      $set: { holdingSentAt: new Date() }
    },
    { returnDocument:'after' }
  );

  if (claim) {
    await append(
      claim,
      'system',
      'Your message is with our team. A human agent will reply when available.'
    );
  }
}

module.exports = {
  settings,
  isHuman,
  emit,
  append,
  holdingMessage,
  bus,
  controlChanged
};
