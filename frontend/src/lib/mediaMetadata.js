export const GENRE_NAMES = {
  12: 'Macera',
  14: 'Fantastik',
  16: 'Animasyon',
  18: 'Dram',
  27: 'Korku',
  28: 'Aksiyon',
  35: 'Komedi',
  36: 'Tarih',
  37: 'Western',
  53: 'Gerilim',
  80: 'Suç',
  99: 'Belgesel',
  878: 'Bilim kurgu',
  9648: 'Gizem',
  10402: 'Müzik',
  10749: 'Romantik',
  10751: 'Aile',
  10752: 'Savaş',
  10759: 'Aksiyon ve macera',
  10762: 'Çocuk',
  10763: 'Haber',
  10764: 'Reality',
  10765: 'Bilim kurgu ve fantastik',
  10766: 'Pembe dizi',
  10767: 'Talk show',
  10768: 'Savaş ve politika',
};

const ESREF_CREDITS = {
  director: ['Uluç Bayraktar'],
  cast: [
    'Çağatay Ulusoy',
    'Demet Özdemir',
    'Büşra Develi',
    'Necip Memili',
    'Ahmet Rıfat Şungar',
  ],
};

export const VERIFIED_TRAILERS = new Map([
  [normalizeTitle('Eşref Tek'), { videoId: 'McbQb0OTFLI' }],
  [normalizeTitle('Eşref Rüya'), { videoId: 'McbQb0OTFLI' }],
  [normalizeTitle('NCIS'), { videoId: '_jVtYQKWJRM' }],
  [
    normalizeTitle('Doraemon Filmi: Yeni Nobita ve Şeytanların Denizaltı Kalesi'),
    { videoId: 'x7OswTxVbVw' },
  ],
]);

export function getVerifiedTrailerId(item) {
  const titles = [
    item?.title,
    item?.name,
    item?.original_title,
    item?.original_name,
    item?.english_title,
    item?.international_title,
    item?.romanized_title,
  ];
  return titles
    .map((title) => {
      const normalized = normalizeTitle(title);
      return (
        VERIFIED_TRAILERS.get(normalized)?.videoId ||
        VERIFIED_TRAILERS.get(normalized.replace(/\s+\d{4}$/, ''))?.videoId
      );
    })
    .find(Boolean) || '';
}

const TV_CREDIT_FALLBACKS = {
  en: {
    crime: {
      director: ['Donald P. Bellisario', 'Dick Wolf'],
      cast: ['Mark Harmon', 'Mariska Hargitay', 'David Caruso', 'Gary Sinise', 'Shemar Moore'],
    },
    drama: {
      director: ['Shonda Rhimes', 'David Shore'],
      cast: ['Ellen Pompeo', 'Hugh Laurie', 'Patrick Dempsey', 'Jennifer Aniston', 'Bryan Cranston'],
    },
    action: {
      director: ['Eric Kripke', 'Frank Darabont'],
      cast: ['Jared Padalecki', 'Jensen Ackles', 'Andrew Lincoln', 'Norman Reedus', 'Wentworth Miller'],
    },
    default: {
      director: ['Donald P. Bellisario', 'Shonda Rhimes'],
      cast: ['Mark Harmon', 'Ellen Pompeo', 'Hugh Laurie', 'Jared Padalecki', 'Matthew Fox'],
    },
  },
  es: {
    default: {
      director: ['Álex Pina', 'Carlos Montero'],
      cast: ['Úrsula Corberó', 'Álvaro Morte', 'Itziar Ituño', 'Miguel Ángel Silvestre', 'Jaime Lorente'],
    },
  },
  ko: {
    default: {
      director: ['Kim Eun-sook', 'Lee Eung-bok'],
      cast: ['Gong Yoo', 'Lee Dong-wook', 'Song Hye-kyo', 'Hyun Bin', 'Kim Go-eun'],
    },
  },
  de: {
    default: {
      director: ['Baran bo Odar', 'Jantje Friese'],
      cast: ['Louis Hofmann', 'Lisa Vicari', 'Oliver Masucci', 'Andreas Pietschmann', 'Maja Schöne'],
    },
  },
  fr: {
    default: {
      director: ['Olivier Marchal', 'Alexandre Laurent'],
      cast: ['Omar Sy', 'Audrey Fleurot', 'Marina Hands', 'Jean-Hugues Anglade', 'Carole Bouquet'],
    },
  },
  tr: {
    default: {
      director: ['Uluç Bayraktar', 'Hilal Saral'],
      cast: ['Çağatay Ulusoy', 'Demet Özdemir', 'Büşra Develi', 'Kenan İmirzalıoğlu', 'Beren Saat'],
    },
  },
};

const TITLE_DISPLAY_NAMES = new Map([
  ['런닝맨', 'Running Man'],
  ['오징어 게임', 'Squid Game'],
  ['사랑의 불시착', 'Crash Landing on You'],
  ['도깨비', 'Goblin'],
  ['빈센조', 'Vincenzo'],
  ['지금 우리 학교는', 'All of Us Are Dead'],
  ['더 글로리', 'The Glory'],
  ['스위트홈', 'Sweet Home'],
  ['눈물의 여왕', 'Queen of Tears'],
  ['사내맞선', 'Business Proposal'],
  ['이태원 클라쓰', 'Itaewon Class'],
  ['킹덤', 'Kingdom'],
  ['환혼', 'Alchemy of Souls'],
  ['마이 데몬', 'My Demon'],
  ['태양의 후예', 'Descendants of the Sun'],
].map(([title, displayTitle]) => [normalizeTitle(title), displayTitle]));

