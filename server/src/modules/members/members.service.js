const prisma = require('../../config/prisma');

exports.createMember = async (data) => {
  return prisma.member.create({ data });
};

exports.getAllMembers = async () => {
  return prisma.member.findMany({
    orderBy: { createdAt: 'desc' },
  });
};

exports.getMemberById = async (id) => {
  return prisma.member.findUnique({
    where: { id },
  });
};

exports.updateMember = async (id, data) => {
  return prisma.member.update({
    where: { id },
    data,
  });
};
