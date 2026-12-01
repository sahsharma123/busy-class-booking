const sessionsService = require('./sessions.service');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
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

const parsePagination = (query) => {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) {
    throw createError('page must be a positive integer');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw createError('limit must be an integer between 1 and 100');
  }
  return { page, limit, skip: (page - 1) * limit };
};

const parseDateRange = (query, startField, endField) => {
  const range = {};
  if (query[startField] !== undefined) {
    const date = new Date(query[startField]);
    const isInvalidDateOnly = typeof query[startField] === 'string'
      && DATE_PATTERN.test(query[startField])
      && !Number.isNaN(date.getTime())
      && date.toISOString().slice(0, 10) !== query[startField];
    if (typeof query[startField] !== 'string' || Number.isNaN(date.getTime()) || isInvalidDateOnly) {
      throw createError(`${startField} must be a valid date`);
    }
    range.gte = date;
  }
  if (query[endField] !== undefined) {
    if (typeof query[endField] !== 'string' || !DATE_PATTERN.test(query[endField])
      || !isValidCalendarDate(query[endField])) {
      throw createError(`${endField} must be a valid date in YYYY-MM-DD format`);
    }
    const [year, month, day] = query[endField].split('-').map(Number);
    range.lt = new Date(Date.UTC(year, month - 1, day + 1));
  }
  if (range.gte && range.lt && range.gte >= range.lt) {
    throw createError(`${endField} must not be earlier than ${startField}`);
  }
  return range;
};

const parseSessionListQuery = (query) => {
  const sortFields = ['startTime', 'room', 'capacity', 'duration'];
  const sortBy = query.sortBy === undefined ? 'startTime' : query.sortBy;
  const order = query.order === undefined ? 'asc' : query.order;
  if (!sortFields.includes(sortBy)) {
    throw createError(`sortBy must be one of: ${sortFields.join(', ')}`);
  }
  if (!['asc', 'desc'].includes(order)) {
    throw createError('order must be asc or desc');
  }
  if (query.classId !== undefined && (typeof query.classId !== 'string' || !isValidId(query.classId))) {
    throw createError('classId must be a valid ID');
  }
  if (query.instructorId !== undefined && (typeof query.instructorId !== 'string' || !isValidId(query.instructorId))) {
    throw createError('instructorId must be a valid ID');
  }
  if (query.search !== undefined && (typeof query.search !== 'string' || !query.search.trim())) {
    throw createError('search must be a non-empty string');
  }
  if (query.room !== undefined && (typeof query.room !== 'string' || !query.room.trim())) {
    throw createError('room must be a non-empty string');
  }

  return {
    ...parsePagination(query),
    search: query.search?.trim(),
    classId: query.classId,
    instructorId: query.instructorId,
    room: query.room?.trim(),
    startTime: parseDateRange(query, 'startDate', 'endDate'),
    orderBy: { [sortBy]: order },
  };
};

