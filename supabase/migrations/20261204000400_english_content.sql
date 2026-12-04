-- =============================================================================
-- LUMEN Staff Platform — English versions of admin-managed content
--
-- Every content table gets *_en columns. The site shows them when it is in
-- English and falls back to the Georgian text when an English field is empty.
-- Also fills in English for the sample content from 20261204000100.
-- Safe to run more than once.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Columns
-- -----------------------------------------------------------------------------
alter table public.message_categories
  add column if not exists name_en text not null default '' check (char_length(name_en) <= 80);

alter table public.message_templates
  add column if not exists title_en text not null default '' check (char_length(title_en) <= 160),
  add column if not exists description_en text not null default '' check (char_length(description_en) <= 500),
  add column if not exists content_en text not null default '' check (char_length(content_en) <= 10000);

alter table public.pricing_packages
  add column if not exists name_en text not null default '' check (char_length(name_en) <= 120),
  add column if not exists description_en text not null default '' check (char_length(description_en) <= 600),
  add column if not exists price_label_en text not null default '' check (char_length(price_label_en) <= 60),
  add column if not exists features_en text[] not null default '{}',
  add column if not exists page_count_en text not null default '' check (char_length(page_count_en) <= 60),
  add column if not exists languages_en text[] not null default '{}',
  add column if not exists additional_services_en text[] not null default '{}',
  add column if not exists payment_conditions_en text not null default '' check (char_length(payment_conditions_en) <= 2000),
  add column if not exists additional_notes_en text not null default '' check (char_length(additional_notes_en) <= 2000);

alter table public.payment_options
  add column if not exists title_en text not null default '' check (char_length(title_en) <= 120),
  add column if not exists description_en text not null default '' check (char_length(description_en) <= 2000);

alter table public.company_information
  add column if not exists title_en text not null default '' check (char_length(title_en) <= 160),
  add column if not exists content_en text not null default '' check (char_length(content_en) <= 5000);

-- -----------------------------------------------------------------------------
-- English for the sample content (matched by the Georgian text; rows that were
-- edited or deleted are simply skipped)
-- -----------------------------------------------------------------------------

-- Company information
update public.company_information set
  title_en = 'About our company',
  content_en = 'LUMEN is a startup that builds modern, high-quality websites for businesses in Georgia and beyond.

Our goal is to help businesses build a strong digital presence — with professional websites tailored to their needs.'
where title = 'ჩვენი კომპანიის შესახებ' and title_en = '';

update public.company_information set
  title_en = 'Our mission',
  content_en = 'We help businesses present themselves clearly and simply online. Every LUMEN website is fast, beautiful and easy to use, so our clients can focus on what they do best while their website works for them.'
where title = 'ჩვენი მისია' and title_en = '';

update public.company_information set
  title_en = 'Quality first',
  content_en = 'We never hand over work we wouldn''t be proud to show. Clean design, reliable engineering and attention to detail in every project.'
where title = 'ხარისხი უპირველეს ყოვლისა' and title_en = '';

update public.company_information set
  title_en = 'Honest partnership',
  content_en = 'Clear prices, clear timelines and clear communication. The client always knows what they''re paying for and what the next step is.'
where title = 'გულწრფელი პარტნიორობა' and title_en = '';

update public.company_information set
  title_en = 'Built for growth',
  content_en = 'Websites that are easy to extend: new pages, new languages and new features — as the client''s business grows.'
where title = 'ზრდაზე ორიენტირებული' and title_en = '';

update public.company_information set
  title_en = 'Website development',
  content_en = 'Professional websites that present a business at its best.
- Modern, custom websites
- Business websites
- Multilingual websites
- Custom-designed websites for local and international businesses'
where title = 'ვებსაიტების დამზადება' and title_en = '';

update public.company_information set
  title_en = 'Digital QR menu',
  content_en = 'A digital menu for cafés, bars, restaurants and other hospitality businesses. Guests scan a QR code with their smartphone and the menu opens instantly — no physical menu needed.
- Digital menu website
- QR code integration
- QR code stickers
- Table QR stands (pyramid-shaped)'
where title = 'ციფრული QR მენიუ' and title_en = '';

-- Message categories
update public.message_categories c set name_en = v.en
from (values
  ('პირველი კონტაქტი', 'First contact'),
  ('ვებსაიტის დამზადების შეთავაზება', 'Website development offer'),
  ('ვებსაიტის რედიზაინის შეთავაზება', 'Website redesign offer'),
  ('ციფრული QR მენიუს შეთავაზება', 'Digital QR menu offer'),
  ('განმეორებითი შეტყობინებები', 'Follow-up messages'),
  ('ფასის ახსნა', 'Explaining prices'),
  ('ზოგადი კითხვები და პასუხები', 'General questions & answers')
) as v(ka, en)
where c.name = v.ka and c.name_en = '';

-- Message templates
update public.message_templates set
  title_en = 'First introduction',
  description_en = 'A short, friendly first message for a business we haven''t contacted yet.',
  content_en = 'Hello! I''m [your name] from LUMEN — we build modern, professional websites for businesses in Georgia and abroad.

I really like what [business name] does, and I think a well-made website could help you reach even more customers.

