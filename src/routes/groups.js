const express = require('express');
const router = express.Router();
const groupsController = require('../controllers/groupsController');
const authMiddleware = require('../middleware/auth');
const { optionalAuth } = require('../middleware/auth');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');

// Validation rules
const createGroupValidation = [
  body('name').trim().notEmpty().withMessage('Group name is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('membershipPolicy').optional().isIn(['open', 'approval_required', 'invite_only']).withMessage('Invalid membership policy'),
];

const updateGroupValidation = [
  body('name').optional().trim().notEmpty().withMessage('Group name cannot be empty'),
  body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
  body('category').optional().trim().notEmpty().withMessage('Category cannot be empty'),
  body('membershipPolicy').optional().isIn(['open', 'approval_required', 'invite_only']).withMessage('Invalid membership policy'),
];

// Public routes (use optional auth to get userId if logged in)
router.get('/', optionalAuth, groupsController.getGroups);
router.get('/:id', optionalAuth, groupsController.getGroup);
router.get('/:id/members', groupsController.getGroupMembers);

// Protected routes (require authentication)
router.post('/', authMiddleware, createGroupValidation, validate, groupsController.createGroup);
router.put('/:id', authMiddleware, updateGroupValidation, validate, groupsController.updateGroup);
router.delete('/:id', authMiddleware, groupsController.deleteGroup);
router.post('/:id/join', authMiddleware, groupsController.joinGroup);

module.exports = router;
