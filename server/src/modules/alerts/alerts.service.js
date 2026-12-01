const prisma = require('../../config/prisma');

const startOfUtcDay = (date) => new Date(Date.UTC(
  date.getUTCFullYear(),
  date.getUTCMonth(),
  date.getUTCDate()
));

const addDays = (date, days) => {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
};

const isDismissedForCurrentExpiry = (member) => member.alertDismissals
  .some((dismissal) => dismissal.expiryDate.getTime() === member.membershipExpiresAt.getTime());

const memberAlertData = (member, alertType, days) => ({
  memberId: member.id,
  name: member.name,
  email: member.email,
  phone: member.phone,
  membershipExpiresAt: member.membershipExpiresAt,
  alertType,
  [alertType === 'EXPIRED' ? 'daysExpired' : 'daysRemaining']: days,
});

exports.getMembershipExpiryAlerts = async () => {
  const todayStart = startOfUtcDay(new Date());
  const alertEnd = addDays(todayStart, 8);
  const members = await prisma.member.findMany({
    where: {
      membershipExpiresAt: {
        not: null,
        lt: alertEnd,
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      membershipExpiresAt: true,
      alertDismissals: { select: { expiryDate: true } },
    },
    orderBy: { membershipExpiresAt: 'asc' },
  });

  const expired = [];
  const expiringSoon = [];
  for (const member of members) {
    if (isDismissedForCurrentExpiry(member)) {
      continue;
    }

    const expiryDay = startOfUtcDay(member.membershipExpiresAt);
    const dayDifference = Math.round((expiryDay - todayStart) / (24 * 60 * 60 * 1000));
    if (dayDifference < 0) {
      expired.push(memberAlertData(member, 'EXPIRED', Math.abs(dayDifference)));
    } else {
      expiringSoon.push(memberAlertData(member, 'EXPIRING_SOON', dayDifference));
    }
  }

  return { expired, expiringSoon };
};

exports.getMemberForExpiryAlert = async (id) => {
  return prisma.member.findUnique({
    where: { id },
    select: { id: true, membershipExpiresAt: true },
  });
};

exports.dismissMembershipExpiryAlert = async (memberId, expiryDate) => {
  return prisma.memberAlertDismissal.upsert({
    where: {
      memberId_expiryDate: { memberId, expiryDate },
    },
    update: {},
    create: { memberId, expiryDate },
  });
};

exports.isCurrentExpiryAlert = (expiryDate) => {
  const todayStart = startOfUtcDay(new Date());
  const expiryDay = startOfUtcDay(expiryDate);
  const daysRemaining = Math.round((expiryDay - todayStart) / (24 * 60 * 60 * 1000));
  return daysRemaining < 0 || daysRemaining <= 7;
};
