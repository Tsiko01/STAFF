import {
  FilePlus2,
  Languages,
  LoaderCircle,
  MapPin,
  Megaphone,
  MessageCircle,
  Server,
  Share2,
  SunMoon,
  type LucideIcon,
} from "lucide-react"

import type { Text } from "@/lib/i18n"

/**
 * The free bonuses staff and interns may offer when selling a website.
 * Predefined sales guidance (not admin-managed content), so it lives here
 * rather than in the database. Rule: ONE bonus per client / project.
 */
export type FreeOffer = {
  id: string
  icon: LucideIcon
  title: Text
  /** One line on the card. */
  summary: Text
  /** Opening paragraph of the expanded explanation. */
  intro: Text
  pointsLabel: Text
  points: Text[]
  /** What the client must provide, or what is not included. */
  note?: { label: Text; text: Text }
  /** Why it matters to the client: the sales argument. */
  benefit: Text
}

export const FREE_OFFERS_PER_CLIENT = 1

export const FREE_OFFERS: FreeOffer[] = [
  {
    id: "extra-language",
    icon: Languages,
    title: ["ერთი დამატებითი ენა", "One extra language"],
    summary: [
      "კლიენტი ვებსაიტისთვის ერთ დამატებით ენას უფასოდ იღებს.",
      "The client gets one additional website language for free.",
    ],
    intro: [
      "ვებსაიტი ერთ დამატებით ენაზეც იმუშავებს, ასე რომ ვიზიტორებს მისი სხვა ენაზე დათვალიერება შეეძლებათ.",
      "The website will also work in one additional language, so visitors can browse it in another language.",
    ],
    pointsLabel: ["რა შედის", "What's included"],
    points: [
      ["ვებსაიტის შესაბამისი კონტენტის თარგმნა", "Translating the relevant website content"],
      ["ენის გადამრთველის დამატება", "Adding a language switcher"],
      [
        "დამატებითი ენის ხელმისაწვდომობა ვებსაიტის ყველა შესაბამის გვერდზე",
        "Making the additional language available on all relevant pages",
      ],
    ],
    benefit: [
      "დამატებითი ენა ვებსაიტს უფრო ფართო აუდიტორიისთვის ხდის ხელმისაწვდომს — მაგალითად, უცხოელი სტუმრებისა და საერთაშორისო კლიენტებისთვის.",
      "An additional language makes the website accessible to a wider audience — for example, foreign visitors and international customers.",
    ],
  },
  {
    id: "extra-page",
    icon: FilePlus2,
    title: ["ერთი დამატებითი გვერდი", "One extra page"],
    summary: ["ვებსაიტისთვის ერთი დამატებითი გვერდი — უფასოდ.", "One additional website page, free of charge."],
    intro: ["კლიენტი ვებსაიტისთვის ერთ დამატებით გვერდს იღებს.", "The client receives one additional page for their website."],
    pointsLabel: ["მაგალითად", "For example"],
    points: [
      ["ჩვენ შესახებ", "About us"],
      ["სერვისები", "Services"],
      ["გალერეა", "Gallery"],
      ["კონტაქტი", "Contact"],
      ["ხშირად დასმული კითხვები (FAQ)", "Frequently asked questions (FAQ)"],
    ],
    note: {
      label: ["მნიშვნელოვანია", "Important"],
      text: [
        "დამატებითი გვერდი წინასწარ უნდა შეთანხმდეს კლიენტთან და შევიდეს პროექტის სამუშაოების მოცულობაში.",
        "The additional page must be agreed with the client in advance and included in the project scope.",
      ],
    },
    benefit: [
      "კლიენტს შეუძლია თავის ბიზნესზე მეტი ინფორმაცია განათავსოს დამატებითი ხარჯის გარეშე.",
      "The client can present more about their business at no extra cost.",
    ],
  },
  {
    id: "free-hosting",
    icon: Server,
    title: ["უფასო ჰოსტინგი სამუდამოდ", "Free hosting, for good"],
    summary: [
      "ვებსაიტის უფასო ჰოსტინგი — პერიოდული გადასახადის გარეშე.",
      "Free website hosting with no recurring hosting fees.",
    ],
    intro: [
      "LUMEN კლიენტის ვებსაიტს უფასოდ მასპინძლობს შეთავაზების მოქმედების მთელი პერიოდის განმავლობაში.",
      "LUMEN hosts the client's website for free for the lifetime of the offer.",
    ],
    pointsLabel: ["რას ნიშნავს", "What it means"],
    points: [
      ["კლიენტი ჰოსტინგისთვის პერიოდულ გადასახადს არ იხდის", "The client pays no recurring hosting fees"],
      ["ვებსაიტის ჰოსტინგი სრულად უფასოა", "Website hosting is included free of charge"],
    ],
    note: {
      label: ["არ შედის", "Not included"],
      text: [
        "დომენის რეგისტრაცია და განახლება, ფასიანი გარე სერვისები და სხვა მესამე მხარის ხარჯები — თუ კლიენტთან სხვა რამ ცალსახად არ არის შეთანხმებული.",
        "Domain registration and renewal, paid third-party services and other external costs — unless explicitly agreed otherwise with the client.",
      ],
    },
    benefit: [
      "კლიენტი ზოგავს რეგულარულ ხარჯს და ვებსაიტის ტექნიკურ მხარეზე ფიქრი აღარ უწევს.",
      "The client saves a regular expense and doesn't have to worry about the technical side of the website.",
    ],
  },
  {
    id: "dark-light-mode",
    icon: SunMoon,
    title: ["DARK / LIGHT Mode", "DARK / LIGHT Mode"],
    summary: ["მუქი და ღია თემის ფუნქცია — უფასოდ.", "Dark and light theme support, free of charge."],
    intro: [
      "ვებსაიტს ორი ვიზუალური თემა ექნება: ღია (Light) და მუქი (Dark).",
      "The website will support two visual themes: light and dark.",
    ],
    pointsLabel: ["რა შედის", "What's included"],
    points: [
      [
        "ვიზიტორს შეუძლია თემის გადართვა საკუთარი სურვილის მიხედვით",
        "Visitors can switch between the themes according to their preference",
      ],
      [
        "ფუნქცია გამართულად მუშაობს როგორც კომპიუტერზე, ისე მობილურზე",
        "The feature works correctly on both desktop and mobile",
      ],
    ],
    benefit: [
      "ვებსაიტი თანამედროვედ გამოიყურება და ვიზიტორისთვის კომფორტულია დღისა და ღამის ნებისმიერ დროს.",
      "The website looks modern and stays comfortable to use at any time of day or night.",
    ],
  },
  {
    id: "whatsapp-button",
    icon: MessageCircle,
    title: ["WhatsApp საკონტაქტო ღილაკი", "WhatsApp contact button"],
    summary: [
      "ვებსაიტზე ჩაშენებული WhatsApp-ის საკონტაქტო ღილაკი — უფასოდ.",
      "A WhatsApp contact button built into the website, free of charge.",
    ],
    intro: [
      "ვებსაიტზე დაემატება WhatsApp-ის ღილაკი, რომლითაც ვიზიტორი ბიზნესს ერთი დაჭერით დაუკავშირდება.",
      "A WhatsApp button is added to the website so visitors can reach the business in one tap.",
    ],
    pointsLabel: ["რა შედის", "What's included"],
    points: [
      ["ვებსაიტზე WhatsApp-ის საკონტაქტო ღილაკის დამატება", "Adding a WhatsApp contact button to the website"],
      [
        "ღილაკზე დაჭერით ვიზიტორს ბიზნესთან WhatsApp-ის პირდაპირი მიმოწერა ეხსნება",
        "Clicking it opens a direct WhatsApp conversation with the business",
      ],
      ["ღილაკი კლიენტის WhatsApp-ის ნომერს იყენებს", "The button uses the client's WhatsApp number"],
      ["მუშაობს როგორც კომპიუტერზე, ისე მობილურზე", "It works on both desktop and mobile"],
    ],
    note: {
      label: ["კლიენტისგან საჭიროა", "Needed from the client"],
      text: ["WhatsApp-ის ნომერი, რომელზეც შეტყობინებები უნდა მივიდეს.", "The WhatsApp number that should receive the messages."],
    },
    benefit: [
      "ბიზნესსა და პოტენციურ მომხმარებლებს შორის კომუნიკაცია უფრო მარტივი და სწრაფი ხდება.",
      "Communication between the business and potential customers becomes easier and faster.",
    ],
  },
  {
    id: "google-maps",
    icon: MapPin,
    title: ["Google Maps-ის ინტეგრაცია", "Google Maps integration"],
    summary: [
      "Google Maps-ის რუკის ჩაშენება ვებსაიტზე — უფასოდ.",
      "Google Maps embedded in the website, free of charge.",
    ],
    intro: [
      "ბიზნესის მდებარეობა ინტერაქტიულ რუკაზე პირდაპირ ვებსაიტზე გამოჩნდება.",
      "The business location is shown on an interactive map right on the website.",
    ],
    pointsLabel: ["რა შედის", "What's included"],
    points: [
      ["ბიზნესის მდებარეობის ჩვენება პირდაპირ ვებსაიტზე", "Showing the business location directly on the website"],
      ["ვიზიტორს შეუძლია მდებარეობის ნახვა ინტერაქტიულ რუკაზე", "Visitors can view the location on an interactive map"],
      ["ვიზიტორს შეუძლია ბიზნესამდე მარშრუტის მიღება", "Visitors can get directions to the business"],
    ],
    note: {
      label: ["კლიენტისგან საჭიროა", "Needed from the client"],
      text: ["ბიზნესის ზუსტი მისამართი და მდებარეობა.", "The correct business address and location."],
    },
    benefit: [
      "მომხმარებლები ბიზნესს უფრო მარტივად პოულობენ.",
      "Customers can find the business more easily.",
    ],
  },
  {
    id: "promo-banner",
    icon: Megaphone,
    title: ["დამატებითი სარეკლამო ბანერი", "Extra promotional banner"],
    summary: ["ერთი დამატებითი სარეკლამო ბანერი — უფასოდ.", "One additional promotional banner, free of charge."],
    intro: [
      "ვებსაიტზე დაემატება ერთი ვიზუალური ბანერი ბიზნესის მთავარი შეთავაზების ან სიახლის გამოსაჩენად.",
      "One visual banner is added to the website to highlight the business's main offer or news.",
    ],
    pointsLabel: ["რა შედის", "What's included"],
    points: [
      ["ვებსაიტზე ერთი დამატებითი ვიზუალური ბანერის განთავსება", "Placing one additional visual banner on the website"],
      [
        "ბანერით შეიძლება ფასდაკლებების, აქციების, სპეციალური შეთავაზებების ან მნიშვნელოვანი სიახლეების რეკლამირება",
        "The banner can advertise discounts, promotions, special offers or important announcements",
      ],
      ["ბანერის დიზაინი ვებსაიტის არსებულ ბრენდინგს შეესაბამება", "The banner design matches the website's existing branding"],
    ],
    note: {
      label: ["კლიენტისგან საჭიროა", "Needed from the client"],
      text: [
        "სარეკლამო ინფორმაცია კლიენტმა უნდა მოგვაწოდოს ან დაადასტუროს.",
        "The client must provide or approve the promotional content.",
      ],
    },
    benefit: [
      "კლიენტს შეუძლია ვიზიტორების ყურადღება მიიპყროს თავის მთავარ შეთავაზებაზე.",
      "The client can draw visitors' attention to their key offer.",
    ],
  },
  {
    id: "social-media",
    icon: Share2,
    title: ["სოციალური ქსელების ინტეგრაცია", "Social media integration"],
    summary: [
      "კლიენტის სოციალური ქსელების ბმულების ინტეგრაცია — უფასოდ.",
      "The client's social media links integrated, free of charge.",
    ],
    intro: [
      "ვებსაიტზე დაემატება ბიზნესის სოციალური ქსელების ბმულები.",
      "Links to the business's social media are added to the website.",
    ],
    pointsLabel: ["რა შედის", "What's included"],
    points: [
      ["ვებსაიტზე სოციალური ქსელების ბმულების დამატება", "Adding social media links to the website"],
      [
        "შესაძლო პლატფორმები: Facebook, Instagram, TikTok და სხვა სოციალური ქსელები",
        "Possible platforms: Facebook, Instagram, TikTok and other social networks",
      ],
      [
        "ვიზიტორები მარტივად გადადიან ბიზნესის სოციალური ქსელების გვერდებზე",
        "Visitors can easily go to the business's social media pages",
      ],
    ],
    note: {
      label: ["კლიენტისგან საჭიროა", "Needed from the client"],
      text: ["შესაბამისი სოციალური ქსელების ბმულები.", "The relevant social media links."],
    },
    benefit: [
      "ბიზნესი სოციალურ ქსელებში მეტ გამომწერსა და ჩართულობას იღებს.",
      "The business gains more followers and engagement on social media.",
    ],
  },
  {
    id: "loading-animation",
    icon: LoaderCircle,
    title: ["ჩატვირთვის ანიმაცია (Loading Animation)", "Loading animation"],
    summary: ["ვებსაიტის ჩატვირთვის ანიმაცია — უფასოდ.", "A website loading animation, free of charge."],
    intro: [
      "ვებსაიტის ჩატვირთვისას ვიზიტორი ლამაზ, ბრენდზე მორგებულ ანიმაციას დაინახავს.",
      "While the website loads, visitors see an attractive animation matched to the brand.",
    ],
    pointsLabel: ["რა შედის", "What's included"],
    points: [
      ["მიმზიდველი ანიმაცია, რომელიც ვებსაიტის ჩატვირთვისას ჩანს", "An attractive animation shown while the website loads"],
      [
        "ანიმაცია ვებსაიტის ბრენდინგსა და ვიზუალურ სტილს შეესაბამება",
        "The animation matches the website's branding and visual identity",
      ],
      ["ანიმაცია მსუბუქია", "The animation is lightweight"],
      [
        "ის ვებსაიტის ჩატვირთვის სიჩქარესა და მუშაობაზე უარყოფითად არ მოქმედებს",
        "It does not slow down the website or hurt its performance",
      ],
    ],
    benefit: [
      "ვიზიტორები უფრო დახვეწილ და პროფესიონალურ ვიზუალურ გამოცდილებას იღებენ.",
      "Visitors get a more polished, professional visual experience.",
    ],
  },
]