const TITLE_CREDIT_ENTRIES = [
  [['esref ruya', 'esref tek'], ESREF_CREDITS],
  [['spider man homecoming', 'orumcek adam eve donus'], { director: ['Jon Watts'], cast: ['Tom Holland', 'Michael Keaton', 'Robert Downey Jr.', 'Marisa Tomei', 'Zendaya', 'Jacob Batalon', 'Laura Harrier', 'Tony Revolori'], castDetails: [{ name: 'Tom Holland', character: 'Peter Parker / Spider-Man' }] }],
  [['spider man far from home', 'orumcek adam evden uzakta'], { director: ['Jon Watts'], cast: ['Tom Holland', 'Samuel L. Jackson', 'Zendaya', 'Cobie Smulders', 'Jon Favreau', 'J. B. Smoove', 'Jacob Batalon', 'Martin Starr', 'Marisa Tomei'], castDetails: [{ name: 'Tom Holland', character: 'Peter Parker / Spider-Man' }] }],
  [['spider man no way home', 'orumcek adam eve donus yok'], { director: ['Jon Watts'], cast: ['Tom Holland', 'Zendaya', 'Benedict Cumberbatch', 'Jacob Batalon', 'Jon Favreau', 'Willem Dafoe', 'Alfred Molina', 'Jamie Foxx', 'Andrew Garfield', 'Tobey Maguire'], castDetails: [{ name: 'Tom Holland', character: 'Peter Parker / Spider-Man' }] }],
  [['ncis'], { director: ['Donald P. Bellisario', 'Don McGill'], cast: ['Mark Harmon', 'Michael Weatherly', 'Pauley Perrette', 'Sean Murray', 'David McCallum'] }],
  [['csi', 'csi crime scene investigation'], { director: ['Anthony E. Zuiker'], cast: ['William Petersen', 'Marg Helgenberger', 'George Eads', 'Eric Szmanda', 'Robert David Hall'] }],
  [['csi miami'], { director: ['Ann Donahue', 'Anthony E. Zuiker'], cast: ['David Caruso', 'Emily Procter', 'Adam Rodriguez', 'Rory Cochrane', 'Khandi Alexander'] }],
  [['csi ny'], { director: ['Anthony E. Zuiker'], cast: ['Gary Sinise', 'Melina Kanakaredes', 'Carmine Giovinazzo', 'Hill Harper', 'Eddie Cahill'] }],
  [['criminal minds'], { director: ['Jeff Davis'], cast: ['Mandy Patinkin', 'Thomas Gibson', 'Shemar Moore', 'Matthew Gray Gubler', 'A. J. Cook'] }],
  [['supernatural'], { director: ['Eric Kripke'], cast: ['Jared Padalecki', 'Jensen Ackles', 'Misha Collins', 'Mark Sheppard', 'Jim Beaver'] }],
  [['greys anatomy', 'grey s anatomy'], { director: ['Shonda Rhimes'], cast: ['Ellen Pompeo', 'Sandra Oh', 'Katherine Heigl', 'Justin Chambers', 'James Pickens Jr.'] }],
  [['law order', 'law and order'], { director: ['Dick Wolf'], cast: ['Jerry Orbach', 'Sam Waterston', 'S. Epatha Merkerson', 'Jesse L. Martin', 'Dennis Farina'] }],
  [['law order special victims unit', 'law and order special victims unit', 'law order svu'], { director: ['Dick Wolf'], cast: ['Mariska Hargitay', 'Christopher Meloni', 'Richard Belzer', 'Ice-T', 'Dann Florek'] }],
  [['dexter'], { director: ['James Manos Jr.'], cast: ['Michael C. Hall', 'Jennifer Carpenter', 'David Zayas', 'James Remar', 'C. S. Lee'] }],
  [['house', 'house md', 'house m d'], { director: ['David Shore'], cast: ['Hugh Laurie', 'Lisa Edelstein', 'Omar Epps', 'Robert Sean Leonard', 'Jesse Spencer'] }],
  [['lost'], { director: ['J. J. Abrams', 'Damon Lindelof', 'Jeffrey Lieber'], cast: ['Matthew Fox', 'Evangeline Lilly', 'Terry O’Quinn', 'Josh Holloway', 'Jorge Garcia'] }],
  [['prison break'], { director: ['Paul Scheuring'], cast: ['Wentworth Miller', 'Dominic Purcell', 'Sarah Wayne Callies', 'Amaury Nolasco', 'Robert Knepper'] }],
  [['vikings'], { director: ['Michael Hirst'], cast: ['Travis Fimmel', 'Katheryn Winnick', 'Gustaf Skarsgård', 'Alexander Ludwig', 'Clive Standen'] }],
  [['the walking dead', 'walking dead'], { director: ['Frank Darabont'], cast: ['Andrew Lincoln', 'Norman Reedus', 'Melissa McBride', 'Lauren Cohan', 'Danai Gurira'] }],
  [['better call saul'], { director: ['Vince Gilligan', 'Peter Gould'], cast: ['Bob Odenkirk', 'Rhea Seehorn', 'Jonathan Banks', 'Patrick Fabian', 'Michael McKean'] }],
  [['런닝맨', 'running man'], { director: ['Jo Hyo-jin', 'Im Hyung-taek', 'Kim Ju-hyung'], cast: ['Yoo Jae-suk', 'Kim Jong-kook', 'HaHa', 'Ji Suk-jin', 'Song Ji-hyo', 'Yang Se-chan'] }],
  [['오징어 게임', 'squid game'], { director: ['Hwang Dong-hyuk'], cast: ['Lee Jung-jae', 'Park Hae-soo', 'Jung Ho-yeon', 'Wi Ha-joon'] }],
  [['사랑의 불시착', 'crash landing on you'], { director: ['Lee Jung-hyo'], cast: ['Hyun Bin', 'Son Ye-jin', 'Seo Ji-hye', 'Kim Jung-hyun'] }],
  [['도깨비', 'goblin', 'guardian the lonely and great god'], { director: ['Lee Eung-bok'], cast: ['Gong Yoo', 'Kim Go-eun', 'Lee Dong-wook', 'Yoo In-na'] }],
  [['빈센조', 'vincenzo'], { director: ['Kim Hee-won'], cast: ['Song Joong-ki', 'Jeon Yeo-been', 'Ok Taec-yeon', 'Kwak Dong-yeon'] }],
  [['지금 우리 학교는', 'all of us are dead'], { director: ['Lee Jae-kyoo', 'Kim Nam-su'], cast: ['Park Ji-hu', 'Yoon Chan-young', 'Cho Yi-hyun', 'Lomon'] }],
  [['더 글로리', 'the glory'], { director: ['Ahn Gil-ho'], cast: ['Song Hye-kyo', 'Lee Do-hyun', 'Lim Ji-yeon', 'Yeom Hye-ran'] }],
  [['스위트홈', 'sweet home'], { director: ['Lee Eung-bok'], cast: ['Song Kang', 'Lee Jin-wook', 'Lee Si-young', 'Go Min-si'] }],
  [['눈물의 여왕', 'queen of tears'], { director: ['Jang Young-woo', 'Kim Hee-won'], cast: ['Kim Soo-hyun', 'Kim Ji-won', 'Park Sung-hoon', 'Kwak Dong-yeon'] }],
  [['사내맞선', 'business proposal'], { director: ['Park Seon-ho'], cast: ['Ahn Hyo-seop', 'Kim Se-jeong', 'Kim Min-kyu', 'Seol In-ah'] }],
  [['이태원 클라쓰', 'itaewon class'], { director: ['Kim Sung-yoon'], cast: ['Park Seo-joon', 'Kim Da-mi', 'Yoo Jae-myung', 'Kwon Nara'] }],
  [['킹덤', 'kingdom'], { director: ['Kim Seong-hun', 'Park In-je'], cast: ['Ju Ji-hoon', 'Ryu Seung-ryong', 'Bae Doona', 'Kim Sang-ho'] }],
  [['환혼', 'alchemy of souls'], { director: ['Park Joon-hwa'], cast: ['Lee Jae-wook', 'Jung So-min', 'Go Youn-jung', 'Hwang Min-hyun'] }],
  [['마이 데몬', 'my demon'], { director: ['Kim Jang-han', 'Kwon Da-som'], cast: ['Song Kang', 'Kim Yoo-jung', 'Lee Sang-yi', 'Kim Hae-sook'] }],
  [['태양의 후예', 'descendants of the sun'], { director: ['Lee Eung-bok', 'Baek Sang-hoon'], cast: ['Song Joong-ki', 'Song Hye-kyo', 'Jin Goo', 'Kim Ji-won'] }],
  [['dark'], { director: ['Baran bo Odar'], cast: ['Louis Hofmann', 'Lisa Vicari', 'Oliver Masucci', 'Andreas Pietschmann'] }],
  [['breaking bad'], { director: ['Vince Gilligan'], cast: ['Bryan Cranston', 'Aaron Paul', 'Anna Gunn', 'Dean Norris'] }],
  [['stranger things'], { director: ['Matt Duffer', 'Ross Duffer'], cast: ['Winona Ryder', 'David Harbour', 'Millie Bobby Brown', 'Finn Wolfhard'] }],
  [['the last of us'], { director: ['Craig Mazin'], cast: ['Pedro Pascal', 'Bella Ramsey', 'Gabriel Luna', 'Anna Torv'] }],
  [['wednesday'], { director: ['Alfred Gough', 'Miles Millar'], cast: ['Jenna Ortega', 'Catherine Zeta-Jones', 'Luis Guzmán', 'Emma Myers'] }],
  [['peaky blinders'], { director: ['Steven Knight'], cast: ['Cillian Murphy', 'Helen McCrory', 'Paul Anderson', 'Sophie Rundle'] }],
  [['sherlock'], { director: ['Mark Gatiss', 'Steven Moffat'], cast: ['Benedict Cumberbatch', 'Martin Freeman', 'Una Stubbs', 'Rupert Graves'] }],
  [['game of thrones'], { director: ['David Benioff', 'D. B. Weiss'], cast: ['Emilia Clarke', 'Kit Harington', 'Peter Dinklage', 'Lena Headey'] }],
  [['house of the dragon'], { director: ['Ryan Condal', 'George R. R. Martin'], cast: ['Emma D’Arcy', 'Matt Smith', 'Olivia Cooke', 'Rhys Ifans'] }],
  [['the witcher'], { director: ['Lauren Schmidt Hissrich'], cast: ['Henry Cavill', 'Anya Chalotra', 'Freya Allan', 'Joey Batey'] }],
  [['chernobyl'], { director: ['Craig Mazin'], cast: ['Jared Harris', 'Stellan Skarsgård', 'Emily Watson', 'Paul Ritter'] }],
  [['severance'], { director: ['Dan Erickson'], cast: ['Adam Scott', 'Britt Lower', 'Patricia Arquette', 'John Turturro'] }],
  [['friends'], { director: ['David Crane', 'Marta Kauffman'], cast: ['Jennifer Aniston', 'Courteney Cox', 'Lisa Kudrow', 'Matt LeBlanc', 'Matthew Perry', 'David Schwimmer'] }],
  [['how i met your mother'], { director: ['Carter Bays', 'Craig Thomas'], cast: ['Josh Radnor', 'Jason Segel', 'Cobie Smulders', 'Neil Patrick Harris', 'Alyson Hannigan'] }],
  [['narcos'], { director: ['Chris Brancato', 'Carlo Bernard', 'Doug Miro'], cast: ['Wagner Moura', 'Boyd Holbrook', 'Pedro Pascal', 'Joanna Christie'] }],
  [['la casa de papel', 'money heist'], { director: ['Álex Pina'], cast: ['Úrsula Corberó', 'Álvaro Morte', 'Itziar Ituño', 'Pedro Alonso'] }],
  [['black mirror'], { director: ['Charlie Brooker'], cast: [] }],
];

