-- =============================================================================
-- LUMEN Staff Platform — Georgian text for the untouched English sample content
--
-- The live database was seeded with the first, English-only version of
-- 20261204000100, so a few sample rows still show English in Georgian mode.
-- For each such row this migration:
--   1. moves the existing English text, unchanged, into the *_en columns, and
--   2. puts the Georgian text from the current 20261204000100 in the base columns.
--
-- A row is only changed if it is still exactly the original English sample
-- (same title, md5 fingerprint of the text, English columns still empty).
-- Anything an admin has edited, added or deleted is left alone. Prices,
-- currency, icons, sort order and "featured" are never touched.
-- Safe to run more than once (the second run matches nothing).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Company information
-- -----------------------------------------------------------------------------
update public.company_information set
  title_en = title, content_en = content,
  title = 'ჩვენი კომპანიის შესახებ',
  content = 'LUMEN არის სტარტაპი, რომელიც თანამედროვე, მაღალი ხარისხის ვებსაიტებს ქმნის ბიზნესებისთვის საქართველოსა და მის ფარგლებს გარეთ.

ჩვენი მიზანია, დავეხმაროთ ბიზნესებს ძლიერი ციფრული წარმომადგენლობის შექმნაში — მათ საჭიროებებზე მორგებული პროფესიონალური ვებსაიტებით.'
where title = 'About our company' and title_en = '' and content_en = ''
  and md5(replace(content, E'\r', '')) = '963c25b26e5bff5d79e024be602943ba';

update public.company_information set
  title_en = title, content_en = content,
  title = 'ჩვენი მისია',
  content = 'ჩვენ ვეხმარებით ბიზნესებს, ონლაინ სივრცეში მკაფიოდ და გასაგებად წარდგნენ. LUMEN-ის ყველა ვებსაიტი სწრაფი, ლამაზი და მარტივად გამოსაყენებელია, რათა ჩვენმა კლიენტებმა იმაზე გაამახვილონ ყურადღება, რასაც საუკეთესოდ აკეთებენ, ხოლო ვებსაიტი მათთვის იმუშავებს.'
where title = 'Our mission' and title_en = '' and content_en = ''
  and md5(replace(content, E'\r', '')) = '560c7f4031859dd04d99615294a544ef';

update public.company_information set
  title_en = title, content_en = content,
  title = 'ხარისხი უპირველეს ყოვლისა',
  content = 'არასდროს ვაბარებთ ნამუშევარს, რომლის ჩვენებაც არ გვეამაყება. სუფთა დიზაინი, საიმედო ტექნიკური შესრულება და დეტალებისადმი ყურადღება ყველა პროექტში.'
where title = 'Quality first' and title_en = '' and content_en = ''
  and md5(replace(content, E'\r', '')) = 'f971cf2f6f2f710bcac4569fc8d58421';

update public.company_information set
  title_en = title, content_en = content,
  title = 'გულწრფელი პარტნიორობა',
  content = 'მკაფიო ფასები, მკაფიო ვადები და მკაფიო კომუნიკაცია. კლიენტმა ყოველთვის იცის, რაში იხდის და რა არის შემდეგი ნაბიჯი.'
where title = 'Honest partnership' and title_en = '' and content_en = ''
  and md5(replace(content, E'\r', '')) = '4cad02ee712ec2da8b9fcf9aa62c34be';

update public.company_information set
  title_en = title, content_en = content,
  title = 'ზრდაზე ორიენტირებული',
  content = 'ვებსაიტები, რომელთა გაფართოებაც მარტივია: ახალი გვერდები, ახალი ენები და ახალი ფუნქციები — კლიენტის ბიზნესის ზრდასთან ერთად.'
where title = 'Built for growth' and title_en = '' and content_en = ''
  and md5(replace(content, E'\r', '')) = '0d151e827ae4f4b4424ee20d0eafd6ad';

