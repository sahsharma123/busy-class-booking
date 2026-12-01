const bookingsService = require('./bookings.service');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BOOKING_STATUSES = ['BOOKED', 'WAITLISTED', 'CANCELLED', 'ATTENDED', 'NO_SHOW'];

const isValidId = (id) => typeof id === 'string' && UUID_PATTERN.test(id);

const validationError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const sendError = (res, error, fallbackMessage) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  if (error.code === 'P2002') {
    return res.status(409).json({ message: 'Member already has a booking for this session' });
  }
  if (error.code === 'P2034') {
    return res.status(409).json({ message: 'Booking conflict. Please retry the request' });
  }
  return res.status(500).json({ message: fallbackMessage });
};

const validateCreateData = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be an object');
  }
  if (!isValidId(body.memberId)) {
    throw validationError('memberId must be a valid ID');
  }
  if (!isValidId(body.sessionId)) {
    throw validationError('sessionId must be a valid ID');
  }

  return { memberId: body.memberId, sessionId: body.sessionId };
};

const validateFilters = (query) => {
  const where = {};

  if (Object.hasOwn(query, 'memberId')) {
    if (!isValidId(query.memberId)) {
      throw validationError('memberId must be a valid ID');
    }
    where.memberId = query.memberId;
  }
  if (Object.hasOwn(query, 'sessionId')) {
    if (!isValidId(query.sessionId)) {
      throw validationError('sessionId must be a valid ID');
    }
    where.sessionId = query.sessionId;
  }
  if (Object.hasOwn(query, 'status')) {
    if (typeof query.status !== 'string' || !BOOKING_STATUSES.includes(query.status)) {
      throw validationError('status must be a valid booking status');
    }
    where.status = query.status;
  }

  return where;
};

exports.createBooking = async (req, res) => {
  try {
    const data = validateCreateData(req.body);
    const booking = await bookingsService.createBooking({
      ...data,
      actorId: req.user.id,
    });
    return res.status(201).json({
      message: 'Booking created successfully',
      data: booking,
    });
  } catch (error) {
    // Temporary diagnostic logging for booking creation failures. Do not log request data or tokens.
    console.error('Booking creation failed:', {
      name: error.name,
      code: error.code,
      message: error.message,
      meta: error.meta,
    });
    return sendError(res, error, 'Failed to create booking');
  }
};

exports.getAllBookings = async (req, res) => {
  try {
    const bookings = await bookingsService.getAllBookings(validateFilters(req.query));
    return res.status(200).json({
      message: 'Bookings fetched successfully',
      data: bookings,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch bookings');
  }
};

exports.getBookingById = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid booking ID' });
  }

  try {
    const booking = await bookingsService.getBookingById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    return res.status(200).json({
      message: 'Booking fetched successfully',
      data: booking,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch booking');
  }
};

exports.cancelBooking = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid booking ID' });
  }

  try {
    const booking = await bookingsService.cancelBooking({
      bookingId: req.params.id,
      actorId: req.user.id,
    });
    return res.status(200).json({
      message: 'Booking cancelled successfully',
      data: booking,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to cancel booking');
  }
};
