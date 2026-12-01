const express = require('express');
const router = express.Router();

const membersController = require('./members.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');

router.use(authenticate, authorize('STAFF'));

router.post('/', membersController.createMember);
router.get('/', membersController.getAllMembers);
router.get('/:id', membersController.getMemberById);
router.put('/:id', membersController.updateMember);

module.exports = router;
