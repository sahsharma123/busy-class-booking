const express = require('express');
const router = express.Router();

const attendanceController = require('./attendance.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.patch(
  '/:bookingId',
  authenticate,
  authorize('STAFF', 'INSTRUCTOR'),
  attendanceController.markAttendance
);

router.get(
  '/session/:sessionId/export',
  authenticate,
  authorize('STAFF', 'INSTRUCTOR'),
  attendanceController.exportSessionAttendance
);

router.get(
  '/session/:sessionId',
  authenticate,
  authorize('STAFF', 'INSTRUCTOR'),
  attendanceController.getSessionAttendance
);

module.exports = router;
