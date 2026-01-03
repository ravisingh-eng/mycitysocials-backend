const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  host: 'localhost',
  port: 5433,
  database: 'mycitysocials_dev',
  user: 'mycitysocials',
  password: 'dev_password_123',
});

async function addTestUsers() {
  const client = await pool.connect();
  
  try {
    console.log('🌱 Adding 15 test users...\n');
    
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    const users = await client.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, username, bio, city, country, is_verified, reputation_points)
      VALUES
        ('michael.brown@example.com', $1, 'Michael', 'Brown', 'mikeb', 'Software engineer passionate about web development and coffee.', 'Zurich', 'Switzerland', true, 650),
        ('lisa.anderson@example.com', $1, 'Lisa', 'Anderson', 'lisaa', 'Yoga instructor and wellness coach. Love hiking and meditation.', 'Lucerne', 'Switzerland', true, 720),
        ('david.martinez@example.com', $1, 'David', 'Martinez', 'davidm', 'Entrepreneur and startup enthusiast. Always looking for the next big idea.', 'Zug', 'Switzerland', true, 890),
        ('sophia.taylor@example.com', $1, 'Sophia', 'Taylor', 'sophiat', 'Marketing professional with a passion for photography and travel.', 'Geneva', 'Switzerland', true, 540),
        ('james.wilson@example.com', $1, 'James', 'Wilson', 'jamesw', 'Cyclist and outdoor adventure seeker. Exploring Swiss trails!', 'Zug', 'Switzerland', true, 680),
        ('olivia.garcia@example.com', $1, 'Olivia', 'Garcia', 'oliviag', 'Chef and food blogger. Sharing recipes and restaurant reviews.', 'Zug', 'Switzerland', false, 420),
        ('daniel.lee@example.com', $1, 'Daniel', 'Lee', 'daniell', 'Finance professional and running enthusiast. Marathon runner.', 'Zurich', 'Switzerland', true, 590),
        ('emily.clark@example.com', $1, 'Emily', 'Clark', 'emilyc', 'Artist and illustrator. Love painting landscapes and portraits.', 'Zug', 'Switzerland', true, 770),
        ('ryan.rodriguez@example.com', $1, 'Ryan', 'Rodriguez', 'ryanr', 'Music producer and DJ. Looking for collaborators and gigs.', 'Zurich', 'Switzerland', true, 510),
        ('jessica.moore@example.com', $1, 'Jessica', 'Moore', 'jessicam', 'Fitness trainer and nutrition coach. Helping people achieve their goals.', 'Zug', 'Switzerland', true, 830),
        ('kevin.thomas@example.com', $1, 'Kevin', 'Thomas', 'kevint', 'Photographer specializing in nature and wildlife photography.', 'Lucerne', 'Switzerland', true, 620),
        ('amanda.jackson@example.com', $1, 'Amanda', 'Jackson', 'amandaj', 'Teacher and book lover. Running a local book club.', 'Zug', 'Switzerland', true, 480),
        ('brian.white@example.com', $1, 'Brian', 'White', 'brianw', 'Tech consultant and gadget enthusiast. Always testing new tech.', 'Zurich', 'Switzerland', true, 710),
        ('nicole.harris@example.com', $1, 'Nicole', 'Harris', 'nicoleh', 'Environmental scientist working on sustainability projects.', 'Zug', 'Switzerland', true, 640),
        ('christopher.martin@example.com', $1, 'Christopher', 'Martin', 'chrism', 'Architect with a passion for modern design and urban planning.', 'Geneva', 'Switzerland', true, 560)
      RETURNING id, first_name, last_name, email, username
    `, [hashedPassword]);
    
    console.log('✅ Created users:');
    users.rows.forEach(user => {
      console.log(`   - ${user.first_name} ${user.last_name} (${user.username}) - ${user.email}`);
    });
    
    console.log(`\n🎉 Successfully added ${users.rows.length} test users!`);
    console.log('\nAll users can login with password: password123');
    
  } catch (error) {
    console.error('❌ Error adding users:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

addTestUsers()
  .then(() => {
    console.log('\n✨ All done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Failed:', error);
    process.exit(1);
  });
