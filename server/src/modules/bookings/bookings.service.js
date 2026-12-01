const prisma = require('../../config/prisma');

const bookingListInclude = {
  member: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      membershipExpiresAt: true,
    },
  },
  session: {
    include: {
      class: { select: { id: true, title: true, discipline: true } },
      primaryInstructor: { select: { id: true, name: true, email: true } },
    },
  },
};

const bookingDetailInclude = {
  ...bookingListInclude,
  history: {
    orderBy: { createdAt: 'asc' },
    include: {
      actor: { select: { id: true, name: true, email: true, role: true } },
    },
  },
};

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const runSerializableTransaction = async (work, { attempts = 3, timeout } = {}) => {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const options = { isolationLevel: 'Serializable' };
      if (timeout) {
        options.timeout = timeout;
      }
      return await prisma.$transaction(work, options);
    } catch (error) {
      if (error.code !== 'P2034' || attempt === attempts) {
        throw error;
      }
    }
  }
};

exports.createBooking = async ({ memberId, sessionId, actorId }) => {
  const booking = await runSerializableTransaction(async (tx) => {
    const [member, session] = await Promise.all([
      tx.member.findUnique({ where: { id: memberId } }),
      tx.session.findUnique({ where: { id: sessionId } }),
    ]);

    if (!member) {
      throw createError('Member not found', 404);
    }
    if (!session) {
      throw createError('Session not found', 404);
    }
    if (member.membershipExpiresAt && member.membershipExpiresAt < new Date()) {
      throw createError('Member membership has expired', 409);
    }

    const existingBooking = await tx.booking.findUnique({
      where: { memberId_sessionId: { memberId, sessionId } },
    });
    if (existingBooking) {
      throw createError('Member already has a booking for this session', 409);
    }

    const bookedCount = await tx.booking.count({
      where: { sessionId, status: 'BOOKED' },
    });
    const status = bookedCount < session.capacity ? 'BOOKED' : 'WAITLISTED';

    const booking = await tx.booking.create({
      data: { memberId, sessionId, status },
    });

    await tx.bookingHistory.create({
      data: {
        bookingId: booking.id,
        actorId,
        action: 'BOOKING_CREATED',
        note: `Initial status: ${status}`,
      },
    });

    return booking;
  }, { timeout: 15000 });

  return prisma.booking.findUnique({
    where: { id: booking.id },
    include: bookingDetailInclude,
  });
};

exports.getAllBookings = async ({ where, orderBy, skip, limit }) => {
  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: bookingListInclude,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.booking.count({ where }),
  ]);

  return { bookings, total };
};

exports.getBookingById = async (id) => {
  return prisma.booking.findUnique({
    where: { id },
    include: bookingDetailInclude,
  });
};

exports.cancelBooking = async ({ bookingId, actorId }) => {
  return runSerializableTransaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      throw createError('Booking not found', 404);
    }
    if (!['BOOKED', 'WAITLISTED'].includes(booking.status)) {
      throw createError(`Cannot cancel a booking with status ${booking.status}`, 409);
    }

    await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'CANCELLED' },
    });
    await tx.bookingHistory.create({
      data: {
        bookingId: booking.id,
        actorId,
        action: 'BOOKING_CANCELLED',
        note: `Booking cancelled from ${booking.status}`,
      },
    });

    if (booking.status === 'BOOKED') {
      const waitlistedBooking = await tx.booking.findFirst({
        where: { sessionId: booking.sessionId, status: 'WAITLISTED' },
        orderBy: [{ bookedAt: 'asc' }, { id: 'asc' }],
      });

      if (waitlistedBooking) {
        await tx.booking.update({
          where: { id: waitlistedBooking.id },
          data: { status: 'BOOKED' },
        });
        await tx.bookingHistory.create({
          data: {
            bookingId: waitlistedBooking.id,
            actorId,
            action: 'WAITLIST_PROMOTED',
            note: 'Promoted from WAITLISTED after a booked place became available',
          },
        });
      }
    }

    return tx.booking.findUnique({
      where: { id: booking.id },
      include: bookingDetailInclude,
    });
  }, { timeout: 15000 });
};
