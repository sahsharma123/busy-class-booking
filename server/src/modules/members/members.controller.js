const membersService = require('./members.service');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MEMBER_FIELDS = ['name', 'email', 'phone', 'membershipExpiresAt'];

const isValidId = (id) => UUID_PATTERN.test(id);

const validationError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const formatMemberData = (body, { isCreate = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be an object');
  }

  const data = {};

  if (isCreate && (!Object.hasOwn(body, 'name') || typeof body.name !== 'string' || !body.name.trim())) {
    throw validationError('Name is required');
  }

  for (const field of MEMBER_FIELDS) {
    if (Object.hasOwn(body, field)) {
      data[field] = body[field];
    }
  }

  if (!isCreate && Object.keys(data).length === 0) {
    throw validationError('At least one member field is required');
  }

  if (Object.hasOwn(data, 'name')) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      throw validationError('Name must be a non-empty string');
    }
    data.name = data.name.trim();
  }

  if (Object.hasOwn(data, 'email') && data.email !== null) {
    if (typeof data.email !== 'string' || !EMAIL_PATTERN.test(data.email.trim())) {
      throw validationError('Email must be valid');
    }
    data.email = data.email.trim().toLowerCase();
  }

  if (Object.hasOwn(data, 'phone') && data.phone !== null && typeof data.phone !== 'string') {
    throw validationError('Phone must be a string or null');
  }

  if (Object.hasOwn(data, 'membershipExpiresAt') && data.membershipExpiresAt !== null) {
    if (typeof data.membershipExpiresAt !== 'string') {
      throw validationError('Membership expiry date must be valid');
    }

    const expiryDate = new Date(data.membershipExpiresAt);
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(data.membershipExpiresAt);
    const isValidDate = !Number.isNaN(expiryDate.getTime());
    const isValidDateOnly = !isDateOnly || (isValidDate && expiryDate.toISOString().slice(0, 10) === data.membershipExpiresAt);
    if (!isValidDate || !isValidDateOnly) {
      throw validationError('Membership expiry date must be valid');
    }

    data.membershipExpiresAt = expiryDate;
  }

  return data;
};

const handleError = (res, error, fallbackMessage) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ message: error.message });
  }

  return res.status(500).json({ message: fallbackMessage });
};

exports.createMember = async (req, res) => {
  try {
    const member = await membersService.createMember(formatMemberData(req.body, { isCreate: true }));
    return res.status(201).json({
      message: 'Member created successfully',
      data: member,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to create member');
  }
};

exports.getAllMembers = async (req, res) => {
  try {
    const members = await membersService.getAllMembers();
    return res.status(200).json({
      message: 'Members fetched successfully',
      data: members,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch members');
  }
};

exports.getMemberById = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid member ID' });
  }

  try {
    const member = await membersService.getMemberById(req.params.id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    return res.status(200).json({
      message: 'Member fetched successfully',
      data: member,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch member');
  }
};

exports.updateMember = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid member ID' });
  }

  try {
    const member = await membersService.updateMember(req.params.id, formatMemberData(req.body));
    return res.status(200).json({
      message: 'Member updated successfully',
      data: member,
    });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Member not found' });
    }
    return handleError(res, error, 'Failed to update member');
  }
};
