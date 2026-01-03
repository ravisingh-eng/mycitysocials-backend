-- Delete existing posts to avoid conflicts
DELETE FROM posts;

-- Get user IDs (assuming seed data exists)
DO $$
DECLARE
  sarah_id UUID;
  alex_id UUID;
  maria_id UUID;
  john_id UUID;
  emma_id UUID;
  event1_id UUID;
  event2_id UUID;
  event3_id UUID;
  event4_id UUID;
  event5_id UUID;
  intent1_id UUID;
  intent2_id UUID;
  intent3_id UUID;
BEGIN
  -- Get user IDs
  SELECT id INTO sarah_id FROM users WHERE email = 'sarah.miller@example.com';
  SELECT id INTO alex_id FROM users WHERE email = 'alex.chen@example.com';
  SELECT id INTO maria_id FROM users WHERE email = 'maria.schmidt@example.com';
  SELECT id INTO john_id FROM users WHERE email = 'john.davis@example.com';
  SELECT id INTO emma_id FROM users WHERE email = 'emma.wilson@example.com';
  
  -- Get event IDs
  SELECT id INTO event1_id FROM events WHERE title LIKE '%Rigi Mountain%';
  SELECT id INTO event2_id FROM events WHERE title LIKE '%Tennis Tournament%';
  SELECT id INTO event3_id FROM events WHERE title LIKE '%Restaurant Week%';
  SELECT id INTO event4_id FROM events WHERE title LIKE '%Art Gallery%';
  SELECT id INTO event5_id FROM events WHERE title LIKE '%Book Club%';
  
  -- Get intent IDs
  SELECT id INTO intent1_id FROM intents WHERE title LIKE '%tennis partner%';
  SELECT id INTO intent2_id FROM intents WHERE title LIKE '%Coffee meetup%';
  SELECT id INTO intent3_id FROM intents WHERE title LIKE '%Study group%';
  
  -- Insert posts
  INSERT INTO posts (user_id, content, post_type, linked_event_id, linked_intent_id) VALUES
    -- Regular text posts
    (sarah_id, 'Beautiful sunset at Zug Lake today! Perfect evening for a walk. 🌅', 'text', NULL, NULL),
    (alex_id, 'Just finished an amazing tennis match! Looking forward to the tournament next week.', 'text', NULL, NULL),
    (maria_id, 'The new art exhibition at Kunsthaus is incredible. Highly recommend!', 'text', NULL, NULL),
    (emma_id, 'Found this hidden gem of a cafe in old town. Best cappuccino in Zug! ☕', 'text', NULL, NULL),
    
    -- Event share posts
    (sarah_id, 'Organizing this hiking trip! Join us for an adventure! 🏔️', 'event_share', event1_id, NULL),
    (alex_id, 'Who''s ready for some tennis? Sign up for the doubles tournament!', 'event_share', event2_id, NULL),
    (emma_id, 'Restaurant week is here! Let''s explore Zug''s food scene together 🍝', 'event_share', event3_id, NULL),
    (maria_id, 'Don''t miss this amazing art gallery tour!', 'event_share', event4_id, NULL),
    (john_id, 'New book club meeting coming up! All readers welcome 📚', 'event_share', event5_id, NULL),
    
    -- Intent share posts
    (alex_id, 'Looking for a tennis buddy this weekend! 🎾', 'intent_share', NULL, intent1_id),
    (sarah_id, 'Coffee break anyone? Working from downtown today ☕', 'intent_share', NULL, intent2_id),
    (john_id, 'Want to practice German together? Starting a study group!', 'intent_share', NULL, intent3_id);
END $$;
