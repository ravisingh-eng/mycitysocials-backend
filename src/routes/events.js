const express = require('express');
const router = express.Router();
const eventsController = require('../controllers/eventsController');
const authMiddleware = require('../middleware/auth');
const { optionalAuth } = require('../middleware/auth');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');

// Validation rules
const createEventValidation = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('startTime').isISO8601().withMessage('Valid start time is required'),
  body('endTime').optional().isISO8601().withMessage('Valid end time required'),
  body('location').trim().notEmpty().withMessage('Location is required'),
  body('city').trim().notEmpty().withMessage('City is required'),
  body('country').trim().notEmpty().withMessage('Country is required'),
  body('maxParticipants').optional().isInt({ min: 1 }).withMessage('Max participants must be positive'),
];

const updateEventValidation = [
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
  body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
  body('category').optional().trim().notEmpty().withMessage('Category cannot be empty'),
  body('startTime').optional().isISO8601().withMessage('Valid start time is required'),
  body('endTime').optional().isISO8601().withMessage('Valid end time required'),
  body('location').optional().trim().notEmpty().withMessage('Location cannot be empty'),
  body('maxParticipants').optional().isInt({ min: 1 }).withMessage('Max participants must be positive'),
];

const rsvpValidation = [
  body('status')
    .isIn(['going', 'interested', 'not_going'])
    .withMessage('Status must be going, interested, or not_going'),
];

// Public routes (use optional auth to get userId if logged in)
router.get('/', optionalAuth, eventsController.getEvents);
router.get('/:id', optionalAuth, eventsController.getEvent);
router.get('/:id/participants', eventsController.getEventParticipants);

// Protected routes (require authentication)
router.post('/', authMiddleware, createEventValidation, validate, eventsController.createEvent);
router.put('/:id', authMiddleware, updateEventValidation, validate, eventsController.updateEvent);
router.delete('/:id', authMiddleware, eventsController.deleteEvent);
router.post('/:id/rsvp', authMiddleware, rsvpValidation, validate, eventsController.rsvpEvent);

module.exports = router;
