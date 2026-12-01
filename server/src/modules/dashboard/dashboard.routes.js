const express = require('express');
const router = express.Router();

const dashboardController = require('./dashboard.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.get('/', authenticate, authorize('STAFF', 'INSTRUCTOR'), dashboardController.getDashboard);

module.exports = router;
