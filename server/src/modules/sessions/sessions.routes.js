const express = require('express');
const router = express.Router();

const sessionsController = require('./sessions.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.post('/', authenticate, authorize('STAFF'), sessionsController.createSession);
router.post('/recurring', authenticate, authorize('STAFF'), sessionsController.createRecurringSessions);
router.get('/', authenticate, sessionsController.getAllSessions);
router.post('/:id/co-instructors', authenticate, authorize('STAFF'), sessionsController.addCoInstructor);
router.get('/:id/co-instructors', authenticate, authorize('STAFF'), sessionsController.getCoInstructors);
router.delete('/:id/co-instructors/:instructorId', authenticate, authorize('STAFF'), sessionsController.removeCoInstructor);
router.get('/:id', authenticate, sessionsController.getSessionById);
router.put('/:id', authenticate, authorize('STAFF'), sessionsController.updateSession);
router.delete('/:id', authenticate, authorize('STAFF'), sessionsController.deleteSession);

module.exports = router;
