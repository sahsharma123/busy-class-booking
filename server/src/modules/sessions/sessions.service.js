const prisma = require('../../config/prisma');

const sessionDetails = {
  class: {
    select: {
      id: true,
      title: true,
      description: true,
      discipline: true,
      defaultDuration: true,
      defaultCapacity: true,
    },
  },
  primaryInstructor: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
};

exports.getClassById = async (id) => {
  return prisma.class.findUnique({ where: { id } });
};

exports.getInstructorById = async (id) => {
  return prisma.user.findFirst({
    where: { id, role: 'INSTRUCTOR' },
    select: { id: true, name: true, email: true, role: true },
  });
};

exports.createSession = async (data) => {
  return prisma.session.create({
    data,
    include: sessionDetails,
  });
};

exports.getAllSessions = async (user) => {
  const where = user.role === 'INSTRUCTOR'
    ? { primaryInstructorId: user.id }
    : {};

  return prisma.session.findMany({
    where,
    include: sessionDetails,
    orderBy: { startTime: 'asc' },
  });
};

exports.getSessionById = async (id, user) => {
  const where = { id };
  if (user.role === 'INSTRUCTOR') {
    where.primaryInstructorId = user.id;
  }

  return prisma.session.findFirst({
    where,
    include: sessionDetails,
  });
};

exports.updateSession = async (id, data) => {
  return prisma.session.update({
    where: { id },
    data,
    include: sessionDetails,
  });
};

exports.countBookings = async (sessionId) => {
  return prisma.booking.count({ where: { sessionId } });
};

exports.deleteSession = async (id) => {
  return prisma.session.delete({ where: { id } });
};
