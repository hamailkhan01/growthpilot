import type { Business, Post } from "../types";

/**
 * Fictional sample data for the free demo. The posts imitate public forum threads (no usernames are kept,
 * by design), and every business uses the reserved .example domain. With REDDIT_CLIENT_ID/SECRET and
 * SERPER_API_KEY set, the same agents search real public posts and real businesses instead.
 */
interface SamplePost extends Omit<Post, "createdAt" | "source" | "url"> {
  daysAgo: number;
}

const COFFEE_RULES = "Self-promotion must be clearly disclosed. Don't post links to your own shop.";

const POSTS: SamplePost[] = [
  { id: "c1", community: "r/pourover", daysAgo: 1, comments: 4, rules: COFFEE_RULES, title: "First pour-over setup, which beans should I start with?", body: "Just got a V60 for my birthday. I want something bright but not too sour. Budget around $20 a bag. Any recommendations for coffee beans that are good for beginners?" },
  { id: "c2", community: "r/espresso", daysAgo: 2, comments: 9, title: "Looking for an espresso blend that works with milk", body: "I make two lattes a day on a Breville. Supermarket beans taste burnt. Looking for a medium-dark espresso blend under $20 that ships to the US. Any suggestions?" },
  { id: "c3", community: "r/Coffee", daysAgo: 3, comments: 6, rules: COFFEE_RULES, title: "Gift for my dad who just got into specialty coffee?", body: "He has a French press and buys pre-ground coffee. Thinking a sampler of beans or a grinder, under $60. What would you get him?" },
  { id: "c4", community: "r/Coffee", daysAgo: 5, comments: 31, rules: COFFEE_RULES, title: "Is a hand grinder really worth it?", body: "Pre-ground vs grinding fresh: is the difference actually noticeable for a French press, or is it coffee snobbery?" },
  { id: "c5", community: "r/Portland", daysAgo: 4, comments: 22, rules: "No self-promotion or advertising by businesses.", title: "Best local coffee roasters in Portland?", body: "Moving to Portland next month. Where do locals buy their coffee beans?" },
  { id: "c6", community: "r/Coffee", daysAgo: 2, comments: 15, rules: COFFEE_RULES, title: "Rant: my subscription box sent stale beans again", body: "Third month in a row the roast date was six weeks old. Cancelling. Does anyone know a coffee subscription that actually roasts to order?" },
  { id: "c7", community: "r/Coffee", daysAgo: 1, comments: 2, title: "Selling my grinder, barely used", body: "Selling a conical burr grinder, used three times. $60 shipped. DM me." },
  { id: "c8", community: "r/decaf", daysAgo: 6, comments: 5, title: "Decaf that doesn't taste like cardboard?", body: "Cutting caffeine for health reasons and missing good coffee. Need decaf recommendations, whole bean, medium roast preferred." },
  { id: "c9", community: "r/Coffee", daysAgo: 9, comments: 12, rules: COFFEE_RULES, title: "What's the actual difference between light roast and medium roast?", body: "Every bag says fruity or chocolatey. How should I choose between a light roast and a medium roast for drip coffee?" },
  { id: "c10", community: "r/tea", daysAgo: 2, comments: 7, title: "Best oolong for beginners?", body: "Looking for a forgiving oolong to start with, under $15." },
  { id: "p1", community: "r/Greyhounds", daysAgo: 1, comments: 7, title: "Need a warm sweater for my greyhound, nothing fits his chest", body: "Every dog sweater I buy rides up or is too short in the back. He shivers on walks below 40F. Happy to spend up to $50 for something that actually fits a deep chest." },
  { id: "p2", community: "r/chihuahua", daysAgo: 2, comments: 3, title: "Raincoat recommendations for a 5 lb chihuahua?", body: "She refuses to go outside when it rains. Looking for a light, waterproof dog raincoat that's easy to put on. Any recommendations?" },
  { id: "p3", community: "r/dogs", daysAgo: 4, comments: 41, rules: "No advertising or self-promotion.", title: "Do dogs actually need sweaters or is it just for looks?", body: "My neighbour puts a sweater on her dachshund every morning. Is that necessary or is it just for the photos?" },
  { id: "p4", community: "r/Dachshund", daysAgo: 3, comments: 2, title: "Gift ideas for a new dachshund mom?", body: "My sister just adopted a mini doxie. I want to get her something cute and useful under $40, maybe a dog sweater?" },
  { id: "p5", community: "r/knitting", daysAgo: 2, comments: 9, title: "Free pattern for a dog sweater?", body: "I'd like to knit a dog sweater myself for my pug. Does anyone have a free pattern?" },
  { id: "p6", community: "r/AskVet", daysAgo: 1, comments: 4, title: "Dog keeps scratching after wearing a sweater", body: "Red patches under her front legs after wearing a wool sweater. Should I see the vet?" },
  { id: "p7", community: "r/whippets", daysAgo: 5, comments: 6, title: "Pajamas for a whippet who steals blankets", body: "Looking for dog pajamas that cover the legs, size for a 30 lb whippet. He gets cold at night. Where do you buy them?" },
  { id: "p8", community: "r/dogs", daysAgo: 1, comments: 0, title: "[Promo] 20% off our orthopedic dog beds this week", body: "Use code COMFY20 at checkout. Free shipping!" },
  { id: "o1", community: "r/StandingDesk", daysAgo: 2, comments: 11, title: "Recommend a sturdy standing desk under $600?", body: "Mine wobbles badly at standing height. I'm 6'2 so it needs to go high. Budget is $600. Which standing desks are actually stable?" },
  { id: "o2", community: "r/smallbusiness", daysAgo: 3, comments: 8, title: "Buying standing desks for a team of 15, where should we look?", body: "We're moving into a new office in Austin and want sit-stand desks for everyone. Any vendors that do volume pricing and setup?" },
  { id: "o3", community: "r/WorkFromHome", daysAgo: 4, comments: 14, title: "Neck pain from laptop: is a monitor arm worth it?", body: "Working from home on a laptop all day and my neck is killing me. Is a monitor arm worth it, or should I just get a laptop stand?" },
  { id: "o4", community: "r/ergonomics", daysAgo: 6, comments: 5, title: "Anti-fatigue mat recommendations?", body: "Standing about four hours a day now and my feet hurt. Looking for a good anti-fatigue mat, budget around $60." },
  { id: "o5", community: "r/StandingDesk", daysAgo: 12, comments: 19, title: "Desk motor died after two years and warranty refused", body: "Never buying from that brand again. Just venting." },
  { id: "o6", community: "r/battlestations", daysAgo: 1, comments: 52, title: "My new setup after six months of saving", body: "Finally finished my desk setup. Dual monitors, new chair, the works." },
];

