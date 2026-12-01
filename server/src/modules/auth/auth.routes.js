const express = require('express');
const router = express.Router();

const authController = require('./auth.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.post('/register', authenticate, authorize('STAFF'), authController.register);
router.post('/login', authController.login);

router.get('/me', authenticate, (req, res) => {
  res.json({
    message: 'Authenticated successfully',
    user: req.user,
  });
});

router.get(
  '/staff-test',
  authenticate,
  authorize('STAFF'),
  (req, res) => {
    res.json({
      message: 'Staff access granted',
      user: req.user,
    });
  }
);

module.exports = router;