const validateRecurringData = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError('Request body must be an object');
  }

  for (const field of ['classId', 'primaryInstructorId', 'room', 'startTime', 'recurrence']) {
    if (!Object.hasOwn(body, field)) {
      throw createError(`${field} is required`);
    }
  }

  if (typeof body.classId !== 'string' || !isValidId(body.classId)) {
    throw createError('classId must be a valid ID');
  }
  if (typeof body.primaryInstructorId !== 'string' || !isValidId(body.primaryInstructorId)) {
    throw createError('primaryInstructorId must be a valid ID');
  }
  if (typeof body.room !== 'string' || !body.room.trim()) {
    throw createError('Room must be a non-empty string');
  }
  if (typeof body.startTime !== 'string' || !DATE_TIME_PATTERN.test(body.startTime)) {
    throw createError('Start time must be a valid date/time');
  }

  const startTime = new Date(body.startTime);
  if (Number.isNaN(startTime.getTime()) || !isValidCalendarDate(body.startTime)) {
    throw createError('Start time must be a valid date/time');
  }

  for (const field of ['duration', 'capacity']) {
    if (Object.hasOwn(body, field) && (!Number.isInteger(body[field]) || body[field] <= 0)) {
      throw createError(`${field} must be a positive integer`);
    }
  }

  const recurrence = body.recurrence;
  if (!recurrence || typeof recurrence !== 'object' || Array.isArray(recurrence)) {
    throw createError('recurrence must be an object');
  }
  if (recurrence.frequency !== 'WEEKLY') {
    throw createError('recurrence.frequency must be WEEKLY');
  }
  if (!Number.isInteger(recurrence.interval) || recurrence.interval <= 0) {
    throw createError('recurrence.interval must be a positive integer');
  }
  if (!Array.isArray(recurrence.daysOfWeek) || recurrence.daysOfWeek.length === 0
    || recurrence.daysOfWeek.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
    throw createError('recurrence.daysOfWeek must contain weekday numbers from 0 to 6');
  }
  if (typeof recurrence.endDate !== 'string' || !DATE_PATTERN.test(recurrence.endDate)
    || !isValidCalendarDate(recurrence.endDate)) {
    throw createError('recurrence.endDate must be a valid date');
  }

  const [endYear, endMonth, endDay] = recurrence.endDate.split('-').map(Number);
  const endDate = new Date(Date.UTC(endYear, endMonth - 1, endDay));
  const startDate = new Date(Date.UTC(
    startTime.getUTCFullYear(),
    startTime.getUTCMonth(),
    startTime.getUTCDate()
  ));
  if (endDate < startDate) {
    throw createError('recurrence.endDate cannot be earlier than the start date');
  }

  return {
    classId: body.classId,
    primaryInstructorId: body.primaryInstructorId,
    room: body.room.trim(),
    startTime,
    duration: body.duration,
    capacity: body.capacity,
    recurrence: {
      interval: recurrence.interval,
      daysOfWeek: [...new Set(recurrence.daysOfWeek)].sort((a, b) => a - b),
      endDate,
    },
  };
};

const generateRecurringStartTimes = ({ startTime, recurrence }) => {
  const startDate = new Date(Date.UTC(
    startTime.getUTCFullYear(),
    startTime.getUTCMonth(),
    startTime.getUTCDate()
  ));
  const firstWeekStart = new Date(startDate);
  firstWeekStart.setUTCDate(firstWeekStart.getUTCDate() - firstWeekStart.getUTCDay());
  const occurrences = [];

  for (let date = new Date(startDate); date <= recurrence.endDate; date.setUTCDate(date.getUTCDate() + 1)) {
    const weeksSinceStart = Math.floor((date - firstWeekStart) / (7 * 24 * 60 * 60 * 1000));
    if (weeksSinceStart % recurrence.interval !== 0 || !recurrence.daysOfWeek.includes(date.getUTCDay())) {
      continue;
    }

    const occurrence = new Date(Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      startTime.getUTCHours(),
      startTime.getUTCMinutes(),
      startTime.getUTCSeconds(),
      startTime.getUTCMilliseconds()
    ));
    if (occurrence >= startTime) {
      occurrences.push(occurrence);
    }
  }

  return occurrences;
};

const getConflictReason = (candidate, existingSession, { checkRoom = true, checkInstructor = true } = {}) => {
  const candidateEnd = new Date(candidate.startTime.getTime() + candidate.duration * 60 * 1000);
  const existingEnd = new Date(existingSession.startTime.getTime() + existingSession.duration * 60 * 1000);
  const overlaps = candidate.startTime < existingEnd && existingSession.startTime < candidateEnd;
  if (!overlaps) {
    return null;
  }

  const reasons = [];
  if (checkRoom && candidate.room.toLowerCase() === existingSession.room.toLowerCase()) {
    reasons.push('Room conflict');
  }
  const candidateInstructorIds = new Set([
    candidate.primaryInstructorId,
    ...(candidate.coInstructors || []).map((assignment) => assignment.instructorId),
  ]);
  const existingInstructorIds = [
    existingSession.primaryInstructorId,
    ...(existingSession.coInstructors || []).map((assignment) => assignment.instructorId),
  ];
  if (checkInstructor && existingInstructorIds.some((instructorId) => candidateInstructorIds.has(instructorId))) {
    reasons.push('Instructor conflict');
  }

  return reasons.length > 0 ? reasons.join(' and ') : null;
};

