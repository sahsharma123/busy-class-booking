const express = require('express');
const cors = require('cors');

const authRoutes = require('./modules/auth/auth.routes');
const classesRoutes = require('./modules/classes/classes.routes');
const membersRoutes = require('./modules/members/members.routes');
const sessionsRoutes = require('./modules/sessions/sessions.routes');
const bookingsRoutes = require('./modules/bookings/bookings.routes');
const attendanceRoutes = require('./modules/attendance/attendance.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const alertsRoutes = require('./modules/alerts/alerts.routes');
const instructorsRoutes = require('./modules/instructors/instructors.routes');

const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : [];

const app = express();

// Middleware
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  },
}));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/classes', classesRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/sessions', sessionsRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/alerts', alertsRoutes);
app.use('/api/instructors', instructorsRoutes);


// Health check route
app.get('/', (req, res) => {
  res.json({
    message: 'BUSY Class Booking API is running!',
  });
});

module.exports = app;
