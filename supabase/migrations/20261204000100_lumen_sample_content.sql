-- =============================================================================
-- LUMEN Staff Platform — sample content for testing
-- Everything here can be edited or deleted from the Admin Panel.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Company information
-- -----------------------------------------------------------------------------
insert into public.company_information (section, title, content, icon, sort_order) values
  ('about', 'About our company',
   'LUMEN is a startup company specializing in building modern, high-quality websites for businesses in Georgia and internationally.

Our goal is to help businesses establish a strong digital presence through professional websites tailored to their needs.',
   null, 0),

  ('mission', 'Our mission',
   'We bring clarity to how businesses show up online. Every LUMEN website is designed to be fast, beautiful and easy to use, so our clients can focus on what they do best while their website works for them.',
   null, 0),

  ('value', 'Quality first', 'We never ship something we would not be proud to show. Clean design, solid engineering and attention to detail in every project.', 'gem', 0),
  ('value', 'Honest partnership', 'Clear prices, clear timelines and clear communication. Clients always know what they are paying for and what comes next.', 'handshake', 1),
  ('value', 'Built for growth', 'Websites that are easy to extend: new pages, new languages and new features as our clients'' businesses grow.', 'trending-up', 2),

  ('service', 'Website Development',
   'Professional websites that represent a business at its best.
- Modern custom websites
- Business websites
- Multilingual websites
- Custom-designed websites for local and international businesses',
   'globe', 0),

  ('service', 'Digital QR Menus',
   'Digital menus for cafes, bars, restaurants and other hospitality businesses. Customers scan the QR code with their smartphone and instantly open the menu — no physical menu needed.
- Digital menu website
- QR code integration
- QR code stickers
- Tabletop QR code stands (pyramid-style displays)',
   'qr-code', 1);

-- -----------------------------------------------------------------------------
-- Message categories
-- -----------------------------------------------------------------------------
insert into public.message_categories (name, sort_order) values
  ('Initial Contact', 0),
  ('Website Development Offer', 1),
  ('Website Redesign Offer', 2),
  ('QR Digital Menu Offer', 3),
  ('Follow-up Messages', 4),
  ('Price Explanation', 5),
  ('General Questions and Answers', 6);

-- -----------------------------------------------------------------------------
-- Sample message templates
-- -----------------------------------------------------------------------------
insert into public.message_templates (category_id, title, description, content, sort_order)
select c.id, t.title, t.description, t.content, t.sort_order
from (values
  ('Initial Contact',
   'First introduction',
   'A short, friendly first message for a business we have not spoken to before.',
   'Hello! My name is [Your name] and I''m reaching out from LUMEN — we build modern, professional websites for businesses in Georgia and abroad.

I came across [Business name] and really liked what you do. I think a well-designed website could help you reach even more customers.

Would you be open to a short chat this week? I''d be happy to share a few ideas, with no obligation.

Best regards,
[Your name]
LUMEN',
   0),

  ('Website Development Offer',
   'New website offer',
   'For businesses without a website. Explains what LUMEN delivers.',
   'Hello [Name],

Thank you for your time today! As promised, here is a short overview of what LUMEN can build for [Business name]:

• A modern, mobile-friendly website designed around your brand
• Clear pages for your services, contact details and location
• Multilingual support (Georgian, English and more)
• Fast loading and easy to find on Google

We handle everything from design to launch, so you don''t need any technical knowledge. If you''d like, I can prepare a personalized offer with a timeline and price.

Best regards,
[Your name]
LUMEN',
   0),

  ('QR Digital Menu Offer',
   'QR menu for restaurants and cafes',
   'For cafes, bars and restaurants. Introduces the digital QR menu.',
   'Hello [Name],

I''m [Your name] from LUMEN. We create digital QR menus for cafes and restaurants.

Your guests simply scan a QR code on the table and the full menu opens on their phone — with photos, prices and multiple languages. You can update dishes and prices at any time without reprinting anything.

We also provide QR stickers and stylish tabletop stands for every table.

Would you like to see a live example?

Best regards,
[Your name]
LUMEN',
   0),

  ('Follow-up Messages',
   'Gentle follow-up',
   'Send 3–5 days after the first message if there was no reply.',
   'Hello [Name],

I just wanted to follow up on my previous message about a website for [Business name]. I know things get busy, so no pressure at all.

If it''s helpful, I can send a few examples of websites we''ve built for similar businesses.

Have a great day!
[Your name]
LUMEN',
   0),

  ('General Questions and Answers',
   'How long does it take?',
   'Answer to the common question about project timelines.',
   'Great question! Most business websites are ready within 2–4 weeks, depending on the number of pages and languages. QR digital menus are usually ready within a few days.

We''ll agree on a clear timeline before we start, and keep you updated at every step.',
   0)
) as t(category, title, description, content, sort_order)
join public.message_categories c on c.name = t.category;

-- -----------------------------------------------------------------------------
-- Sample pricing packages
-- -----------------------------------------------------------------------------
insert into public.pricing_packages
  (name, description, price, currency, price_label, features, page_count, languages,
   additional_services, payment_conditions, additional_notes, is_featured, sort_order)
values
  ('Starter',
   'A clean, professional website for small businesses getting online.',
   900, 'GEL', 'one-time',
   array['Custom design based on brand colors', 'Mobile-friendly layout', 'Contact form & Google Maps', 'Basic SEO setup'],
   'Up to 4 pages',
   array['Georgian', 'English'],
   array['Domain & hosting setup'],
   '50% upfront, 50% on launch.',
   'Sample package for testing — edit or delete it in the Admin Panel.',
   false, 0),

  ('Business',
   'Our most popular option for growing businesses.',
   1800, 'GEL', 'one-time',
   array['Everything in Starter', 'Fully custom design', 'Multilingual website', 'Blog or news section', 'Google Analytics setup'],
   'Up to 10 pages',
   array['Georgian', 'English', 'Russian'],
   array['Content writing support', 'Social media integration'],
   '50% upfront, 50% on launch.',
   'Sample package for testing — edit or delete it in the Admin Panel.',
   true, 1),

  ('QR Digital Menu',
   'A digital menu for cafes, bars and restaurants.',
   350, 'GEL', 'one-time',
   array['Digital menu website', 'Unique QR code', 'Photos, prices and categories', 'Easy menu updates'],
   '1 menu',
   array['Georgian', 'English'],
   array['QR code stickers', 'Tabletop QR stands (pyramid-style)'],
   'Full payment before launch.',
   'Sample package for testing — edit or delete it in the Admin Panel.',
   false, 2);

-- -----------------------------------------------------------------------------
-- Sample payment options & principles
-- -----------------------------------------------------------------------------
insert into public.payment_options (title, description, sort_order) values
  ('Split payment', 'Website projects are paid in two parts: 50% before work begins and the remaining 50% when the website is ready to launch.', 0),
  ('Bank transfer', 'Payments are made by bank transfer to LUMEN''s company account. An invoice is issued for every payment.', 1),
  ('Clear scope first', 'Prices are confirmed in writing before work starts. Any additional work is discussed and agreed with the client in advance.', 2);
