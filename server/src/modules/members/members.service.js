const prisma = require('../../config/prisma');

exports.createMember = async (data) => {
  return prisma.member.create({ data });
};

exports.getAllMembers = async ({ where, orderBy, skip, limit }) => {
  const [members, total] = await Promise.all([
    prisma.member.findMany({
      where,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.member.count({ where }),
  ]);

  return { members, total };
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
