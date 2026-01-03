const pool = require('../database/db');
const path = require('path');
const fs = require('fs');

// Upload a single image
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const { category = 'posts', relatedId } = req.body;
    const userId = req.userId;

    // Construct the file URL
    const fileUrl = `/uploads/${category}/${req.file.filename}`;

    // Store file metadata in database
    const result = await pool.query(
      `INSERT INTO uploads (user_id, file_path, file_type, category, related_id, file_size, original_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        userId,
        fileUrl,
        req.file.mimetype,
        category,
        relatedId || null,
        req.file.size,
        req.file.originalname
      ]
    );

    res.json({
      success: true,
      data: {
        id: result.rows[0].id,
        url: fileUrl,
        filename: req.file.filename,
        size: req.file.size,
        type: req.file.mimetype
      },
      message: 'File uploaded successfully'
    });
  } catch (error) {
    console.error('Upload error:', error);

    // Delete uploaded file if database insert fails
    if (req.file && req.file.path) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error deleting file:', err);
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to upload file',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Upload multiple images
exports.uploadMultipleImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    const { category = 'posts', relatedId } = req.body;
    const userId = req.userId;

    const uploadedFiles = [];

    for (const file of req.files) {
      const fileUrl = `/uploads/${category}/${file.filename}`;

      const result = await pool.query(
        `INSERT INTO uploads (user_id, file_path, file_type, category, related_id, file_size, original_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          userId,
          fileUrl,
          file.mimetype,
          category,
          relatedId || null,
          file.size,
          file.originalname
        ]
      );

      uploadedFiles.push({
        id: result.rows[0].id,
        url: fileUrl,
        filename: file.filename,
        size: file.size,
        type: file.mimetype
      });
    }

    res.json({
      success: true,
      data: uploadedFiles,
      message: `${uploadedFiles.length} file(s) uploaded successfully`
    });
  } catch (error) {
    console.error('Upload error:', error);

    // Delete uploaded files if database insert fails
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        fs.unlink(file.path, (err) => {
          if (err) console.error('Error deleting file:', err);
        });
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to upload files',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Delete an uploaded file
exports.deleteUpload = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    // Get file info
    const fileResult = await pool.query(
      'SELECT * FROM uploads WHERE id = $1',
      [id]
    );

    if (fileResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    const file = fileResult.rows[0];

    // Check ownership
    if (file.user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this file'
      });
    }

    // Delete from database
    await pool.query('DELETE FROM uploads WHERE id = $1', [id]);

    // Delete physical file
    const filePath = path.join(__dirname, '../../', file.file_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.json({
      success: true,
      message: 'File deleted successfully'
    });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete file',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get user's uploads
exports.getUserUploads = async (req, res) => {
  try {
    const userId = req.userId;
    const { category, limit = 50, offset = 0 } = req.query;

    let query = 'SELECT * FROM uploads WHERE user_id = $1';
    const params = [userId];

    if (category) {
      query += ' AND category = $2';
      params.push(category);
    }

    query += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(limit, offset);

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get uploads error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch uploads',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
