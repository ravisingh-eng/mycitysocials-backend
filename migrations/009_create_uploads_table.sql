-- Create uploads table for file management
CREATE TABLE IF NOT EXISTS uploads (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_path VARCHAR(500) NOT NULL,
  file_type VARCHAR(100),
  category VARCHAR(50) NOT NULL DEFAULT 'posts', -- profiles, posts, events, groups
  related_id INTEGER, -- ID of the related entity (post_id, event_id, etc.)
  file_size INTEGER,
  original_name VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX idx_uploads_user_id ON uploads(user_id);
CREATE INDEX idx_uploads_category ON uploads(category);
CREATE INDEX idx_uploads_related_id ON uploads(related_id);

-- Add image_url column to users table for profile pictures
ALTER TABLE users ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);

-- Add image_url column to posts table
ALTER TABLE posts ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);

-- Add image_url column to events table
ALTER TABLE events ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);

-- Add image_url column to groups table
ALTER TABLE groups ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);
