const express = require('express');
const router = express.Router();

const sessionsController = require('./sessions.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.post('/', authenticate, authorize('STAFF'), sessionsController.createSession);
router.get('/', authenticate, sessionsController.getAllSessions);
router.get('/:id', authenticate, sessionsController.getSessionById);
router.put('/:id', authenticate, authorize('STAFF'), sessionsController.updateSession);
router.delete('/:id', authenticate, authorize('STAFF'), sessionsController.deleteSession);

module.exports = router;
