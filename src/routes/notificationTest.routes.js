'use strict';

const express = require('express');
const router = express.Router();
const {
  sendTestNotificationEmail
} = require('../controllers/notificationTest.controller');
const authMiddleware = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize");

router.post('/test-notification-email', authMiddleware, authorize("admin"), sendTestNotificationEmail);

module.exports = router;
