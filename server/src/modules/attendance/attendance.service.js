const prisma = require('../../config/prisma');

const attendanceBookingInclude = {
  member: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
};

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

exports.getBookingForAttendance = async (id) => {
  return prisma.booking.findUnique({
    where: { id },
    select: { id: true, sessionId: true, status: true },
  });
};

exports.getSessionBookings = async (sessionId) => {
  return prisma.booking.findMany({
    where: { sessionId },
    include: attendanceBookingInclude,
    orderBy: { bookedAt: 'asc' },
  });
};

exports.markAttendance = async ({ bookingId, status, actorId }) => {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      throw createError('Booking not found', 404);
    }
    if (booking.status !== 'BOOKED') {
      throw createError(`Attendance can only be marked for BOOKED bookings; current status is ${booking.status}`, 409);
    }

    const updatedBooking = await tx.booking.update({
      where: { id: bookingId },
      data: { status },
      include: attendanceBookingInclude,
    });

    await tx.bookingHistory.create({
      data: {
        bookingId,
        actorId,
        action: status === 'ATTENDED' ? 'ATTENDANCE_MARKED' : 'NO_SHOW_MARKED',
        note: `Booking marked as ${status}`,
      },
    });

    return updatedBooking;
  });
};
