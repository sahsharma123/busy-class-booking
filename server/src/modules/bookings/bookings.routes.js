const express = require('express');
const router = express.Router();

const bookingsController = require('./bookings.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.use(authenticate, authorize('STAFF'));

router.post('/', bookingsController.createBooking);
router.get('/', bookingsController.getAllBookings);
router.get('/:id', bookingsController.getBookingById);
router.patch('/:id/cancel', bookingsController.cancelBooking);

module.exports = router;
