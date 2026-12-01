const express = require('express');
const cors = require('cors');

const authRoutes = require('./modules/auth/auth.routes');
const classesRoutes = require('./modules/classes/classes.routes');
const membersRoutes = require('./modules/members/members.routes');


const app = express();

// Middleware
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/classes', classesRoutes);
app.use('/api/members', membersRoutes);


// Health check route
app.get('/', (req, res) => {
  res.json({
    message: 'BUSY Class Booking API is running!',
  });
});

module.exports = app;
