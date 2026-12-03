/* ============================================================
   Tasty World — default content
   This file is the "factory content". Edits made in admin.html are
   stored in the browser; use Export in admin to download a JSON copy.
   ============================================================ */

const DS24_LINK = "https://www.checkout-ds24.com/redir/630881/DavidFountain/";

window.TW_SEED = {
  site: {
    brand: "Tasty World",
    tagline: "Recipes, kitchen shortcuts & honest food finds",
    pinterest: "https://www.pinterest.com/",
    instagram: "https://www.instagram.com/",
    email: "hello@tastyworld.example",
    heroKicker: "Real food, every day",
    heroTitle: "Simple recipes that make you feel like a good cook.",
    heroText: "Weeknight dinners, one-pan wonders and slow-morning breakfasts — tested, photographed and written so they actually work in a normal kitchen.",
    heroStat1: "120+", heroStat1Label: "Recipes published",
    heroStat2: "38k", heroStat2Label: "Monthly readers",
    heroStat3: "5 min", heroStat3Label: "Average prep"
  },

  recipes: [
    {
      id: "r-honey-garlic-chicken",
      slug: "honey-garlic-chicken",
      title: "20-Minute Honey Garlic Chicken",
      category: "Dinner",
      time: "20 min",
      serves: "4",
      difficulty: "Easy",
      image: "assets/img/recipe-honey-garlic-chicken.jpg",
      excerpt: "Sticky, glossy and slightly sweet — one skillet, five pantry ingredients, and the sauce everyone asks about.",
      ingredients: [
        "6 boneless chicken thighs (about 700 g), patted dry",
        "1 ½ tsp fine sea salt + ½ tsp black pepper",
        "2 tbsp olive oil",
        "5 garlic cloves, finely grated",
        "3 tbsp honey",
        "2 tbsp soy sauce",
        "1 tbsp rice vinegar (or apple cider vinegar)",
        "1 tsp chilli flakes (optional)",
        "Sesame seeds and sliced spring onion, to finish"
      ],
      steps: [
        { title: "Get the pan hot", text: "Heat the olive oil in a large skillet over medium-high heat until it shimmers. Season the chicken generously on both sides with salt and pepper." },
        { title: "Sear, don't stir", text: "Lay the chicken in the pan skin-side down and leave it alone for 5–6 minutes until deep golden. Flip and cook for another 4 minutes. Move it to a plate — it will finish cooking in the sauce." },
        { title: "Build the glaze", text: "Lower the heat to medium. Add the garlic and stir for 30 seconds until fragrant, then pour in the honey, soy sauce, vinegar and chilli flakes. Simmer for 2 minutes until it thickens slightly." },
        { title: "Coat and rest", text: "Return the chicken to the pan, spoon the glaze over every piece and simmer for 3 minutes, turning once. Take the pan off the heat and rest for 5 minutes so the juices settle." },
        { title: "Finish", text: "Scatter with sesame seeds and spring onion. Serve with rice and something green — the sauce is made for soaking into rice." }
      ],
      tip: "Pat the chicken very dry before it hits the pan. Moisture is the reason chicken steams instead of browning, and browning is where all the flavour lives.",
      productId: "p-cast-iron"
    },
    {
      id: "r-tuscan-salmon",
      slug: "creamy-tuscan-salmon",
      title: "Creamy Tuscan Salmon (One Pan)",
      category: "Dinner",
      time: "25 min",
      serves: "2",
      difficulty: "Easy",
      image: "assets/img/recipe-tuscan-salmon.jpg",
      excerpt: "Restaurant-looking salmon in a sun-dried tomato cream sauce, made in one pan on a Tuesday night.",
      ingredients: [
        "2 salmon fillets (about 150 g each), skin on",
        "Salt and black pepper",
        "1 tbsp olive oil + 1 tbsp butter",
        "3 garlic cloves, sliced",
        "80 g sun-dried tomatoes in oil, roughly chopped",
        "150 ml double cream (or full-fat coconut cream)",
        "60 ml chicken or vegetable stock",
        "40 g parmesan, finely grated",
        "2 large handfuls baby spinach",
        "Small bunch basil, torn"
      ],
      steps: [
        { title: "Season and sear", text: "Pat the salmon dry and season both sides. Heat the oil in a wide pan over medium-high heat and cook skin-side down for 4 minutes until the skin is crisp. Flip for 1 minute, then set aside." },
        { title: "Start the sauce", text: "Lower the heat to medium, add the butter and garlic and cook for 45 seconds. Add the sun-dried tomatoes and stir for 1 minute to wake up their flavour." },
        { title: "Make it creamy", text: "Pour in the stock and scrape the brown bits off the bottom of the pan. Add the cream and simmer gently for 3 minutes until it coats the back of a spoon." },
        { title: "Melt in the parmesan", text: "Take the pan off the heat before stirring in the parmesan — this keeps the sauce silky instead of grainy. Taste and season." },
        { title: "Wilt, nestle, serve", text: "Fold in the spinach until just wilted, nestle the salmon back in and warm through for 2 minutes. Finish with torn basil and cracked pepper." }
      ],
      tip: "Sun-dried tomatoes packed in oil carry far more flavour than the dry ones. Keep the oil from the jar — a spoonful in the pan at the start is free flavour.",
      productId: "p-cast-iron"
    },
    {
      id: "r-garlic-noodles",
      slug: "15-minute-garlic-butter-noodles",
      title: "15-Minute Garlic Butter Noodles",
      category: "Weeknight",
      time: "15 min",
      serves: "2",
      difficulty: "Beginner",
      image: "assets/img/recipe-garlic-noodles.jpg",
      excerpt: "The emergency dinner: silky noodles, garlic butter and parmesan, ready before the kettle cools.",
      ingredients: [
        "200 g noodles (spaghetti, udon or ramen all work)",
        "50 g butter",
        "4 garlic cloves, finely chopped",
        "1 tbsp soy sauce",
        "40 g parmesan, grated",
        "¼ tsp chilli flakes",
        "Handful flat-leaf parsley, chopped",
        "Reserved pasta water"
      ],
      steps: [
        { title: "Boil the noodles", text: "Cook the noodles in well-salted water until just shy of done. Before draining, scoop out a mug of the cooking water — it is the secret to a glossy sauce." },
        { title: "Melt the butter", text: "In a wide pan over low heat, melt the butter with the garlic. Keep the heat low so the garlic turns sweet and golden, never brown and bitter — about 2 minutes." },
        { title: "Emulsify", text: "Add 60 ml of the pasta water and the soy sauce, swirl the pan and let it bubble for 30 seconds. The water and butter will come together into a light sauce." },
        { title: "Toss hard", text: "Add the drained noodles and toss constantly for 1 minute so the sauce clings to every strand. Add a splash more water if it looks tight." },
        { title: "Finish at the table", text: "Off the heat, fold in the parmesan, chilli flakes and parsley. Serve immediately, with more parmesan on top." }
      ],
      tip: "Grate the parmesan as finely as you can. Coarse shreds clump together instead of melting into the butter.",
      productId: "p-digital-cookbook"
    },
    {
      id: "r-berry-smoothie",
      slug: "berry-protein-smoothie",
      title: "Berry Protein Power Smoothie",
      category: "Breakfast",
      time: "5 min",
      serves: "1",
      difficulty: "Beginner",
      image: "assets/img/recipe-berry-smoothie.jpg",
      excerpt: "Thick enough to eat with a spoon, with 30 g of protein and no chalky aftertaste.",
      ingredients: [
        "150 g frozen mixed berries",
        "1 small frozen banana, sliced",
        "200 ml milk of choice",
        "1 scoop vanilla protein powder (about 30 g)",
        "2 tbsp rolled oats",
        "1 tbsp chia seeds",
        "1 tsp honey, if your berries are sharp",
        "Ice, optional"
      ],
      steps: [
        { title: "Liquid first", text: "Pour the milk into the blender before anything else. Liquid at the bottom stops the blades from jamming and gives a smoother result." },
        { title: "Layer the rest", text: "Add the protein powder, oats, chia, frozen berries and banana. Let it sit for 2 minutes so the oats soften slightly." },
        { title: "Blend long", text: "Blend on high for 45–60 seconds. Most people stop at 20 seconds — the extra time is what turns grainy into thick and creamy." },
        { title: "Taste and adjust", text: "Add honey if it needs sweetness, or a splash more milk if the blender struggles. Blend 5 more seconds." },
        { title: "Serve cold", text: "Pour into a tall glass and top with berries, chia and a few oats. Drink within 20 minutes for the best texture." }
      ],
      tip: "Freeze the banana in slices, not whole. It blends into a soft-serve texture instead of fighting the blades.",
      productId: "p-mediterranean-reset"
    },
    {
      id: "r-lemon-potatoes",
      slug: "sheet-pan-lemon-herb-potatoes",
      title: "Sheet-Pan Lemon Herb Potatoes with Feta",
      category: "Sides",
      time: "40 min",
      serves: "4",
      difficulty: "Easy",
      image: "assets/img/recipe-lemon-potatoes.jpg",
      excerpt: "Crisp-edged potatoes, salty feta and enough lemon to cut through anything on the plate.",
      ingredients: [
        "900 g baby potatoes, halved",
        "3 tbsp olive oil",
        "1 tsp dried oregano",
        "Zest and juice of 1 lemon",
        "4 garlic cloves, smashed",
        "100 g feta, crumbled",
        "60 g Kalamata olives",
        "Salt and black pepper",
        "Handful parsley, chopped"
      ],
      steps: [
        { title: "Heat the oven properly", text: "Heat the oven to 220°C / 425°F with the empty baking tray inside. A hot tray is what gives potatoes their crust." },
        { title: "Dress the potatoes", text: "Toss the halved potatoes with oil, oregano, lemon zest, garlic, salt and pepper until every surface is coated." },
        { title: "Roast cut-side down", text: "Tip onto the hot tray and spread them cut-side down. Roast for 25 minutes without touching them." },
        { title: "Add the salty things", text: "Pull the tray out, scatter over the feta and olives, squeeze the lemon juice across everything and roast for 8 more minutes." },
        { title: "Finish with herbs", text: "Rest for 5 minutes, then scatter with parsley and an extra drizzle of oil. Serve straight from the tray." }
      ],
      tip: "Cutting potatoes to the same size is not fussiness — it is the difference between some being raw while others turn to mash.",
      productId: "p-air-fryer"
    }
  ],

  articles: [
    {
      id: "a-meal-prep",
      slug: "meal-prep-one-hour-five-containers",
      title: "Meal Prep Like a Pro: 5 Containers in 1 Hour",
      category: "Meal Prep",
      date: "Nov 12, 2026",
      readTime: "7 min read",
      image: "assets/img/article-meal-prep.jpg",
      excerpt: "A repeatable hour-long system that fills your fridge with food you actually want to eat on Wednesday.",
      body: [
        "Meal prep fails for one predictable reason: people cook five different meals at once, get exhausted by hour two, and eat takeaway for the rest of the week. The fix is to stop thinking in meals and start thinking in components.",
        "## Build a base, not a menu",
        "Cook one grain, one protein and two vegetables in bulk, then combine them differently across the week. Rice on Monday becomes a bowl on Tuesday and a fried rice on Wednesday. You are not eating the same meal five times — you are assembling it five ways.",
        "## The one-hour order of operations",
        "- **0:00** — oven to 220°C. Potatoes and a tray of vegetables go in first, because they take the longest and need no attention.",
        "- **0:10** — rice or quinoa on the hob. Set a timer; do not trust your memory.",
        "- **0:20** — season chicken thighs or salmon and get them into a second tray. Both reheat far better than chicken breast.",
        "- **0:35** — mix two sauces in jars. This is the step people skip and the reason prepped food tastes sad. A yoghurt-lemon-herb sauce and a tahini-lemon one will carry an entire week.",
        "- **0:45** — everything out, cool for ten minutes, then portion. Sauce goes in a separate small jar so nothing goes soggy.",
        "## What survives and what does not",
        "Roasted vegetables, grains, braised meats and dense sauces all improve overnight. Leafy salads, fried food and delicate fish do not. Keep lettuce whole and undressed, and chop it on the day.",
        "> Prepped food is only as good as its sauce. Two good sauces turn the same base into two completely different dinners.",
        "## Storage that protects your effort",
        "Glass containers with a proper seal, labelled with the day you cooked. Anything still in the fridge on day four should go in the freezer rather than the bin — that is money, not leftovers.",
        "Start with one hour, one grain, one protein, three vegetables and two sauces. Once that feels easy, add a second protein. That is the whole system."
      ]
    },
    {
      id: "a-pantry",
      slug: "pantry-staples-dinner",
      title: "10 Pantry Staples That Turn Anything Into Dinner",
      category: "Kitchen Tips",
      date: "Nov 5, 2026",
      readTime: "5 min read",
      image: "assets/img/hero.jpg",
      excerpt: "The short list I restock every month — because a good pantry is the difference between cooking and ordering.",
      body: [
        "A well-stocked pantry is not about having forty jars. It is about having the eight to ten things that finish a dish: the acid, the salt, the fat and the crunch.",
        "## The ten",
        "1. **Tinned tomatoes** — the base of more dinners than any other tin in the cupboard.",
        "2. **Good olive oil** — one everyday bottle for cooking, one better one for finishing.",
        "3. **Dried pasta in two shapes** — a long one and a short one covers almost everything.",
        "4. **Tinned chickpeas** — crisped in the oven, blended into hummus, or tossed into a stew.",
        "5. **Soy sauce** — the fastest way to add savoury depth to sauces, marinades and even dressings.",
        "6. **Rice vinegar or cider vinegar** — acid is what makes home cooking taste finished.",
        "7. **Chilli flakes and a good curry powder** — heat and complexity for almost no effort.",
        "8. **Garlic and onions** — obvious, and still the most used thing in your kitchen.",
        "9. **Parmesan** — a hard cheese rind in a soup is free flavour.",
        "10. **Frozen peas and frozen herbs** — vegetables and freshness with zero waste.",
        "## The twenty-minute formula",
        "Fat, aromatics, something tinned, something starchy, acid, crunch. Garlic in olive oil, a tin of tomatoes, pasta, a squeeze of vinegar, toasted breadcrumbs on top. That formula alone produces dozens of dinners.",
        "> If a dish tastes flat, it is almost never missing salt. It is usually missing acid.",
        "Restock these ten and you will shop for fresh food — vegetables, protein, bread — rather than shopping for a recipe. That is the switch that makes cooking a habit instead of a project."
      ]
    },
    {
      id: "a-breakfasts",
      slug: "five-fast-breakfasts",
      title: "Five Breakfasts You Can Make Before Coffee",
      category: "Breakfast",
      date: "Oct 28, 2026",
      readTime: "6 min read",
      image: "assets/img/recipe-berry-smoothie.jpg",
      excerpt: "Protein-first mornings that take under eight minutes and do not involve a sad bowl of cereal.",
      body: [
        "Most breakfast advice asks for twenty minutes you do not have. These five take less time than the queue at a coffee shop, and each one is built around protein so you are not hungry again by ten.",
        "## 1. The spoon-thick smoothie",
        "Frozen berries, half a frozen banana, milk, oats and a scoop of protein powder. Blend for a full 60 seconds. Thick enough to eat with a spoon, which makes it feel like a meal instead of a drink.",
        "## 2. Eggs on toast, properly",
        "Low heat, butter, and stir the eggs slowly for four minutes. Take them off while they still look slightly wet — they finish cooking in the pan. Season at the end, never at the start.",
        "## 3. Yoghurt with a crunchy layer",
        "Thick Greek yoghurt, honey, toasted oats and whatever fruit is in the bowl. Toast a big batch of oats on Sunday and keep them in a jar so this takes ninety seconds on a weekday.",
        "## 4. Overnight oats that are not boring",
        "Equal parts oats and milk, a spoon of chia, a pinch of salt and grated apple. The salt and the apple are the difference between this and wallpaper paste.",
        "## 5. A savoury toast that counts",
        "Sourdough, smashed avocado, feta, chilli flakes, lemon. Add a fried egg if you have two extra minutes and it becomes a real meal.",
        "> Prep one thing the night before. Toasted oats, chopped fruit, or a jar of dressing. One minute of prep is the whole difference between cooking and skipping."
      ]
    }
  ],

  products: [
    {
      id: "p-mediterranean-reset",
      title: "The 30-Day Mediterranean Reset",
      brand: "Digistore24",
      category: "Digital Meal Plan",
      price: "$17",
      was: "$39",
      badge: "Best seller",
      image: "assets/img/product-ebook.jpg",
      blurb: "A 30-day plan with weekly grocery lists, portion guides and 90 recipes built around real, satisfying food.",
      bullets: ["30 days of done-for-you meals", "Printable weekly shopping lists", "Instant download, all devices"],
      url: DS24_LINK
    },
    {
      id: "p-air-fryer-pack",
      title: "Air Fryer Comfort Food Made Simple",
      brand: "Digistore24",
      category: "Digital Recipe Pack",
      price: "$14",
      was: "$29",
      badge: "Reader favourite",
      image: "assets/img/recipe-lemon-potatoes.jpg",
      blurb: "Sixty air fryer recipes with exact times and temperatures — crispy results without the guesswork.",
      bullets: ["60 tested recipes with timings", "Beginner-friendly, no fancy gear", "Instant PDF download"],
      url: DS24_LINK
    },
    {
      id: "p-digital-cookbook",
      title: "High-Protein, Low-Effort: 60 Recipes",
      brand: "Digistore24",
      category: "Digital Cookbook",
      price: "$19",
      was: "$34",
      badge: "",
      image: "assets/img/recipe-tuscan-salmon.jpg",
      blurb: "Every recipe lands at 30 g of protein or more, with five ingredients or fewer and a 25-minute ceiling.",
      bullets: ["60 high-protein recipes", "5 ingredients or fewer each", "Macros listed per serving"],
      url: DS24_LINK
    },
    {
      id: "p-air-fryer",
      title: "5.8L Digital Air Fryer",
      brand: "AliExpress",
      category: "Kitchen Gear",
      price: "$52",
      was: "$78",
      badge: "Top pick",
      image: "assets/img/product-air-fryer.jpg",
      blurb: "The size that actually fits a family meal, with a non-stick basket that goes in the dishwasher.",
      bullets: ["5.8L family capacity", "8 presets, 80–200°C range", "Dishwasher-safe basket"],
      url: "https://www.aliexpress.com/w/wholesale-digital-air-fryer.html"
    },
    {
      id: "p-cast-iron",
      title: "Pre-Seasoned Cast Iron Skillet, 26cm",
      brand: "AliExpress",
      category: "Kitchen Gear",
      price: "$29",
      was: "$45",
      badge: "Everyday hero",
      image: "assets/img/product-cast-iron.jpg",
      blurb: "One pan that sears, bakes and goes from hob to oven. The best value pan in any kitchen.",
      bullets: ["Pre-seasoned, ready to use", "Oven safe to 260°C", "Works on gas, electric and induction"],
      url: "https://www.aliexpress.com/w/wholesale-cast-iron-skillet.html"
    }
  ]
};
