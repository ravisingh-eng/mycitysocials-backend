-- Add apple_id column to users table for Apple Sign In support
ALTER TABLE users
ADD COLUMN IF NOT EXISTS apple_id VARCHAR(255) UNIQUE;

-- Create index on apple_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_apple_id ON users(apple_id);

-- Update existing users to allow NULL password_hash (for Apple Sign In users)
ALTER TABLE users
ALTER COLUMN password_hash DROP NOT NULL;
