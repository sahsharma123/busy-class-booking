const express = require('express');
const router = express.Router();

const alertsController = require('./alerts.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.use(authenticate, authorize('STAFF'));

router.get('/membership-expiry', alertsController.getMembershipExpiryAlerts);
router.post('/membership-expiry/:memberId/dismiss', alertsController.dismissMembershipExpiryAlert);

module.exports = router;
