const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../database/db');

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// Register new user
exports.register = async (req, res) => {
  try {
    const { email, password, firstName, lastName, username, city, country } = req.body;

    // Check if user already exists
    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email, username]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'User with this email or username already exists'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const result = await query(
      `INSERT INTO users (email, password_hash, first_name, last_name, username, city, country)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, email, first_name, last_name, username, city, country, created_at`,
      [email, hashedPassword, firstName, lastName, username, city, country]
    );

    const user = result.rows[0];

    // Generate token
    const token = generateToken(user.id);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          username: user.username,
          city: user.city,
          country: user.country,
          createdAt: user.created_at
        },
        token
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error registering user',
      error: error.message
    });
  }
};

// Login user
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const result = await query(
      `SELECT id, email, password_hash, first_name, last_name, username, city, country,
              avatar_url, bio, is_verified, reputation_points
       FROM users
       WHERE email = $1 AND is_active = true`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const user = result.rows[0];

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Generate token
    const token = generateToken(user.id);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          username: user.username,
          city: user.city,
          country: user.country,
          avatarUrl: user.avatar_url,
          bio: user.bio,
          isVerified: user.is_verified,
          reputationPoints: user.reputation_points
        },
        token
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Error logging in',
      error: error.message
    });
  }
};

// Apple Sign In
exports.appleSignIn = async (req, res) => {
  try {
    const { identityToken, user: appleUserId, email, fullName } = req.body;

    // In production, you should verify the identityToken with Apple's servers
    // For now, we'll trust the client and create/find user based on apple user ID

    // Check if user already exists with this Apple ID
    let result = await query(
      `SELECT id, email, first_name, last_name, username, city, country,
              avatar_url, bio, is_verified, reputation_points
       FROM users
       WHERE apple_id = $1 AND is_active = true`,
      [appleUserId]
    );

    let userRecord;

    if (result.rows.length > 0) {
      // User exists, log them in
      userRecord = result.rows[0];
    } else {
      // New user - create account
      const firstName = fullName?.givenName || 'User';
      const lastName = fullName?.familyName || '';
      const username = `apple_${appleUserId.substring(0, 10)}`;

      // Create user with Apple ID
      const createResult = await query(
        `INSERT INTO users (email, first_name, last_name, username, apple_id, is_verified, city, country)
         VALUES ($1, $2, $3, $4, $5, true, 'Unknown', 'Unknown')
         RETURNING id, email, first_name, last_name, username, city, country, avatar_url, bio, is_verified, reputation_points`,
        [email || `${appleUserId}@privaterelay.appleid.com`, firstName, lastName, username, appleUserId]
      );

      userRecord = createResult.rows[0];
    }

    // Generate token
    const token = generateToken(userRecord.id);

    // Check if profile needs completion
    const needsProfileCompletion =
      userRecord.first_name === 'User' ||
      !userRecord.last_name ||
      userRecord.city === 'Unknown' ||
      userRecord.country === 'Unknown';

    res.json({
      success: true,
      message: 'Apple sign in successful',
      data: {
        user: {
          id: userRecord.id,
          email: userRecord.email,
          firstName: userRecord.first_name,
          lastName: userRecord.last_name,
          username: userRecord.username,
          city: userRecord.city,
          country: userRecord.country,
          avatarUrl: userRecord.avatar_url,
          bio: userRecord.bio,
          isVerified: userRecord.is_verified,
          reputationPoints: userRecord.reputation_points,
          needsProfileCompletion
        },
        token,
        needsProfileCompletion
      }
    });

  } catch (error) {
    console.error('Apple sign in error:', error);
    res.status(500).json({
      success: false,
      message: 'Error with Apple sign in',
      error: error.message
    });
  }
};

// Get current user profile
exports.getProfile = async (req, res) => {
  try {
    const userId = req.userId; // Set by auth middleware

    const result = await query(
      `SELECT id, email, first_name, last_name, username, city, country,
              avatar_url, cover_photo_url, bio, is_verified, reputation_points, created_at
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = result.rows[0];

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        username: user.username,
        city: user.city,
        country: user.country,
        avatarUrl: user.avatar_url,
        coverPhotoUrl: user.cover_photo_url,
        bio: user.bio,
        isVerified: user.is_verified,
        reputationPoints: user.reputation_points,
        createdAt: user.created_at
      }
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching profile',
      error: error.message
    });
  }
};

// Update user profile
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.userId;
    const { firstName, lastName, bio, city, country } = req.body;

    const result = await query(
      `UPDATE users
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           bio = COALESCE($3, bio),
           city = COALESCE($4, city),
           country = COALESCE($5, country)
       WHERE id = $6
       RETURNING id, email, first_name, last_name, username, city, country, bio, avatar_url, is_verified, reputation_points`,
      [firstName, lastName, bio, city, country, userId]
    );

    const user = result.rows[0];

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          username: user.username,
          city: user.city,
          country: user.country,
          bio: user.bio,
          avatarUrl: user.avatar_url,
          isVerified: user.is_verified,
          reputationPoints: user.reputation_points
        }
      }
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile',
      error: error.message
    });
  }
};

// Reset password
exports.resetPassword = async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    // Find user
    const result = await query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this email address'
      });
    }

    const userId = result.rows[0].id;

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await query(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [hashedPassword, userId]
    );

    res.json({
      success: true,
      message: 'Password reset successfully'
    });

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Error resetting password',
      error: error.message
    });
  }
};

// Delete account
exports.deleteAccount = async (req, res) => {
  try {
    const userId = req.userId; // Set by auth middleware

    // Delete all user-related data in order (respecting foreign keys)
    // 1. Delete posts
    await query('DELETE FROM posts WHERE author_id = $1', [userId]);

    // 2. Delete events created by user
    await query('DELETE FROM events WHERE organizer_id = $1', [userId]);

    // 3. Delete event RSVPs
    await query('DELETE FROM event_participants WHERE user_id = $1', [userId]);

    // 4. Delete group memberships
    await query('DELETE FROM group_members WHERE user_id = $1', [userId]);

    // 5. Delete groups created by user
    await query('DELETE FROM groups WHERE creator_id = $1', [userId]);

    // 6. Delete user's uploads
    await query('DELETE FROM uploads WHERE user_id = $1', [userId]);

    // 7. Delete reputation records
    await query('DELETE FROM user_reputation WHERE user_id = $1', [userId]);

    // 8. Delete follows/connections
    await query('DELETE FROM user_follows WHERE follower_id = $1 OR following_id = $1', [userId]);

    // 9. Finally, delete the user
    await query('DELETE FROM users WHERE id = $1', [userId]);

    res.json({
      success: true,
      message: 'Account and all associated data deleted successfully'
    });

  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting account',
      error: error.message
    });
  }
};
