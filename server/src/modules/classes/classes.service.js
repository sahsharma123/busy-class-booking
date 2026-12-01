const prisma = require('../../config/prisma');

exports.createClass = async (data) => {
  const newClass = await prisma.class.create({
    data: {
      title: data.title,
      description: data.description,
      discipline: data.discipline,
      defaultDuration: data.defaultDuration,
      defaultCapacity: data.defaultCapacity,
    },
  });

  return newClass;
};

exports.getAllClasses = async () => {
  const classes = await prisma.class.findMany({
    where: {
      archivedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return classes;
};

// Update a class
exports.updateClass = async (id, data) => {
  return await prisma.class.update({
    where: { id },
    data: {
      title: data.title,
      description: data.description,
      discipline: data.discipline,
      defaultDuration: data.defaultDuration,
      defaultCapacity: data.defaultCapacity,
    },
  });
};

// Archive a class
exports.archiveClass = async (id) => {
  return await prisma.class.update({
    where: { id },
    data: {
      archivedAt: new Date(),
    },
  });
};

// Get archived classes
exports.getArchivedClasses = async () => {
  return await prisma.class.findMany({
    where: {
      archivedAt: {
        not: null,
      },
    },
    orderBy: {
      archivedAt: 'desc',
    },
  });
};

// Restore an archived class
exports.restoreClass = async (id) => {
  return await prisma.class.update({
    where: { id },
    data: {
      archivedAt: null,
    },
  });
};