update public.company_information set
  title_en = title, content_en = content,
  title = 'ვებსაიტების დამზადება',
  content = 'პროფესიონალური ვებსაიტები, რომლებიც ბიზნესს საუკეთესოდ წარადგენს.
- თანამედროვე, ინდივიდუალური ვებსაიტები
- ბიზნეს ვებსაიტები
- მრავალენოვანი ვებსაიტები
- ინდივიდუალური დიზაინის ვებსაიტები ადგილობრივი და საერთაშორისო ბიზნესებისთვის'
where title = 'Website Development' and title_en = '' and content_en = ''
  and md5(replace(content, E'\r', '')) = 'bf1de8d484eba685deb385d88188d4cd';

update public.company_information set
  title_en = title, content_en = content,
  title = 'ციფრული QR მენიუ',
  content = 'ციფრული მენიუ კაფეებისთვის, ბარებისთვის, რესტორნებისა და სხვა სასტუმრო-სარესტორნო ბიზნესებისთვის. სტუმარი სმარტფონით ასკანერებს QR კოდს და მენიუ მაშინვე იხსნება — ფიზიკური მენიუ საჭირო აღარ არის.
- ციფრული მენიუს ვებსაიტი
- QR კოდის ინტეგრაცია
- QR კოდის სტიკერები
- მაგიდის QR სადგამები (პირამიდის ფორმის)'
where title = 'Digital QR Menus' and title_en = '' and content_en = ''
  and md5(replace(content, E'\r', '')) = 'eca18210a5a9898aad5a6be8655ee11f';

-- -----------------------------------------------------------------------------
-- Pricing packages (text fields only)
-- -----------------------------------------------------------------------------
update public.pricing_packages set
  name_en = name, description_en = description, price_label_en = price_label,
  features_en = features, page_count_en = page_count, languages_en = languages,
  additional_services_en = additional_services, payment_conditions_en = payment_conditions,
  additional_notes_en = additional_notes,
  name = 'სტარტერი',
  description = 'სუფთა, პროფესიონალური ვებსაიტი მცირე ბიზნესებისთვის, რომლებიც ონლაინ სივრცეში პირველ ნაბიჯებს დგამენ.',
  price_label = 'ერთჯერადად',
  features = array['ბრენდის ფერებზე დაფუძნებული ინდივიდუალური დიზაინი', 'მობილურზე მორგებული განლაგება', 'საკონტაქტო ფორმა და Google Maps', 'საბაზისო SEO პარამეტრები'],
  page_count = '4 გვერდამდე',
  languages = array['ქართული', 'ინგლისური'],
  additional_services = array['დომენისა და ჰოსტინგის მოწყობა'],
  payment_conditions = '50% წინასწარ, 50% გაშვებისას.',
  additional_notes = 'სატესტო პაკეტი — შეგიძლიათ შეცვალოთ ან წაშალოთ ადმინ-პანელში.'
where name = 'Starter' and name_en = '' and description_en = ''
  and md5(replace(concat_ws('|', description, price_label, features::text, page_count, languages::text,
          additional_services::text, payment_conditions, additional_notes), E'\r', '')) = '4bb2c3df4ac92b0e2d62e80ba37be0da';

update public.pricing_packages set
  name_en = name, description_en = description, price_label_en = price_label,
  features_en = features, page_count_en = page_count, languages_en = languages,
  additional_services_en = additional_services, payment_conditions_en = payment_conditions,
  additional_notes_en = additional_notes,
  name = 'ბიზნესი',
  description = 'ჩვენი ყველაზე პოპულარული არჩევანი მზარდი ბიზნესებისთვის.',
  price_label = 'ერთჯერადად',
  features = array['ყველაფერი, რაც სტარტერშია', 'სრულად ინდივიდუალური დიზაინი', 'მრავალენოვანი ვებსაიტი', 'ბლოგის ან სიახლეების განყოფილება', 'Google Analytics-ის დაყენება'],
  page_count = '10 გვერდამდე',
  languages = array['ქართული', 'ინგლისური', 'რუსული'],
  additional_services = array['ტექსტების მომზადებაში დახმარება', 'სოციალურ ქსელებთან ინტეგრაცია'],
  payment_conditions = '50% წინასწარ, 50% გაშვებისას.',
  additional_notes = 'სატესტო პაკეტი — შეგიძლიათ შეცვალოთ ან წაშალოთ ადმინ-პანელში.'
