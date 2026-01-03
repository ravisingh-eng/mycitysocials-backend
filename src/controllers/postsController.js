const { query } = require('../database/db');

// Get feed (all posts)
exports.getFeed = async (req, res) => {
  try {
    const { limit = 20, offset = 0, type } = req.query;
    const userId = req.userId; // May be undefined if not authenticated

    // Get current user's city for location-based filtering
    let userCity = null;
    if (userId) {
      const userResult = await query('SELECT city FROM users WHERE id = $1', [userId]);
      if (userResult.rows.length > 0) {
        userCity = userResult.rows[0].city;
      }
    }

    let queryText = `
      SELECT
        p.*,
        u.first_name,
        u.last_name,
        u.username,
        u.avatar_url,
        u.city as user_city,
        g.name as group_name,
        g.city as group_city,
        e.title as event_title,
        e.category as event_category,
        e.start_time as event_start_time,
        e.location as event_location,
        i.title as intent_title,
        i.category as intent_category,
        i.location as intent_location,
        COUNT(DISTINCT r.id) as like_count,
        COUNT(DISTINCT c.id) as comment_count,
        ${userId ? `user_r.id IS NOT NULL as user_has_liked` : 'false as user_has_liked'}
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN groups g ON p.group_id = g.id
      LEFT JOIN events e ON p.linked_event_id = e.id
      LEFT JOIN intents i ON p.linked_intent_id = i.id
      LEFT JOIN reactions r ON p.id = r.post_id
      LEFT JOIN comments c ON p.id = c.post_id
      ${userId ? `LEFT JOIN reactions user_r ON p.id = user_r.post_id AND user_r.user_id = $${1}` : ''}
      WHERE 1=1
    `;

    const params = [];
    let paramIndex = 1;

    if (userId) {
      params.push(userId);
      paramIndex++;
    }

    // Filter by user's city if authenticated
    // Show posts from users in the same city OR groups/events/intents in the same city
    if (userCity) {
      queryText += ` AND (
        u.city = $${paramIndex}
        OR g.city = $${paramIndex}
        OR e.location ILIKE $${paramIndex + 1}
        OR i.location ILIKE $${paramIndex + 1}
      )`;
      params.push(userCity);
      params.push(`%${userCity}%`);
      paramIndex += 2;
    }

    // Filter by post type if specified
    if (type) {
      queryText += ` AND p.post_type = $${paramIndex}`;
      params.push(type);
      paramIndex++;
    }

    queryText += `
      GROUP BY p.id, u.id, g.id, e.id, i.id${userId ? ', user_r.id' : ''}
      ORDER BY p.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limit, offset);

    const result = await query(queryText, params);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: result.rows.length
      }
    });

  } catch (error) {
    console.error('Get feed error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feed',
      error: error.message
    });
  }
};

// Get single post
exports.getPost = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await query(`
      SELECT
        p.*,
        u.first_name,
        u.last_name,
        u.username,
        u.avatar_url,
        g.name as group_name,
        e.title as event_title,
        e.category as event_category,
        e.start_time as event_start_time,
        e.location as event_location,
        i.title as intent_title,
        i.category as intent_category,
        COUNT(DISTINCT r.id) as like_count,
        COUNT(DISTINCT c.id) as comment_count,
        ${userId ? `user_r.id IS NOT NULL as user_has_liked` : 'false as user_has_liked'}
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN groups g ON p.group_id = g.id
      LEFT JOIN events e ON p.linked_event_id = e.id
      LEFT JOIN intents i ON p.linked_intent_id = i.id
      LEFT JOIN reactions r ON p.id = r.post_id
      LEFT JOIN comments c ON p.id = c.post_id
      ${userId ? `LEFT JOIN reactions user_r ON p.id = user_r.post_id AND user_r.user_id = $${userId ? 2 : 1}` : ''}
      WHERE p.id = $1
      GROUP BY p.id, u.id, g.id, e.id, i.id${userId ? ', user_r.id' : ''}
    `, userId ? [id, userId] : [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching post',
      error: error.message
    });
  }
};

// Create post
exports.createPost = async (req, res) => {
  try {
    const userId = req.userId;
    const {
      content,
      imageUrl,
      postType,
      groupId,
      linkedEventId,
      linkedIntentId
    } = req.body;

    const result = await query(`
      INSERT INTO posts (
        user_id, content, image_url, post_type, group_id, linked_event_id, linked_intent_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [userId, content, imageUrl, postType || 'text', groupId, linkedEventId, linkedIntentId]);

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating post',
      error: error.message
    });
  }
};

