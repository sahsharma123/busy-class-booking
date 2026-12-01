const express = require('express');
const cors = require('cors');
const authRoutes = require('./modules/auth/auth.routes');


const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);

// Health check route
app.get('/', (req, res) => {
  res.json({
    message: 'BUSY Class Booking API is running!',
  });
});

module.exports = app;