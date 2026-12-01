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
  const sessionFilter = {};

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

  if (Object.hasOwn(query, 'search')) {
    if (typeof query.search !== 'string' || !query.search.trim()) {
      throw validationError('search must be a non-empty string');
    }
    const search = query.search.trim();
    where.member = {
      is: {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
        ],
      },
    };
  }
  if (Object.hasOwn(query, 'classId')) {
    if (!isValidId(query.classId)) {
      throw validationError('classId must be a valid ID');
    }
    sessionFilter.classId = query.classId;
  }

  const dateRange = {};
  if (Object.hasOwn(query, 'startDate')) {
    const startDate = new Date(query.startDate);
    const isInvalidDateOnly = typeof query.startDate === 'string'
      && /^\d{4}-\d{2}-\d{2}$/.test(query.startDate)
      && !Number.isNaN(startDate.getTime())
      && startDate.toISOString().slice(0, 10) !== query.startDate;
    if (typeof query.startDate !== 'string' || Number.isNaN(startDate.getTime()) || isInvalidDateOnly) {
      throw validationError('startDate must be a valid date');
    }
    dateRange.gte = startDate;
  }
  if (Object.hasOwn(query, 'endDate')) {
    if (typeof query.endDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(query.endDate)) {
      throw validationError('endDate must be a valid date in YYYY-MM-DD format');
    }
    const endDate = new Date(`${query.endDate}T00:00:00.000Z`);
    if (Number.isNaN(endDate.getTime()) || endDate.toISOString().slice(0, 10) !== query.endDate) {
      throw validationError('endDate must be a valid date in YYYY-MM-DD format');
    }
    endDate.setUTCDate(endDate.getUTCDate() + 1);
    dateRange.lt = endDate;
  }
  if (dateRange.gte && dateRange.lt && dateRange.gte >= dateRange.lt) {
    throw validationError('endDate must not be earlier than startDate');
  }
  if (Object.keys(dateRange).length > 0) {
    sessionFilter.startTime = dateRange;
  }
  if (Object.keys(sessionFilter).length > 0) {
    where.session = { is: sessionFilter };
  }

  return where;
};

const parseListOptions = (query) => {
  const sortFields = ['bookedAt', 'updatedAt', 'status'];
  const sortBy = query.sortBy === undefined ? 'bookedAt' : query.sortBy;
  const order = query.order === undefined ? 'desc' : query.order;
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  if (!sortFields.includes(sortBy)) {
    throw validationError(`sortBy must be one of: ${sortFields.join(', ')}`);
  }
  if (!['asc', 'desc'].includes(order)) {
    throw validationError('order must be asc or desc');
  }
  if (!Number.isInteger(page) || page < 1) {
    throw validationError('page must be a positive integer');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw validationError('limit must be an integer between 1 and 100');
  }
  return {
    where: validateFilters(query),
    page,
    limit,
    skip: (page - 1) * limit,
    orderBy: { [sortBy]: order },
  };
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
    const options = parseListOptions(req.query);
    const { bookings, total } = await bookingsService.getAllBookings(options);
    return res.status(200).json({
      message: 'Bookings fetched successfully',
      data: bookings,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        totalPages: Math.ceil(total / options.limit),
      },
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
    // Temporary diagnostic logging for cancellation failures. Do not log request data or tokens.
    console.error('Booking cancellation failed:', {
      name: error.name,
      code: error.code,
      message: error.message,
      meta: error.meta,
    });
    return sendError(res, error, 'Failed to cancel booking');
  }
};
