/* ═══════════════════════════════════════════════════
   TRIPS
   Every trip owns its own stops / days / stay / tasks.
   To add a country, copy the whole block below and change the id.
   Nothing here is shared between trips.

   All costs are stored in that trip's own currency.
   The second currency is derived from `fx`.
   cost.per: 'total' (whole group) | 'pp' (per person)
   ═══════════════════════════════════════════════════ */

const sriLanka = {
  id: 'sri-lanka',
  country: 'Sri Lanka',
  flag: '🇱🇰',
  iso: 'LK',
  sub: 'Colombo arrival · 10 Sep 2026',
  pax: 2,
  currency: 'LKR',
  fx: 3.43,              // 1 INR = 3.43 LKR
  accent: '#1f8a72',
  accent2: '#2b7d9b',
  cover: '🛕',
  status: 'planning',
  start: '2026-09-10',   // day 1
  span: 7,               // calendar shows 10 → 16 Sep

  /* PLACES — travel order, numbered 1, 2, 3… (the airport is 0).
     A place with `spots` is a region: the spots inside it are the actual
     waypoints and get lettered 1A, 1B, 1C…  A place with no spots is a
     waypoint in its own right. coord = [lat, lon] */
  places: [
    { id:'bia', n:0, name:'Bandaranaike Intl (BIA)', coord:[7.1806, 79.8831],
      nights:0, day:'Day 1', tag:'Land 22:40', photos:[],
      links:[['Airport site','https://www.airport.lk/']] },

    { id:'colombo', n:1, name:'Colombo', coord:[6.9271, 79.8612],
      tag:'Base for night 1',
      spots: [
        { id:'hostel', name:'Galle Face Terrace Hostel', coord:[6.92077, 79.84754],
          nights:1, day:'Day 1', tag:'21 Galle Face Terrace, Colombo 00300', photos:[],
          links:[
            ['Booking.com','https://www.booking.com/hotel/lk/galle-face-terrace-hostel.html'],
            ['Hostelworld','https://www.hostelworld.com/hostels/p/323306/galle-face-terrace-hostel-by-tourlux/'],
            ['+94 76 538 2844','tel:+94765382844'],
          ] },

        { id:'gfg', name:'Galle Face Green', coord:[6.92478, 79.84458],
          nights:0, day:'Day 1', tag:'Seafront promenade', stay:'15–20 min walk', est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.92478,79.84458']] },

        { id:'pettah', name:'Pettah Market', coord:[6.93626, 79.84995],
          nights:0, day:'Day 2', tag:'Keyzer Street, Colombo 01100 · street market',
          stay:'45 min', est:'LKR 600 transfer · free to browse', estLkr:600, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.93626,79.84995']] },

        { id:'seema', name:'Seema Malaka Temple', coord:[6.91762, 79.85326],
          nights:0, day:'Day 2', tag:'Sir James Pieris Mawatha, Colombo 00200',
          stay:'30–45 min', est:'LKR 600 transfer · ~LKR 800 entry (fee inconsistent)', estLkr:1400, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.91762,79.85326']] },

        { id:'fort', name:'Colombo Fort Railway Station', coord:[6.93373, 79.85008],
          nights:0, day:'Day 2', tag:'Fort, Colombo 00100',
          stay:'15–30 min', est:'Train to Mount Lavinia Railway Station, pp', estLkr:150,
          fares:[['3rd class',40],['2nd class',100],['1st class',150]], photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.93373,79.85008']] },

        { id:'mtlstation', name:'Mount Lavinia Railway Station', coord:[6.83886, 79.86308],
          nights:0, day:'Day 2', tag:'Dehiwala-Mount Lavinia, Sri Lanka', photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.83886,79.86308']] },

        { id:'mtlaviniabeach', name:'Mount Lavinia Beach', coord:[6.8389, 79.8651],
          nights:0, day:'Day 2', tag:'Dehiwala-Mount Lavinia, Sri Lanka',
          stay:'1.5–2 hrs', est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8389,79.8651']] },

        { id:'lotus', name:'Colombo Lotus Tower', coord:[6.92788, 79.85849],
          nights:0, day:'Day 2', tag:'320 McCallum Road, Colombo 01000',
          stay:'1–1.5 hrs', est:'LKR 12,000 for 2 (Observation Deck + Pixel Bloom)', estLkr:12000, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.92788,79.85849'],
                 ['Tickets','https://colombolotustower.lk/tickets/']] },

        { id:'virticle', name:'Virticle by Jetwing', coord:[6.920064, 79.857478],
          nights:0, day:'Day 2', tag:'Access Towers II, Union Place, Colombo 02 · rooftop bar + restaurant',
          stay:'~2 hrs', est:'Mains LKR 3,700–4,900 · cocktails extra', estLkr:4300,
          photos:['https://media-cdn.tripadvisor.com/media/photo-m/1280/22/b3/94/d1/the-deck-area-of-the.jpg'],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.920064,79.857478'],
                 ['Website','https://www.virticlebyjetwing.com/'],
                 ['070 735 5355','tel:+94707355355']] },

        { id:'on14', name:'ON14 Rooftop Lounge & Bar', coord:[6.8825216, 79.8558691],
          nights:0, day:'Day 2', tag:'Radisson Hotel Colombo, Clifford Place · rooftop + infinity pool',
          stay:'1–2 hrs', est:'Cocktails, beer, tapas · mid-range', estLkr:0,
          photos:['https://media-cdn.tripadvisor.com/media/photo-m/1280/2a/89/da/66/on14-rooftop-bar.jpg'],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8825216,79.8558691'],
                 ['0112 555 570','tel:+94112555570']] },
      ] },

    { id:'kandy', n:2, name:'Kandy', coord:[7.2906, 80.6337],
      tag:'Base for night 2',
      spots: [
        { id:'kandycity', name:'Kandy', coord:[7.2906, 80.6337], label:'2',
          nights:0, day:'Day 3', tag:'Kandy town centre — arrive by train',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=7.2906,80.6337']] },

        { id:'view360', name:'View 360 Hotel', coord:[7.3044, 80.6386],
          nights:1, day:'Day 3', tag:'5, 16A Uplands Road, Kandy 20000',
          stay:'1 night', est:'Room ~₹3,560 + ₹1,036 tax · ~₹4,596 for 2 · Train from Colombo: 2nd class ₹280–530, 1st class ₹530–850 total · Station → hotel ₹150–300', estLkr:15764,
          photos:[
            'https://www.view360.lk/wp-content/uploads/2025/06/hotel-build-n.jpg',
            'https://www.view360.lk/wp-content/uploads/2024/05/pool-3.jpg',
            'https://www.view360.lk/wp-content/uploads/2024/05/sub-banner.jpg',
          ],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=7.3044,80.6386'],
                 ['Website','https://www.view360.lk/']] },

        { id:'hanthana', name:'Hanthana Mountain Range', coord:[7.244, 80.622],
          nights:0, day:'Day 3', tag:'Hanthana Mountains',
          stay:'Short hike: 4 km / 2 hrs return · Longer route: 7 km / 3.5–4 hrs · Elevation up to 1,158–1,240 m depending on peak/route',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=7.244,80.622']] },

        { id:'kandylake', name:'Kandy Lake', coord:[7.2936, 80.6413],
          nights:0, day:'Day 3', tag:'Kandy 20000',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=7.2936,80.6413']] },

        { id:'arthursseat', name:"Arthur's Seat / Kandy Viewpoint", coord:[7.2889, 80.6347],
          nights:0, day:'Day 3', tag:'Rajapihilla Mawatha, Kandy 20000',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=7.2889,80.6347']] },

        // Back to the hotel for the night — same place as 2A, so it pins that
        // label instead of consuming a new letter.
        { id:'view360back', name:'Back to View 360 Hotel', coord:[7.3044, 80.6386], label:'2A',
          nights:0, day:'Day 3', tag:'5, 16A Uplands Road, Kandy 20000',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=7.3044,80.6386']] },
      ] },

    { id:'ella', n:3, name:'Ella', coord:[6.8667, 81.0466],
      tag:'By train from Kandy',
      spots: [
        { id:'ellacity', name:'Ella', coord:[6.8667, 81.0466], label:'3',
          nights:0, day:'Day 4', tag:'Ella town — arrive by train',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8667,81.0466']] },

        { id:'misty', name:'Misty Hills Ella Resort', coord:[6.8664, 81.0466],
          nights:1, day:'Day 4', tag:'Wellawaya-Ella-Kumbalwela Hwy, Ella',
          stay:'1 night', est:'₹7,429 for 2', estLkr:25481, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8664,81.0466'],
                 ['Booking','https://www.booking.com/hotel/lk/misty-hills-ella-resort.en-gb.html?aid=2440491&label=cht532js-10CAsohQFCF21pc3R5LWhpbGxzLWVsbGEtcmVzb3J0SDNYA2hsiAEBmAEzuAEXyAEM2AED6AEB-AEBiAIBqAIBuALt46TUBsACAdICJGFiODA1N2IwLTIxZTYtNDY4Ny1hYzdlLWZiZWMwZWNiN2Q3NdgCAeACAQ&sid=555fed1d1b2face757c4daf0d1b89394&checkin=2026-09-13&checkout=2026-09-14&dest_id=-2216722&dest_type=city&group_adults=2&no_rooms=1&req_adults=2']] },

        { id:'ninearch', name:'Nine Arch Bridge', coord:[6.8768, 81.0608],
          nights:0, day:'Day 4', tag:'Demodara Road, Ella 90090',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8768,81.0608']] },

        { id:'littleadams', name:"Little Adam's Peak", coord:[6.8680, 81.0475],
          nights:0, day:'Day 4', tag:'Passara Road, Ella',
          stay:'Trek: 40–45 min up + 30 min down · 2 km from Ella town',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8680,81.0475']] },

        { id:'mistyback', name:'Back to Misty Hills Ella Resort', coord:[6.8664, 81.0466],
          nights:0, day:'Day 4', tag:'Wellawaya-Ella-Kumbalwela Hwy, Ella',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8664,81.0466']] },

        { id:'kombukara', name:'Kombukara Nature Pool + Secret Waterfall', coord:[6.828, 81.116],
          nights:0, day:'Day 5', tag:'Near Ella',
          stay:`💦 Natural pool
🌿 Hidden waterfall
🏊 Swimming/chilling
📸 Photos`,
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.828,81.116']] },

        { id:'flyingravana', name:'Waterfall Abseiling — Ravana Adventure Park', coord:[6.8397, 81.0804],
          nights:0, day:'Day 5', tag:'10th Milepost, Pahaliyakubura, Pallewela, Uva Karadagolla',
          stay:'🌊 Waterfall Abseiling',
          est:'Waterfall abseiling LKR 5,000 pp', estLkr:5000, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8397,81.0804'],
                 ['057 493 0000','tel:+94574930000']] },

        { id:'mistyback2', name:'Back to Misty Hills Ella Resort', coord:[6.8664, 81.0466],
          nights:0, day:'Day 5', tag:'Wellawaya-Ella-Kumbalwela Hwy, Ella',
          est:'free', estLkr:0, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.8664,81.0466']] },
      ] },

    { id:'udawalawe', n:4, name:'Udawalawe', coord:[6.4747, 80.8889],
      tag:'Safari day trip',
      spots: [
        { id:'udawalawenp', name:'Udawalawe National Park', coord:[6.4747, 80.8889], label:'4',
          nights:0, day:'Day 5', tag:'Park entrance',
          stay:'🐘 Elephants · 🚙 Safari',
          est:'Travel LKR 10,000 total (₹2,900)', estLkr:10000, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.4747,80.8889']] },
      ] },

    { id:'hiriketiya', n:5, name:'Hiriketiya', coord:[5.9578, 80.7000],
      tag:'South coast beach',
      spots: [
        { id:'hiriketiyabeach', name:'Hiriketiya Tropical Hideaway — Hazeloft Tangalle', coord:[6.0327, 80.7598], label:'5',
          nights:1, day:'Day 5', tag:'44 Seenimodara Rd, Nakulugamuwa, Tangalle',
          stay:'1 night', est:'Room ₹4,100/night · drive from Udawalawe LKR 8,000', estLkr:14063, photos:[],
          links:[['Maps','https://www.google.com/maps/search/?api=1&query=6.0327,80.7598'],
                 ['078 319 8887','tel:+94783198887'],
                 ['Airbnb','https://www.airbnb.co.in/rooms/1310857401024007815?adults=2&check_in=2026-09-14&check_out=2026-09-15']] },
      ] },
  ],

  /* legMode — indexed over waypoints in travel order: 0 = BIA → 1A, 1 = 1A → 1B.
     A plain mode string lets the road router supply real distance and time.
     Use { mode, km, mins } only to pin a number you've actually confirmed
     (a quoted fare, a timetable) — that always beats the router. */
  legMode: {
    0: { mode:'car', km:35, mins:47 },   // BIA → hostel, confirmed. The router
                 // returns ~41.5 km via the E03 expressway; 35 km is the shorter
                 // Negombo Rd line, so this pinned pair wins.

    1: 'walk',   // hostel → Galle Face Green, and back

    2: { mode:'car', km:3, mins:12 },    // Galle Face Green → Pettah Market
                 // pinned from your ~3 km / 10–15 min car-or-tuk estimate
    3: { mode:'car', km:2.7, mins:12 },  // Pettah Market → Seema Malaka Temple
                 // pinned from your ~2.5–3 km / 10–15 min estimate
    4: 'car',    // Seema Malaka → Colombo Fort Railway Station, not pinned — router estimates
    5: { mode:'train', km:12.22, mins:20 }, // Colombo Fort → Mount Lavinia Railway Station
                 // pinned from your 12.22 km / ~15–25 min estimate
    6: { mode:'car', km:1.3, mins:5 },   // Mount Lavinia Railway Station → Beach
                 // pinned from your ~1.1–1.5 km / ~5 min tuk (or 13–20 min walk) estimate
    7: { mode:'car', km:13, mins:20 },   // Mount Lavinia Beach → Colombo Lotus Tower
                 // not pinned — estimated off the ~12.5 km / ~14 min Mt Lavinia → Colombo figure
    8: { mode:'car', km:0.9, mins:5 },   // Lotus Tower → Virticle by Jetwing
                 // not pinned — straight-line off both coords, short evening hop
    9: { mode:'car', km:4.2, mins:15 },  // Virticle by Jetwing → ON14 Rooftop Lounge & Bar
                 // not pinned — straight-line off both coords, allow for evening traffic
    10: { mode:'train', km:119, mins:150 }, // ON14 → Kandy
                 // train, ~2.5 hrs — pinned over the ~3–4 hr road estimate
    11: { mode:'car', km:2.3, mins:13 }, // Kandy → View 360 Hotel
                 // pinned from your 2.3 km / 10–15 min station-to-hotel estimate
    12: { mode:'car', km:9, mins:30 },   // View 360 Hotel → Hanthana Mountain Range
                 // pinned from your ~8–10 km / 25–35 min estimate
    13: { mode:'car', km:9, mins:30 },   // Hanthana Mountain Range → Kandy Lake
                 // pinned from your ~8–10 km / 25–35 min estimate
    14: { mode:'car', km:1.5, mins:8 },  // Kandy Lake → Arthur's Seat / Kandy Viewpoint
                 // pinned from your ~1.5 km / 5–10 min estimate
    15: { mode:'tuk', km:3, mins:13 },   // Arthur's Seat → back to View 360 Hotel
                 // pinned from your 3 km / 10–15 min tuk estimate
    16: { mode:'train', km:140, mins:400 }, // View 360 Hotel → Ella
                 // the Kandy–Ella hill-country line, ~6.5–7 hrs — pinned over
                 // any road estimate
    17: { mode:'car', km:1.1, mins:5 },  // Ella Railway Station → Misty Hills Ella Resort
                 // pinned from your 1.1 km / 5 min estimate
    18: { mode:'car', km:2, mins:10 },   // Misty Hills Ella Resort → Nine Arch Bridge
                 // pinned from your 2 km / 10 min estimate
    19: { mode:'car', km:2.5, mins:10 },  // Nine Arch Bridge → Little Adam's Peak
                 // pinned from your 2–3 km / 10 min estimate
    20: { mode:'car', km:2.5, mins:10 },  // Little Adam's Peak → back to Misty Hills
                 // pinned from your 2–3 km / 10 min estimate
    21: { mode:'car', km:13, mins:35 },  // Misty Hills → Kombukara Nature Pool
                 // pinned from your 12–14 km / 30–40 min estimate
    22: { mode:'car', km:9, mins:23 },   // Kombukara Nature Pool → Ravana Adventure Park
                 // pinned from your 8–10 km / 20–25 min estimate
    23: { mode:'car', km:9, mins:23 },   // Ravana Adventure Park → back to Misty Hills
                 // pinned from the same 8–10 km / 20–25 min road in
    24: { mode:'car', km:90, mins:140 }, // Misty Hills, Ella → Udawalawe National Park
                 // pinned from your 75–100 km / 2–2.5 hr estimate
    25: { mode:'car', km:68, mins:90 },  // Udawalawe National Park → Hazeloft Tangalle
                 // pinned from your 65–70 km / 80–100 min estimate
  },

  days: [
    {
      n:1, base:'hostel', date:'10 Sep 2026', title:'Land at Colombo, check in',
      rows:[
        { id:'d1a', t:'22:40', s:'Land at BIA.', note:'Immigration + bags, then book a cab to hostel.', at:'bia',
          cost:{ exp:0, per:'total' } },
        /* the cab belongs to the ride, not to landing — dist/dur/tcost all
           describe getting to the next stop */
        { id:'d1b', t:'23:00', dist:'35 km', dur:'47 min', tcost:{ exp:3500, per:'total' },
          s:'Galle Face Terrace Hostel.', note:'Check in. 2 dorm beds.', at:'hostel',
          cost:{ exp:6496, per:'total' } },
        { id:'d1d', dur:'8 min', s:'Optional: walk to Galle Face Green.', at:'gfg',
          cost:{ exp:0, per:'total' } },
      ],
      flags:[
        { id:'f1c', lvl:'note', t:'Eat before you land — nothing is open at 00:30',
          s:'Galle Face Green food stalls pack up 22:00–23:00. The promenade will be open and quiet but the carts are gone, so eat on the flight or at the airport. No food stop is budgeted for this night.' },
      ],
    },

    {
      n:2, base:'pettah', date:'11 Sep 2026', title:'Pettah, Seema Malaka + Lotus Tower',
      rows:[
        { id:'d2a', t:'09:00', dist:'3 km', dur:'10–15 min', s:'Pettah Market.', note:'Optional: Red Mosque (Jami Ul-Alfar) inside the market — striped red-and-white facade.', at:'pettah',
          cost:{ exp:600, per:'total' } },
        { id:'d2d', t:'10:45', dist:'2.7 km', dur:'10–15 min', s:'Seema Malaka.', note:'Entry LKR 300–500 pp, sometimes charged more.', at:'seema',
          cost:{ exp:800, per:'total' } },
        { id:'d2h', t:'11:45', s:'Colombo Fort Railway Station.', note:'Train ticket, 2nd class.', at:'fort',
          cost:{ exp:150, per:'pp' } },
        { id:'d2i', dist:'12.22 km', dur:'15–25 min', s:'Mount Lavinia Railway Station.', at:'mtlstation',
          cost:{ exp:0, per:'total' } },
        { id:'d2j', dist:'1.1–1.5 km', dur:'5 min', s:'Mount Lavinia Beach.', at:'mtlaviniabeach',
          cost:{ exp:0, per:'total' } },
        { id:'d2f', dist:'13 km', dur:'20 min', s:'Lotus Tower.', note:'Observation Deck + Pixel Bloom.', at:'lotus',
          cost:{ exp:6000, per:'pp' } },
        { id:'d2k', dist:'0.9 km', dur:'5 min', s:'Virticle by Jetwing.', note:'30-floor rooftop, Access Towers II. Mains LKR 3,700–4,900. Fri: DJ.', at:'virticle',
          cost:{ exp:4300, per:'pp' } },
        { id:'d2l', dist:'4.2 km', dur:'15 min', s:'ON14 Rooftop Lounge & Bar.', note:'Radisson Colombo, infinity pool + ocean views. Cocktails, beer, tapas.', at:'on14',
          cost:{ exp:0, per:'total' } },
      ],
      flags:[],
    },

    {
      n:3, base:'view360', date:'12 Sep 2026', title:'Colombo → Kandy',
      rows:[
        { id:'d3t', dist:'119 km', dur:'2.5 hrs train', s:'Kandy', note:'By Train.', at:'kandycity',
          cost:{ exp:2161, per:'total' } },
        { id:'d3a', dist:'2.3 km', dur:'10–15 min', s:'View 360 Hotel, Kandy.', note:'Rooftop infinity pool, Kandy mountain/city views.', at:'view360',
          cost:{ exp:15764, per:'total' } },
        { id:'d3b', dist:'8–10 km', dur:'25–35 min', s:'Hanthana Mountain Range.', at:'hanthana',
          cost:{ exp:0, per:'total' } },
        { id:'d3c', dist:'8–10 km', dur:'25–35 min', s:'Kandy Lake.', at:'kandylake',
          cost:{ exp:0, per:'total' } },
        { id:'d3d', dist:'1.5 km', dur:'5–10 min', s:"Arthur's Seat / Kandy Viewpoint.", note:'Sunset/evening city + lake panorama.', at:'arthursseat',
          cost:{ exp:0, per:'total' } },
        { id:'d3e', dist:'3 km', dur:'10–15 min', s:'Back to hotel.', note:'Swimming and nightlife.', at:'view360back',
          cost:{ exp:0, per:'total' } },
      ],
      flags:[],
    },

    {
      n:4, base:'misty', date:'13 Sep 2026', title:'Kandy → Ella',
      rows:[
        { id:'d4a', dist:'140 km', dur:'6.5–7 hrs train', s:'Ella.', note:'By train — the hill-country line.', at:'ellacity',
          cost:{ exp:0, per:'total' } },
        { id:'d4b', dist:'1.1 km', dur:'5 min', s:'Misty Hills Ella Resort.', note:'Pool + mountain view.', at:'misty',
          cost:{ exp:25481, per:'total' } },
        { id:'d4c', dist:'2 km', dur:'10 min', s:'Nine Arch Bridge.', at:'ninearch',
          cost:{ exp:0, per:'total' } },
        { id:'d4d', dist:'2–3 km', dur:'10 min', s:"Little Adam's Peak.", note:'Tea plantations + Ella Gap + Ella Rock views + 360° mountain panorama.', at:'littleadams',
          cost:{ exp:0, per:'total' } },
        { id:'d4f', dist:'2–3 km', dur:'10 min', s:'Back to hotel.', note:'Swimming and nightlife.', at:'mistyback',
          cost:{ exp:0, per:'total' } },
      ],
      flags:[],
    },

    {
      n:5, base:'misty', date:'14 Sep 2026', title:'Ella — abseiling + Udawalawe safari',
      rows:[
        { id:'d5a', dist:'12–14 km', dur:'30–40 min', s:'Kombukara Nature Pool + Secret Waterfall.', note:'Best: 10:00 AM–12:00 PM.', at:'kombukara',
          cost:{ exp:0, per:'total' } },
        { id:'d5b', dist:'8–10 km', dur:'20–25 min', s:'Waterfall Abseiling — Ravana Adventure Park.', at:'flyingravana',
          cost:{ exp:5000, per:'pp' } },
        { id:'d5c', dist:'8–10 km', dur:'20–25 min', s:'Back to hotel.', note:'Swimming and nightlife.', at:'mistyback2',
          cost:{ exp:0, per:'total' } },
        { id:'d5d', dist:'75–100 km', dur:'2–2.5 hrs', s:'Udawalawe National Park.', note:'Elephants and safari.', at:'udawalawenp',
          travel:{ exp:10000, per:'total' }, cost:{ exp:0, per:'total' } },
        { id:'d5e', dist:'65–70 km', dur:'80–100 min', s:'Hiriketiya Tropical Hideaway — Hazeloft Tangalle.', at:'hiriketiyabeach',
          travel:{ exp:8000, per:'total' }, cost:{ exp:0, per:'total' } },
      ],
      flags:[],
    },

  ],

  stay: [
    { id:'s1', stop:'hostel', name:'Galle Face Terrace Hostel by Tourlux', nights:1,
      note:'2 dorm beds · ₹861 + ₹86 tax pp · in 14:00 / out 11:00',
      cost:{ exp:6496, per:'total' },   // ₹1,894 quoted → LKR at 3.43
      url:'https://www.booking.com/hotel/lk/galle-face-terrace-hostel.html' },

    { id:'s2', stop:'view360', name:'View 360 Hotel', nights:1,
      note:'Room ~₹3,560 + ~₹1,036 tax · in/out per booking',
      cost:{ exp:15764, per:'total' },  // ~₹4,596 for 2 → LKR at 3.43
      url:'https://www.view360.lk/' },

    { id:'s3', stop:'misty', name:'Misty Hills Ella Resort', nights:1,
      note:'Pool + mountain view · in/out per booking',
      cost:{ exp:25481, per:'total' },  // ₹7,429 for 2 → LKR at 3.43
      url:'https://www.booking.com/hotel/lk/misty-hills-ella-resort.en-gb.html' },

    { id:'s4', stop:'hiriketiyabeach', name:'Hiriketiya Tropical Hideaway — Hazeloft Tangalle', nights:1,
      note:'44 Seenimodara Rd, Nakulugamuwa, Tangalle',
      cost:{ exp:14063, per:'total' },  // ₹4,100/night → LKR at 3.43
      url:'https://www.airbnb.co.in/rooms/1310857401024007815?adults=2&check_in=2026-09-14&check_out=2026-09-15' },
  ],

  tasks: [
    { cat:'Day 1 — before booking', items:[
      ['t1','Confirm ~midnight arrival with Galle Face Terrace in writing'],
      ['t2','Book the 2 dorm beds for 10 → 11 Sep'],
      ['t3','Check current Sri Lanka ETA / visa rules for Indian passports'],
      ['t4','Save hostel phone +94 76 538 2844 offline'],
    ]},
    { cat:'Day 1 — on landing', items:[
      ['t5','SIM at BIA arrivals'],
      ['t6','Change some cash at the airport (LKR 20,000)'],
      ['t7','Install PickMe before flying — it needs an OTP to a working number'],
      ['t8','Screenshot the hostel address + map pin for the driver'],
      ['t9','Eat on the flight or at BIA — no food stop is planned on landing'],
    ]},
  ],
};

export const TRIPS = [sriLanka];

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* Flatten places into the linear route the map and legs walk.
   A place with spots contributes its spots (1A, 1B…); a place without
   contributes itself (0, 2, 3…). Every entry carries the label to show. */
export function waypoints(places = []) {
  const out = [];
  for (const p of places) {
    if (p.spots?.length) {
      let li = 0;   // a spot may pin its own label (the city itself is plain
                    // "2"); only unpinned spots consume letters, so they stay
                    // A, B, C in order.
      for (const sp of p.spots) {
        const label = sp.label || `${p.n}${LETTERS[li] || li + 1}`;
        if (!sp.label) li += 1;
        out.push({ ...sp, label, kind: 'spot', placeId: p.id, placeName: p.name, placeN: p.n });
      }
    } else {
      out.push({ ...p, label: String(p.n), kind: 'place', placeId: p.id, placeName: p.name, placeN: p.n });
    }
  }
  return out;
}

/* Places that only group others — drawn on the map as a region marker,
   never as a waypoint on the route line. */
export const regions = (places = []) => places.filter(p => p.spots?.length);

/* Look a trip up by id, with every collection guaranteed to exist so a
   half-written trip renders empty states instead of crashing. */
export function getTrip(id) {
  const t = TRIPS.find(x => x.id === id) || TRIPS[0];
  if (!t) return null;
  const places = t.places || [];
  return { ...t, places,
           stops: waypoints(places),     // linear travel order
           regions: regions(places),
           legMode: t.legMode || {},
           days: t.days || [], stay: t.stay || [], tasks: t.tasks || [] };
}

/* Counts for the home cards, derived rather than hand-written per trip. */
export const tripSummary = t => {
  const days = t.days?.length || 0;
  const span = t.span || days;
  return `${days || 'no'} of ${span} days planned · ${t.pax} pax`;
};