where name = 'Business' and name_en = '' and description_en = ''
  and md5(replace(concat_ws('|', description, price_label, features::text, page_count, languages::text,
          additional_services::text, payment_conditions, additional_notes), E'\r', '')) = '02c73785153cc9e539946ba77db588e4';

update public.pricing_packages set
  name_en = name, description_en = description, price_label_en = price_label,
  features_en = features, page_count_en = page_count, languages_en = languages,
  additional_services_en = additional_services, payment_conditions_en = payment_conditions,
  additional_notes_en = additional_notes,
  name = 'ციფრული QR მენიუ',
  description = 'ციფრული მენიუ კაფეებისთვის, ბარებისა და რესტორნებისთვის.',
  price_label = 'ერთჯერადად',
  features = array['ციფრული მენიუს ვებსაიტი', 'უნიკალური QR კოდი', 'ფოტოები, ფასები და კატეგორიები', 'მენიუს მარტივი განახლება'],
  page_count = '1 მენიუ',
  languages = array['ქართული', 'ინგლისური'],
  additional_services = array['QR კოდის სტიკერები', 'მაგიდის QR სადგამები (პირამიდის ფორმის)'],
  payment_conditions = 'სრული გადახდა გაშვებამდე.',
  additional_notes = 'სატესტო პაკეტი — შეგიძლიათ შეცვალოთ ან წაშალოთ ადმინ-პანელში.'
where name = 'QR Digital Menu' and name_en = '' and description_en = ''
  and md5(replace(concat_ws('|', description, price_label, features::text, page_count, languages::text,
          additional_services::text, payment_conditions, additional_notes), E'\r', '')) = '37ff16160df8092fbfee3988ee11ec40';

-- -----------------------------------------------------------------------------
-- Payment options
-- -----------------------------------------------------------------------------
update public.payment_options set
  title_en = title, description_en = description,
  title = 'ეტაპობრივი გადახდა',
  description = 'ვებსაიტის პროექტის ღირებულება ორ ნაწილად იხდება: 50% სამუშაოს დაწყებამდე, დარჩენილი 50% კი — როცა ვებსაიტი გასაშვებად მზად არის.'
where title = 'Split payment' and title_en = '' and description_en = ''
  and md5(replace(description, E'\r', '')) = 'a1ebc205facdacd3d0b5701c55cfc8c8';

update public.payment_options set
  title_en = title, description_en = description,
  title = 'საბანკო გადარიცხვა',
  description = 'გადახდა ხორციელდება საბანკო გადარიცხვით LUMEN-ის კომპანიის ანგარიშზე. ყოველ გადახდაზე გაიცემა ინვოისი.'
where title = 'Bank transfer' and title_en = '' and description_en = ''
  and md5(replace(description, E'\r', '')) = '124afd2868cb8ac2b47d8d22c606dc25';

update public.payment_options set
  title_en = title, description_en = description,
  title = 'ჯერ — სამუშაოს მკაფიო მოცულობა',
  description = 'ფასი წერილობით დასტურდება სამუშაოს დაწყებამდე. ნებისმიერი დამატებითი სამუშაო წინასწარ განიხილება და კლიენტთან თანხმდება.'
where title = 'Clear scope first' and title_en = '' and description_en = ''
  and md5(replace(description, E'\r', '')) = 'abdf4850d8e075f23a82bd1b831521d1';
