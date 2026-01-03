const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');
const authMiddleware = require('../middleware/auth');
const upload = require('../middleware/upload');

// Upload single image
router.post(
  '/image',
  authMiddleware,
  upload.single('image'),
  uploadController.uploadImage
);

// Upload multiple images (up to 5)
router.post(
  '/images',
  authMiddleware,
  upload.array('images', 5),
  uploadController.uploadMultipleImages
);

// Delete an upload
router.delete('/:id', authMiddleware, uploadController.deleteUpload);

// Get user's uploads
router.get('/my-uploads', authMiddleware, uploadController.getUserUploads);

module.exports = router;