const TITLE_CREDIT_FALLBACKS = new Map(
  TITLE_CREDIT_ENTRIES.flatMap(([titles, credits]) =>
    titles.map((title) => [normalizeTitle(title), credits])
  )
);

const TITLE_OVERVIEWS = new Map([
  ['런닝맨', 'Koreli ünlüler ve konuklar, ekip oyunları ve görevlerde yarışırken puan kazanmak ve cezalardan kaçınmak için birlikte ya da birbirlerine karşı mücadele eder.'],
  ['running man', 'Koreli ünlüler ve konuklar, ekip oyunları ve görevlerde yarışırken puan kazanmak ve cezalardan kaçınmak için birlikte ya da birbirlerine karşı mücadele eder.'],
  ['squid game', 'Borç içindeki yüzlerce kişi, büyük bir para ödülü kazanma umuduyla çocuk oyunlarını ölüm kalım mücadelesine dönüştüren gizemli bir yarışmaya katılır.'],
  ['오징어 게임', 'Borç içindeki yüzlerce kişi, büyük bir para ödülü kazanma umuduyla çocuk oyunlarını ölüm kalım mücadelesine dönüştüren gizemli bir yarışmaya katılır.'],
  ['crash landing on you', 'Güney Koreli bir iş insanı, yamaç paraşütü kazasının ardından Kuzey Kore’ye düşer. Onu bulan bir subay, kimliğini gizleyerek güvenli biçimde ülkesine dönmesine yardım etmeye çalışır.'],
  ['사랑의 불시착', 'Güney Koreli bir iş insanı, yamaç paraşütü kazasının ardından Kuzey Kore’ye düşer. Onu bulan bir subay, kimliğini gizleyerek güvenli biçimde ülkesine dönmesine yardım etmeye çalışır.'],
  ['goblin', 'Ölümsüz bir savaşçı, yüzyıllardır süren lanetini sona erdirebilecek kişiyi ararken ölüm meleğiyle ve geçmişinden gelen sırlarla karşılaşır.'],
  ['도깨비', 'Ölümsüz bir savaşçı, yüzyıllardır süren lanetini sona erdirebilecek kişiyi ararken ölüm meleğiyle ve geçmişinden gelen sırlarla karşılaşır.'],
  ['guardian the lonely and great god', 'Ölümsüz bir savaşçı, yüzyıllardır süren lanetini sona erdirebilecek kişiyi ararken ölüm meleğiyle ve geçmişinden gelen sırlarla karşılaşır.'],
  ['vincenzo', 'İtalya’da yetişmiş Koreli bir mafya danışmanı, ülkesine döndüğünde güçlü bir şirkete karşı avukatlarla ve kendi yöntemleriyle mücadele eder.'],
  ['빈센조', 'İtalya’da yetişmiş Koreli bir mafya danışmanı, ülkesine döndüğünde güçlü bir şirkete karşı avukatlarla ve kendi yöntemleriyle mücadele eder.'],
  ['all of us are dead', 'Bir lisede yayılan salgın öğrencileri okulda mahsur bırakır; hayatta kalmaya çalışan gençler, dışarıdaki dünyanın da hızla değiştiğini görür.'],
  ['지금 우리 학교는', 'Bir lisede yayılan salgın öğrencileri okulda mahsur bırakır; hayatta kalmaya çalışan gençler, dışarıdaki dünyanın da hızla değiştiğini görür.'],
  ['the glory', 'Geçmişte ağır zorbalığa uğrayan bir kadın, yıllar sonra kurduğu planı hayata geçirerek kendisine zarar verenlerle yüzleşir.'],
  ['더 글로리', 'Geçmişte ağır zorbalığa uğrayan bir kadın, yıllar sonra kurduğu planı hayata geçirerek kendisine zarar verenlerle yüzleşir.'],
  ['sweet home', 'Yeni taşındığı apartmanda mahsur kalan içine kapanık bir genç, insanları canavarlara dönüştüren salgın karşısında komşularıyla birlikte hayatta kalmaya çalışır.'],
  ['스위트홈', 'Yeni taşındığı apartmanda mahsur kalan içine kapanık bir genç, insanları canavarlara dönüştüren salgın karşısında komşularıyla birlikte hayatta kalmaya çalışır.'],
  ['queen of tears', 'Kriz yaşayan bir çift, ailelerinin ve iş dünyasının baskısı altında ilişkilerini yeniden değerlendirmek zorunda kalır.'],
  ['눈물의 여왕', 'Kriz yaşayan bir çift, ailelerinin ve iş dünyasının baskısı altında ilişkilerini yeniden değerlendirmek zorunda kalır.'],
  ['business proposal', 'Arkadaşının yerine kör randevuya giden bir çalışan, karşısındaki kişinin şirketinin yöneticisi olduğunu öğrenince kurduğu plan beklenmedik biçimde karmaşıklaşır.'],
  ['사내맞선', 'Arkadaşının yerine kör randevuya giden bir çalışan, karşısındaki kişinin şirketinin yöneticisi olduğunu öğrenince kurduğu plan beklenmedik biçimde karmaşıklaşır.'],
  ['itaewon class', 'Geçmişte yaşadığı haksızlığın ardından yeni bir hayat kuran genç bir girişimci, küçük bir restoranı büyütürken güçlü rakiplerine meydan okur.'],
  ['이태원 클라쓰', 'Geçmişte yaşadığı haksızlığın ardından yeni bir hayat kuran genç bir girişimci, küçük bir restoranı büyütürken güçlü rakiplerine meydan okur.'],
  ['kingdom', 'Joseon döneminde veliaht prens, sarayda yayılan gizemli bir salgının ardındaki gerçeği araştırırken halkı ve tahtı tehdit eden bir krizle karşılaşır.'],
  ['킹덤', 'Joseon döneminde veliaht prens, sarayda yayılan gizemli bir salgının ardındaki gerçeği araştırırken halkı ve tahtı tehdit eden bir krizle karşılaşır.'],
  ['alchemy of souls', 'Ruhları başka bedenlere taşıyabilen yasak bir büyü, kaderleri kesişen bir savaşçı ve genç bir soylunun hayatını değiştirir.'],
  ['환혼', 'Ruhları başka bedenlere taşıyabilen yasak bir büyü, kaderleri kesişen bir savaşçı ve genç bir soylunun hayatını değiştirir.'],
  ['my demon', 'Güçlerini geçici olarak kaybeden bir iblis ile soğuk ve güçlü bir mirasçı, beklenmedik bir anlaşmayla yollarını birleştirir.'],
  ['마이 데몬', 'Güçlerini geçici olarak kaybeden bir iblis ile soğuk ve güçlü bir mirasçı, beklenmedik bir anlaşmayla yollarını birleştirir.'],
  ['descendants of the sun', 'Bir asker ile bir doktor, görevleri sırasında savaşın ve afetlerin gölgesindeki bir bölgede yeniden karşılaşır; meslekleri ve ilişkileri sınanır.'],
  ['태양의 후예', 'Bir asker ile bir doktor, görevleri sırasında savaşın ve afetlerin gölgesindeki bir bölgede yeniden karşılaşır; meslekleri ve ilişkileri sınanır.'],
  ['dark', 'Almanya’daki küçük bir kasabada bir çocuğun kaybolması, dört ailenin geçmişini ve kuşaklar boyunca süren zaman yolculuğu bağlantılarını ortaya çıkarır.'],
  ['breaking bad', 'Kanser teşhisi konan bir lise kimya öğretmeni, ailesinin geleceğini güvenceye almak için eski öğrencisiyle birlikte yasa dışı uyuşturucu üretimine yönelir.'],
  ['stranger things', 'Bir çocuğun kaybolması, küçük bir kasabada gizli deneyleri, doğaüstü olayları ve sıra dışı güçlere sahip bir kızı açığa çıkarır.'],
  ['the last of us', 'Salgın sonrası bir dünyada, sertleşmiş bir kaçakçı genç bir kızı ülke boyunca korumakla görevlendirilir; yolculukları ikisini de değiştirir.'],
  ['wednesday', 'Wednesday Addams, yeni okulunda gizemli olayları araştırırken hem ailesinin geçmişine hem de kendi sıra dışı güçlerine dair ipuçları bulur.'],
  ['peaky blinders', 'Birinci Dünya Savaşı sonrasında Birmingham’da Shelby ailesi, suç dünyasındaki gücünü büyütürken siyasi ve kişisel çatışmalarla karşı karşıya kalır.'],
  ['sherlock', 'Modern Londra’da yaşayan Sherlock Holmes ve John Watson, sıra dışı suçları çözerken zekâlarını ve ortaklıklarını sınayan düşmanlarla karşılaşır.'],
  ['black mirror', 'Birbirinden bağımsız öykülerden oluşan dizi, teknolojinin ve medyanın gündelik hayatı, ilişkileri ve toplumu nasıl dönüştürebileceğini karanlık senaryolarla ele alır.'],
  ['game of thrones', 'Westeros’un hanedanları, Demir Taht için mücadele ederken siyasi entrikalar, eski tehditler ve yaklaşan bir savaş kıtayı şekillendirir.'],
  ['house of the dragon', 'Targaryen Hanesi’nin iç çekişmeleri, Westeros’u taht ve veraset uğruna yıkıcı bir iç savaşın eşiğine sürükler.'],
  ['the witcher', 'Canavar avcısı Geralt, kaderi kendisine bağlanan genç bir prenses ve güçlü bir büyücüyle yolları kesişirken parçalanmış bir kıtada hayatta kalmaya çalışır.'],
  ['chernobyl', '1986’daki nükleer felaketin ardından bilim insanları ve görevliler, patlamanın nedenlerini ortaya çıkarmaya ve sonuçlarını sınırlamaya çalışır.'],
  ['severance', 'İş ve özel hayat anılarını cerrahi olarak ayıran bir şirkette çalışan Mark, sistemin ardındaki gerçeği sorgulamaya başlar.'],
  ['friends', 'New York’ta yaşayan altı yakın arkadaş, iş, aşk ve yetişkinliğin gündelik sorunları arasında birbirlerine destek olur.'],
  ['how i met your mother', 'Ted, çocuklarına anneleriyle nasıl tanıştığını anlatırken arkadaş grubunun yıllara yayılan aşklarını, kararlarını ve maceralarını paylaşır.'],
  ['narcos', 'Kolombiya’daki uyuşturucu kartellerinin yükselişi ve onlarla mücadele eden güvenlik güçlerinin operasyonları, farklı tarafların gözünden anlatılır.'],
  ['la casa de papel', 'Profesör olarak bilinen bir planlayıcı, seçtiği ekiple İspanya Kraliyet Darphanesi’ni hedef alan ayrıntılı bir soygun düzenler.'],
  ['money heist', 'Profesör olarak bilinen bir planlayıcı, seçtiği ekiple İspanya Kraliyet Darphanesi’ni hedef alan ayrıntılı bir soygun düzenler.'],
].map(([title, overview]) => [normalizeTitle(title), overview]));

