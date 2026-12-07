const state = { race: 'mar', cond: [] };
export function setCtx(race, cond) { state.race = race; state.cond = cond; }
export const RACES = {
  k5:   {name:"5K", hours:0.5, tag:"Road / parkrun", ex:"parkrun (weekly), Carlsbad 5000, Monaco Run 5K", sub:"Short and fast. Keep the kit light and the warm-up long.", strip:["5 km","Road · park · trail","Warm-up 15–20 min"]},
  k10:  {name:"10K", hours:1, tag:"Road", ex:"Peachtree Road Race, BOLDER BOULDER, TCS World 10K Bengaluru, 10K Valencia", sub:"Threshold effort. You only need fuel if you'll be out longer than about an hour.", strip:["10 km","Road","Aid every ~3 km"]},
  half: {name:"Half Marathon", hours:2.25, tag:"Road", ex:"Great North Run, Copenhagen Half, Vedanta Delhi Half, RAK Half", sub:"The first distance where gels and a fuel plan start to matter.", strip:["21.1 km","Road","1–3 gels typical"]},
  mar:  {name:"Marathon", hours:4.5, tag:"Road", ex:"Tokyo, Boston, London, Berlin, Chicago, NYC, Sydney, Cape Town, Tata Mumbai", sub:"Shoes, fuel and anti-chafe make or break this race. Nothing new on race day.", strip:["42.195 km","Road","Majors · BQ courses"]},
  ultra:{name:"Road Ultra", hours:10, tag:"Road ultra 50–250 km", ex:"Comrades, Two Oceans, Spartathlon, Badwater 135", sub:"Long hours on tarmac. Plan heat, foot care, solid food and crew or drop bags.", strip:["50–250 km","Road","Checkpoint cutoffs"]},
  trail:{name:"Trail / Mountain Ultra", hours:20, tag:"Trail ultra", ex:"UTMB Mont-Blanc, Western States, Lavaredo, Ultra-Trail Australia, Vietnam Mountain Marathon", sub:"Mandatory kit is checked at bib pick-up. Plan for night, cold, storms and long gaps between aid stations.", strip:["50–170 km","Trail · alpine","Mandatory kit check"]},
  byu:  {name:"Backyard Ultra", hours:24, tag:"6.706 km every hour", ex:"Big's Backyard (Bell Buckle), national team satellites, Dead Cow Gully", sub:"Your camp by the corral is your aid station. Run a lap, then sit, eat and fix your feet.", strip:["6.706 km / hour","Trail by day · road by night","Last one standing"]},
  t70:  {name:"IRONMAN 70.3", hours:6, tag:"1.9 · 90 · 21.1 km", ex:"70.3 Worlds Chattanooga, Da Nang, Ha Long Bay, Goa, Dubai, Mallorca, Sunshine Coast", sub:"Three sports, two transitions and one rack. Most of your fuel goes on the bike.", strip:["1.9 km swim","90 km bike","21.1 km run","Cutoff 8h30"]},
  t140: {name:"IRONMAN 140.6", hours:13, tag:"3.8 · 180 · 42.2 km", ex:"Kona, Challenge Roth, Frankfurt, Lanzarote, IRONMAN Vietnam, Western Australia", sub:"A full day. Pack special-needs bags, bike spares and night-run kit.", strip:["3.8 km swim","180 km bike","42.2 km run","Cutoff 17h"]},
  hyrox:{name:"HYROX", hours:1.5, tag:"8 × 1 km + 8 stations, indoor", ex:"Hong Kong 2027 Worlds, London ExCeL, Paris, Dallas, Seoul, Guangzhou", sub:"Indoors, high intensity. The right grip, fitted clothing and a station plan matter more than gadgets.", strip:["8 km run","8 stations","Indoor · convention hall"]}
};
export const CONDS = {
  hot:{name:"Hot / humid"}, cold:{name:"Cold"}, rain:{name:"Rain"}, night:{name:"Dark start / night"},
  alt:{name:"High altitude"}, aqi:{name:"Poor air quality"}, travel:{name:"Travelling to race"}
};
const RUN=["k5","k10","half","mar","ultra","trail","byu"], LONG=["half","mar","ultra","trail","byu"],
      ULT=["ultra","trail","byu"], TRI=["t70","t140"], ALL=Object.keys(RACES),
      OUT=ALL.filter(r=>r!=="hyrox"), ENDU=[...LONG,...TRI];

