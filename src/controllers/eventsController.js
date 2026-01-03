const { query } = require('../database/db');

// Get all events
exports.getEvents = async (req, res) => {
  try {
    const { category, city, limit = 20, offset = 0 } = req.query;
    const userId = req.userId; // May be undefined if not authenticated

    let queryText = `
      SELECT
        e.*,
        u.first_name || ' ' || u.last_name as organizer_name,
        u.username as organizer_username,
        COUNT(DISTINCT CASE WHEN ep.status = 'going' THEN ep.user_id END) as attendee_count,
        ${userId ? `user_ep.status as user_rsvp_status` : 'NULL as user_rsvp_status'},
        ${userId ? `CASE WHEN e.organizer_id = $${1} THEN true ELSE false END as is_organizer` : 'false as is_organizer'}
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN event_participants ep ON e.id = ep.event_id
      ${userId ? `LEFT JOIN event_participants user_ep ON e.id = user_ep.event_id AND user_ep.user_id = $${1}` : ''}
      WHERE 1=1
    `;

    const params = [];
    let paramIndex = 1;

    if (userId) {
      params.push(userId);
      paramIndex++;
    }

    if (category) {
      queryText += ` AND e.category = $${paramIndex}`;
      params.push(category);
      paramIndex++;
    }

    if (city) {
      queryText += ` AND e.city ILIKE $${paramIndex}`;
      params.push(`%${city}%`);
      paramIndex++;
    }

    queryText += `
      GROUP BY e.id, u.first_name, u.last_name, u.username${userId ? ', user_ep.status' : ''}
      ORDER BY e.start_time ASC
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
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching events',
      error: error.message
    });
  }
};

// Get single event
exports.getEvent = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(`
      SELECT
        e.*,
        u.first_name || ' ' || u.last_name as organizer_name,
        u.username as organizer_username,
        u.avatar_url as organizer_avatar,
        COUNT(DISTINCT ep.user_id) as attendee_count
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN event_participants ep ON e.id = ep.event_id
      WHERE e.id = $1
      GROUP BY e.id, u.first_name, u.last_name, u.username, u.avatar_url
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching event',
      error: error.message
    });
  }
};

// Create event
exports.createEvent = async (req, res) => {
  try {
    const userId = req.userId; // From auth middleware
    const {
      title,
      description,
      category,
      startTime,
      endTime,
      location,
      address,
      city,
      country,
      maxParticipants,
      isPrivate
    } = req.body;

    const result = await query(`
      INSERT INTO events (
        organizer_id, title, description, category,
        start_time, end_time, location, address,
        city, country, max_participants, is_private
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      userId, title, description, category,
      startTime, endTime, location, address,
      city, country, maxParticipants || null, isPrivate || false
    ]);

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating event',
      error: error.message
    });
  }
};

// Update event
exports.updateEvent = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const {
      title,
      description,
      category,
      startTime,
      endTime,
      location,
      address,
      maxParticipants
    } = req.body;

    // Check if user is the organizer
    const checkResult = await query(
      'SELECT organizer_id FROM events WHERE id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    if (checkResult.rows[0].organizer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this event'
      });
    }

    const result = await query(`
      UPDATE events
      SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        start_time = COALESCE($4, start_time),
        end_time = COALESCE($5, end_time),
        location = COALESCE($6, location),
        address = COALESCE($7, address),
        max_participants = COALESCE($8, max_participants)
      WHERE id = $9
      RETURNING *
    `, [title, description, category, startTime, endTime, location, address, maxParticipants, id]);

    res.json({
      success: true,
      message: 'Event updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating event',
      error: error.message
    });
  }
};

// Delete event
exports.deleteEvent = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    // Check if user is the organizer
    const checkResult = await query(
      'SELECT organizer_id FROM events WHERE id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    if (checkResult.rows[0].organizer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this event'
      });
    }

    await query('DELETE FROM events WHERE id = $1', [id]);

    res.json({
      success: true,
      message: 'Event deleted successfully'
    });

  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting event',
      error: error.message
    });
  }
};

// RSVP to event
exports.rsvpEvent = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const { status } = req.body; // 'going', 'interested', 'not_going'

    // Check if event exists
    const eventResult = await query(
      'SELECT id, max_participants FROM events WHERE id = $1',
      [id]
    );

    if (eventResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    const event = eventResult.rows[0];

    // If status is 'not_going', delete the participant record
    if (status === 'not_going') {
      await query(
        'DELETE FROM event_participants WHERE event_id = $1 AND user_id = $2',
        [id, userId]
      );

      return res.json({
        success: true,
        message: 'RSVP withdrawn successfully'
      });
    }

    // Check if max participants reached (only for 'going' status)
    if (status === 'going' && event.max_participants) {
      const countResult = await query(
        `SELECT COUNT(*) as count
         FROM event_participants
         WHERE event_id = $1 AND status = 'going' AND user_id != $2`,
        [id, userId]
      );

      if (parseInt(countResult.rows[0].count) >= event.max_participants) {
        return res.status(400).json({
          success: false,
          message: 'Event is full'
        });
      }
    }

    // Upsert participant status
    const result = await query(`
      INSERT INTO event_participants (event_id, user_id, status)
      VALUES ($1, $2, $3)
      ON CONFLICT (event_id, user_id)
      DO UPDATE SET status = $3
      RETURNING *
    `, [id, userId, status]);

    res.json({
      success: true,
      message: 'RSVP updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('RSVP event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating RSVP',
      error: error.message
    });
  }
};

// Get event participants
exports.getEventParticipants = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(`
      SELECT
        ep.*,
        u.first_name,
        u.last_name,
        u.username,
        u.avatar_url
      FROM event_participants ep
      JOIN users u ON ep.user_id = u.id
      WHERE ep.event_id = $1
      ORDER BY ep.created_at DESC
    `, [id]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Get participants error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching participants',
      error: error.message
    });
  }
};
