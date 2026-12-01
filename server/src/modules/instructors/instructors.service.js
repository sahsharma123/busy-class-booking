const bcrypt = require('bcrypt');
const prisma = require('../../config/prisma');

const instructorSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

exports.getAllInstructors = async ({ where, orderBy, skip, limit }) => {
  const instructorWhere = { role: 'INSTRUCTOR', ...where };
  const [instructors, total] = await Promise.all([
    prisma.user.findMany({
      where: instructorWhere,
      select: instructorSelect,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.user.count({ where: instructorWhere }),
  ]);

  return { instructors, total };
};

exports.getInstructorById = async (id) => {
  return prisma.user.findFirst({
    where: { id, role: 'INSTRUCTOR' },
    select: instructorSelect,
  });
};

exports.createInstructor = async ({ name, email, password }) => {
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    const error = new Error('Email is already in use');
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  return prisma.user.create({
    data: { name, email, password: hashedPassword, role: 'INSTRUCTOR' },
    select: instructorSelect,
  });
};

exports.updateInstructor = async (id, data) => {
  const instructor = await prisma.user.findFirst({
    where: { id, role: 'INSTRUCTOR' },
    select: { id: true },
  });
  if (!instructor) {
    const error = new Error('Instructor not found');
    error.statusCode = 404;
    throw error;
  }

  if (data.email) {
    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser && existingUser.id !== id) {
      const error = new Error('Email is already in use');
      error.statusCode = 409;
      throw error;
    }
  }

  const updateData = { ...data };
  if (updateData.password) {
    updateData.password = await bcrypt.hash(updateData.password, 10);
  }

  return prisma.user.update({
    where: { id },
    data: updateData,
    select: instructorSelect,
  });
};
