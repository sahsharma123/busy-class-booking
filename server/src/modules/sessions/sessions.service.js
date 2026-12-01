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

exports.getSessionsForConflictDetection = async () => {
  return prisma.session.findMany({
    select: {
      id: true,
      primaryInstructorId: true,
      room: true,
      startTime: true,
      duration: true,
      coInstructors: {
        select: { instructorId: true },
      },
    },
  });
};

exports.getAllSessions = async (user) => {
  const where = user.role === 'INSTRUCTOR'
    ? {
      OR: [
        { primaryInstructorId: user.id },
        { coInstructors: { some: { instructorId: user.id } } },
      ],
    }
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
    where.OR = [
      { primaryInstructorId: user.id },
      { coInstructors: { some: { instructorId: user.id } } },
    ];
  }

  return prisma.session.findFirst({
    where,
    include: sessionDetails,
  });
};

exports.getSessionForCoInstructorManagement = async (id) => {
  return prisma.session.findUnique({
    where: { id },
    select: { id: true, primaryInstructorId: true },
  });
};

exports.addCoInstructor = async (sessionId, instructorId) => {
  return prisma.sessionInstructor.create({
    data: { sessionId, instructorId },
    include: {
      instructor: {
        select: { id: true, name: true, email: true, role: true },
      },
    },
  });
};

exports.getCoInstructors = async (sessionId) => {
  return prisma.sessionInstructor.findMany({
    where: { sessionId },
    include: {
      instructor: {
        select: { id: true, name: true, email: true, role: true },
      },
    },
    orderBy: { instructor: { name: 'asc' } },
  });
};

exports.removeCoInstructor = async (sessionId, instructorId) => {
  return prisma.sessionInstructor.delete({
    where: {
      sessionId_instructorId: { sessionId, instructorId },
    },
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
