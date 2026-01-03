const { query } = require('../database/db');

// Get all groups
exports.getGroups = async (req, res) => {
  try {
    const { category, limit = 20, offset = 0 } = req.query;
    const userId = req.userId; // May be undefined if not authenticated

    let queryText = `
      SELECT
        g.*,
        COUNT(DISTINCT gm.user_id) as member_count,
        ${userId ? `user_gm.role as user_role` : 'NULL as user_role'},
        ${userId ? `CASE WHEN user_gm.user_id IS NOT NULL THEN true ELSE false END as is_member` : 'false as is_member'}
      FROM groups g
      LEFT JOIN group_members gm ON g.id = gm.group_id
      ${userId ? `LEFT JOIN group_members user_gm ON g.id = user_gm.group_id AND user_gm.user_id = $${1}` : ''}
      WHERE 1=1
    `;

    const params = [];
    let paramIndex = 1;

    if (userId) {
      params.push(userId);
      paramIndex++;
    }

    if (category) {
      queryText += ` AND g.category = $${paramIndex}`;
      params.push(category);
      paramIndex++;
    }

    queryText += `
      GROUP BY g.id${userId ? ', user_gm.role, user_gm.user_id' : ''}
      ORDER BY member_count DESC, g.created_at DESC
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
    console.error('Get groups error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching groups',
      error: error.message
    });
  }
};

// Get single group
exports.getGroup = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await query(`
      SELECT
        g.*,
        COUNT(DISTINCT gm.user_id) as member_count,
        ${userId ? `user_gm.role as user_role` : 'NULL as user_role'},
        ${userId ? `CASE WHEN user_gm.user_id IS NOT NULL THEN true ELSE false END as is_member` : 'false as is_member'}
      FROM groups g
      LEFT JOIN group_members gm ON g.id = gm.group_id
      ${userId ? `LEFT JOIN group_members user_gm ON g.id = user_gm.group_id AND user_gm.user_id = $${userId ? 2 : 1}` : ''}
      WHERE g.id = $1
      GROUP BY g.id${userId ? ', user_gm.role, user_gm.user_id' : ''}
    `, userId ? [id, userId] : [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Get group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching group',
      error: error.message
    });
  }
};

// Create group
exports.createGroup = async (req, res) => {
  try {
    const userId = req.userId;
    const {
      name,
      description,
      category,
      isPrivate,
      membershipPolicy
    } = req.body;

    // Create the group
    const groupResult = await query(`
      INSERT INTO groups (
        name, description, category, is_private, membership_policy
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [name, description, category, isPrivate || false, membershipPolicy || 'open']);

    const group = groupResult.rows[0];

    // Add creator as admin member
    await query(`
      INSERT INTO group_members (group_id, user_id, role)
      VALUES ($1, $2, 'admin')
    `, [group.id, userId]);

    res.status(201).json({
      success: true,
      message: 'Group created successfully',
      data: group
    });

  } catch (error) {
    console.error('Create group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating group',
      error: error.message
    });
  }
};

// Update group
exports.updateGroup = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const {
      name,
      description,
      category,
      isPrivate,
      membershipPolicy
    } = req.body;

    // Check if user is admin
    const memberCheck = await query(
      'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
      [id, userId]
    );

    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You must be a group admin to update this group'
      });
    }

    const result = await query(`
      UPDATE groups
      SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        is_private = COALESCE($4, is_private),
        membership_policy = COALESCE($5, membership_policy),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $6
      RETURNING *
    `, [name, description, category, isPrivate, membershipPolicy, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    res.json({
      success: true,
      message: 'Group updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Update group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating group',
      error: error.message
    });
  }
};

// Delete group
exports.deleteGroup = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    // Check if user is admin
    const memberCheck = await query(
      'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
      [id, userId]
    );

    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You must be a group admin to delete this group'
      });
    }

    await query('DELETE FROM groups WHERE id = $1', [id]);

    res.json({
      success: true,
      message: 'Group deleted successfully'
    });

  } catch (error) {
    console.error('Delete group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting group',
      error: error.message
    });
  }
};

// Join/leave group
exports.joinGroup = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    // Check if group exists
    const groupResult = await query('SELECT * FROM groups WHERE id = $1', [id]);

    if (groupResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    const group = groupResult.rows[0];

    // Check if already a member
    const memberCheck = await query(
      'SELECT * FROM group_members WHERE group_id = $1 AND user_id = $2',
      [id, userId]
    );

    if (memberCheck.rows.length > 0) {
      // Already a member, so leave the group
      await query(
        'DELETE FROM group_members WHERE group_id = $1 AND user_id = $2',
        [id, userId]
      );

      return res.json({
        success: true,
        message: 'Left group successfully',
        action: 'left'
      });
    }

    // Join the group
    const role = group.membership_policy === 'approval_required' ? 'pending' : 'member';

    await query(
      'INSERT INTO group_members (group_id, user_id, role) VALUES ($1, $2, $3)',
      [id, userId, role]
    );

    res.json({
      success: true,
      message: role === 'pending' ? 'Join request sent' : 'Joined group successfully',
      action: 'joined',
      role: role
    });

  } catch (error) {
    console.error('Join group error:', error);
    res.status(500).json({
      success: false,
      message: 'Error joining group',
      error: error.message
    });
  }
};

// Get group members
exports.getGroupMembers = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(`
      SELECT
        gm.*,
        u.first_name,
        u.last_name,
        u.username,
        u.avatar_url
      FROM group_members gm
      JOIN users u ON gm.user_id = u.id
      WHERE gm.group_id = $1
      ORDER BY
        CASE gm.role
          WHEN 'admin' THEN 1
          WHEN 'moderator' THEN 2
          WHEN 'member' THEN 3
          WHEN 'pending' THEN 4
        END,
        gm.joined_at DESC
    `, [id]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Get group members error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching group members',
      error: error.message
    });
  }
};