export function samplePosts(now = Date.now()): Post[] {
  return POSTS.map(({ daysAgo, ...p }) => ({
    ...p,
    source: "sample",
    url: `https://www.reddit.com/${p.community}/comments/sample_${p.id}/`,
    createdAt: new Date(now - daysAgo * 86_400_000 - 3_600_000).toISOString(),
  }));
}

export const SAMPLE_BUSINESSES: (Business & { vertical: string; type: string })[] = [
  { id: "b1", vertical: "coffee", type: "cafe", source: "sample", name: "Fern & Fig Café", url: "https://fernandfig.example", contactUrl: "https://fernandfig.example/contact", location: "Portland, Oregon", snippet: "Independent neighbourhood café in Sellwood. Fresh pastries, local ingredients and rotating guest coffees from small roasters." },
  { id: "b2", vertical: "coffee", type: "cafe", source: "sample", name: "Bridgeway Bakery", url: "https://bridgewaybakery.example", contactUrl: "https://bridgewaybakery.example/about", location: "Portland, Oregon", snippet: "Family bakery and coffee bar. We bake everything in-house and are looking for a new local coffee partner this spring." },
  { id: "b3", vertical: "coffee", type: "office", source: "sample", name: "Northline Studio", url: "https://northlinestudio.example", contactUrl: "https://northlinestudio.example/contact", location: "Portland, Oregon", snippet: "Design agency with a team of 40 in the Pearl District. Hiring designers and engineers." },
  { id: "b4", vertical: "coffee", type: "gift", source: "sample", name: "Box & Bow Gifting", url: "https://boxandbow.example", contactUrl: "https://boxandbow.example/partners", location: "Seattle, Washington", snippet: "Curated corporate gift boxes featuring small makers from the Pacific Northwest. Become a maker partner." },
  { id: "b5", vertical: "coffee", type: "coworking", source: "sample", name: "Hatch Coworking", url: "https://hatchcowork.example", contactUrl: "https://hatchcowork.example/contact", location: "Portland, Oregon", snippet: "Coworking space with 120 members, free coffee and tea, meeting rooms and events." },
  { id: "b6", vertical: "coffee", type: "cafe", source: "sample", name: "Daily Grind Express", url: "https://dailygrindexpress.example", contactUrl: null, location: "Dallas, Texas", snippet: "National franchise with over 300 drive-through locations. Franchise opportunities available." },
  { id: "b7", vertical: "pets", type: "boutique", source: "sample", name: "Wag & Whistle", url: "https://wagandwhistle.example", contactUrl: "https://wagandwhistle.example/contact", location: "Asheville, North Carolina", snippet: "Independent pet boutique downtown. We stock locally made collars, treats and clothing for small breeds." },
  { id: "b8", vertical: "pets", type: "groomer", source: "sample", name: "Sudsy Paws Grooming", url: "https://sudsypaws.example", contactUrl: "https://sudsypaws.example/book", location: "Asheville, North Carolina", snippet: "Gentle grooming for small dogs and anxious pups. Small retail shelf with grooming products." },
  { id: "b9", vertical: "pets", type: "daycare", source: "sample", name: "Happy Tails Daycare", url: "https://happytailsdaycare.example", contactUrl: "https://happytailsdaycare.example/contact", location: "Charlotte, North Carolina", snippet: "Dog daycare and boarding with a small shop at reception. Over 200 dogs a week." },
  { id: "b10", vertical: "pets", type: "boutique", source: "sample", name: "The Greyhound Shop", url: "https://thegreyhoundshop.example", contactUrl: "https://thegreyhoundshop.example/wholesale", location: "Toronto, Ontario", snippet: "Online shop for sighthound owners: martingale collars, coats and beds made for greyhounds and whippets. We work with independent makers." },
  { id: "b11", vertical: "pets", type: "boutique", source: "sample", name: "PetMart Superstore", url: "https://petmart.example", contactUrl: null, location: "Atlanta, Georgia", snippet: "Big-box pet supply chain with 900 stores nationwide." },
  { id: "b12", vertical: "office", type: "coworking", source: "sample", name: "Foundry Coworking", url: "https://foundrycowork.example", contactUrl: "https://foundrycowork.example/contact", location: "Austin, Texas", snippet: "Coworking space opening a second location in East Austin this summer with 80 new desks." },
  { id: "b13", vertical: "office", type: "startup", source: "sample", name: "Brightpath Health", url: "https://brightpathhealth.example", contactUrl: "https://brightpathhealth.example/contact", location: "Austin, Texas", snippet: "Health-tech startup that just raised a Series A. Growing from 25 to 60 people and hiring across engineering." },
  { id: "b14", vertical: "office", type: "designer", source: "sample", name: "Lane Interior Studio", url: "https://laneinterior.example", contactUrl: "https://laneinterior.example/contact", location: "Austin, Texas", snippet: "Commercial interior designers for offices and studios. We source furniture for our clients' fit-outs." },
  { id: "b15", vertical: "office", type: "clinic", source: "sample", name: "Motion Physio", url: "https://motionphysio.example", contactUrl: "https://motionphysio.example/contact", location: "Austin, Texas", snippet: "Physiotherapy clinic specialising in back and neck pain for desk workers. Workplace ergonomics assessments." },
  { id: "b16", vertical: "office", type: "startup", source: "sample", name: "Copperleaf Software", url: "https://copperleaf.example", contactUrl: "https://copperleaf.example/careers", location: "Denver, Colorado", snippet: "Remote-first software company with a small office for 12 people." },
];