/* when: B = buy/prep ahead · N = pack night before · M = race morning · P = post-race bag
   type: g = gear (Own + Pack) · t = task (Done)                        pri: E essential · R recommended · O optional */
export const CATS = ["Race-week tasks","Shoes & socks","Race clothing","Weather layers","Fuel","Hydration","Tech & timing",
  "Body care & first aid","Swim","Bike","Transition","Trail mandatory kit","Backyard camp","HYROX specifics",
  "Race admin & documents","Post-race bag","Travel"];
const I = (c,n,r,p,w,why,o={}) => ({c,n,r,p,w,why,t:o.t||"g",cond:o.cond,q:o.q,not:o.not});
export const ITEMS = [
/* Race-week tasks */
I("Race-week tasks","Rehearse race kit on a long session",ALL,"E","B","Wear everything you'll race in (shoes, clothing, fuel, belt) at least once.",{t:"t"}),
I("Race-week tasks","Practise race fuel in training",ENDU.concat("hyrox"),"E","B","Train your gut with the same gels and drink you'll use on the day.",{t:"t"}),
I("Race-week tasks","Study course map, elevation and aid stations",ALL,"R","B","Know where the climbs, aid, toilets and cutoffs are.",{t:"t"}),
I("Race-week tasks","Write a pacing or split plan",["k10","half","mar","ultra","t70","t140","hyrox"],"R","B","Target pace per km, or per station for HYROX.",{t:"t"}),
I("Race-week tasks","Trim toenails 2–3 days before",RUN.concat(TRI),"R","B","Trimming the night before can leave sore edges.",{t:"t"}),
I("Race-week tasks","Charge watch, lights, power bank and bike Di2/eTap",ALL,"E","B","Charge them the day before.",{t:"t"}),
I("Race-week tasks","Get the bike serviced 1–2 weeks before",TRI,"E","B","New chain or cables need a test ride before race day.",{t:"t"}),
I("Race-week tasks","Check the race-week forecast and water temperature",OUT,"R","B","This decides layers, sunscreen and whether wetsuits are allowed.",{t:"t"}),
I("Race-week tasks","Attend or watch the athlete briefing",["trail","byu","t70","t140","hyrox"],"E","B","Rule changes, course diversions and cutoff updates are announced there.",{t:"t"}),
I("Race-week tasks","Plan carb-loading (36–48 h before)",["mar","ultra","trail","t70","t140"],"R","B","Roughly 8–10 g carbs per kg of body weight per day, low in fibre.",{t:"t"}),
I("Race-week tasks","Agree your crew plan and meeting points",["ultra","trail","byu","t140"],"E","B","Who is at which aid station, with what, and at what time.",{t:"t"}),
I("Race-week tasks","Plan travel to the start and parking",ALL,"R","B","Many starts close roads by 05:00.",{t:"t"}),

/* Shoes & socks */
I("Shoes & socks","Race shoes, broken in (50–100 km)",["k5","k10","half","mar","ultra","t70","t140"],"E","B","Never race in brand-new shoes. Carbon racers suit half to marathon; trainers are fine for 5K and 10K."),
I("Shoes & socks","Trail shoes with lug grip",["trail","byu"],"E","B","4–6 mm lugs for mud and a rock plate for technical ground."),
I("Shoes & socks","HYROX shoes with sled-friendly grip",["hyrox"],"E","B","A flat, grippy outsole for pushing on carpet or turf, light enough for 8 km of running."),
I("Shoes & socks","Second pair of shoes, half a size up",["ultra","trail","byu","t140"],"R","N","Feet swell after about 6 hours. Put them in a drop bag or your camp."),
I("Shoes & socks","Technical running socks (no cotton)",ALL,"E","N","Synthetic or merino, tested on long runs."),
I("Shoes & socks","Spare socks",ENDU,"R","N","For drop bags, T2 or a wet course.",{q:h=>Math.max(1,Math.ceil(h/8))+" pair"+(Math.ceil(h/8)>1?"s":"")}),
I("Shoes & socks","Toe socks",ULT,"O","B","Cut down on blisters between the toes."),
I("Shoes & socks","Gaiters",["trail","byu"],"O","B","Keep grit and stones out of your shoes."),
I("Shoes & socks","Elastic or lock laces",TRI.concat("hyrox"),"R","B","Faster T2, and no laces coming undone under the sled."),
I("Shoes & socks","Spare laces",ULT.concat(TRI),"O","N","They weigh nothing and save a race."),
I("Shoes & socks","Cycling shoes, cleats checked",TRI,"E","B","Check cleat bolts are tight and the cleats aren't worn."),

/* Race clothing */
I("Race clothing","Race top or singlet (race-tested)",RUN,"E","N","Tested on a long run for chafe points."),
I("Race clothing","Shorts or tights with gel pockets",RUN,"E","N","Waistband pockets hold 4–6 gels."),
I("Race clothing","Sports bra (race-tested)",ALL,"E","N","Mark chafe lines and apply balm."),
I("Race clothing","Tri suit (front zip, thin chamois)",TRI,"E","B","Worn through all three legs. Check your race's rules on sleeves and zips."),
I("Race clothing","Fitted training top (no loose straps)",["hyrox"],"E","N","Loose clothing snags on the sled rope and blocks the judge's view."),
I("Race clothing","Cap or visor",OUT,"R","N","Shade, sweat control and somewhere to put ice."),
I("Race clothing","Sunglasses",OUT,"R","N","Glare off water and roads, and wind on the bike."),
I("Race clothing","Race belt for your bib",TRI.concat(["ultra","trail"]),"R","N","Wear the bib on your back on the bike and turn it to the front for the run."),
I("Race clothing","Throwaway layer for the start corral",["half","mar","ultra"],"R","M","An old hoodie. Most big races donate discarded clothing."),
I("Race clothing","Compression calf sleeves",LONG,"O","N","Optional. Some runners like them for long descents."),
I("Race clothing","Knee sleeves",["hyrox"],"O","N","For lunges and wall balls on a hard floor."),
I("Race clothing","Sweatband or headband",["hyrox","k5","k10"],"O","N","Stops sweat dripping into your eyes during the wall balls."),

/* Weather layers */
I("Weather layers","Cooling towel or ice bandana",OUT,"R","N","Fill it with ice at aid stations.",{cond:"hot"}),
I("Weather layers","UV / cooling arm sleeves",OUT,"O","N","Cool your skin when soaked with water.",{cond:"hot"}),
I("Weather layers","Extra sweat-proof sunscreen (SPF 50)",OUT,"E","M","Reapply at T1/T2 or aid stations.",{cond:"hot"}),
I("Weather layers","Higher-sodium electrolytes",ENDU.concat("hyrox"),"E","N","Use about 500–1,000 mg sodium per litre in heat.",{cond:"hot"}),
I("Weather layers","Thin gloves",OUT,"R","N","Throw away or tuck them in once you warm up.",{cond:"cold"}),
I("Weather layers","Beanie or ear band",OUT,"R","N","",{cond:"cold"}),
I("Weather layers","Arm warmers",OUT,"R","N","Roll them down as you warm up. Essential for cold bike descents.",{cond:"cold"}),
I("Weather layers","Wind vest or gilet",OUT,"O","N","For the bike in triathlon and exposed ridges on trail.",{cond:"cold"}),
I("Weather layers","Light rain jacket or poncho",OUT,"R","N","",{cond:"rain"}),
I("Weather layers","Bin-bag poncho for the start",["half","mar","ultra","t70","t140"],"O","M","Keeps you dry in the corral.",{cond:"rain"}),
I("Weather layers","Dry socks in a ziplock",OUT,"R","N","Swap at a drop bag or T2.",{cond:"rain"}),
I("Weather layers","Ziplock bags for phone and gels",OUT,"R","N","",{cond:"rain"}),
I("Weather layers","Headlamp",["k5","k10","half","mar","t70","t140"],"E","N","For pre-dawn and midnight starts (e.g. Mumbai 05:00, VnExpress Midnight, Comrades).",{cond:"night"}),
I("Weather layers","Reflective band or clip-on light",OUT,"R","N","",{cond:"night"}),
I("Weather layers","Lip balm with SPF",OUT,"R","N","Thin, dry air and strong UV.",{cond:"alt"}),
I("Weather layers","Buff or neck gaiter",OUT,"R","N","For dust, cold and sun.",{cond:"alt"}),
I("Weather layers","Extra fluids and electrolytes",ENDU,"R","N","You lose more fluid breathing at altitude.",{cond:"alt"}),
I("Weather layers","N95 / FFP2 mask for warm-up and travel",ALL,"O","N","For days with a high AQI (e.g. Delhi, Beijing). Check the AQI on race morning.",{cond:"aqi"}),

/* Fuel */
I("Fuel","Energy gels",ENDU.concat("k10"),"E","B","Take one every 20–40 min after the first 30–45 min.",{q:h=>{const g=gelCount(h);return g?("~"+g+(TRI.includes(state.race)?" gel-equivalents":" gels")):"optional 1"}}),
I("Fuel","Caffeinated gels",ENDU,"O","B","1–2 for the final third. Test them in training first."),
I("Fuel","Chews, bars or real food",ULT.concat("t140"),"R","B","Solid food from hour 4–6 onward: rice balls, potatoes, wraps, salted nuts."),
I("Fuel","Salt capsules",ULT.concat("t140"),"O","B","For heat and heavy sweaters, on top of electrolyte drink."),
I("Fuel","Race-morning breakfast (tested)",ALL,"E","M","Eat 2–3 h before: 1–4 g carbs per kg, low fibre, nothing new."),
I("Fuel","Pre-start gel, 10–15 min before",["half","mar","ultra","t70","t140","hyrox"],"R","M",""),
I("Fuel","Bike nutrition in bento box or taped to top tube",TRI,"E","N","Most of your calories go on the bike."),
I("Fuel","Special-needs bag food",["t140","ultra"],"O","N","Something savoury you'll crave at halfway."),
I("Fuel","Drop-bag food",["trail","ultra"],"R","N","Label it with your bib number and the aid-station name."),
I("Fuel","Lap-by-lap food buffet",["byu"],"E","N","Eat something every lap from hour 2: sandwiches, noodles, fruit, sweets."),
I("Fuel","Hot food or broth for the night",["byu","trail"],"R","N","Warm, salty and easy to eat when your stomach turns."),
I("Fuel","Post-race recovery snack (carbs + 20–30 g protein)",ALL,"R","P",""),

/* Hydration */
I("Hydration","Water bottle for the start area",ALL,"R","M","Sip until the corral, then drop it in the donation bins."),
I("Hydration","Handheld bottle or soft flask",["half","mar","ultra"],"O","N","So you can skip crowded aid stations."),
I("Hydration","Soft flasks, 500 ml × 2",["trail","ultra"],"E","N",""),
I("Hydration","Hydration vest (5–12 L)",["trail","ultra"],"E","B","Carries your mandatory kit, so fit it fully loaded."),
I("Hydration","Collapsible cup",["trail","ultra"],"E","N","Many trail races, including UTMB events, are cupless."),
I("Hydration","Bike bottles × 2–3",TRI,"E","N","One plain water and one or two mixed carb and electrolyte drink."),
I("Hydration","Aero / between-the-arms bottle",TRI,"O","B",""),
I("Hydration","Electrolyte tablets or powder",ENDU.concat("hyrox"),"E","B","",{q:h=>fluidNote(h)}),
I("Hydration","Big bottle and shaker at camp",["byu"],"E","N","Pre-mix bottles for your crew to hand over each lap."),

/* Tech & timing */
I("Tech & timing","GPS watch, charged, race screens set",ALL,"R","N","Turn on auto-lap and the data fields you'll check."),
I("Tech & timing","Charging cable",ULT.concat(TRI),"R","N","Charge the watch at camp or in a drop bag if the battery is short."),
I("Tech & timing","Heart-rate strap",ALL,"O","N","More accurate than the wrist sensor for pacing by HR."),
I("Tech & timing","Bike computer",TRI,"R","N","Show power, HR and the distance to the next aid."),
I("Tech & timing","Power meter: calibrated / zero-offset",TRI,"O","M","Do it on race morning, after setting tyre pressure."),
I("Tech & timing","Phone, charged, with the organiser's number saved",ULT.concat(TRI),"E","N","Mandatory in most trail and ultra races."),
I("Tech & timing","Power bank and cable",["trail","byu","ultra","t140"],"R","N",""),
I("Tech & timing","Headlamp + spare batteries",["trail","byu","ultra"],"E","N","Trail races with night sections often require two lights. Backyard night loops are on road."),
I("Tech & timing","Timing chip and ankle strap",TRI,"E","M","Wear it on the left ankle, under the wetsuit."),
I("Tech & timing","Headphones (check the rules)",RUN,"O","N","Banned at many races and at IRONMAN. Some allow bone-conduction models."),

/* Body care */
I("Body care & first aid","Anti-chafe balm",ALL,"E","M","Inner thighs, underarms, bra line, feet and wetsuit neck."),
I("Body care & first aid","Nipple plasters",LONG.concat(TRI),"R","M",""),
I("Body care & first aid","Sunscreen",OUT,"R","M","Apply 20 min before the start."),
I("Body care & first aid","Blister kit (blister plasters, tape, needle, wipes)",["mar","ultra","trail","byu","t140"],"R","N",""),
I("Body care & first aid","Kinesiology or zinc tape",ENDU,"O","N","Pre-tape known hotspots."),
I("Body care & first aid","Foot powder",["byu","trail","ultra"],"O","N","Keeps feet dry in long races."),
I("Body care & first aid","Personal medication / inhaler",ALL,"E","N","Ask your doctor about painkillers. NSAIDs during endurance races carry a kidney risk."),
I("Body care & first aid","Toilet paper and hand sanitiser",ALL,"R","M","Portaloo queues run out."),
I("Body care & first aid","Wet wipes",ULT.concat(TRI),"R","N",""),
I("Body care & first aid","Hair ties / clips",ALL,"O","N",""),

/* Swim */
I("Swim","Wetsuit (race-tested)",TRI,"E","B","Age-groupers can wear one in water up to 24.5 °C. Check the water temperature in race week."),
I("Swim","Goggles: clear + tinted",TRI,"E","N","Tinted for a sunrise start facing the sun."),
I("Swim","Spare goggles",TRI,"R","N","Straps snap in the start pen."),
I("Swim","Race-issued swim cap (+ your own underneath if cold)",TRI,"E","M",""),
I("Swim","Swimskin for non-wetsuit swims",TRI,"O","B","For warm-water races (e.g. Cozumel, Langkawi, Da Nang)."),
I("Swim","Anti-fog spray",TRI,"O","N",""),
I("Swim","Earplugs / nose clip",TRI,"O","N",""),
I("Swim","Neoprene cap or booties",TRI,"O","N","Only if allowed in cold water.",{cond:"cold"}),
I("Swim","Wetsuit glide balm for neck",TRI,"R","M","Prevents the wetsuit neck chafe."),

/* Bike */
I("Bike","Helmet (approved, strap fitted)",TRI,"E","N","No helmet, no race. It must stay buckled whenever you're touching the bike."),
I("Bike","Race number stickers on bike and helmet",TRI,"E","N",""),
I("Bike","Spare tube(s) or tubeless plugs",TRI,"E","N",""),
I("Bike","CO2 cartridges + inflator, or mini pump",TRI,"E","N","Carry two cartridges."),
I("Bike","Tyre levers",TRI,"E","N",""),
I("Bike","Multitool",TRI,"R","N",""),
I("Bike","Saddle bag or bottle-cage tool storage",TRI,"R","B",""),
I("Bike","Floor pump for race morning",TRI,"R","M","Transition usually has a few shared pumps with long queues."),
I("Bike","Set an easy gear before racking",TRI,"R","M","",{t:"t"}),
I("Bike","Chain lube",TRI,"O","N",""),
I("Bike","Bike box or bag",TRI,"O","B","",{cond:"travel"}),

/* Transition */
I("Transition","Transition towel",TRI,"R","N","Marks your spot and lets you dry your feet."),
I("Transition","Transition bags (swim-to-bike, bike-to-run, street wear)",TRI,"E","N","Issued at check-in at most IRONMAN races. Label everything with your bib."),
I("Transition","Talc in shoes",TRI,"O","M","Helps feet slide in when wet."),
I("Transition","Walk the swim-out → bike → run-out route",TRI,"E","N","Count the racks so you can find your bike.",{t:"t"}),

/* Trail mandatory kit */
I("Trail mandatory kit","Waterproof jacket with hood (taped seams)",["trail"],"E","B","Checked at bib pick-up at most mountain races."),
I("Trail mandatory kit","Waterproof trousers",["trail"],"R","B","Mandatory at UTMB and many alpine races."),
I("Trail mandatory kit","Warm long-sleeve mid-layer",["trail"],"E","N",""),
I("Trail mandatory kit","Warm hat / buff + gloves",["trail"],"E","N",""),
I("Trail mandatory kit","Survival blanket (min. 1.4 × 2 m)",["trail"],"E","N",""),
I("Trail mandatory kit","Whistle",["trail"],"E","N","Many vests have one built into the chest strap."),
I("Trail mandatory kit","Adhesive elastic bandage",["trail"],"E","N","On the UTMB mandatory list."),
I("Trail mandatory kit","Minimum water capacity (often 1 L)",["trail"],"E","N",""),
I("Trail mandatory kit","Emergency food reserve",["trail"],"E","N",""),
I("Trail mandatory kit","Course GPX loaded on watch",["trail"],"R","B","Follow it when markings are missing or in fog."),
I("Trail mandatory kit","Trekking poles",["trail"],"O","B","Check whether your race allows them."),
I("Trail mandatory kit","Labelled drop bags",["trail","ultra"],"R","N",""),

/* Backyard camp */
I("Backyard camp","Gazebo or tent close to the corral",["byu"],"E","N",""),
I("Backyard camp","Camp chair",["byu"],"E","N","Sit for 5–10 minutes every lap."),
I("Backyard camp","Folding table",["byu"],"R","N",""),
I("Backyard camp","Crew briefed on the lap routine",["byu"],"E","B","Finish in about 45–50 min, then eat, drink and fix anything, and be back in the corral before the whistle.",{t:"t"}),
I("Backyard camp","Large clock or lap timer",["byu"],"R","N",""),
I("Backyard camp","Cooler with ice",["byu"],"R","N",""),
I("Backyard camp","Camp lights",["byu"],"E","N",""),
I("Backyard camp","Day kit and night kit (warm layers)",["byu"],"E","N","Nights get cold when you're running slowly."),
I("Backyard camp","Clothing changes",["byu"],"R","N","",{q:h=>Math.max(2,Math.ceil(h/12))+" sets"}),
I("Backyard camp","Foot-care station (clippers, tape, powder)",["byu"],"R","N",""),
I("Backyard camp","Eye mask + earplugs for between-lap rest",["byu"],"O","N",""),
I("Backyard camp","Massage gun or roller",["byu"],"O","N",""),
I("Backyard camp","Power station / extension lead",["byu"],"O","N",""),
I("Backyard camp","Rubbish bags",["byu"],"R","N",""),

/* HYROX */
I("HYROX specifics","Ticket QR code + photo ID for check-in",["hyrox"],"E","N",""),
I("HYROX specifics","Confirm your division (Open, Pro, Doubles, Relay)",["hyrox"],"E","B","Sled and wall-ball weights change by division.",{t:"t"}),
I("HYROX specifics","Plan the rep split with your partner (Doubles/Relay)",["hyrox"],"O","B","",{t:"t"}),
I("HYROX specifics","Gloves for sled pull and farmers carry",["hyrox"],"O","N","Check the current rulebook before race day."),
I("HYROX specifics","Station target-split card",["hyrox"],"O","B","Target time per station plus the Roxzone."),
I("HYROX specifics","Mini band for warm-up",["hyrox"],"R","N","Activate hips and glutes before the sled push."),
I("HYROX specifics","Small towel",["hyrox"],"R","N",""),
I("HYROX specifics","Padlock for bag storage",["hyrox"],"O","N",""),

/* Race admin */
I("Race admin & documents","Race bib + 4 safety pins (or race belt)",ALL,"E","N","Pin all four corners so it doesn't flap."),
I("Race admin & documents","Registration confirmation / QR code",ALL,"E","N",""),
I("Race admin & documents","Photo ID",ALL,"E","N","Required for bib pick-up at most big races."),
I("Race admin & documents","Medical certificate or health form (if required)",ALL,"R","B","Some countries and races require one (e.g. France, Italy). Check your race's rules."),
I("Race admin & documents","Emergency contact + medical info on the back of your bib",ALL,"E","N",""),
I("Race admin & documents","Pace band or split card",["half","mar"],"O","N",""),
I("Race admin & documents","Race-issued bag-drop bag, labelled",ALL,"R","N",""),
I("Race admin & documents","Cash + card",ALL,"R","N","For taxis, food and emergencies."),
I("Race admin & documents","Mandatory kit list printed and ticked",["trail"],"E","B","",{t:"t"}),

/* Post-race */
I("Post-race bag","Dry, warm clothes",ALL,"E","P","Your body temperature drops quickly after you finish."),
I("Post-race bag","Sliders / flip-flops",ALL,"R","P",""),
I("Post-race bag","Plastic bag for wet kit",ALL,"R","P",""),
I("Post-race bag","Compression socks",ENDU,"O","P",""),
I("Post-race bag","Agreed family meeting point",ALL,"R","P","Phone networks jam near big finishes.",{t:"t"}),

/* Travel */
I("Travel","Race kit in your cabin bag",ALL,"E","N","Lost luggage is the most common way a destination race goes wrong.",{cond:"travel"}),
I("Travel","Familiar race-morning food packed",ALL,"R","N","",{cond:"travel"}),
I("Travel","Arrive early for time zones",ENDU,"R","B","Allow 2+ days, or about a day per time zone for long-haul trips.",{cond:"travel",t:"t"}),
I("Travel","Plug adapter",ALL,"O","N","",{cond:"travel"}),
I("Travel","Eye mask + earplugs for the hotel",ALL,"O","N","",{cond:"travel"}),
I("Travel","Travel insurance that covers sport",ALL,"O","B","",{cond:"travel"}),
I("Travel","Arrive early to acclimatise to altitude",ALL,"E","B","Races like Ladakh (~3,500 m) need several days at altitude first.",{cond:"alt",t:"t"}),
];
ITEMS.forEach((it,i)=>it.id="i"+i);

/* ---------------- Fuel maths ---------------- */
export function carbsPerHour(h){return h<1.25?0:(h<2.5?45:(h<=16?75:60));}
export function gelCount(h){const c=carbsPerHour(h);if(!c)return 0;return Math.ceil(Math.max(0,h-0.5)*c/25);}
export function fluidNote(h){const hot=state.cond.includes("hot");const ml=hot?750:500;const na=hot?700:400;
  return "~"+(Math.round(h*ml/100)/10)+" L, "+na+" mg Na/h";}


export const TRI_KEYS = TRI;
export const WHEN = {B:"Before race week",N:"Night before",M:"Race morning",P:"Post-race bag"};
export const PRI = {E:"Essential",R:"Recommended",O:"Optional"};
