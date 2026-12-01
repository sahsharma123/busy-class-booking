const express = require('express');
const router = express.Router();
const instructorsController = require('./instructors.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.use(authenticate, authorize('STAFF'));

router.get('/', instructorsController.getAllInstructors);
router.get('/:id', instructorsController.getInstructorById);
router.post('/', instructorsController.createInstructor);
router.put('/:id', instructorsController.updateInstructor);

module.exports = router;
