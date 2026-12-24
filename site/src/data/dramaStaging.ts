/**
 * How every story is staged (Steve on Dec 22: "如果有下雨的剧情，你就要有雨的音效，有动物就有动物的叫声，结婚的就有结婚
 * 现场的声音，每个剧情的现场氛围音，音效以及配乐都必须到位……包括表演时电视的背景也是要和剧情的每一幕进行匹配"): what's heard
 * where it happens, the music under it, and how the set is lit, step by step.
 *
 * One line a story:
 *   id | the place | music | now and then | step 1 | step 2 | step 3 | step 4 | the twist | sky: light 1, 2, 3, 4
 * - the place: loops that go on all the way (`rain.7`: louder than the usual 5)
 * - music: `a>b` changes at the third step, where the twist lands
 * - now and then: one of these every ten or twenty seconds
 * - a step's sounds come one after another as the act gets to it; the twist's (a famous scene has none), right
 *   after its sting
 * - light: one word a step (party/drama/living.css has what each does); the sky's own weather goes on all the way,
 *   and `gold+confetti` brings some in with that step
 * The sounds and the music are listed in dramaFoley.ts (made by scripts/drama_foley.py). The screen that plays the
 * show loads this as an act is dealt, and so does whoever shows the set.
 */
const STORIES = `
family-new-year-dumplings | dining fireworks.3 | festive>mischief | crackersfar dishes laughter | potlid gasp | sniff | coins | giggle | coinspill cheer | warm warm tense gold
love-anniversary-gift | nightstreet.4 | romance>melodrama | carpass | cardoor spray | throat | buzz | heartbeat | cards | night warm tense rose
office-missing-bonus | office | corporate>whodunit | typing phonefar | boxopen gasp | paper | chair | pocket | deskphone | day cool tense day
crime-mansion-wine | banquet.3 clock.4 | noir>suspense | thunderfar clink | powerdown pour gasps | clink | cloth | clockchime | jewel | dim candle tense cool
palace-poisoned-soup | court | palace>suspense | chimes | stomach kneel | bowl | sniff | kneel | gong gasps | gold warm tense candle
show-livestream-sales | studio | showtime>mischief | dings | sizzle splat | tap | dings | airhorn | dings boos | tv tv red tv
family-cake-floor | dining | kids>mischief | laughter elevator | phone elevator | beeps | knock | partyhorn | phone cheer | warm warm tense gold+confetti
family-heirloom-receipt | dining.3 clock.3 | whodunit>mischief | tick | paper ceramic | ceramic | ceramic | doorbell | ding | warm dim tense warm
family-group-vote | dining.3 | mischief | dishes | ding ding | unlock | ding | beeps | ding laughter | warm cool tense warm
family-downpayment-envelope | restaurant | whodunit>melodrama | dishes | envelope gasp | pocket | phone | register | phone register | warm dim tense warm
family-ex-seating | dining | mischief | dishes laughter | paper match | whoosh | chair | clink | ding ding | candle candle tense warm
family-will-parking | clock | melodrama>mischief | tick cough | envelope gasps | paper | keys carhorn | steps | ding laughter | dim dim warm day
love-proposal-subtitles | sea | romance>mischief | gulls | kneel boing | chips beeps | murmur | drumroll | murmur | dusk dusk cool rose+hearts
love-rainy-umbrella | rain street.3 | bossa | thunderfar carpass | umbrella | doorbell | beeps | wetsteps | beeps gasp | rain: night night cool warm
love-noodle-review | kitchen.4 | mischief | dishes | ding | bikebell | knock | slurp | ding sob | warm warm cool warm
love-wedding-plus-one | hall.4 | wedding>mischief | feedback clink | feedback gasp | typing | phone | churchbell | ding | petals: warm rose tense rose
love-key-under-pot | birds | mischief>melodrama | gust | ceramic keys | sigh | paper | heartbeat | keys | day day tense dusk
love-honeymoon-refund | restaurant | bossa>mischief | clink dishes | plate | musicbox | register | clink | deskbell | candle candle tense candle
office-party-speech | audience | showtime>mischief | feedback cough | mictap laughs | tap | tick | applause | phone gasps | stage stage tense stage
office-remote-beach | rainwindow.3 sea.6 | island>corporate | gulls typing | wave | callin | callin | beeps | callin gasp | day day tense day
office-fridge-label | machine.4 | mischief | drip typing | fridge | chopsticks | pencil | fridge | pencil | cool cool tense cool
office-promotion-toast | hall.4 | showtime>mischief | clink | whoosh gasps | paper | chair | applause | ding | stage warm tense gold+confetti
office-secret-reference | office | whodunit>mischief | printer phonefar | ding printer | slam | typing | sigh | ding laughter | day tense day day
office-expense-yacht | office sea.2 | corporate>island | shiphorn typing | phone | pencil | shiphorn | carhorn | phone | day cool tense day
crime-open-house-cookie | clock.4 birds.3 | whodunit>mischief | doorbell | doorbell plate | tape | crunch | clap | phone | day day warm day
crime-library-last-page | rainwindow fire.3 | noir>spooky | thunderfar page | paperrip gasp | page | typewriter | clockchime | printer | candle candle tense candle
crime-museum-squeak | museum | whodunit>mischief | steps | duck gasp | glasstap | duck | camera | phone duck | dim spot cool spot
crime-auction-empty-frame | museum | noir>jazz | steps murmur | switch gasps | steps | gavel | gavel | paper gasps | spot dim tense gold
crime-chalet-ransom | fire wind | noir>camping | gust creak | boxopen gasp | paper | sigh | coins | ding | dust: fire fire cool fire
crime-manor-recording | clock wind.3 | spooky>noir | creak thunderfar owl | rewind clockchime | steps | paper | kneel | callin | night dim tense candle
palace-dragon-robe | court | palace>mischief | chimes birdcall | cloth gasp | scissors | duck | kneel gong | gong | gold warm tense gold
palace-exam-blank-scroll | court | palace>mischief | chimes | scroll gasps | paper | brush | kneel | gong laughs | gold dim tense gold
palace-lantern-wish | crickets court.3 | palacenight>mischief | crackersfar | cloth | brush | yawn | match | gong | lanterns: night night dim gold
palace-jade-betrothal | banquet.3 court.3 | palace>mischief | chimes clink | jewel gasps | scroll | murmur | jewel | gong | gold gold tense rose
palace-cold-palace-menu | wind.4 court.3 | palacenight>mischief | creak crow | dooropen | crunch page | bowl | kneel | gong gasps | leaves: grey cool tense warm
palace-vault-echo | cave | heist>mischief | drip | chest applause | keys | tick | kneel | knock applause | dim dim tense gold+confetti
show-talent-mute | audience | showtime>mischief | feedback fart | fart mictap | fart | fart gong | fart laughs | applause fart | stage stage red stage
show-cooking-score | kitchen audience.4 | showtime>game | dishes | drumroll gasps | paper | boil | clink | phone | stage warm tense gold
show-pet-finalist | audience | kids>mischief | dog cat | drumroll boing | dog | dog | fanfare camera | phone dog | stage stage tense gold+confetti
show-reunion-cue | studio | romance>melodrama | camera | beeps gasp | heartbeat | scratch | sob | callin | rose rose tense stage
show-secret-sponsor | studio | melodrama>mischief | dings | newsjingle gasp | register | heartbeat | camera | paper | tv cool tense tv
show-awards-envelope | audience | showtime>mischief | camera cough | envelope envelope | applause | drumroll | fanfare | feedback laughs | stage gold tense gold+confetti
family-lipstick-collar | banquet | jazz>melodrama | clink laughter | knife gasps | clink | tap | heels | heels | warm dim red warm
love-wedding-eve-photo | clock.3 rainwindow.3 | melodrama>suspense | heartbeat | doorslam lock | elevator | cloth | sob | phone | night dim tense rose
office-boardroom-earring | office.4 | whodunit>jazz | typing | jewel | elevator | offkey | heels | vacuum | cool cool rose day
palace-garden-love-letter | garden | palace>melodrama | birdcall chimes | paper gasp | waterdrop | heartbeat | kneel | gong heels | petals: dusk rose tense rose
family-surprise-heir | banquet | jazz>mischief | clink | doorslam gasps | paper | cat | applause | cat gasps | warm tense gold gold
show-final-night-texts | pool crickets.3 | romance>melodrama | camera ding | ding ding | heartbeat | dooropen | drumroll | heels gasp | night night tense rose
crime-costco-massage-chair | carpark | mischief | carhorn cart | paper gasp | crunch | phone | cardoor | phone | day day tense dusk
palace-mooncake-crescent | crickets court.3 | palacenight | chimes | plate gasp | sniff | crunch | guzheng | gong laughs | stars: night night tense night
love-whistler-toothbrush | fire wind.4 | mischief>melodrama | gust | tap | keys | ding | sigh | ding gasp | steam: fire warm tense cool
family-red-envelope-double | dining fireworks.3 | festive>mischief | crackersfar | coins | envelope | paper | firecrackers | coinspill cheer | warm warm gold gold
office-money-tree | office.4 | mischief | typing sigh | rustle | pour | phone | sigh | phone | leaves: cool cool tense day
office-skytrain-laptop | train.4 street.3 | quirky>mischief | trainchime carpass | trainchime | zip | straw | phone | ding | grey cool tense day
family-mom-phone-locked | kitchen.4 | kids>mischief | sizzle dishes | error | tick | unlock | giggle | clockchime unlock | warm warm tense warm
family-new-car-scratch | birds street.3 | mischief>suspense | dog carpass | metal | carstart | rummage | carstart | beeps | day day tense dusk
show-rehearsal-leak | backstage | showtime>mischief | mictap | dings | unlock | fanfare | offkey | dings cheer | tv cool gold stage
love-library-letter | library | tender>romance | page steps | page gasp | pencil | heels | pencil | steps | dust: dusk warm rose dusk
crime-porch-package | birds street.3 | whodunit>suspense | rooster carpass | doorbell rooster | doorslam | ding | ding | doorbell | day cool tense dusk
palace-decree-extra-stroke | building court.2 | palace>mischief | hammer | scroll crowdcheer | cloth | horse | kneel | gong | day warm tense gold
love-valentine-lunch | restaurant.3 clock.3 | romance>melodrama | clink | slam | tick | cloth | heartbeat | phone | rose dim tense rose
palace-hairpin-guardroom | court | palace>suspense | chimes | jewel | creak | sniff | kneel | armor | gold dim tense gold
family-designer-bag | clock.3 dining.2 | jazz>mischief | heels | thud | zip | register | paper | phone | warm cool tense warm
show-charity-stream | studio | showtime>suspense | dings | error gasp | typing | tick | dings | ding | tv cool tense tv
office-recalled-message | office | mischief | typing phonefar | ding laughter | typing | scissors | spray | ding scissors | day cool tense day
crime-halloween-ballot-box | party.4 wind.3 | spooky | owl dog thunderfar | paper | witch | creak | wolf | witch | fog: night orange green night
family-mahjong-red-dragon | mahjong | mischief>whodunit | laughter tiles | tiles | tiles | tile | tile | tile gasp | warm warm tense warm
show-ktv-perfect-score | bar | club>showtime | cheer | fanfare gasp | offkey | boos | offkey | applause | disco disco tense disco
love-secret-santa-letter | fire party.3 | christmas>romance | jingle | paperrip | paper | gasp | jingle | awkward | fire warm rose warm
office-hot-pot-both-spicy | boiling restaurant.4 | mischief | sizzle clink | cough | boil | slurp | clink | chair cheer | steam: red red red warm
crime-night-market-recipe | market frying.4 | quirky>action | sizzle wok | gasps | sizzle | wok chop | crunch | steps | steam: night warm tense warm
palace-silent-firecrackers | court wind.3 | festive>mischief | crow | match fuse | paper | awkward | kneel | gong | snow: night night tense gold
family-banquet-lobster | banquet | wedding>mischief | clink camera | camera gasp | rummage | drumroll | clink crowdcheer | fanfare | warm warm tense gold+confetti
show-magic-rabbit | audience | magic>mischief | childlaugh | magic boing | drumroll | childlaugh | applause | childlaugh | stage stage tense gold+glitter
office-printer-cats | office.4 | mischief | cat typing | printer cat | error printer | cat | cat camera | steps cat | day cool tense day
love-three-blind-dates | restaurant | bossa>mischief | teapour dishes | chair chair | unlock | paper | heartbeat | steps gasp | warm warm tense rose
palace-dowager-cricket | crickets.4 court.3 | palace>mischief | cricket | metal gasp | rummage | cricket | kneel | cricket | gold dim night gold
love-ktv-dedication | bar | club>melodrama | cheer | beeps gasp | tap | heartbeat | feedback | dooropen clink | disco disco rose disco
family-envelope-old-flame | banquet | wedding>melodrama | clink murmur | envelope gasp | envelope | heels | clink | heels paper | petals: rose warm tense rose
office-secret-santa-mugs | office.3 | christmas>mischief | jingle | paperrip clink | paper | clink | clink | heels | warm warm tense warm
show-couple-account-single | studio | melodrama>suspense | dings | ding run | typing | gasp | typing | dings | tv cool tense tv
palace-portrait-mole | court | palace>mischief | chimes | scroll gasp | steps | brush | brush | gong laughs | candle candle tense gold
crime-poker-night-ring | bar.3 | jazz>noir | chips cards | chips gasp | cards | sigh | buzz heartbeat | dooropen | smoke: dim dim tense dim
love-time-capsule-letter | party.3 crickets.3 | tender>romance | clink | chest paper | schoolbell | dooropen | heartbeat | steps | dusk warm tense rose
office-salary-sheet-leak | office | noir | typing ding | ding | typing | ding ding | doorslam | ding ding | cool cool tense cool
palace-lantern-masked-dancer | crickets court.3 | palacenight | chimes crackersfar | cloth | steps | handdrum | kneel | guzheng | lanterns: night night rose gold
solo-best-man-speech | banquet | wedding>mischief | clink cough | feedback | laughs | drumroll | clink crowdcheer | feedback | warm warm tense gold
solo-weather-report | studio | news>action | tap | newsjingle | gust | thunder alarm | newsjingle | alarm thunder | tv tv tense+storm tv
solo-job-interview | office.3 clock.4 | corporate>mischief | tick typing | knock chair | paper | gulp | heartbeat | dooropen | day cool tense day
solo-live-workout | gym | gym | whistle | whistle | cheer | crack | crowdcheer whistle | dings | day day tense gold
solo-birthday-call | rainwindow.3 clock.2 | tender | carpass | dial | dog | dooropen | hangup | dooropen | night warm dim warm
solo-museum-guide | museum | quirky>suspense | steps cough | steps | camera | glasstap | register | steps | dim spot tense day
solo-ex-wedding-toast | banquet | wedding>melodrama | clink cough | feedback | gasps | chair | clink | chair gasps | petals: rose warm tense rose
solo-ceo-press | audience.3 | suspense>mischief | camera | cameras | gulp | cameras | slam | cameras gasps | flash cool tense flash
solo-royal-decree | court | palace>mischief | chimes | gong kneel | scroll | cough | gong | gong | gold gold tense gold
solo-palace-audition | court | palace | chimes | jewel | guzheng | gong | kneel | gong | gold rose tense gold
solo-parents-evening | school.4 | kids>mischief | schoolbell childlaugh | applause | pencil | cough | applause | laughs | day day tense day
solo-night-guard | crickets.3 machine.3 | heist>mischief | steps dog | radio | steps keys | snore | heels | camera snore | night dark tense night
solo-livestream-shampoo | studio | showtime>mischief | dings | dings | spray | hairdryer | airhorn | hairdryer | bubbles: tv tv tense gold
solo-restaurant-proposal | restaurant | romance>mischief | clink | clink | heartbeat | kneel jewel | heartbeat | steps phone | candle candle rose rose+hearts
solo-dating-show | audience | showtime>romance | crowdcheer | fanfare | heartbeat | buzzer | drumroll | phone gasps | stage rose tense rose+hearts
solo-eulogy | church rainwindow.3 | elegy>mischief | sob cough | churchbell | sob | gasps | paper | chair paper | grey grey tense dim
love-wedding-rings | hall.4 clock.3 | wedding>action | heels churchbell | boxopen scream | heels | rummage | churchbell | doorslam | petals: rose cool tense rose
family-camp-snacks | lake crickets.3 | camping>whodunit | owl loon | zip crunch | snore beeps | crunch | raccoon | raccoon | dawn dusk tense fire
office-potluck-chili | hall.4 | mischief | dishes | cough gulp | potlid | gulp | applause | ding | steam: warm warm red warm
show-karaoke-skip | bar | club | cheer | scratch | tap | musicbox | offkey | partyhorn | disco disco tense disco
crime-escape-room-key | machine clock.6 | heist>suspense | creak drip | alarm gasp | metal | keys | tick | radio alarm | green green red red
family-parents-chat | school.3 clock.3 | whodunit>suspense | childlaugh schoolbell | slam | buzz ding | error | applause | ding | day cool tense day
love-reunion-letter | party.3 | tender>romance | clink | chest paper | schoolbell | paper | heartbeat | paper gasp | dusk warm tense rose
office-raffle-rigged | audience | showtime>mischief | partyhorn | drumroll gasps | paper | paper | boos | rummage gasps | stage stage tense stage
family-building-blackout | rainwindow.3 murmuring.3 | spooky>whodunit | creak cat | powerdown gasps | steps | drip | powerup cheer | drip | dark dark tense warm
show-final-envelope | audience | game>action | feedback | drumroll scream | envelope | tick alarm | fanfare | radio alarm | stage tense red gold+confetti
crime-cruise-necklace | sea.3 banquet.3 | jazz>noir | shiphorn clink | powerdown scream | chair | jewel | heartbeat | radio | dark warm tense night
palace-banquet-seal | banquet.3 court.3 | palace>suspense | chimes clink | gong gasps | steps | snowsteps | kneel | armor run | snow: gold night tense gold
show-wrap-party-leak | party | club>suspense | clink cheer | scratch doorslam | unlock | cloth | sigh | ding | disco cool tense stage
cn-family-chat-photo | clock.4 | whodunit>tender | tick | ding slam | gulp | paper | kneel | sigh gasp | warm warm tense warm
cn-singles-day-parcels | dining.3 | mischief | tape | thud coins | tape boxopen | register | laughter | doorbell | warm warm tense warm
cn-square-dance-speaker | market.3 birds.3 | kids>romance | whistle | musicbox | steps | heartbeat | crowdcheer | whistle fanfare | dusk dusk rose dusk
ca-cottage-canoe | lake birds.3 | camping>mischief | loon paddle | creak | pour | splash | loon | raccoon splash | fog: dawn day tense day
ca-hockey-pool | office.3 stadium.2 | sport>mischief | puck | buzzer | puck | drawer | coins | drawer gasp | cool cool tense cool
ca-snow-day-driveway | wind.4 | camping>mischief | shovel dog | shovel | engine | shovel | doorbell | windowopen | snow: cool grey day warm
sa-diwali-sweets-box | fireworks.4 party.3 | india | crackersfar | paper gasp | doorbell | dooropen | bells | dooropen laughter | fireflies: gold night tense gold
sa-sangeet-song | party | india | handdrum cheer | scratch | steps | mictap | handdrum crowdcheer | mictap | petals: gold rose warm gold
sa-cricket-final-password | stadium.4 | sport>india | bat crowdcheer | error | buzz unlock | crowdcheer | typing | crowdcheer | tv tv tense tv
ph-noche-buena-flan | kitchen.3 fireworks.3 | christmas>mischief | jingle churchbell | plate gasp | steps | gulp cough | clockchime cheer | fridge plate | warm warm red gold
ph-balikbayan-box | dining.3 street.2 | island>mischief | tape | thud beeps | rummage | metal register | tape | register | day day tense warm
ph-debut-eighteen-roses | banquet | waltz>romance | clink camera | feedback gasps | paper | heartbeat | applause | steps | petals: rose stage rose gold
kr-chuseok-jeon | frying | korea>mischief | sizzle dishes | crunch | sizzle | sniff | bells | clap | steam: dawn warm tense gold
kr-hoesik-card | frying bar.4 | club>mischief | sizzle clink | pocket gasp | clink | rummage | clink cheer | dooropen chair | steam: warm warm tense warm
kr-drama-finale-spoiler | rainwindow.3 | melodrama | ding | ding sob | tick | buzzer | drumroll | newsjingle | cool cool tense tv
jp-hanami-bento | birds | japan | birdcall laughter | boxopen gasp | snore | gust | phone | phone | petals: day day tense dusk
jp-omiyage-box | office | japan>mischief | typing | boxopen awkward | drawer paper | boxopen | clap | zip boxopen | day day tense day
jp-otoshidama-envelopes | dining.3 | japan>mischief | bells | envelope | coins | camera | coins | camera ding | warm warm tense gold
ir-nowruz-haft-sin | dining.3 birds.3 | persia>mischief | birdcall | tick | steps | run | bells | doorbell | dawn warm tense gold
ir-yalda-watermelon | fire clock.3 | persia | gust | knock gasp | creak slurp | page | clockchime | page | dust: night candle rose candle
ir-khastegari-tea | clock.3 dining.3 | persia>mischief | spoon | cup | spoon | gulp | cup | teapour | warm candle tense warm
eu-christmas-market-cashbox | market.4 wind.3 | christmas | jingle churchbell | register slam | coins | snowsteps | churchbell | childlaugh coinspill | snow: night warm tense gold
eu-eurovision-scores | party stadium.3 | europop | crowdcheer | paper gasp | buzzer | crowdcheer | offkey | fanfare crowdcheer | disco disco tense gold+confetti
eu-nonna-sauce | kitchen dining.3 | italian | dishes clink | metal gasp | potlid | sigh | clink | cutlery | steam: warm warm tense gold
love-hotel-welcome-back | lobby | jazz>melodrama | elevator deskbell | deskbell gasp | keys | steps | heartbeat | run paper | warm cool tense dim
family-paternity-at-the-party | banquet.4 | lullaby>mischief | baby clink | doorbell envelope | babylaugh | dog | clink | paperrip dog | warm warm tense gold
office-shared-screen-babe | office.3 | corporate>suspense | typing cough | ding gasps | mouse | heels | heartbeat | ding doorslam | cool cool tense cool
love-knock-on-the-brides-door | birds.4 | wedding>romance | gust birdcall | knock knock | creak | ding | heartbeat | ding | petals: dawn dim tense rose
show-villa-two-kisses | pool crickets.3 | romance>melodrama | splash camera | kiss kiss | tick | scratch | heartbeat | kiss gasp | night night tense rose
palace-left-handed-consort | court crickets.2 | palace>suspense | chimes | kneel | teapour teapour | baby | kneel | gong gasp | candle candle tense candle
family-will-last-page | clock.4 rainwindow | melodrama>suspense | thunderfar | paper gasps | creak | register | sigh | dooropen thunder | dim cool tense dim
love-two-boyfriends-one-birthday | party | jazz>mischief | partyhorn clink | doorbell gasp | chair | typing | blow cheer | ding scratch | warm warm tense gold+confetti
office-raffle-hotel-receipt | audience.4 | showtime>melodrama | clink | drumroll paper | gulp | sigh | clink | paper gasps | stage stage tense stage
family-two-lost-heiresses | audience.4 | melodrama>mischief | camera | chair gasps | tick | cameras | sob | ding laughs | flash cool tense stage
love-who-objected | church | wedding>suspense | cough churchbell | gasps | cloth | jewel | churchbell | rewind | petals: rose warm tense rose
show-the-top-tipper | studio | showtime>suspense | dings | coinspill dings | unlock | heartbeat | dings | coinspill ding | tv tv tense tv
solo-paternity-results | dining.3 | suspense>mischief | dishes | envelope | paper | gasps | clink | chair | warm dim tense gold
solo-bachelorette-speech | party | club>melodrama | clink cheer | clink | sigh | phone | clink crowdcheer | phone gasp | disco rose tense disco
solo-splitting-the-assets | clock.4 | jazz>tender | tick | chair | stamp | whine | doorslam | throat whine | cool cool dim warm
solo-ceo-surprise-wedding | audience.3 | noir>romance | camera | steps gasps | heartbeat | run | crowdcheer | doorslam run | cool stage rose rose+hearts

classic-zh-dahua-ten-thousand-years | wind | erhu | gust | sword | heartbeat | waterdrop | swordfall | sand: dusk dusk rose grey
classic-zh-king-of-comedy-seaside | sea | tender | gulls | steps | wave | wave | sob | dawn dawn rose dawn
classic-zh-infernal-affairs-rooftop | wind street.3 | suspense | carhorn gust | guncock | sigh | guncock | heartbeat | cool cool tense grey
classic-zh-wulin-landlady-regrets | dining.3 | folk | dishes rooster | slam sigh | sob | sob | gong laughs | warm warm dim gold
classic-zh-gala-selling-crutches | street.3 audience.3 | folk | bikebell laughs | steps | crack laughs | cane laughs | cane applause | day day tense gold
classic-zh-gala-white-cloud-black-earth | audience | folk | laughs | applause | laughs | laughs | laughs applause | stage stage warm gold
classic-zh-let-the-bullets-fly | wind.4 | epic | crow horse | gunshot | awkward | match | explosion crowdcheer | dust: day day dusk gold
classic-zh-journey-west-queen | garden | erhu | chimes | guzheng | woodfish | monkey pig | horse | petals: night rose tense dusk
classic-zh-white-snake-umbrella | rain lake.3 | erhu | thunderfar | thunder | umbrella | giggle | wetsteps | rain: grey cool rose dusk
classic-zh-drawing-sword-cannon | battle | epic | explosionfar horse | gust | slam | cart metal | explosion crowdcheer | embers: day tense red fire
classic-zh-flirting-scholar-couplets | garden murmuring.3 | folk | laughs | whoosh gong | brush | handdrum laughs | bodyfall gong | gold warm tense gold
classic-zh-empresses-plum-garden | wind.4 | palacenight | gust crackersfar | snowsteps | snowsteps | heartbeat | run | snow: night night rose night
classic-zh-romance-rain-open-the-door | rain.4 | melodrama | dog thunderfar | pound | tick | pound pound | dooropen thunder | rain: grey dim tense red
classic-zh-wandering-earth-safety-first | engineroom | space | radio | carstart beeps | engine alarm | beeps | carhorn crowdcheer | snow: cool red cool tense
classic-en-titanic-flying | sea wind.3 | celtic | gulls shiphorn | steps | gust | wave | shiphorn | dusk dusk gold rose
classic-en-empire-your-father | machine wind.4 | epic | gust | mask thud | electric | mask heartbeat | screamfar gust | smoke: cool tense red tense
classic-en-friends-pivot | murmuring.2 | quirky | steps laughs | thud | thud creak | slam laughs | woodbreak laughs | day day tense day
classic-en-few-good-men-truth | murmuring.3 | suspense | cough | steps | paper | slam gasps | gavel | dust: cool cool tense cool
classic-en-jerry-maguire-money | office.4 | funk | typing | dial phone | handdrum | crowdcheer | crowdcheer | day day warm gold+money
classic-en-forrest-gump-run | birds wind.3 | tender>epic | birdcall | bikebell | screamfar | metal metal | run gust | dust: day day gold gold
classic-en-home-alone-disappear | clock.4 wind.2 | christmas | jingle | creak | steps | cheer boing | slap screamkid | cool dim gold tense
classic-en-lion-king-pride-rock | savanna | safari | elephant birdcall | flock | purr | lion crowdcheer | handdrum | dawn dawn gold gold
classic-en-mean-girls-pink | school | funk | dishes giggle | thud | page | thunderfar awkward | schoolbell | rose rose cool rose+hearts
classic-en-harry-potter-wizard | storm sea.3 | magic | thunder creak | doorslam thunder | boxopen | thunder | magic pig | storm: night dim tense green
classic-en-love-actually-cards | wind.3 | christmas>tender | jingle | doorbell | cards | heartbeat | snowsteps | snow: night warm rose night
classic-en-back-to-the-future-gigawatts | machine | retro | electric | chalk | electric | boing | thunder | dim tense dim flash+storm
classic-en-et-phone-home | crickets | magic | owl | beeps | dooropen gasp | shimmer | shimmer | dust: night night green night
classic-en-schitts-creek-cheese | kitchen.4 | quirky | dishes | page | awkward | whisk | metal | warm warm tense warm
classic-en-princess-bride-inigo | fire.4 | celtic>epic | gust | bodyfall sword | swords | swords coins | swords thud | embers: candle candle tense red
classic-zh-zhenhuan-blood-test | court | palace>suspense | chimes | kneel | waterdrop gasps | heartbeat | waterdrop gasps | gold dim tense gold
classic-zh-home-temptation-wardrobe | clock.3 | jazz>melodrama | tick | cloth zip | dooropen | heels | dooropen thunder | rose rose red tense
classic-zh-mood-for-love-rehearsal | rainwindow | waltz | drip | sigh | match | sob | steps | smoke: red red dim red
classic-zh-love-not-blind-mall | mall | sad | heels | thud gasp | scratch | sob | heels | day cool tense grey
classic-zh-romance-in-the-rain-quarrel | rain | melodrama | thunderfar | thunderfar | gust | thunder | thunder heartbeat | storm: grey tense tense rose
classic-zh-goodbye-mr-loser-wedding | banquet | wedding>mischief | clink | feedback | gulp | doorslam gasps | feedback glassbreak | petals: rose warm tense disco
classic-zh-first-half-divorce | clock.4 | sad | tick | dooropen keys | clink | glassbreak | heels | warm warm tense grey
classic-zh-nothing-but-thirty-showdown | restaurant.4 | bossa | spoon | teapour | spoon | cup | chair | warm cool tense cool
classic-zh-lurk-fake-couple | clock.3 crickets.3 | noir | dogfar | doorslam guncock | heels | knock | cloth bodyfall | dim candle tense dim
classic-en-graduate-mrs-robinson | clock.2 birds.2 | jazz | ice | pour ice | heels | chair | laughwoman | dim dim tense dim
classic-en-friends-on-a-break | street.3 | quirky>sad | carpass | doorslam | gulp | pound | creak giggle | cool cool tense dim
classic-en-fatal-attraction-ignored | rainwindow.4 | suspense | gust | keys | tick | doorslam | heartbeat | dim cool red tense
classic-en-crazy-stupid-love-photoshopped | fire.4 | bossa | ice | pour | cloth | gasp | tick | fire dim gold candle
classic-en-mamma-mia-three-dads | sea.4 | island | gulls goat | cart steps | rummage | heartbeat | gasp scratch | day day tense gold
classic-en-sex-and-the-city-jilted | street | wedding>sad | carhorn | buzz | cardoor heels | slap slap slap | cardoor | petals: rose day tense grey
classic-en-bridget-jones-fight | street.4 | mischief>action | carhorn | throat | punch | punch glassbreak | dooropen gasp | cool tense warm cool
classic-en-notebook-rain | storm lake.3 | celtic | thunder | paddle thunderfar | thunder | thunder | heartbeat | storm: grey tense tense rose
classic-en-pretty-woman-big-mistake | mall.4 | funk | heels | shopbell | register | paper gasp | heels shopbell | day day gold gold
classic-en-the-proposal-ask-nicely | street | mischief>romance | carhorn steps | doorslam | pencil | carhorn | kneel cameras | day day tense rose

read-cry | rainwindow | sad | | | | | | | grey grey dim grey
read-breakup | rainwindow | sad | | | | | | | cool cool dim cool
read-deep | crickets | tender | | | | | | | candle candle rose rose
read-melodrama | rain.4 | melodrama | thunderfar | | | | | | candle dim tense rose
read-court | court | palace | chimes | gong | | | gong | | gold gold gold gold
read-anchor | studio | news | | newsjingle | | | newsjingle | | tv tv tv tv
read-sell | studio | showtime | dings | airhorn | | | airhorn | | tv tv gold gold
read-sorry | studio | suspense | camera | cameras | | | cameras | | flash cool cool flash
read-rant | office | mischief | typing phonefar | | | | doorslam | | day tense tense red
read-voice | audience.3 | epic | | | | | applause | | stage stage stage stage
read-deadpan | audience.3 | quirky | cough | | | | awkward | | spot spot spot spot
pk | audience | game | cough | drumroll | | | applause | | stage stage stage stage
kind-family | dining | mischief | dishes laughter | gasp | paper | ding | clink | ding | warm warm tense warm
kind-love | restaurant.4 | romance>melodrama | clink | gasp | heartbeat | ding | heartbeat | ding | rose warm tense rose
kind-office | office | corporate>mischief | typing phonefar | gasp | paper | ding | chair | phone | day cool tense day
kind-crime | clock wind.3 | noir>suspense | creak thunderfar | gasps | steps | creak | heartbeat | thunder | dim dim tense dim
kind-palace | court | palace>suspense | chimes | gong | steps | scroll | kneel | gong | gold warm tense gold
kind-show | audience | showtime>mischief | camera | fanfare | murmur | drumroll | applause | dings | stage stage tense gold
`;

