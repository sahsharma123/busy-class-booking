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

exports.getSessionForConflictDetection = async (id) => {
  return prisma.session.findUnique({
    where: { id },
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

exports.getAllSessions = async (user, options) => {
  const conditions = [];
  if (user.role === 'INSTRUCTOR') {
    conditions.push({
      OR: [
        { primaryInstructorId: user.id },
        { coInstructors: { some: { instructorId: user.id } } },
      ],
    });
  }
  if (options.classId) {
    conditions.push({ classId: options.classId });
  }
  if (options.instructorId) {
    conditions.push({
      OR: [
        { primaryInstructorId: options.instructorId },
        { coInstructors: { some: { instructorId: options.instructorId } } },
      ],
    });
  }
  if (options.room) {
    conditions.push({ room: { contains: options.room, mode: 'insensitive' } });
  }
  if (options.search) {
    conditions.push({
      OR: [
        { room: { contains: options.search, mode: 'insensitive' } },
        { class: { is: { title: { contains: options.search, mode: 'insensitive' } } } },
      ],
    });
  }
  if (Object.keys(options.startTime).length > 0) {
    conditions.push({ startTime: options.startTime });
  }

  const where = conditions.length > 0 ? { AND: conditions } : {};
  const [sessions, total] = await Promise.all([
    prisma.session.findMany({
      where,
      include: sessionDetails,
      orderBy: options.orderBy,
      skip: options.skip,
      take: options.limit,
    }),
    prisma.session.count({ where }),
  ]);

  return { sessions, total };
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
