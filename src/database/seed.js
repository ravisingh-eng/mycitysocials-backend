const { pool } = require('./db');
const bcrypt = require('bcryptjs');

async function seedDatabase() {
  const client = await pool.connect();

  try {
    console.log('🌱 Starting database seeding...\n');

    // Create sample users
    const hashedPassword = await bcrypt.hash('password123', 10);

    const users = await client.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, username, bio, city, country, is_verified, reputation_points)
      VALUES
        ('sarah.miller@example.com', $1, 'Sarah', 'Miller', 'sarahm', 'Passionate about bringing people together through hiking and outdoor activities.', 'Zug', 'Switzerland', true, 850),
        ('alex.chen@example.com', $1, 'Alex', 'Chen', 'alexc', 'Tennis enthusiast and tech professional looking to connect with active people.', 'Zug', 'Switzerland', true, 720),
        ('maria.schmidt@example.com', $1, 'Maria', 'Schmidt', 'marias', 'Art lover and culture enthusiast. Always up for gallery visits and cultural events.', 'Zug', 'Switzerland', true, 580),
        ('john.davis@example.com', $1, 'John', 'Davis', 'johnd', 'Book club organizer and learning enthusiast.', 'Zug', 'Switzerland', true, 450),
        ('emma.wilson@example.com', $1, 'Emma', 'Wilson', 'emmaw', 'Foodie exploring the best restaurants in Zug!', 'Zug', 'Switzerland', false, 320)
      RETURNING id, first_name
    `, [hashedPassword]);

    console.log(`✅ Created ${users.rows.length} users`);

    const userIds = users.rows.map(u => u.id);

    // Create sample events
    const events = await client.query(`
      INSERT INTO events (organizer_id, title, description, category, location, start_time, max_participants)
      VALUES
        ($1, 'Weekend Hiking Trip to Rigi Mountain', 'Join us for a beautiful hike! All fitness levels welcome. We''ll meet at the train station and take the scenic route.', 'outdoor', 'Zug Train Station', NOW() + INTERVAL '3 days', 25),
        ($2, 'Tennis Tournament - Doubles', 'Friendly doubles tournament for all skill levels. Courts are reserved.', 'sports', 'Lakeside Courts', NOW() + INTERVAL '6 days', 16),
        ($5, 'Restaurant Week Meetup', 'Let''s try the new Italian restaurant downtown together!', 'food', 'La Dolce Vita, Zug', NOW() + INTERVAL '8 days', 12),
        ($3, 'Art Gallery Tour - Modern Art', 'Guided tour of the new modern art exhibition.', 'culture', 'Kunsthaus Zug', NOW() + INTERVAL '10 days', 20),
        ($4, 'Book Club - The Alchemist', 'Monthly book discussion. This month we''re reading The Alchemist by Paulo Coelho.', 'learning', 'Starbucks, Zug', NOW() + INTERVAL '13 days', 10)
      RETURNING id, title
    `, userIds);

    console.log(`✅ Created ${events.rows.length} events`);

    const eventIds = events.rows.map(e => e.id);

    // Create event participants
    await client.query(`
      INSERT INTO event_participants (event_id, user_id, status)
      VALUES
        ($1, $2, 'going'),
        ($1, $3, 'going'),
        ($1, $4, 'interested'),
        ($2, $1, 'going'),
        ($2, $5, 'interested'),
        ($3, $2, 'going'),
        ($3, $3, 'going'),
        ($4, $1, 'going'),
        ($5, $2, 'interested')
    `, [...eventIds, ...userIds]);

    console.log('✅ Created event participants');

    // Create sample groups
    const groups = await client.query(`
      INSERT INTO groups (name, description, category, icon, city, created_by)
      VALUES
        ('Zug Hiking Enthusiasts', 'Explore the beautiful trails around Zug and beyond. Weekly hikes for all levels.', 'outdoor', '🏔️', 'Zug', $1),
        ('Zug Foodies', 'Discover the best restaurants, cafes, and culinary experiences in Zug.', 'food', '🍕', 'Zug', $5),
        ('Zug Book Club', 'Monthly book discussions, author meetups, and literary events.', 'culture', '📚', 'Zug', $4),
        ('Zug Tennis Players', 'Friendly matches, tournaments, and social tennis events for all skill levels.', 'sports', '🎾', 'Zug', $2),
        ('Zug Art & Culture', 'Gallery visits, art workshops, and cultural events in and around Zug.', 'culture', '🎨', 'Zug', $3),
        ('Zug Tech Professionals', 'Networking, tech talks, and career development for professionals in tech.', 'professional', '👨‍💻', 'Zug', $2)
      RETURNING id, name
    `, userIds);

    console.log(`✅ Created ${groups.rows.length} groups`);

    const groupIds = groups.rows.map(g => g.id);

    // Create group members
    await client.query(`
      INSERT INTO group_members (group_id, user_id, role)
      VALUES
        ($1, $2, 'admin'),
        ($1, $3, 'member'),
        ($1, $4, 'member'),
        ($2, $5, 'admin'),
        ($2, $1, 'member'),
        ($3, $4, 'admin'),
        ($3, $1, 'member'),
        ($4, $2, 'admin'),
        ($4, $3, 'member'),
        ($5, $3, 'admin'),
        ($5, $1, 'member'),
        ($6, $2, 'admin')
    `, [...groupIds, ...userIds]);

    console.log('✅ Created group members');

    // Create sample intents
    const intents = await client.query(`
      INSERT INTO intents (user_id, title, description, category, location, preferred_time, expires_at)
      VALUES
        ($2, 'Looking for tennis partner this weekend', 'Anyone up for tennis on Saturday morning? Intermediate level, just for fun.', 'sports', 'Zug Lakeside Courts', NOW() + INTERVAL '2 days', NOW() + INTERVAL '5 days'),
        ($1, 'Coffee meetup today?', 'Working from a cafe this afternoon. Anyone want to join for a coffee and chat?', 'social', 'Starbucks, Zug Center', NOW() + INTERVAL '3 hours', NOW() + INTERVAL '8 hours'),
        ($4, 'Study group for German language', 'Looking for 2-3 people to practice German conversation weekly.', 'learning', 'Zug Library', NOW() + INTERVAL '1 day', NOW() + INTERVAL '7 days')
      RETURNING id, title
    `, userIds);

    console.log(`✅ Created ${intents.rows.length} intents`);

    const intentIds = intents.rows.map(i => i.id);

    // Create sample posts (including event shares and intent shares)
    await client.query(`
      INSERT INTO posts (user_id, content, post_type, linked_event_id, linked_intent_id)
      VALUES
        -- Regular text posts
        ($1, 'Beautiful sunset at Zug Lake today! Perfect evening for a walk. 🌅', 'text', NULL, NULL),
        ($2, 'Just finished an amazing tennis match! Looking forward to the tournament next week.', 'text', NULL, NULL),
        ($3, 'The new art exhibition at Kunsthaus is incredible. Highly recommend!', 'text', NULL, NULL),
        ($5, 'Found this hidden gem of a cafe in old town. Best cappuccino in Zug! ☕', 'text', NULL, NULL),

        -- Event share posts
        ($1, 'Organizing this hiking trip! Join us for an adventure! 🏔️', 'event_share', $6, NULL),
        ($2, 'Who''s ready for some tennis? Sign up for the doubles tournament!', 'event_share', $7, NULL),
        ($5, 'Restaurant week is here! Let''s explore Zug''s food scene together 🍝', 'event_share', $8, NULL),
        ($3, 'Don''t miss this amazing art gallery tour!', 'event_share', $9, NULL),
        ($4, 'New book club meeting coming up! All readers welcome 📚', 'event_share', $10, NULL),

        -- Intent share posts
        ($2, 'Looking for a tennis buddy this weekend! 🎾', 'intent_share', NULL, $11),
        ($1, 'Coffee break anyone? Working from downtown today ☕', 'intent_share', NULL, $12),
        ($4, 'Want to practice German together? Starting a study group!', 'intent_share', NULL, $13)
    `, [...userIds, ...eventIds, ...intentIds]);

    console.log('✅ Created sample posts (including event and intent shares)');

    // Create friendships
    await client.query(`
      INSERT INTO friendships (user_id, friend_id, status)
      VALUES
        ($1, $2, 'accepted'),
        ($1, $3, 'accepted'),
        ($2, $3, 'accepted'),
        ($2, $4, 'accepted'),
        ($3, $5, 'accepted'),
        ($1, $4, 'pending')
    `, userIds);

    console.log('✅ Created friendships');

    // Create user interests
    await client.query(`
      INSERT INTO user_interests (user_id, interest)
      VALUES
        ($1, '🏔️ Hiking'),
        ($1, '🎾 Tennis'),
        ($1, '📚 Book Clubs'),
        ($2, '🎾 Tennis'),
        ($2, '👨‍💻 Technology'),
        ($2, '🍕 Foodie'),
        ($3, '🎨 Art & Culture'),
        ($3, '📚 Books'),
        ($4, '📚 Book Clubs'),
        ($4, '🎵 Music'),
        ($5, '🍕 Foodie'),
        ($5, '🎨 Art & Culture')
    `, userIds);

    console.log('✅ Created user interests');

    console.log('\n🎉 Database seeding completed successfully!');

  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run seeding
seedDatabase()
  .then(() => {
    console.log('✨ All done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  });
