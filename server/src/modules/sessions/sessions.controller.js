const sessionsService = require('./sessions.service');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/;
const SESSION_FIELDS = ['classId', 'primaryInstructorId', 'room', 'startTime', 'duration', 'capacity'];

const isValidId = (id) => UUID_PATTERN.test(id);

const isValidCalendarDate = (value) => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth;
};

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const validateSessionData = (body, { isCreate = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError('Request body must be an object');
  }

  const data = {};
  for (const field of SESSION_FIELDS) {
    if (Object.hasOwn(body, field)) {
      data[field] = body[field];
    }
  }

  if (isCreate) {
    for (const field of ['classId', 'primaryInstructorId', 'room', 'startTime']) {
      if (!Object.hasOwn(data, field)) {
        throw createError(`${field} is required`);
      }
    }
  } else if (Object.keys(data).length === 0) {
    throw createError('At least one session field is required');
  }

  for (const field of ['classId', 'primaryInstructorId']) {
    if (Object.hasOwn(data, field) && (typeof data[field] !== 'string' || !isValidId(data[field]))) {
      throw createError(`${field} must be a valid ID`);
    }
  }

  if (Object.hasOwn(data, 'room')) {
    if (typeof data.room !== 'string' || !data.room.trim()) {
      throw createError('Room must be a non-empty string');
    }
    data.room = data.room.trim();
  }

  if (Object.hasOwn(data, 'startTime')) {
    if (typeof data.startTime !== 'string' || !DATE_TIME_PATTERN.test(data.startTime)) {
      throw createError('Start time must be a valid date/time');
    }

    const startTime = new Date(data.startTime);
    if (Number.isNaN(startTime.getTime()) || !isValidCalendarDate(data.startTime)) {
      throw createError('Start time must be a valid date/time');
    }
    data.startTime = startTime;
  }

  for (const field of ['duration', 'capacity']) {
    if (Object.hasOwn(data, field) && (!Number.isInteger(data[field]) || data[field] <= 0)) {
      throw createError(`${field} must be a positive integer`);
    }
  }

  return data;
};

const getClassAndInstructor = async (data) => {
  const [classRecord, instructor] = await Promise.all([
    Object.hasOwn(data, 'classId') ? sessionsService.getClassById(data.classId) : null,
    Object.hasOwn(data, 'primaryInstructorId') ? sessionsService.getInstructorById(data.primaryInstructorId) : null,
  ]);

  if (Object.hasOwn(data, 'classId')) {
    if (!classRecord) {
      throw createError('Class not found', 404);
    }
    if (classRecord.archivedAt) {
      throw createError('Cannot schedule an archived class');
    }
  }

  if (Object.hasOwn(data, 'primaryInstructorId') && !instructor) {
    throw createError('Instructor not found', 404);
  }

  return classRecord;
};

const getSessionForCoInstructorManagement = async (sessionId) => {
  const session = await sessionsService.getSessionForCoInstructorManagement(sessionId);
  if (!session) {
    throw createError('Session not found', 404);
  }
  return session;
};

const validateCoInstructorBody = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError('Request body must be an object');
  }
  if (typeof body.instructorId !== 'string' || !isValidId(body.instructorId)) {
    throw createError('instructorId must be a valid ID');
  }
  return body.instructorId;
};

const sendError = (res, error, fallbackMessage) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  return res.status(500).json({ message: fallbackMessage });
};

exports.createSession = async (req, res) => {
  try {
    const data = validateSessionData(req.body, { isCreate: true });
    const classRecord = await getClassAndInstructor(data);

    if (!Object.hasOwn(data, 'duration')) {
      data.duration = classRecord.defaultDuration;
    }
    if (!Object.hasOwn(data, 'capacity')) {
      data.capacity = classRecord.defaultCapacity;
    }

    const session = await sessionsService.createSession(data);
    return res.status(201).json({
      message: 'Session created successfully',
      data: session,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to create session');
  }
};

exports.getAllSessions = async (req, res) => {
  try {
    const sessions = await sessionsService.getAllSessions(req.user);
    return res.status(200).json({
      message: 'Sessions fetched successfully',
      data: sessions,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch sessions');
  }
};

exports.getSessionById = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }

  try {
    const session = await sessionsService.getSessionById(req.params.id, req.user);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    return res.status(200).json({
      message: 'Session fetched successfully',
      data: session,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch session');
  }
};

exports.addCoInstructor = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }

  try {
    const instructorId = validateCoInstructorBody(req.body);
    const [session, instructor] = await Promise.all([
      getSessionForCoInstructorManagement(req.params.id),
      sessionsService.getInstructorById(instructorId),
    ]);

    if (!instructor) {
      return res.status(404).json({ message: 'Instructor not found' });
    }
    if (session.primaryInstructorId === instructorId) {
      return res.status(409).json({ message: 'Primary instructor cannot also be a co-instructor' });
    }

    const assignment = await sessionsService.addCoInstructor(req.params.id, instructorId);
    return res.status(201).json({
      message: 'Co-instructor added successfully',
      data: assignment,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Instructor is already assigned as a co-instructor' });
    }
    return sendError(res, error, 'Failed to add co-instructor');
  }
};

exports.getCoInstructors = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }

  try {
    await getSessionForCoInstructorManagement(req.params.id);
    const coInstructors = await sessionsService.getCoInstructors(req.params.id);
    return res.status(200).json({
      message: 'Co-instructors fetched successfully',
      data: coInstructors,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch co-instructors');
  }
};

exports.removeCoInstructor = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }
  if (!isValidId(req.params.instructorId)) {
    return res.status(400).json({ message: 'Invalid instructor ID' });
  }

  try {
    const [session, instructor] = await Promise.all([
      getSessionForCoInstructorManagement(req.params.id),
      sessionsService.getInstructorById(req.params.instructorId),
    ]);

    if (!instructor) {
      return res.status(404).json({ message: 'Instructor not found' });
    }
    if (session.primaryInstructorId === req.params.instructorId) {
      return res.status(409).json({ message: 'Primary instructor is not a co-instructor assignment' });
    }

    await sessionsService.removeCoInstructor(req.params.id, req.params.instructorId);
    return res.status(200).json({ message: 'Co-instructor removed successfully' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Co-instructor assignment not found' });
    }
    return sendError(res, error, 'Failed to remove co-instructor');
  }
};

exports.updateSession = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }

  try {
    const existingSession = await sessionsService.getSessionById(req.params.id, req.user);
    if (!existingSession) {
      return res.status(404).json({ message: 'Session not found' });
    }

    const data = validateSessionData(req.body);
    await getClassAndInstructor(data);
    const session = await sessionsService.updateSession(req.params.id, data);
    return res.status(200).json({
      message: 'Session updated successfully',
      data: session,
    });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Session not found' });
    }
    return sendError(res, error, 'Failed to update session');
  }
};

exports.deleteSession = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid session ID' });
  }

  try {
    const session = await sessionsService.getSessionById(req.params.id, req.user);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    const bookingCount = await sessionsService.countBookings(req.params.id);
    if (bookingCount > 0) {
      return res.status(409).json({
        message: 'Session cannot be deleted because it has bookings',
      });
    }

    await sessionsService.deleteSession(req.params.id);
    return res.status(200).json({ message: 'Session deleted successfully' });
  } catch (error) {
    if (error.code === 'P2003') {
      return res.status(409).json({
        message: 'Session cannot be deleted because it has related booking data',
      });
    }
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Session not found' });
    }
    return sendError(res, error, 'Failed to delete session');
  }
};