// Update post
exports.updatePost = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const { content, imageUrl } = req.body;

    // Check if user owns the post
    const postCheck = await query(
      'SELECT user_id FROM posts WHERE id = $1',
      [id]
    );

    if (postCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (postCheck.rows[0].user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own posts'
      });
    }

    const result = await query(`
      UPDATE posts
      SET
        content = COALESCE($1, content),
        image_url = COALESCE($2, image_url),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `, [content, imageUrl, id]);

    res.json({
      success: true,
      message: 'Post updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Update post error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating post',
      error: error.message
    });
  }
};

// Delete post
exports.deletePost = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    // Check if user owns the post
    const postCheck = await query(
      'SELECT user_id FROM posts WHERE id = $1',
      [id]
    );

    if (postCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (postCheck.rows[0].user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own posts'
      });
    }

    await query('DELETE FROM posts WHERE id = $1', [id]);

    res.json({
      success: true,
      message: 'Post deleted successfully'
    });

  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting post',
      error: error.message
    });
  }
};

// Like/Unlike post
exports.likePost = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    // Check if post exists
    const postResult = await query('SELECT * FROM posts WHERE id = $1', [id]);

    if (postResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Check if already liked
    const likeCheck = await query(
      'SELECT * FROM reactions WHERE post_id = $1 AND user_id = $2',
      [id, userId]
    );

    if (likeCheck.rows.length > 0) {
      // Already liked, so unlike
      await query(
        'DELETE FROM reactions WHERE post_id = $1 AND user_id = $2',
        [id, userId]
      );

      return res.json({
        success: true,
        message: 'Post unliked',
        action: 'unliked'
      });
    }

    // Like the post
    await query(
      'INSERT INTO reactions (post_id, user_id, reaction_type) VALUES ($1, $2, $3)',
      [id, userId, 'like']
    );

    res.json({
      success: true,
      message: 'Post liked',
      action: 'liked'
    });

  } catch (error) {
    console.error('Like post error:', error);
    res.status(500).json({
      success: false,
      message: 'Error liking post',
      error: error.message
    });
  }
};

// Get comments for a post
exports.getPostComments = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(`
      SELECT
        c.*,
        u.first_name,
        u.last_name,
        u.username,
        u.avatar_url
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.post_id = $1
      ORDER BY c.created_at ASC
    `, [id]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching comments',
      error: error.message
    });
  }
};

// Add comment to post
exports.addComment = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const { content } = req.body;

    // Check if post exists
    const postResult = await query('SELECT * FROM posts WHERE id = $1', [id]);

    if (postResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    const result = await query(`
      INSERT INTO comments (post_id, user_id, content)
      VALUES ($1, $2, $3)
      RETURNING *
    `, [id, userId, content]);

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding comment',
      error: error.message
    });
  }
};

// Get user's posts
exports.getUserPosts = async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 20, offset = 0 } = req.query;
    const currentUserId = req.userId;

    const result = await query(`
      SELECT
        p.*,
        u.first_name,
        u.last_name,
        u.username,
        u.avatar_url,
        g.name as group_name,
        COUNT(DISTINCT r.id) as like_count,
        COUNT(DISTINCT c.id) as comment_count,
        ${currentUserId ? `user_r.id IS NOT NULL as user_has_liked` : 'false as user_has_liked'}
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN groups g ON p.group_id = g.id
      LEFT JOIN reactions r ON p.id = r.post_id
      LEFT JOIN comments c ON p.id = c.post_id
      ${currentUserId ? `LEFT JOIN reactions user_r ON p.id = user_r.post_id AND user_r.user_id = $${currentUserId ? 2 : 1}` : ''}
      WHERE p.user_id = $1
      GROUP BY p.id, u.id, g.id${currentUserId ? ', user_r.id' : ''}
      ORDER BY p.created_at DESC
      LIMIT $${currentUserId ? 3 : 2} OFFSET $${currentUserId ? 4 : 3}
    `, currentUserId ? [userId, currentUserId, limit, offset] : [userId, limit, offset]);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: result.rows.length
      }
    });

  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user posts',
      error: error.message
    });
  }
};
