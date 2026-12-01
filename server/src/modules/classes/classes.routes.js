const express = require('express');
const router = express.Router();

const classesController = require('./classes.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.post(
  '/',
  authenticate,
  authorize('STAFF'),
  classesController.createClass
);

router.get(
  '/',
  authenticate,
  authorize('STAFF'),
  classesController.getAllClasses
);

// Update a class
router.put(
  '/:id',
  authenticate,
  authorize('STAFF'),
  classesController.updateClass
);

// Archive a class
router.patch(
  '/:id/archive',
  authenticate,
  authorize('STAFF'),
  classesController.archiveClass
);

// Get archived classes
router.get(
  '/archived',
  authenticate,
  authorize('STAFF'),
  classesController.getArchivedClasses
);

// Restore an archived class
router.patch(
  '/:id/restore',
  authenticate,
  authorize('STAFF'),
  classesController.restoreClass
);

module.exports = router;