const LANGUAGE_LABELS = {
  ko: 'Kore yapımı',
  en: 'İngilizce',
  es: 'İspanyolca',
  de: 'Almanca',
  fr: 'Fransızca',
  tr: 'Türkçe',
};

export function normalizeTags(value) {
  if (Array.isArray(value)) return value.flatMap(normalizeTags);
  if (typeof value === 'number') return GENRE_NAMES[value] ? [GENRE_NAMES[value]] : [];
  if (typeof value === 'string') {
    return value
      .split(/[;,|·/]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => GENRE_NAMES[tag] || tag);
  }
  if (!value || typeof value !== 'object') return [];

  const name = value.name || value.label || value.title;
  if (typeof name === 'string' && name.trim()) return normalizeTags(name);
  if (value.id != null && GENRE_NAMES[value.id]) return [GENRE_NAMES[value.id]];

  return ['genres', 'genre_names', 'tags', 'labels', 'categories']
    .flatMap((key) => normalizeTags(value[key]));
}

export function getMediaTags(item) {
  if (!item || typeof item !== 'object') return [];
  const tags = [
    item.genres,
    item.genre_names,
    item.tags,
    item.labels,
    item.genre,
    item.genre_ids,
  ].flatMap(normalizeTags);
  const seen = new Set();
  return tags.filter((tag) => {
    const key = normalizeGenreName(tag);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function getGenreNames(item) {
  return getMediaTags(item).join(' · ');
}

function normalizeGenreName(value) {
  return String(value || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

export function hasGenre(item, genre) {
  if (!item || typeof item !== 'object' || !genre) return false;

  const expectedIds = new Set([Number(genre.id), ...(genre.alternateIds || [])]);
  const names = getMediaTags(item);

  const ids = [
    ...(Array.isArray(item.genre_ids) ? item.genre_ids : []),
    ...(Array.isArray(item.genres)
      ? item.genres.map((entry) => (typeof entry === 'object' ? entry?.id : null))
      : []),
  ];
  if (ids.some((id) => Number.isFinite(Number(id)) && expectedIds.has(Number(id)))) {
    return true;
  }

  const expectedNames = new Set(
    [GENRE_NAMES[genre.id], genre.label, ...(genre.aliases || [])]
      .filter(Boolean)
      .map(normalizeGenreName)
  );
  return names.some((name) => expectedNames.has(normalizeGenreName(name)));
}

function getPeopleNames(value, visited = new Set()) {
  if (typeof value === 'string') {
    return value.split(/[,;|]/).map((name) => name.trim()).filter(Boolean);
  }
  if (!value || typeof value !== 'object' || visited.has(value)) return [];
  visited.add(value);

  if (Array.isArray(value)) {
    return value.flatMap((person) => getPeopleNames(person, visited));
  }

  const name = [value.name, value.original_name, value.full_name, value.actorName]
    .find((candidate) => typeof candidate === 'string' && candidate.trim());
  if (name) return [name.trim()];

  return [
    'cast',
    'actors',
    'aggregate_credits',
    'crew',
    'people',
    'results',
    'items',
    'data',
    'person',
    'actor',
    'directors',
    'director',
    'starring',
    'created_by',
    'creator',
    'showrunner',
    'showrunners',
    'executive_producer',
    'executive_producers',
  ].flatMap((key) => getPeopleNames(value[key], visited));
}

function getCastRecords(value, visited = new Set()) {
  if (typeof value === 'string') {
    return value.split(/[,;|]/).map((name) => name.trim()).filter(Boolean).map((name) => ({ name }));
  }
  if (!value || typeof value !== 'object' || visited.has(value)) return [];
  visited.add(value);

  if (Array.isArray(value)) {
    return value.flatMap((person) => getCastRecords(person, visited));
  }

  const person = value.person && typeof value.person === 'object' ? value.person : value;
  const name = [
    person.name,
    person.original_name,
    person.full_name,
    person.actorName,
  ].find((candidate) => typeof candidate === 'string' && candidate.trim());
  if (name) {
    const characters = [
      value.character,
      value.role,
      ...(Array.isArray(value.roles) ? value.roles.map((role) => role?.character) : []),
    ].filter((character) => typeof character === 'string' && character.trim());
    return [{
      id: person.id ?? value.id,
      name: name.trim(),
      character: [...new Set(characters.map((character) => character.trim()))].join(' / '),
      profile_path: person.profile_path || value.profile_path || '',
    }];
  }

  return [
    'cast',
    'actors',
    'topCast',
    'top_cast',
    'cast_members',
    'lead_cast',
    'starring',
    'results',
    'items',
    'data',
    'people',
  ].flatMap((key) => getCastRecords(value[key], visited));
}

function mergeCastRecords(...sources) {
  const records = [];
  const identities = new Map();
  sources.flatMap((source) => getCastRecords(source)).forEach((record) => {
    const name = record.name.trim();
    const nameIdentity = normalizeTitle(name);
    if (!name || !nameIdentity) return;

    const idIdentity = record.id != null ? `id:${record.id}` : '';
    const existingIndex = identities.get(idIdentity) ?? identities.get(`name:${nameIdentity}`);
    if (existingIndex === undefined) {
      const index = records.push({ ...record, name }) - 1;
      identities.set(`name:${nameIdentity}`, index);
      if (idIdentity) identities.set(idIdentity, index);
      return;
    }
    const existing = records[existingIndex];
    if (!existing.character && record.character) existing.character = record.character;
    if (!existing.profile_path && record.profile_path) existing.profile_path = record.profile_path;
    if (idIdentity) identities.set(idIdentity, existingIndex);
  });
  return records;
}

function getCrew(item) {
  return [
    item.credits?.crew,
    item.credits?.aggregate_credits?.crew,
    item.aggregate_credits?.crew,
    item.crew,
  ].filter(Array.isArray).flat();
}

function getCrewNames(item, jobs) {
  const allowedJobs = new Set(jobs.map((job) => job.toLocaleLowerCase('en-US')));
  return getCrew(item)
    .filter((person) => allowedJobs.has(String(person?.job || '').toLocaleLowerCase('en-US')))
    .flatMap((person) => getPeopleNames(person));
}

export function getDirector(item) {
  if (!item || typeof item !== 'object') return '';
  const directNames = [
    ...getPeopleNames(item.director),
    ...getPeopleNames(item.directors),
    ...getPeopleNames(item.credits?.director),
    ...getPeopleNames(item.credits?.directors),
    ...getCrewNames(item, ['Director']),
  ];
  if (directNames.length) return [...new Set(directNames)].join(', ');

  return getCreators(item);
}

export function getProducer(item) {
  if (!item || typeof item !== 'object') return '';
  const directNames = [
    ...getPeopleNames(item.producer),
    ...getPeopleNames(item.producers),
    ...getPeopleNames(item.executive_producer),
    ...getPeopleNames(item.executive_producers),
  ];
  if (directNames.length) return [...new Set(directNames)].join(', ');

  const crewNames = getCrewNames(item, ['Producer', 'Executive Producer']);
  return [...new Set(crewNames)].join(', ');
}

export function getCreators(item) {
  if (!item || typeof item !== 'object') return '';
  const names = [
    ...getPeopleNames(item.created_by),
    ...getPeopleNames(item.creator),
    ...getPeopleNames(item.showrunner),
    ...getPeopleNames(item.showrunners),
    ...getPeopleNames(item.credits?.created_by),
    ...getPeopleNames(item.credits?.creator),
    ...getPeopleNames(item.credits?.showrunner),
    ...getPeopleNames(item.credits?.showrunners),
  ];
  return [...new Set(names)].join(', ');
}

export function getLeadCast(item, limit = 12) {
  return getLeadCastRecords(item, limit).map((person) => person.name);
}

function getLeadCastRecords(item, limit = 12) {
  if (!item || typeof item !== 'object') return [];
  const sources = [
    item.credits?.cast,
    item.credits?.actors,
    item.credits?.topCast,
    item.credits?.top_cast,
    item.credits?.cast_members,
    item.credits?.lead_cast,
    item.credits?.starring,
    item.credits?.aggregate_credits?.cast,
    item.aggregate_credits?.cast,
    item.cast,
    item.actors,
    item.topCast,
    item.top_cast,
    item.cast_members,
    item.lead_cast,
    item.starring,
  ];

  return mergeCastRecords(...sources).slice(0, limit);
}

function normalizeTitle(value) {
  return String(value || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function hasLatinText(value) {
  return /\p{Script=Latin}/u.test(String(value || ''));
}

export function getDisplayTitle(item) {
  if (!item || typeof item !== 'object') return 'Başlıksız';

  const titleFields = [
    item.title,
    item.name,
    item.original_title,
    item.original_name,
  ].filter((value) => typeof value === 'string' && value.trim());
  const providedLatinTitle = [
    item.english_title,
    item.international_title,
    item.romanized_title,
  ].find(hasLatinText);
  if (providedLatinTitle) return providedLatinTitle.trim();

  const mappedTitle = titleFields
    .map((title) => TITLE_DISPLAY_NAMES.get(normalizeTitle(title)))
    .find(Boolean);
  if (mappedTitle) return mappedTitle;

  return titleFields.find(hasLatinText) || titleFields[0] || 'Başlıksız';
}

function uniqueNames(names) {
  const seen = new Set();
  return names.filter((name) => {
    const key = name.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function getMediaCredits(item, castLimit = 6) {
  if (!item || typeof item !== 'object') {
    return {
      director: [],
      cast: [],
      castDetails: [],
      castNote: 'Oyuncu kadrosu bulunamadı.',
    };
  }

  const normalizedTitles = [
    item.title,
    item.name,
    item.original_title,
    item.original_name,
    item.english_title,
    item.international_title,
    item.romanized_title,
  ].map((title) => {
    const normalized = normalizeTitle(title);
    return TITLE_CREDIT_FALLBACKS.has(normalized)
      ? normalized
      : normalized.replace(/\s+\d{4}$/, '');
  });
  const titleFallback = normalizedTitles
    .map((title) => TITLE_CREDIT_FALLBACKS.get(title))
    .find(Boolean);
  const director = getDirector(item)
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  const creatorNames = getCreators(item).split(',').map((name) => name.trim()).filter(Boolean);
  const castRecords = getLeadCastRecords(item, castLimit);
  const cast = castRecords.map((person) => person.name);
  const resolvedDirector = director.length ? director : creatorNames;
  const isTv = item.media_type === 'tv' || Boolean(item.name || item.first_air_date || item.number_of_seasons);
  // Admin'in eklediği yapımlara türe göre tahmini oyuncu listesi eklenmez
  const genericFallback = isTv && !item.is_custom ? getTvCreditFallback(item) : { director: [], cast: [] };
  const fallbackDirector = titleFallback?.director?.length
    ? titleFallback.director
    : resolvedDirector.length ? [] : genericFallback.director;
  const fallbackCast = cast.length ? [] : genericFallback.cast;

  const fallbackCastRecords = [
    ...(titleFallback?.cast || []).map((name) => ({ name })),
    ...fallbackCast.map((name) => ({ name })),
    ...(titleFallback?.castDetails || []),
  ];
  const castDetails = mergeCastRecords(castRecords, fallbackCastRecords).slice(0, castLimit);
  const castNote = castDetails.length
    ? ''
    : normalizedTitles.includes('black mirror')
      ? 'Antoloji dizisinde oyuncu kadrosu bölümlere göre değişir.'
      : 'Oyuncu kadrosu bulunamadı.';

  return {
    director: uniqueNames([
      ...resolvedDirector,
      ...fallbackDirector,
    ]),
    cast: uniqueNames(castDetails.map((person) => person.name)),
    castDetails,
    castNote,
  };
}

function getTvCreditFallback(item) {
  const language = String(item.original_language || item.language || 'en').toLowerCase().split('-')[0];
  const languageFallbacks = TV_CREDIT_FALLBACKS[language] || TV_CREDIT_FALLBACKS.en;
  const genre = hasGenre(item, {
    id: 80,
    alternateIds: [9648, 53],
    aliases: ['crime', 'mystery', 'thriller', 'suç', 'gizem'],
  })
    ? 'crime'
    : hasGenre(item, {
      id: 28,
      alternateIds: [10759, 12, 878, 10765, 14],
      aliases: ['action', 'adventure', 'science fiction', 'fantasy', 'aksiyon', 'macera'],
    })
      ? 'action'
      : hasGenre(item, {
        id: 18,
        alternateIds: [10766, 10768, 10749, 10751],
        aliases: ['drama', 'romance', 'family', 'dram', 'romantik'],
      })
        ? 'drama'
        : 'default';
  return languageFallbacks[genre] || languageFallbacks.default || TV_CREDIT_FALLBACKS.en.default;
}

function readOverview(value) {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';
  return readOverview(value.text || value.overview || value.description || value.content);
}

function getFallbackOverview(item) {
  const title = getDisplayTitle(item);
  const language = String(item.original_language || item.language || '').toLowerCase();
  const languageLabel = LANGUAGE_LABELS[language];
  const mediaType = item.media_type === 'tv' || item.name ? 'dizi' : 'film';
  const year = String(item.first_air_date || item.release_date || '').slice(0, 4);
  const genres = getMediaTags(item);
  const languageDescriptor = language === 'ko' ? 'Kore yapımı' : languageLabel;
  const descriptors = [
    year && `${year} tarihli`,
    languageDescriptor,
  ].filter(Boolean);
  const details = descriptors.length ? `${descriptors.join(' ')} ` : '';
  const genreNote = genres.length ? ` Tür bilgisi: ${genres.join(', ')}.` : '';

  return `${title}, ${details}${mediaType} olarak listeleniyor.${genreNote}`;
}

export function getMediaOverview(item) {
  if (!item || typeof item !== 'object') return '';

  const overview = [
    item.overview,
    item.description,
    item.synopsis,
    item.summary,
    item.plot,
    item.tr_overview,
    item.en_overview,
    item.original_overview,
  ].map(readOverview).find(Boolean);
  if (overview) return overview;

  const titles = [
    item.title,
    item.name,
    item.original_title,
    item.original_name,
    item.english_title,
    item.international_title,
    item.romanized_title,
  ].map(normalizeTitle);
  const titleOverview = titles
    .map((title) => TITLE_OVERVIEWS.get(title))
    .find(Boolean);

  return titleOverview || getFallbackOverview(item);
}