export type Sky = "" | "rain" | "storm" | "snow" | "petals" | "leaves" | "embers" | "confetti" | "dust" | "sand" | "fog" | "smoke" | "steam" | "fireflies" | "stars" | "lanterns" | "hearts" | "bubbles" | "glitter" | "money" | "mirror";
export type Staging = {
  /** the place's own loops, and how loud (1 to 9; 5 as usual) */
  beds: [name: string, loud: number][];
  /** the music, and what it turns into at the third step */
  tune: [string, string];
  /** now and then */
  now: string[];
  /** as each step begins, and as the twist lands */
  steps: [string[], string[], string[], string[]];
  twist: string[];
  /** the light and the sky, step by step */
  looks: [light: string, sky: Sky][];
};

const words = (x: string) => x.trim().split(/\s+/).filter(Boolean);

function read(line: string): [string, Staging] {
  const cells = line.split("|").map((x) => x.trim());
  const [id, beds, tune, now, a, b, c, d] = cells;
  // (a famous scene has no twist)
  const [twist, looks] = cells.length > 9 ? cells.slice(8) : ["", cells[8]];
  const [t1, t2] = tune.split(">");
  const [first, rest] = looks.includes(":") ? looks.split(":") : ["", looks];
  const sky = first.trim() as Sky;
  return [
    id,
    {
      beds: words(beds).map((x) => [x.split(".")[0], Number(x.split(".")[1] ?? 5)]),
      tune: [t1, t2 ?? t1],
      now: words(now),
      steps: [words(a), words(b), words(c), words(d)],
      twist: words(twist),
      looks: words(rest).map((x) => [x.split("+")[0], (x.split("+")[1] ?? sky) as Sky]),
    },
  ];
}

export const STAGING: ReadonlyMap<string, Staging> = new Map(
  STORIES.split("\n")
    .filter((l) => l.includes("|"))
    .map(read),
);
