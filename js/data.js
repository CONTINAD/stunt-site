/* STUNT data. Prices: public vendor list prices checked 2026-12-10 (see BACKEND.md / _research/vendors.md).
   Everything else (votes, funds, coins, case files) is SIMULATED for the preview. */
window.STUNT = {
  stunts: [
    { id: 'banner', title: 'The Banner Run', bill: '$GOOSE holders present', tag: 'Two hours. One beach. Your ticker at 500 feet.',
      cost: 3430, costLabel: '$3,430', basis: '2 hr tow $2,550 + logo panel $500 + film crew ~$377',
      img: 'assets/img/poster-banner.webp', votes: 561,
      cred: 'A creator fee production · aerial unit: licensed tow operator · FAA waiver held by operator · footage lands on the coin page' },
    { id: 'drones', title: 'The Swarm', bill: '$MOTH holders present', tag: 'A hundred drones spell your ticker over the bay.',
      cost: 20000, costLabel: 'from $20,000', basis: '100-drone show, the usual vendor minimum. 500 drones runs $100k+',
      img: 'assets/img/poster-drones.webp', votes: 433,
      cred: 'Light design by whoever wins the vote · one pilot, one hundred drones · flown under a part 107 waiver' },
    { id: 'square', title: 'The Takeover', bill: '$MOTH · fifteen seconds of fame', tag: 'The biggest screens in town. Eighty-eight times a day.',
      cost: 500, costLabel: '$500 / day', basis: '15-second spot, 88 plays a day, booked through a screen reseller',
      img: 'assets/img/poster-square.webp', votes: 301,
      cred: 'Creative reviewed by the screen owner · no QR codes · runs 24 hours · footage filmed from the street' },
    { id: 'skywriter', title: 'Skywriter', bill: 'Written in smoke · any ticker', tag: 'Five letters, ten thousand feet, gone in ten minutes.',
      cost: 3500, costLabel: 'from $3,500', basis: 'One message, US vendor list price. Skytyping (5 planes) from $17,500',
      img: 'assets/img/poster-skywriter.webp', votes: 266,
      cred: 'Aerobatic flight under FAA waiver · weather permitting · filmed from the ground and the air' },
    { id: 'blimp', title: 'The Blimp', bill: '$GOOSE · slow and silver', tag: 'Impossible to ignore at any altitude.',
      cost: null, costLabel: 'Quote only', basis: 'No public price. Airship ad space is leased by quote, not listed',
      img: 'assets/img/poster-blimp.webp', votes: 154,
      cred: 'Lease terms by negotiation · availability not guaranteed · on the menu because you asked' },
    { id: 'projection', title: 'The Projection', bill: '$LOBSTA · one night only', tag: 'Your ticker, forty floors tall.',
      cost: 5500, costLabel: '$5,000–6,000', basis: 'One night in a top-10 city. Needs the building owner’s written OK',
      img: 'assets/img/poster-projection.webp', votes: 349,
      cred: 'Projection by a licensed crew · owner permission in writing · no unannounced guerrilla runs' }
  ],
  // example coins (made up): mascot art from Flow, numbers simulated
  coins: {
    GOOSE: { name: 'Goose Air Force', logo: 'assets/img/logo-goose.webp', mcap: '$412.6K', holders: '2,114', next: 'banner', art: 'assets/img/coin-goose.webp', raised: 2291.4, did: 'Flew the banner run (sample)' },
    MOTH: { name: 'Moth to the Lamp', logo: 'assets/img/logo-moth.webp', mcap: '$1.28M', holders: '5,870', next: 'square', art: 'assets/img/coin-moth.webp', raised: 318.77, did: 'Lit the swarm (sample)' },
    LOBSTA: { name: 'Captain Lobsta', logo: 'assets/img/logo-lobster.webp', mcap: '$96.3K', holders: '1,402', next: 'projection', art: 'assets/img/coin-lobster.webp', raised: 3906.2, did: 'Booked the projection (sample)' }
  },
  standins: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `assets/img/avatar-${i}.webp`),
  cases: [
    { id: 'banner', tab: 'FILE 001', title: 'The Banner Run', coin: '$GOOSE (made up)', logo: 'assets/img/logo-goose.webp', fund: '$3,430 of $3,430', votes: '2,114 wallets', vendor: 'Licensed banner tow', status: 'Sample · did not fly',
      previz: 'assets/img/case-banner-previz.webp', footage: 'assets/img/case-banner-footage.webp', tc: '00:14:22:07' },
    { id: 'drones', tab: 'FILE 002', title: 'The Swarm', coin: '$MOTH (made up)', logo: 'assets/img/logo-moth.webp', fund: '$20,000 of $20,000', votes: '5,870 wallets', vendor: 'Drone show company', status: 'Sample · did not fly',
      previz: 'assets/img/case-drones-previz.webp', footage: 'assets/img/case-drones-footage.webp', tc: '00:03:51:19' },
    { id: 'projection', tab: 'FILE 003', title: 'The Projection', coin: '$LOBSTA (made up)', logo: 'assets/img/logo-lobster.webp', fund: '$5,500 of $5,500', votes: '1,402 wallets', vendor: 'Projection crew', status: 'Sample · did not run',
      previz: 'assets/img/case-projection-previz.webp', footage: 'assets/img/case-projection-footage.webp', tc: '00:41:09:02' }
  ]
};
