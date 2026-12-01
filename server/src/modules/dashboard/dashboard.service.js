const prisma = require('../../config/prisma');

const BOOKING_STATUSES = ['BOOKED', 'WAITLISTED', 'CANCELLED', 'ATTENDED', 'NO_SHOW'];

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

const startOfUtcWeek = (date) => {
  const dayStart = startOfUtcDay(date);
  const daysSinceMonday = (dayStart.getUTCDay() + 6) % 7;
  return addDays(dayStart, -daysSinceMonday);
};

const getSessionAccessWhere = (user) => {
  if (user.role === 'STAFF') {
    return {};
  }

  return {
    OR: [
      { primaryInstructorId: user.id },
      { coInstructors: { some: { instructorId: user.id } } },
    ],
  };
};

const createStatusBreakdown = (groups) => {
  const breakdown = Object.fromEntries(BOOKING_STATUSES.map((status) => [status, 0]));
  for (const group of groups) {
    breakdown[group.status] = group._count.status;
  }
  return breakdown;
};

const createAttendanceTrend = (attendanceBookings, firstWeekStart) => {
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const weekStart = addDays(firstWeekStart, index * 7);
    return {
      weekStart: weekStart.toISOString().slice(0, 10),
      attended: 0,
      noShow: 0,
    };
  });

  for (const booking of attendanceBookings) {
    const sessionWeekStart = startOfUtcWeek(booking.session.startTime);
    const weekIndex = Math.floor((sessionWeekStart - firstWeekStart) / (7 * 24 * 60 * 60 * 1000));
    if (weekIndex < 0 || weekIndex >= weeks.length) {
      continue;
    }
    if (booking.status === 'ATTENDED') {
      weeks[weekIndex].attended += 1;
    } else {
      weeks[weekIndex].noShow += 1;
    }
  }

  return weeks;
};

exports.getDashboard = async (user) => {
  const now = new Date();
  const todayStart = startOfUtcDay(now);
  const tomorrowStart = addDays(todayStart, 1);
  const weekStart = startOfUtcWeek(now);
  const nextWeekStart = addDays(weekStart, 7);
  const trendStart = addDays(weekStart, -49);
  const sessionAccessWhere = getSessionAccessWhere(user);
  const bookingAccessWhere = { session: { is: sessionAccessWhere } };
  const todayRange = { gte: todayStart, lt: tomorrowStart };
  const weekRange = { gte: weekStart, lt: nextWeekStart };

  const [
    sessionsToday,
    bookingsToday,
    noShowsThisWeek,
    currentWaitlist,
    statusGroups,
    classes,
    attendanceBookings,
  ] = await Promise.all([
    prisma.session.count({
      where: { ...sessionAccessWhere, startTime: todayRange },
    }),
    prisma.booking.count({
      where: { ...bookingAccessWhere, bookedAt: todayRange },
    }),
    prisma.booking.count({
      where: {
        ...bookingAccessWhere,
        status: 'NO_SHOW',
        session: { is: { ...sessionAccessWhere, startTime: weekRange } },
      },
    }),
    prisma.booking.count({
      where: { ...bookingAccessWhere, status: 'WAITLISTED' },
    }),
    prisma.booking.groupBy({
      by: ['status'],
      where: bookingAccessWhere,
      _count: { status: true },
    }),
    prisma.class.findMany({
      where: user.role === 'STAFF' ? {} : { sessions: { some: sessionAccessWhere } },
      select: {
        id: true,
        title: true,
        discipline: true,
        sessions: {
          where: sessionAccessWhere,
          select: {
            id: true,
            bookings: { select: { status: true } },
          },
        },
      },
      orderBy: { title: 'asc' },
    }),
    prisma.booking.findMany({
      where: {
        status: { in: ['ATTENDED', 'NO_SHOW'] },
        session: { is: { ...sessionAccessWhere, startTime: { gte: trendStart, lt: nextWeekStart } } },
      },
      select: {
        status: true,
        session: { select: { startTime: true } },
      },
    }),
  ]);

  const classBreakdown = classes.map((classRecord) => {
    const bookingBreakdown = createStatusBreakdown(
      classRecord.sessions.flatMap((session) => {
        const counts = {};
        for (const booking of session.bookings) {
          counts[booking.status] = (counts[booking.status] || 0) + 1;
        }
        return Object.entries(counts).map(([status, count]) => ({
          status,
          _count: { status: count },
        }));
      })
    );

    return {
      classId: classRecord.id,
      title: classRecord.title,
      discipline: classRecord.discipline,
      sessionCount: classRecord.sessions.length,
      bookingCount: classRecord.sessions.reduce((total, session) => total + session.bookings.length, 0),
      bookingStatusBreakdown: bookingBreakdown,
    };
  });

  return {
    overview: {
      sessionsToday,
      bookingsToday,
      noShowsThisWeek,
      currentWaitlist,
    },
    bookingStatusBreakdown: createStatusBreakdown(statusGroups),
    classBreakdown,
    attendanceTrend: createAttendanceTrend(attendanceBookings, trendStart),
  };
};
