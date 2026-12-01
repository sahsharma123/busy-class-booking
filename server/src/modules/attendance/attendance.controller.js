const attendanceService = require('./attendance.service');
const sessionsService = require('../sessions/sessions.service');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ATTENDANCE_STATUSES = ['ATTENDED', 'NO_SHOW'];
const EXPORT_STATUSES = ['BOOKED', 'ATTENDED', 'NO_SHOW', 'CANCELLED'];

const isValidId = (id) => typeof id === 'string' && UUID_PATTERN.test(id);

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const sendError = (res, error, fallbackMessage) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  return res.status(500).json({ message: fallbackMessage });
};

const getAccessibleSession = async (sessionId, user) => {
  const session = await sessionsService.getSessionById(sessionId, user);
  if (!session) {
    throw createError('Session not found', 404);
  }
  return session;
};

const validateAttendanceStatus = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError('Request body must be an object');
  }
  if (!ATTENDANCE_STATUSES.includes(body.status)) {
    throw createError('status must be ATTENDED or NO_SHOW');
  }
  return body.status;
};

const toCsvValue = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

exports.markAttendance = async (req, res) => {
  if (!isValidId(req.params.bookingId)) {
    return res.status(400).json({ message: 'Invalid booking ID' });
  }

  try {
    const status = validateAttendanceStatus(req.body);
    const booking = await attendanceService.getBookingForAttendance(req.params.bookingId);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const session = await sessionsService.getSessionById(booking.sessionId, req.user);
    if (!session) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const updatedBooking = await attendanceService.markAttendance({
      bookingId: booking.id,
      status,
      actorId: req.user.id,
    });
    return res.status(200).json({
      message: 'Attendance marked successfully',
      data: updatedBooking,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to mark attendance');
  }
};

exports.getSessionAttendance = async (req, res) => {
  if (!isValidId(req.params.sessionId)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }

  try {
    const session = await getAccessibleSession(req.params.sessionId, req.user);
    const bookings = await attendanceService.getSessionBookings(req.params.sessionId);
    return res.status(200).json({
      message: 'Session attendance fetched successfully',
      data: { session, bookings },
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch session attendance');
  }
};

exports.exportSessionAttendance = async (req, res) => {
  if (!isValidId(req.params.sessionId)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }

  try {
    const session = await getAccessibleSession(req.params.sessionId, req.user);
    const bookings = await attendanceService.getSessionBookings(req.params.sessionId);
    const exportBookings = bookings.filter((booking) => EXPORT_STATUSES.includes(booking.status));
    const rows = [
      ['Session ID', 'Class Title', 'Session Date', 'Room', 'Member Name', 'Member Email', 'Member Phone', 'Booking Status'],
      ...exportBookings.map((booking) => [
        session.id,
        session.class.title,
        session.startTime.toISOString(),
        session.room,
        booking.member.name,
        booking.member.email,
        booking.member.phone,
        booking.status,
      ]),
    ];
    const csv = rows.map((row) => row.map(toCsvValue).join(',')).join('\r\n');

    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="attendance-${session.id}.csv"`,
    });
    return res.status(200).send(csv);
  } catch (error) {
    return sendError(res, error, 'Failed to export session attendance');
  }
};