const ensureNoSessionConflict = async (candidate, { excludeSessionId, checkRoom, checkInstructor } = {}) => {
  const sessions = await sessionsService.getSessionsForConflictDetection();
  const conflict = sessions
    .filter((session) => session.id !== excludeSessionId)
    .map((session) => getConflictReason(candidate, session, { checkRoom, checkInstructor }))
    .find(Boolean);

  if (conflict) {
    throw createError(`Session conflicts with an existing session: ${conflict}`, 409);
  }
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

    await ensureNoSessionConflict({ ...data, coInstructors: [] });

    const session = await sessionsService.createSession(data);
    return res.status(201).json({
      message: 'Session created successfully',
      data: session,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to create session');
  }
};

exports.createRecurringSessions = async (req, res) => {
  try {
    const data = validateRecurringData(req.body);
    const classRecord = await getClassAndInstructor(data);
    const duration = data.duration ?? classRecord.defaultDuration;
    const capacity = data.capacity ?? classRecord.defaultCapacity;
    const occurrenceStartTimes = generateRecurringStartTimes(data);
    const existingSessions = await sessionsService.getSessionsForConflictDetection();
    const createdSessions = [];
    const conflicts = [];
    const sessionsToCheck = [...existingSessions];

    for (const startTime of occurrenceStartTimes) {
      const candidate = {
        classId: data.classId,
        primaryInstructorId: data.primaryInstructorId,
        room: data.room,
        startTime,
        duration,
        capacity,
      };
      const reason = sessionsToCheck
        .map((existingSession) => getConflictReason(candidate, existingSession))
        .find(Boolean);

      if (reason) {
        conflicts.push({ startTime, room: data.room, reason });
        continue;
      }

      const session = await sessionsService.createSession(candidate);
      createdSessions.push(session);
      sessionsToCheck.push({
        id: session.id,
        primaryInstructorId: session.primaryInstructorId,
        room: session.room,
        startTime: session.startTime,
        duration: session.duration,
        coInstructors: [],
      });
    }

    return res.status(201).json({
      message: 'Recurring sessions processed',
      summary: {
        total: occurrenceStartTimes.length,
        created: createdSessions.length,
        skipped: conflicts.length,
      },
      createdSessions,
      conflicts,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to create recurring sessions');
  }
};

exports.getAllSessions = async (req, res) => {
  try {
    const options = parseSessionListQuery(req.query);
    const { sessions, total } = await sessionsService.getAllSessions(req.user, options);
    return res.status(200).json({
      message: 'Sessions fetched successfully',
      data: sessions,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        totalPages: Math.ceil(total / options.limit),
      },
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
      sessionsService.getSessionForConflictDetection(req.params.id),
      sessionsService.getInstructorById(instructorId),
    ]);

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    if (!instructor) {
      return res.status(404).json({ message: 'Instructor not found' });
    }
    if (session.primaryInstructorId === instructorId) {
      return res.status(409).json({ message: 'Primary instructor cannot also be a co-instructor' });
    }

    await ensureNoSessionConflict({
      ...session,
      primaryInstructorId: instructorId,
      coInstructors: [],
    }, { excludeSessionId: session.id, checkRoom: false, checkInstructor: true });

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
    const existingSession = await sessionsService.getSessionForConflictDetection(req.params.id);
    if (!existingSession) {
      return res.status(404).json({ message: 'Session not found' });
    }

    const data = validateSessionData(req.body);
    await getClassAndInstructor(data);
    if (['primaryInstructorId', 'room', 'startTime', 'duration'].some((field) => Object.hasOwn(data, field))) {
      await ensureNoSessionConflict({ ...existingSession, ...data }, { excludeSessionId: existingSession.id });
    }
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
