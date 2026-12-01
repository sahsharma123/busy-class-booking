const instructorsService = require('./instructors.service');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validationError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const isValidId = (id) => UUID_PATTERN.test(id);

const formatInstructorData = (body, { isCreate = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be an object');
  }

  const data = {};
  for (const field of ['name', 'email', 'password']) {
    if (Object.hasOwn(body, field)) {
      data[field] = body[field];
    }
  }

  if (isCreate && (!data.name || !data.email || !data.password)) {
    throw validationError('Name, email and password are required');
  }
  if (!isCreate && Object.keys(data).length === 0) {
    throw validationError('At least one instructor field is required');
  }

  if (Object.hasOwn(data, 'name')) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      throw validationError('Name must be a non-empty string');
    }
    data.name = data.name.trim();
  }
  if (Object.hasOwn(data, 'email')) {
    if (typeof data.email !== 'string' || !EMAIL_PATTERN.test(data.email.trim())) {
      throw validationError('Email must be valid');
    }
    data.email = data.email.trim().toLowerCase();
  }
  if (Object.hasOwn(data, 'password')) {
    if (typeof data.password !== 'string' || data.password.length < 8) {
      throw validationError('Password must be at least 8 characters');
    }
  }

  return data;
};

const parseListQuery = (query) => {
  const sortFields = ['name', 'email', 'createdAt'];
  const sortBy = query.sortBy === undefined ? 'name' : query.sortBy;
  const order = query.order === undefined ? 'asc' : query.order;
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);

  if (!sortFields.includes(sortBy)) throw validationError(`sortBy must be one of: ${sortFields.join(', ')}`);
  if (!['asc', 'desc'].includes(order)) throw validationError('order must be asc or desc');
  if (!Number.isInteger(page) || page < 1) throw validationError('page must be a positive integer');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw validationError('limit must be an integer between 1 and 100');

  const where = {};
  if (query.search !== undefined) {
    if (typeof query.search !== 'string' || !query.search.trim()) {
      throw validationError('search must be a non-empty string');
    }
    const search = query.search.trim();
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  return { where, orderBy: { [sortBy]: order }, page, limit, skip: (page - 1) * limit };
};

const handleError = (res, error, fallbackMessage) => {
  if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
  if (error.code === 'P2002') return res.status(409).json({ message: 'Email is already in use' });
  return res.status(500).json({ message: fallbackMessage });
};

exports.getAllInstructors = async (req, res) => {
  try {
    const options = parseListQuery(req.query);
    const { instructors, total } = await instructorsService.getAllInstructors(options);
    return res.status(200).json({
      message: 'Instructors fetched successfully',
      data: instructors,
      pagination: { page: options.page, limit: options.limit, total, totalPages: Math.ceil(total / options.limit) },
    });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch instructors');
  }
};

exports.getInstructorById = async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid instructor ID' });
  try {
    const instructor = await instructorsService.getInstructorById(req.params.id);
    if (!instructor) return res.status(404).json({ message: 'Instructor not found' });
    return res.status(200).json({ message: 'Instructor fetched successfully', data: instructor });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch instructor');
  }
};

exports.createInstructor = async (req, res) => {
  try {
    const instructor = await instructorsService.createInstructor(formatInstructorData(req.body, { isCreate: true }));
    return res.status(201).json({ message: 'Instructor created successfully', data: instructor });
  } catch (error) {
    return handleError(res, error, 'Failed to create instructor');
  }
};

exports.updateInstructor = async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid instructor ID' });
  try {
    const instructor = await instructorsService.updateInstructor(req.params.id, formatInstructorData(req.body));
    return res.status(200).json({ message: 'Instructor updated successfully', data: instructor });
  } catch (error) {
    return handleError(res, error, 'Failed to update instructor');
  }
};
