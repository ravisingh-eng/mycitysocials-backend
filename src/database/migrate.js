const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function runMigration() {
  const client = await pool.connect();

  try {
    console.log('🚀 Starting database migration...\n');

    // Read the schema file
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    // Execute the schema
    await client.query(schema);

    console.log('✅ Database schema created successfully!\n');
    console.log('📊 Tables created:');
    console.log('   - users');
    console.log('   - events');
    console.log('   - event_participants');
    console.log('   - intents');
    console.log('   - intent_responses');
    console.log('   - groups');
    console.log('   - group_members');
    console.log('   - posts');
    console.log('   - comments');
    console.log('   - reactions');
    console.log('   - friendships');
    console.log('   - notifications');
    console.log('   - reviews');
    console.log('   - messages');
    console.log('   - user_interests');
    console.log('   - reputation_history\n');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run migration
runMigration()
  .then(() => {
    console.log('🎉 Migration completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
