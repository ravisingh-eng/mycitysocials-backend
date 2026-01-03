const express = require('express');
const router = express.Router();
const postsController = require('../controllers/postsController');
const authMiddleware = require('../middleware/auth');
const { optionalAuth } = require('../middleware/auth');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');

// Validation rules
const createPostValidation = [
  body('content').optional().trim(),
  body('imageUrl').optional().isURL().withMessage('Invalid image URL'),
  body('postType').optional().isIn(['text', 'photo', 'event_share', 'intent_share']).withMessage('Invalid post type'),
  body('groupId').optional().isUUID().withMessage('Invalid group ID'),
  body('linkedEventId').optional().isUUID().withMessage('Invalid event ID'),
  body('linkedIntentId').optional().isUUID().withMessage('Invalid intent ID'),
];

const updatePostValidation = [
  body('content').optional().trim(),
  body('imageUrl').optional().isURL().withMessage('Invalid image URL'),
];

const commentValidation = [
  body('content').trim().notEmpty().withMessage('Comment content is required'),
];

// Public routes (use optional auth to get userId if logged in)
router.get('/', optionalAuth, postsController.getFeed);
router.get('/:id', optionalAuth, postsController.getPost);
router.get('/:id/comments', postsController.getPostComments);
router.get('/user/:userId', optionalAuth, postsController.getUserPosts);

// Protected routes (require authentication)
router.post('/', authMiddleware, createPostValidation, validate, postsController.createPost);
router.put('/:id', authMiddleware, updatePostValidation, validate, postsController.updatePost);
router.delete('/:id', authMiddleware, postsController.deletePost);
router.post('/:id/like', authMiddleware, postsController.likePost);
router.post('/:id/comments', authMiddleware, commentValidation, validate, postsController.addComment);

module.exports = router;