Would you have a few minutes this week for a short chat? I''d be happy to share a few ideas, with no obligation.

Kind regards,
[your name]
LUMEN'
where title = 'პირველი გაცნობა' and title_en = '';

update public.message_templates set
  title_en = 'New website offer',
  description_en = 'For businesses that don''t have a website. Describes what LUMEN does.',
  content_en = 'Hello, [name]!

Thank you for your time today! As agreed, here is a short overview of what LUMEN can build for [business name]:

• A modern, mobile-friendly website designed in your brand''s style
• Clear pages for your services, contact details and location
• Multilingual support (Georgian, English and more)
• Fast loading and easy to find on Google

We handle everything — from design to launch — so you won''t need any technical knowledge. If you like, I can prepare a tailored proposal with a timeline and price.

Kind regards,
[your name]
LUMEN'
where title = 'ახალი ვებსაიტის შეთავაზება' and title_en = '';

update public.message_templates set
  title_en = 'QR menu for restaurants and cafés',
  description_en = 'For cafés, bars and restaurants. Introduces the digital QR menu.',
  content_en = 'Hello, [name]!

I''m [your name] from LUMEN. We create digital QR menus for cafés and restaurants.

Guests simply scan the QR code on the table and the full menu opens on their phone — with photos, prices and in several languages. You can update dishes and prices at any time, without reprinting.

We also offer QR stickers and elegant stands for every table.

Would you like me to show you a live example?

Kind regards,
[your name]
LUMEN'
where title = 'QR მენიუ რესტორნებისა და კაფეებისთვის' and title_en = '';

update public.message_templates set
  title_en = 'Polite reminder',
  description_en = 'Send 3–5 days after the first message if you haven''t had a reply.',
  content_en = 'Hello, [name]!

I just wanted to follow up on my previous message about a website for [business name]. I know you''re busy, so no pressure at all.

If it would help, I can send you a few examples of websites we''ve built for similar businesses.

Have a great day!
[your name]
LUMEN'
where title = 'თავაზიანი შეხსენება' and title_en = '';

update public.message_templates set
  title_en = 'How long does it take?',
  description_en = 'An answer to the common question about project timelines.',
  content_en = 'Good question! Most business websites are ready in 2–4 weeks, depending on the number of pages and languages. A digital QR menu is usually ready in a few days.

Before we start, we''ll agree on a clear timeline and keep you updated at every stage.'
where title = 'რამდენ ხანს გრძელდება?' and title_en = '';

-- Pricing packages
update public.pricing_packages set
  name_en = 'Starter',
  description_en = 'A clean, professional website for small businesses taking their first steps online.',
  price_label_en = 'one-time',
  features_en = array['Custom design based on your brand colors', 'Mobile-friendly layout', 'Contact form and Google Maps', 'Basic SEO setup'],
  page_count_en = 'Up to 4 pages',
  languages_en = array['Georgian', 'English'],
  additional_services_en = array['Domain and hosting setup'],
  payment_conditions_en = '50% upfront, 50% at launch.',
  additional_notes_en = 'Sample package — you can edit or delete it in the admin panel.'
where name = 'სტარტერი' and name_en = '';

update public.pricing_packages set
  name_en = 'Business',
  description_en = 'Our most popular choice for growing businesses.',
  price_label_en = 'one-time',
  features_en = array['Everything in Starter', 'Fully custom design', 'Multilingual website', 'Blog or news section', 'Google Analytics setup'],
  page_count_en = 'Up to 10 pages',
  languages_en = array['Georgian', 'English', 'Russian'],
  additional_services_en = array['Help with copywriting', 'Social media integration'],
  payment_conditions_en = '50% upfront, 50% at launch.',
  additional_notes_en = 'Sample package — you can edit or delete it in the admin panel.'
where name = 'ბიზნესი' and name_en = '';

update public.pricing_packages set
  name_en = 'Digital QR menu',
  description_en = 'A digital menu for cafés, bars and restaurants.',
  price_label_en = 'one-time',
  features_en = array['Digital menu website', 'Unique QR code', 'Photos, prices and categories', 'Easy menu updates'],
  page_count_en = '1 menu',
  languages_en = array['Georgian', 'English'],
  additional_services_en = array['QR code stickers', 'Table QR stands (pyramid-shaped)'],
  payment_conditions_en = 'Full payment before launch.',
  additional_notes_en = 'Sample package — you can edit or delete it in the admin panel.'
where name = 'ციფრული QR მენიუ' and name_en = '';

-- Payment options
update public.payment_options set
  title_en = 'Payment in stages',
  description_en = 'A website project is paid in two parts: 50% before work begins, and the remaining 50% when the website is ready to launch.'
where title = 'ეტაპობრივი გადახდა' and title_en = '';

update public.payment_options set
  title_en = 'Bank transfer',
  description_en = 'Payments are made by bank transfer to LUMEN''s company account. An invoice is issued for every payment.'
where title = 'საბანკო გადარიცხვა' and title_en = '';

update public.payment_options set
  title_en = 'Clear scope first',
  description_en = 'The price is confirmed in writing before work begins. Any additional work is discussed in advance and agreed with the client.'
where title = 'ჯერ — სამუშაოს მკაფიო მოცულობა' and title_en = '';
