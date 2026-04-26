import type { MatchPlayer, MatchTeamSide } from '@/types'

interface FallbackRosterPlayer {
  id: string
  name: string
  aliases: string[]
  position?: string | null
  shirtNumber?: number | null
}

interface FallbackTeamRoster {
  teamName: string
  teamCode: string
  aliases: string[]
  players: FallbackRosterPlayer[]
}

const FALLBACK_ROSTERS: Record<string, FallbackTeamRoster> = {
  "arsenalfc": {
    "teamName": "Arsenal FC",
    "teamCode": "ARS",
    "aliases": [
      "ARS",
      "Arsenal",
      "Arsenal FC"
    ],
    "players": [
      {
        "id": "arsenal-fc-david-raya",
        "name": "David Raya",
        "aliases": [
          "Raya"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "arsenal-fc-kepa-arrizabalaga",
        "name": "Kepa Arrizabalaga",
        "aliases": [
          "Kepa"
        ],
        "position": "GK",
        "shirtNumber": 13
      },
      {
        "id": "arsenal-fc-tommy-setford",
        "name": "Tommy Setford",
        "aliases": [
          "Setford"
        ],
        "position": "GK",
        "shirtNumber": 35
      },
      {
        "id": "arsenal-fc-william-saliba",
        "name": "William Saliba",
        "aliases": [
          "Saliba"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "arsenal-fc-cristhian-mosquera",
        "name": "Cristhian Mosquera",
        "aliases": [
          "Mosquera"
        ],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "arsenal-fc-ben-white",
        "name": "Ben White",
        "aliases": [
          "White"
        ],
        "position": "DF",
        "shirtNumber": 4
      },
      {
        "id": "arsenal-fc-piero-hincapie",
        "name": "Piero Hincapié",
        "aliases": [
          "Hincapié"
        ],
        "position": "DF",
        "shirtNumber": 5
      },
      {
        "id": "arsenal-fc-gabriel-magalhaes",
        "name": "Gabriel Magalhães",
        "aliases": [
          "Gabriel"
        ],
        "position": "DF",
        "shirtNumber": 6
      },
      {
        "id": "arsenal-fc-jurrien-timber",
        "name": "Jurriën Timber",
        "aliases": [
          "Timber"
        ],
        "position": "DF",
        "shirtNumber": 12
      },
      {
        "id": "arsenal-fc-riccardo-calafiori",
        "name": "Riccardo Calafiori",
        "aliases": [
          "Calafiori"
        ],
        "position": "DF",
        "shirtNumber": 33
      },
      {
        "id": "arsenal-fc-myles-lewis-skelly",
        "name": "Myles Lewis-Skelly",
        "aliases": [
          "Lewis-Skelly"
        ],
        "position": "DF",
        "shirtNumber": 49
      },
      {
        "id": "arsenal-fc-martin-odegaard",
        "name": "Martin Ødegaard",
        "aliases": [
          "Ødegaard"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "arsenal-fc-eberechi-eze",
        "name": "Eberechi Eze",
        "aliases": [
          "Eze"
        ],
        "position": "MF",
        "shirtNumber": 10
      },
      {
        "id": "arsenal-fc-christian-norgaard",
        "name": "Christian Nørgaard",
        "aliases": [
          "Nørgaard"
        ],
        "position": "MF",
        "shirtNumber": 16
      },
      {
        "id": "arsenal-fc-mikel-merino",
        "name": "Mikel Merino",
        "aliases": [
          "Merino"
        ],
        "position": "MF",
        "shirtNumber": 23
      },
      {
        "id": "arsenal-fc-martin-zubimendi",
        "name": "Martin Zubimendi",
        "aliases": [
          "Zubimendi"
        ],
        "position": "MF",
        "shirtNumber": 36
      },
      {
        "id": "arsenal-fc-declan-rice",
        "name": "Declan Rice",
        "aliases": [
          "Rice"
        ],
        "position": "MF",
        "shirtNumber": 41
      },
      {
        "id": "arsenal-fc-bukayo-saka",
        "name": "Bukayo Saka",
        "aliases": [
          "Saka"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "arsenal-fc-gabriel-jesus",
        "name": "Gabriel Jesus",
        "aliases": [
          "Jesus"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "arsenal-fc-gabriel-martinelli",
        "name": "Gabriel Martinelli",
        "aliases": [
          "Martinelli"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "arsenal-fc-viktor-gyokeres",
        "name": "Viktor Gyökeres",
        "aliases": [
          "Gyökeres"
        ],
        "position": "FW",
        "shirtNumber": 14
      },
      {
        "id": "arsenal-fc-leandro-trossard",
        "name": "Leandro Trossard",
        "aliases": [
          "Trossard"
        ],
        "position": "FW",
        "shirtNumber": 19
      },
      {
        "id": "arsenal-fc-noni-madueke",
        "name": "Noni Madueke",
        "aliases": [
          "Madueke"
        ],
        "position": "FW",
        "shirtNumber": 20
      },
      {
        "id": "arsenal-fc-kai-havertz",
        "name": "Kai Havertz",
        "aliases": [
          "Havertz"
        ],
        "position": "FW",
        "shirtNumber": 29
      }
    ]
  },
  "atleticomadrid": {
    "teamName": "Atlético Madrid",
    "teamCode": "ATM",
    "aliases": [
      "ATM",
      "Atl. Madrid",
      "Atletico Madrid",
      "Atlético Madrid"
    ],
    "players": [
      {
        "id": "atletico-madrid-juan-musso",
        "name": "Juan Musso",
        "aliases": [
          "Musso"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "atletico-madrid-jan-oblak",
        "name": "Jan Oblak",
        "aliases": [
          "Oblak"
        ],
        "position": "GK",
        "shirtNumber": 13
      },
      {
        "id": "atletico-madrid-jose-maria-gimenez",
        "name": "José María Giménez",
        "aliases": [
          "Giménez"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "atletico-madrid-matteo-ruggeri",
        "name": "Matteo Ruggeri",
        "aliases": [
          "Ruggeri"
        ],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "atletico-madrid-nahuel-molina",
        "name": "Nahuel Molina",
        "aliases": [
          "Molina"
        ],
        "position": "DF",
        "shirtNumber": 16
      },
      {
        "id": "atletico-madrid-david-hancko",
        "name": "Dávid Hancko",
        "aliases": [
          "Hancko"
        ],
        "position": "DF",
        "shirtNumber": 17
      },
      {
        "id": "atletico-madrid-marc-pubill",
        "name": "Marc Pubill",
        "aliases": [
          "Pubill"
        ],
        "position": "DF",
        "shirtNumber": 18
      },
      {
        "id": "atletico-madrid-robin-le-normand",
        "name": "Robin Le Normand",
        "aliases": [
          "Le Normand"
        ],
        "position": "DF",
        "shirtNumber": 24
      },
      {
        "id": "atletico-madrid-rodrigo-mendoza",
        "name": "Rodrigo Mendoza",
        "aliases": [
          "Mendoza"
        ],
        "position": "MF",
        "shirtNumber": 4
      },
      {
        "id": "atletico-madrid-johnny-cardoso",
        "name": "Johnny Cardoso",
        "aliases": [
          "Cardoso"
        ],
        "position": "MF",
        "shirtNumber": 5
      },
      {
        "id": "atletico-madrid-koke",
        "name": "Koke",
        "aliases": [],
        "position": "MF",
        "shirtNumber": 6
      },
      {
        "id": "atletico-madrid-pablo-barrios",
        "name": "Pablo Barrios",
        "aliases": [
          "Barrios"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "atletico-madrid-alex-baena",
        "name": "Álex Baena",
        "aliases": [
          "Baena"
        ],
        "position": "MF",
        "shirtNumber": 10
      },
      {
        "id": "atletico-madrid-marcos-llorente",
        "name": "Marcos Llorente",
        "aliases": [
          "Llorente"
        ],
        "position": "MF",
        "shirtNumber": 14
      },
      {
        "id": "atletico-madrid-obed-vargas",
        "name": "Obed Vargas",
        "aliases": [
          "Vargas"
        ],
        "position": "MF",
        "shirtNumber": 21
      },
      {
        "id": "atletico-madrid-nico-gonzalez",
        "name": "Nico González",
        "aliases": [],
        "position": "MF",
        "shirtNumber": 23
      },
      {
        "id": "atletico-madrid-antoine-griezmann",
        "name": "Antoine Griezmann",
        "aliases": [
          "Griezmann"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "atletico-madrid-alexander-sorloth",
        "name": "Alexander Sørloth",
        "aliases": [
          "Sørloth"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "atletico-madrid-thiago-almada",
        "name": "Thiago Almada",
        "aliases": [
          "Almada"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "atletico-madrid-julian-alvarez",
        "name": "Julián Álvarez",
        "aliases": [
          "Álvarez"
        ],
        "position": "FW",
        "shirtNumber": 19
      },
      {
        "id": "atletico-madrid-giuliano-simeone",
        "name": "Giuliano Simeone",
        "aliases": [
          "Simeone"
        ],
        "position": "FW",
        "shirtNumber": 20
      },
      {
        "id": "atletico-madrid-ademola-lookman",
        "name": "Ademola Lookman",
        "aliases": [
          "Lookman"
        ],
        "position": "FW",
        "shirtNumber": 22
      }
    ]
  },
  "manchesterunited": {
    "teamName": "Manchester United",
    "teamCode": "MUN",
    "aliases": [
      "MUN",
      "Man United",
      "Man Utd",
      "Manchester United",
      "Manchester Utd"
    ],
    "players": [
      {
        "id": "manchester-united-altay-bayindir",
        "name": "Altay Bayındır",
        "aliases": [
          "Bayındır"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "manchester-united-tom-heaton",
        "name": "Tom Heaton",
        "aliases": [
          "Heaton"
        ],
        "position": "GK",
        "shirtNumber": 22
      },
      {
        "id": "manchester-united-senne-lammens",
        "name": "Senne Lammens",
        "aliases": [
          "Lammens"
        ],
        "position": "GK",
        "shirtNumber": 31
      },
      {
        "id": "manchester-united-diogo-dalot",
        "name": "Diogo Dalot",
        "aliases": [
          "Dalot"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "manchester-united-noussair-mazraoui",
        "name": "Noussair Mazraoui",
        "aliases": [
          "Mazraoui"
        ],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "manchester-united-matthijs-de-ligt",
        "name": "Matthijs de Ligt",
        "aliases": [
          "de Ligt"
        ],
        "position": "DF",
        "shirtNumber": 4
      },
      {
        "id": "manchester-united-harry-maguire",
        "name": "Harry Maguire",
        "aliases": [
          "Maguire"
        ],
        "position": "DF",
        "shirtNumber": 5
      },
      {
        "id": "manchester-united-lisandro-martinez",
        "name": "Lisandro Martínez",
        "aliases": [
          "Martínez"
        ],
        "position": "DF",
        "shirtNumber": 6
      },
      {
        "id": "manchester-united-tyrell-malacia",
        "name": "Tyrell Malacia",
        "aliases": [
          "Malacia"
        ],
        "position": "DF",
        "shirtNumber": 12
      },
      {
        "id": "manchester-united-patrick-dorgu",
        "name": "Patrick Dorgu",
        "aliases": [
          "Dorgu"
        ],
        "position": "DF",
        "shirtNumber": 13
      },
      {
        "id": "manchester-united-leny-yoro",
        "name": "Leny Yoro",
        "aliases": [
          "Yoro"
        ],
        "position": "DF",
        "shirtNumber": 15
      },
      {
        "id": "manchester-united-luke-shaw",
        "name": "Luke Shaw",
        "aliases": [
          "Shaw"
        ],
        "position": "DF",
        "shirtNumber": 23
      },
      {
        "id": "manchester-united-mason-mount",
        "name": "Mason Mount",
        "aliases": [
          "Mount"
        ],
        "position": "MF",
        "shirtNumber": 7
      },
      {
        "id": "manchester-united-bruno-fernandes",
        "name": "Bruno Fernandes",
        "aliases": [
          "Fernandes"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "manchester-united-casemiro",
        "name": "Casemiro",
        "aliases": [],
        "position": "MF",
        "shirtNumber": 18
      },
      {
        "id": "manchester-united-manuel-ugarte",
        "name": "Manuel Ugarte",
        "aliases": [
          "Ugarte"
        ],
        "position": "MF",
        "shirtNumber": 25
      },
      {
        "id": "manchester-united-kobbie-mainoo",
        "name": "Kobbie Mainoo",
        "aliases": [
          "Mainoo"
        ],
        "position": "MF",
        "shirtNumber": 37
      },
      {
        "id": "manchester-united-rasmus-hojlund",
        "name": "Rasmus Højlund",
        "aliases": [
          "Højlund"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "manchester-united-matheus-cunha",
        "name": "Matheus Cunha",
        "aliases": [
          "Cunha"
        ],
        "position": "FW",
        "shirtNumber": 10
      },
      {
        "id": "manchester-united-joshua-zirkzee",
        "name": "Joshua Zirkzee",
        "aliases": [
          "Zirkzee"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "manchester-united-amad-diallo",
        "name": "Amad Diallo",
        "aliases": [
          "Amad"
        ],
        "position": "FW",
        "shirtNumber": 16
      },
      {
        "id": "manchester-united-alejandro-garnacho",
        "name": "Alejandro Garnacho",
        "aliases": [
          "Garnacho"
        ],
        "position": "FW",
        "shirtNumber": 17
      },
      {
        "id": "manchester-united-bryan-mbeumo",
        "name": "Bryan Mbeumo",
        "aliases": [
          "Mbeumo"
        ],
        "position": "FW",
        "shirtNumber": 19
      },
      {
        "id": "manchester-united-benjamin-sesko",
        "name": "Benjamin Šeško",
        "aliases": [
          "Šeško"
        ],
        "position": "FW",
        "shirtNumber": 30
      }
    ]
  },
  "leedsunited": {
    "teamName": "Leeds United",
    "teamCode": "LEE",
    "aliases": [
      "LEE",
      "Leeds United"
    ],
    "players": [
      {
        "id": "leeds-united-lucas-perri",
        "name": "Lucas Perri",
        "aliases": [
          "Perri"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "leeds-united-illan-meslier",
        "name": "Illan Meslier",
        "aliases": [
          "Meslier"
        ],
        "position": "GK",
        "shirtNumber": 16
      },
      {
        "id": "leeds-united-alex-cairns",
        "name": "Alex Cairns",
        "aliases": [
          "Cairns"
        ],
        "position": "GK",
        "shirtNumber": 21
      },
      {
        "id": "leeds-united-karl-darlow",
        "name": "Karl Darlow",
        "aliases": [
          "Darlow"
        ],
        "position": "GK",
        "shirtNumber": 26
      },
      {
        "id": "leeds-united-pascal-struijk",
        "name": "Pascal Struijk",
        "aliases": [
          "Struijk"
        ],
        "position": "DF",
        "shirtNumber": 5
      },
      {
        "id": "leeds-united-joe-rodon",
        "name": "Joe Rodon",
        "aliases": [
          "Rodon"
        ],
        "position": "DF",
        "shirtNumber": 6
      },
      {
        "id": "leeds-united-jaka-bijol",
        "name": "Jaka Bijol",
        "aliases": [
          "Bijol"
        ],
        "position": "DF",
        "shirtNumber": 15
      },
      {
        "id": "leeds-united-sebastiaan-bornauw",
        "name": "Sebastiaan Bornauw",
        "aliases": [
          "Bornauw"
        ],
        "position": "DF",
        "shirtNumber": 23
      },
      {
        "id": "leeds-united-james-justin",
        "name": "James Justin",
        "aliases": [
          "Justin"
        ],
        "position": "DF",
        "shirtNumber": 24
      },
      {
        "id": "leeds-united-sam-byram",
        "name": "Sam Byram",
        "aliases": [
          "Byram"
        ],
        "position": "DF",
        "shirtNumber": 25
      },
      {
        "id": "leeds-united-jayden-bogle",
        "name": "Jayden Bogle",
        "aliases": [
          "Bogle"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "leeds-united-gabriel-gudmundsson",
        "name": "Gabriel Gudmundsson",
        "aliases": [
          "Gudmundsson"
        ],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "leeds-united-ethan-ampadu",
        "name": "Ethan Ampadu",
        "aliases": [
          "Ampadu"
        ],
        "position": "MF",
        "shirtNumber": 4
      },
      {
        "id": "leeds-united-sean-longstaff",
        "name": "Sean Longstaff",
        "aliases": [
          "Longstaff"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "leeds-united-anton-stach",
        "name": "Anton Stach",
        "aliases": [
          "Stach"
        ],
        "position": "MF",
        "shirtNumber": 18
      },
      {
        "id": "leeds-united-jack-harrison",
        "name": "Jack Harrison",
        "aliases": [
          "Harrison"
        ],
        "position": "MF",
        "shirtNumber": 20
      },
      {
        "id": "leeds-united-ao-tanaka",
        "name": "Ao Tanaka",
        "aliases": [
          "Tanaka"
        ],
        "position": "MF",
        "shirtNumber": 22
      },
      {
        "id": "leeds-united-ilia-gruev",
        "name": "Ilia Gruev",
        "aliases": [
          "Gruev"
        ],
        "position": "MF",
        "shirtNumber": 44
      },
      {
        "id": "leeds-united-daniel-james",
        "name": "Daniel James",
        "aliases": [
          "James"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "leeds-united-dominic-calvert-lewin",
        "name": "Dominic Calvert-Lewin",
        "aliases": [
          "Calvert-Lewin"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "leeds-united-joel-piroe",
        "name": "Joël Piroe",
        "aliases": [
          "Piroe"
        ],
        "position": "FW",
        "shirtNumber": 10
      },
      {
        "id": "leeds-united-brenden-aaronson",
        "name": "Brenden Aaronson",
        "aliases": [
          "Aaronson"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "leeds-united-lukas-nmecha",
        "name": "Lukas Nmecha",
        "aliases": [
          "Nmecha"
        ],
        "position": "FW",
        "shirtNumber": 14
      },
      {
        "id": "leeds-united-largie-ramazani",
        "name": "Largie Ramazani",
        "aliases": [
          "Ramazani"
        ],
        "position": "FW",
        "shirtNumber": 17
      },
      {
        "id": "leeds-united-noah-okafor",
        "name": "Noah Okafor",
        "aliases": [
          "Okafor"
        ],
        "position": "FW",
        "shirtNumber": 19
      },
      {
        "id": "leeds-united-wilfried-gnonto",
        "name": "Wilfried Gnonto",
        "aliases": [
          "Gnonto"
        ],
        "position": "FW",
        "shirtNumber": 29
      },
      {
        "id": "leeds-united-facundo-buonanotte",
        "name": "Facundo Buonanotte",
        "aliases": [
          "Buonanotte"
        ],
        "position": "FW",
        "shirtNumber": 40
      }
    ]
  },
  "parissaintgermain": {
    "teamName": "Paris Saint-Germain",
    "teamCode": "PSG",
    "aliases": [
      "PSG",
      "Paris SG",
      "Paris Saint Germain",
      "Paris Saint-Germain"
    ],
    "players": [
      {
        "id": "paris-saint-germain-lucas-chevalier",
        "name": "Lucas Chevalier",
        "aliases": [
          "Chevalier"
        ],
        "position": "GK",
        "shirtNumber": 30
      },
      {
        "id": "paris-saint-germain-matvey-safonov",
        "name": "Matvey Safonov",
        "aliases": [
          "Safonov"
        ],
        "position": "GK",
        "shirtNumber": 39
      },
      {
        "id": "paris-saint-germain-renato-marin",
        "name": "Renato Marin",
        "aliases": [
          "Marin"
        ],
        "position": "GK",
        "shirtNumber": 89
      },
      {
        "id": "paris-saint-germain-achraf-hakimi",
        "name": "Achraf Hakimi",
        "aliases": [
          "Hakimi"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "paris-saint-germain-lucas-beraldo",
        "name": "Lucas Beraldo",
        "aliases": [
          "Beraldo"
        ],
        "position": "DF",
        "shirtNumber": 4
      },
      {
        "id": "paris-saint-germain-marquinhos",
        "name": "Marquinhos",
        "aliases": [],
        "position": "DF",
        "shirtNumber": 5
      },
      {
        "id": "paris-saint-germain-illia-zabarnyi",
        "name": "Illia Zabarnyi",
        "aliases": [
          "Zabarnyi"
        ],
        "position": "DF",
        "shirtNumber": 6
      },
      {
        "id": "paris-saint-germain-lucas-hernandez",
        "name": "Lucas Hernández",
        "aliases": [
          "Hernández"
        ],
        "position": "DF",
        "shirtNumber": 21
      },
      {
        "id": "paris-saint-germain-nuno-mendes",
        "name": "Nuno Mendes",
        "aliases": [
          "Mendes"
        ],
        "position": "DF",
        "shirtNumber": 25
      },
      {
        "id": "paris-saint-germain-willian-pacho",
        "name": "Willian Pacho",
        "aliases": [
          "Pacho"
        ],
        "position": "DF",
        "shirtNumber": 51
      },
      {
        "id": "paris-saint-germain-fabian-ruiz",
        "name": "Fabián Ruiz",
        "aliases": [
          "Ruiz"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "paris-saint-germain-vitinha",
        "name": "Vitinha",
        "aliases": [],
        "position": "MF",
        "shirtNumber": 17
      },
      {
        "id": "paris-saint-germain-lee-kang-in",
        "name": "Lee Kang-in",
        "aliases": [
          "Lee"
        ],
        "position": "MF",
        "shirtNumber": 19
      },
      {
        "id": "paris-saint-germain-senny-mayulu",
        "name": "Senny Mayulu",
        "aliases": [
          "Mayulu"
        ],
        "position": "MF",
        "shirtNumber": 24
      },
      {
        "id": "paris-saint-germain-dro-fernandez",
        "name": "Dro Fernández",
        "aliases": [
          "Fernández"
        ],
        "position": "MF",
        "shirtNumber": 27
      },
      {
        "id": "paris-saint-germain-warren-zaire-emery",
        "name": "Warren Zaïre-Emery",
        "aliases": [
          "Zaïre-Emery"
        ],
        "position": "MF",
        "shirtNumber": 33
      },
      {
        "id": "paris-saint-germain-joao-neves",
        "name": "João Neves",
        "aliases": [
          "Neves"
        ],
        "position": "MF",
        "shirtNumber": 87
      },
      {
        "id": "paris-saint-germain-khvicha-kvaratskhelia",
        "name": "Khvicha Kvaratskhelia",
        "aliases": [
          "Kvaratskhelia"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "paris-saint-germain-goncalo-ramos",
        "name": "Gonçalo Ramos",
        "aliases": [
          "Ramos"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "paris-saint-germain-ousmane-dembele",
        "name": "Ousmane Dembélé",
        "aliases": [
          "Dembélé"
        ],
        "position": "FW",
        "shirtNumber": 10
      },
      {
        "id": "paris-saint-germain-desire-doue",
        "name": "Désiré Doué",
        "aliases": [
          "Doué"
        ],
        "position": "FW",
        "shirtNumber": 14
      },
      {
        "id": "paris-saint-germain-bradley-barcola",
        "name": "Bradley Barcola",
        "aliases": [
          "Barcola"
        ],
        "position": "FW",
        "shirtNumber": 29
      }
    ]
  },
  "bayernmunich": {
    "teamName": "Bayern Munich",
    "teamCode": "FCB",
    "aliases": [
      "BAY",
      "Bayern",
      "Bayern Munich",
      "FCB",
      "FC Bayern",
      "FC Bayern Munich"
    ],
    "players": [
      {
        "id": "bayern-munich-manuel-neuer",
        "name": "Manuel Neuer",
        "aliases": [
          "Neuer"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "bayern-munich-daniel-peretz",
        "name": "Daniel Peretz",
        "aliases": [
          "Peretz"
        ],
        "position": "GK",
        "shirtNumber": 18
      },
      {
        "id": "bayern-munich-sven-ulreich",
        "name": "Sven Ulreich",
        "aliases": [
          "Ulreich"
        ],
        "position": "GK",
        "shirtNumber": 26
      },
      {
        "id": "bayern-munich-jonas-urbig",
        "name": "Jonas Urbig",
        "aliases": [
          "Urbig"
        ],
        "position": "GK",
        "shirtNumber": 40
      },
      {
        "id": "bayern-munich-dayot-upamecano",
        "name": "Dayot Upamecano",
        "aliases": [
          "Upamecano"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "bayern-munich-kim-min-jae",
        "name": "Kim Min-jae",
        "aliases": [
          "Kim"
        ],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "bayern-munich-jonathan-tah",
        "name": "Jonathan Tah",
        "aliases": [
          "Tah"
        ],
        "position": "DF",
        "shirtNumber": 4
      },
      {
        "id": "bayern-munich-alphonso-davies",
        "name": "Alphonso Davies",
        "aliases": [
          "Davies"
        ],
        "position": "DF",
        "shirtNumber": 19
      },
      {
        "id": "bayern-munich-hiroki-ito",
        "name": "Hiroki Ito",
        "aliases": [
          "Ito"
        ],
        "position": "DF",
        "shirtNumber": 21
      },
      {
        "id": "bayern-munich-raphael-guerreiro",
        "name": "Raphaël Guerreiro",
        "aliases": [
          "Guerreiro"
        ],
        "position": "DF",
        "shirtNumber": 22
      },
      {
        "id": "bayern-munich-sacha-boey",
        "name": "Sacha Boey",
        "aliases": [
          "Boey"
        ],
        "position": "DF",
        "shirtNumber": 23
      },
      {
        "id": "bayern-munich-josip-stanisic",
        "name": "Josip Stanišić",
        "aliases": [
          "Stanišić"
        ],
        "position": "DF",
        "shirtNumber": 44
      },
      {
        "id": "bayern-munich-joshua-kimmich",
        "name": "Joshua Kimmich",
        "aliases": [
          "Kimmich"
        ],
        "position": "MF",
        "shirtNumber": 6
      },
      {
        "id": "bayern-munich-leon-goretzka",
        "name": "Leon Goretzka",
        "aliases": [
          "Goretzka"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "bayern-munich-jamal-musiala",
        "name": "Jamal Musiala",
        "aliases": [
          "Musiala"
        ],
        "position": "MF",
        "shirtNumber": 10
      },
      {
        "id": "bayern-munich-joao-palhinha",
        "name": "João Palhinha",
        "aliases": [
          "Palhinha"
        ],
        "position": "MF",
        "shirtNumber": 16
      },
      {
        "id": "bayern-munich-tom-bischof",
        "name": "Tom Bischof",
        "aliases": [
          "Bischof"
        ],
        "position": "MF",
        "shirtNumber": 20
      },
      {
        "id": "bayern-munich-konrad-laimer",
        "name": "Konrad Laimer",
        "aliases": [
          "Laimer"
        ],
        "position": "MF",
        "shirtNumber": 27
      },
      {
        "id": "bayern-munich-aleksandar-pavlovic",
        "name": "Aleksandar Pavlović",
        "aliases": [
          "Pavlović"
        ],
        "position": "MF",
        "shirtNumber": 45
      },
      {
        "id": "bayern-munich-serge-gnabry",
        "name": "Serge Gnabry",
        "aliases": [
          "Gnabry"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "bayern-munich-harry-kane",
        "name": "Harry Kane",
        "aliases": [
          "Kane"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "bayern-munich-nicolas-jackson",
        "name": "Nicolas Jackson",
        "aliases": [
          "Jackson"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "bayern-munich-luis-diaz",
        "name": "Luis Díaz",
        "aliases": [
          "Díaz"
        ],
        "position": "FW",
        "shirtNumber": 14
      },
      {
        "id": "bayern-munich-michael-olise",
        "name": "Michael Olise",
        "aliases": [
          "Olise"
        ],
        "position": "FW",
        "shirtNumber": 17
      },
      {
        "id": "bayern-munich-mathys-tel",
        "name": "Mathys Tel",
        "aliases": [
          "Tel"
        ],
        "position": "FW",
        "shirtNumber": 39
      }
    ]
  },
  "chelseafc": {
    "teamName": "Chelsea FC",
    "teamCode": "CHE",
    "aliases": [
      "CHE",
      "Chelsea",
      "Chelsea FC"
    ],
    "players": [
      {
        "id": "chelsea-fc-robert-sanchez",
        "name": "Robert Sánchez",
        "aliases": [
          "Sánchez"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "chelsea-fc-filip-jorgensen",
        "name": "Filip Jørgensen",
        "aliases": [
          "Jørgensen"
        ],
        "position": "GK",
        "shirtNumber": 12
      },
      {
        "id": "chelsea-fc-teddy-sharman-lowe",
        "name": "Teddy Sharman-Lowe",
        "aliases": [
          "Sharman-Lowe"
        ],
        "position": "GK",
        "shirtNumber": 28
      },
      {
        "id": "chelsea-fc-marc-cucurella",
        "name": "Marc Cucurella",
        "aliases": [
          "Cucurella"
        ],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "chelsea-fc-tosin-adarabioyo",
        "name": "Tosin Adarabioyo",
        "aliases": [
          "Adarabioyo"
        ],
        "position": "DF",
        "shirtNumber": 4
      },
      {
        "id": "chelsea-fc-benoit-badiashile",
        "name": "Benoît Badiashile",
        "aliases": [
          "Badiashile"
        ],
        "position": "DF",
        "shirtNumber": 5
      },
      {
        "id": "chelsea-fc-levi-colwill",
        "name": "Levi Colwill",
        "aliases": [
          "Colwill"
        ],
        "position": "DF",
        "shirtNumber": 6
      },
      {
        "id": "chelsea-fc-jorrel-hato",
        "name": "Jorrel Hato",
        "aliases": [
          "Hato"
        ],
        "position": "DF",
        "shirtNumber": 21
      },
      {
        "id": "chelsea-fc-trevoh-chalobah",
        "name": "Trevoh Chalobah",
        "aliases": [
          "Chalobah"
        ],
        "position": "DF",
        "shirtNumber": 23
      },
      {
        "id": "chelsea-fc-reece-james",
        "name": "Reece James",
        "aliases": [
          "James"
        ],
        "position": "DF",
        "shirtNumber": 24
      },
      {
        "id": "chelsea-fc-malo-gusto",
        "name": "Malo Gusto",
        "aliases": [
          "Gusto"
        ],
        "position": "DF",
        "shirtNumber": 27
      },
      {
        "id": "chelsea-fc-wesley-fofana",
        "name": "Wesley Fofana",
        "aliases": [
          "Fofana"
        ],
        "position": "DF",
        "shirtNumber": 29
      },
      {
        "id": "chelsea-fc-josh-acheampong",
        "name": "Josh Acheampong",
        "aliases": [
          "Acheampong"
        ],
        "position": "DF",
        "shirtNumber": 34
      },
      {
        "id": "chelsea-fc-enzo-fernandez",
        "name": "Enzo Fernández",
        "aliases": [
          "Fernández"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "chelsea-fc-cole-palmer",
        "name": "Cole Palmer",
        "aliases": [
          "Palmer"
        ],
        "position": "MF",
        "shirtNumber": 10
      },
      {
        "id": "chelsea-fc-dario-essugo",
        "name": "Dario Essugo",
        "aliases": [
          "Essugo"
        ],
        "position": "MF",
        "shirtNumber": 14
      },
      {
        "id": "chelsea-fc-andrey-santos",
        "name": "Andrey Santos",
        "aliases": [
          "Santos"
        ],
        "position": "MF",
        "shirtNumber": 17
      },
      {
        "id": "chelsea-fc-moises-caicedo",
        "name": "Moisés Caicedo",
        "aliases": [
          "Caicedo"
        ],
        "position": "MF",
        "shirtNumber": 25
      },
      {
        "id": "chelsea-fc-romeo-lavia",
        "name": "Roméo Lavia",
        "aliases": [
          "Lavia"
        ],
        "position": "MF",
        "shirtNumber": 45
      },
      {
        "id": "chelsea-fc-pedro-neto",
        "name": "Pedro Neto",
        "aliases": [
          "Neto"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "chelsea-fc-liam-delap",
        "name": "Liam Delap",
        "aliases": [
          "Delap"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "chelsea-fc-jamie-gittens",
        "name": "Jamie Gittens",
        "aliases": [
          "Gittens"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "chelsea-fc-joao-pedro",
        "name": "João Pedro",
        "aliases": [],
        "position": "FW",
        "shirtNumber": 20
      },
      {
        "id": "chelsea-fc-marc-guiu",
        "name": "Marc Guiu",
        "aliases": [
          "Guiu"
        ],
        "position": "FW",
        "shirtNumber": 38
      },
      {
        "id": "chelsea-fc-estevao",
        "name": "Estêvão",
        "aliases": [],
        "position": "FW",
        "shirtNumber": 41
      }
    ]
  },
  "intermilan": {
    "teamName": "Inter Milan",
    "teamCode": "INT",
    "aliases": [
      "INT",
      "Inter",
      "Inter Milan",
      "Internazionale"
    ],
    "players": [
      {
        "id": "inter-milan-yann-sommer",
        "name": "Yann Sommer",
        "aliases": [
          "Sommer"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "inter-milan-raffaele-di-gennaro",
        "name": "Raffaele Di Gennaro",
        "aliases": [
          "Di Gennaro"
        ],
        "position": "GK",
        "shirtNumber": 12
      },
      {
        "id": "inter-milan-josep-martinez",
        "name": "Josep Martínez",
        "aliases": [
          "Martínez"
        ],
        "position": "GK",
        "shirtNumber": 13
      },
      {
        "id": "inter-milan-denzel-dumfries",
        "name": "Denzel Dumfries",
        "aliases": [
          "Dumfries"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "inter-milan-stefan-de-vrij",
        "name": "Stefan de Vrij",
        "aliases": [
          "de Vrij"
        ],
        "position": "DF",
        "shirtNumber": 6
      },
      {
        "id": "inter-milan-francesco-acerbi",
        "name": "Francesco Acerbi",
        "aliases": [
          "Acerbi"
        ],
        "position": "DF",
        "shirtNumber": 15
      },
      {
        "id": "inter-milan-manuel-akanji",
        "name": "Manuel Akanji",
        "aliases": [
          "Akanji"
        ],
        "position": "DF",
        "shirtNumber": 25
      },
      {
        "id": "inter-milan-carlos-augusto",
        "name": "Carlos Augusto",
        "aliases": [
          "Augusto"
        ],
        "position": "DF",
        "shirtNumber": 30
      },
      {
        "id": "inter-milan-yann-bisseck",
        "name": "Yann Bisseck",
        "aliases": [
          "Bisseck"
        ],
        "position": "DF",
        "shirtNumber": 31
      },
      {
        "id": "inter-milan-federico-dimarco",
        "name": "Federico Dimarco",
        "aliases": [
          "Dimarco"
        ],
        "position": "DF",
        "shirtNumber": 32
      },
      {
        "id": "inter-milan-matteo-darmian",
        "name": "Matteo Darmian",
        "aliases": [
          "Darmian"
        ],
        "position": "DF",
        "shirtNumber": 36
      },
      {
        "id": "inter-milan-alessandro-bastoni",
        "name": "Alessandro Bastoni",
        "aliases": [
          "Bastoni"
        ],
        "position": "DF",
        "shirtNumber": 95
      },
      {
        "id": "inter-milan-piotr-zielinski",
        "name": "Piotr Zieliński",
        "aliases": [
          "Zieliński"
        ],
        "position": "MF",
        "shirtNumber": 7
      },
      {
        "id": "inter-milan-petar-sucic",
        "name": "Petar Sučić",
        "aliases": [
          "Sučić"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "inter-milan-luis-henrique",
        "name": "Luis Henrique",
        "aliases": [
          "Henrique"
        ],
        "position": "MF",
        "shirtNumber": 11
      },
      {
        "id": "inter-milan-davide-frattesi",
        "name": "Davide Frattesi",
        "aliases": [
          "Frattesi"
        ],
        "position": "MF",
        "shirtNumber": 16
      },
      {
        "id": "inter-milan-andy-diouf",
        "name": "Andy Diouf",
        "aliases": [
          "Diouf"
        ],
        "position": "MF",
        "shirtNumber": 17
      },
      {
        "id": "inter-milan-hakan-calhanoglu",
        "name": "Hakan Çalhanoğlu",
        "aliases": [
          "Çalhanoğlu"
        ],
        "position": "MF",
        "shirtNumber": 20
      },
      {
        "id": "inter-milan-henrikh-mkhitaryan",
        "name": "Henrikh Mkhitaryan",
        "aliases": [
          "Mkhitaryan"
        ],
        "position": "MF",
        "shirtNumber": 22
      },
      {
        "id": "inter-milan-nicolo-barella",
        "name": "Nicolò Barella",
        "aliases": [
          "Barella"
        ],
        "position": "MF",
        "shirtNumber": 23
      },
      {
        "id": "inter-milan-marcus-thuram",
        "name": "Marcus Thuram",
        "aliases": [
          "Thuram"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "inter-milan-lautaro-martinez",
        "name": "Lautaro Martínez",
        "aliases": [
          "Martínez"
        ],
        "position": "FW",
        "shirtNumber": 10
      },
      {
        "id": "inter-milan-ange-yoan-bonny",
        "name": "Ange-Yoan Bonny",
        "aliases": [
          "Bonny"
        ],
        "position": "FW",
        "shirtNumber": 14
      },
      {
        "id": "inter-milan-pio-esposito",
        "name": "Pio Esposito",
        "aliases": [
          "Esposito"
        ],
        "position": "FW",
        "shirtNumber": 94
      }
    ]
  },
  "acmilan": {
    "teamName": "AC Milan",
    "teamCode": "ACM",
    "aliases": [
      "AC Milan",
      "ACM",
      "Milan"
    ],
    "players": [
      {
        "id": "ac-milan-mike-maignan",
        "name": "Mike Maignan",
        "aliases": [
          "Maignan"
        ],
        "position": "GK",
        "shirtNumber": 16
      },
      {
        "id": "ac-milan-pietro-terracciano",
        "name": "Pietro Terracciano",
        "aliases": [
          "Terracciano"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "ac-milan-lorenzo-torriani",
        "name": "Lorenzo Torriani",
        "aliases": [
          "Torriani"
        ],
        "position": "GK",
        "shirtNumber": 96
      },
      {
        "id": "ac-milan-pervis-estupinan",
        "name": "Pervis Estupiñán",
        "aliases": [
          "Estupiñán"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "ac-milan-koni-de-winter",
        "name": "Koni De Winter",
        "aliases": [
          "De Winter"
        ],
        "position": "DF",
        "shirtNumber": 5
      },
      {
        "id": "ac-milan-fikayo-tomori",
        "name": "Fikayo Tomori",
        "aliases": [
          "Tomori"
        ],
        "position": "DF",
        "shirtNumber": 23
      },
      {
        "id": "ac-milan-zachary-athekame",
        "name": "Zachary Athekame",
        "aliases": [
          "Athekame"
        ],
        "position": "DF",
        "shirtNumber": 24
      },
      {
        "id": "ac-milan-david-odogu",
        "name": "David Odogu",
        "aliases": [
          "Odogu"
        ],
        "position": "DF",
        "shirtNumber": 27
      },
      {
        "id": "ac-milan-strahinja-pavlovic",
        "name": "Strahinja Pavlović",
        "aliases": [
          "Pavlović"
        ],
        "position": "DF",
        "shirtNumber": 31
      },
      {
        "id": "ac-milan-davide-bartesaghi",
        "name": "Davide Bartesaghi",
        "aliases": [
          "Bartesaghi"
        ],
        "position": "DF",
        "shirtNumber": 33
      },
      {
        "id": "ac-milan-matteo-gabbia",
        "name": "Matteo Gabbia",
        "aliases": [
          "Gabbia"
        ],
        "position": "DF",
        "shirtNumber": 46
      },
      {
        "id": "ac-milan-samuele-ricci",
        "name": "Samuele Ricci",
        "aliases": [
          "Ricci"
        ],
        "position": "MF",
        "shirtNumber": 4
      },
      {
        "id": "ac-milan-ruben-loftus-cheek",
        "name": "Ruben Loftus-Cheek",
        "aliases": [
          "Loftus-Cheek"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "ac-milan-christian-pulisic",
        "name": "Christian Pulisic",
        "aliases": [
          "Pulisic"
        ],
        "position": "MF",
        "shirtNumber": 11
      },
      {
        "id": "ac-milan-adrien-rabiot",
        "name": "Adrien Rabiot",
        "aliases": [
          "Rabiot"
        ],
        "position": "MF",
        "shirtNumber": 12
      },
      {
        "id": "ac-milan-luka-modric",
        "name": "Luka Modrić",
        "aliases": [
          "Modrić"
        ],
        "position": "MF",
        "shirtNumber": 14
      },
      {
        "id": "ac-milan-youssouf-fofana",
        "name": "Youssouf Fofana",
        "aliases": [
          "Fofana"
        ],
        "position": "MF",
        "shirtNumber": 19
      },
      {
        "id": "ac-milan-ardon-jashari",
        "name": "Ardon Jashari",
        "aliases": [
          "Jashari"
        ],
        "position": "MF",
        "shirtNumber": 30
      },
      {
        "id": "ac-milan-alexis-saelemaekers",
        "name": "Alexis Saelemaekers",
        "aliases": [
          "Saelemaekers"
        ],
        "position": "MF",
        "shirtNumber": 56
      },
      {
        "id": "ac-milan-santiago-gimenez",
        "name": "Santiago Giménez",
        "aliases": [
          "Giménez"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "ac-milan-niclas-fullkrug",
        "name": "Niclas Füllkrug",
        "aliases": [
          "Füllkrug"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "ac-milan-rafael-leao",
        "name": "Rafael Leão",
        "aliases": [
          "Leão"
        ],
        "position": "FW",
        "shirtNumber": 10
      },
      {
        "id": "ac-milan-christopher-nkunku",
        "name": "Christopher Nkunku",
        "aliases": [
          "Nkunku"
        ],
        "position": "FW",
        "shirtNumber": 18
      }
    ]
  },
  "juventus": {
    "teamName": "Juventus",
    "teamCode": "JUV",
    "aliases": [
      "JUV",
      "Juventus"
    ],
    "players": [
      {
        "id": "juventus-mattia-perin",
        "name": "Mattia Perin",
        "aliases": [
          "Perin"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "juventus-michele-di-gregorio",
        "name": "Michele Di Gregorio",
        "aliases": [
          "Di Gregorio"
        ],
        "position": "GK",
        "shirtNumber": 16
      },
      {
        "id": "juventus-carlo-pinsoglio",
        "name": "Carlo Pinsoglio",
        "aliases": [
          "Pinsoglio"
        ],
        "position": "GK",
        "shirtNumber": 23
      },
      {
        "id": "juventus-emil-holm",
        "name": "Emil Holm",
        "aliases": [
          "Holm"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "juventus-bremer",
        "name": "Bremer",
        "aliases": [],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "juventus-federico-gatti",
        "name": "Federico Gatti",
        "aliases": [
          "Gatti"
        ],
        "position": "DF",
        "shirtNumber": 4
      },
      {
        "id": "juventus-lloyd-kelly",
        "name": "Lloyd Kelly",
        "aliases": [
          "Kelly"
        ],
        "position": "DF",
        "shirtNumber": 6
      },
      {
        "id": "juventus-pierre-kalulu",
        "name": "Pierre Kalulu",
        "aliases": [
          "Kalulu"
        ],
        "position": "DF",
        "shirtNumber": 15
      },
      {
        "id": "juventus-juan-david-cabal",
        "name": "Juan David Cabal",
        "aliases": [
          "Cabal"
        ],
        "position": "DF",
        "shirtNumber": 32
      },
      {
        "id": "juventus-manuel-locatelli",
        "name": "Manuel Locatelli",
        "aliases": [
          "Locatelli"
        ],
        "position": "MF",
        "shirtNumber": 5
      },
      {
        "id": "juventus-teun-koopmeiners",
        "name": "Teun Koopmeiners",
        "aliases": [
          "Koopmeiners"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "juventus-vasilije-adzic",
        "name": "Vasilije Adžić",
        "aliases": [
          "Adžić"
        ],
        "position": "MF",
        "shirtNumber": 17
      },
      {
        "id": "juventus-filip-kostic",
        "name": "Filip Kostić",
        "aliases": [
          "Kostić"
        ],
        "position": "MF",
        "shirtNumber": 18
      },
      {
        "id": "juventus-khephren-thuram",
        "name": "Khéphren Thuram",
        "aliases": [
          "Thuram"
        ],
        "position": "MF",
        "shirtNumber": 19
      },
      {
        "id": "juventus-fabio-miretti",
        "name": "Fabio Miretti",
        "aliases": [
          "Miretti"
        ],
        "position": "MF",
        "shirtNumber": 21
      },
      {
        "id": "juventus-weston-mckennie",
        "name": "Weston McKennie",
        "aliases": [
          "McKennie"
        ],
        "position": "MF",
        "shirtNumber": 22
      },
      {
        "id": "juventus-andrea-cambiaso",
        "name": "Andrea Cambiaso",
        "aliases": [
          "Cambiaso"
        ],
        "position": "MF",
        "shirtNumber": 27
      },
      {
        "id": "juventus-francisco-conceicao",
        "name": "Francisco Conceição",
        "aliases": [
          "Conceição"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "juventus-dusan-vlahovic",
        "name": "Dušan Vlahović",
        "aliases": [
          "Vlahović"
        ],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "juventus-kenan-yildiz",
        "name": "Kenan Yıldız",
        "aliases": [
          "Yıldız"
        ],
        "position": "FW",
        "shirtNumber": 10
      },
      {
        "id": "juventus-edon-zhegrova",
        "name": "Edon Zhegrova",
        "aliases": [
          "Zhegrova"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "juventus-jeremie-boga",
        "name": "Jeremie Boga",
        "aliases": [
          "Boga"
        ],
        "position": "FW",
        "shirtNumber": 13
      },
      {
        "id": "juventus-arkadiusz-milik",
        "name": "Arkadiusz Milik",
        "aliases": [
          "Milik"
        ],
        "position": "FW",
        "shirtNumber": 14
      },
      {
        "id": "juventus-lois-openda",
        "name": "Loïs Openda",
        "aliases": [
          "Openda"
        ],
        "position": "FW",
        "shirtNumber": 20
      },
      {
        "id": "juventus-jonathan-david",
        "name": "Jonathan David",
        "aliases": [
          "David"
        ],
        "position": "FW",
        "shirtNumber": 30
      }
    ]
  },
  "brentford": {
    "teamName": "Brentford",
    "teamCode": "BRE",
    "aliases": [
      "BRE",
      "Brentford"
    ],
    "players": [
      {
        "id": "brentford-caomhin-kelleher",
        "name": "Caoimhín Kelleher",
        "aliases": [
          "Kelleher"
        ],
        "position": "GK",
        "shirtNumber": 1
      },
      {
        "id": "brentford-hakon-valdimarsson",
        "name": "Hákon Valdimarsson",
        "aliases": [
          "Valdimarsson"
        ],
        "position": "GK",
        "shirtNumber": 12
      },
      {
        "id": "brentford-ellery-balcombe",
        "name": "Ellery Balcombe",
        "aliases": [
          "Balcombe"
        ],
        "position": "GK",
        "shirtNumber": 31
      },
      {
        "id": "brentford-julian-eyestone",
        "name": "Julian Eyestone",
        "aliases": [
          "Eyestone"
        ],
        "position": "GK",
        "shirtNumber": 41
      },
      {
        "id": "brentford-aaron-hickey",
        "name": "Aaron Hickey",
        "aliases": [
          "Hickey"
        ],
        "position": "DF",
        "shirtNumber": 2
      },
      {
        "id": "brentford-rico-henry",
        "name": "Rico Henry",
        "aliases": [
          "Henry"
        ],
        "position": "DF",
        "shirtNumber": 3
      },
      {
        "id": "brentford-sepp-van-den-berg",
        "name": "Sepp van den Berg",
        "aliases": [
          "van den Berg"
        ],
        "position": "DF",
        "shirtNumber": 4
      },
      {
        "id": "brentford-ethan-pinnock",
        "name": "Ethan Pinnock",
        "aliases": [
          "Pinnock"
        ],
        "position": "DF",
        "shirtNumber": 5
      },
      {
        "id": "brentford-kristoffer-ajer",
        "name": "Kristoffer Ajer",
        "aliases": [
          "Ajer"
        ],
        "position": "DF",
        "shirtNumber": 20
      },
      {
        "id": "brentford-nathan-collins",
        "name": "Nathan Collins",
        "aliases": [
          "Collins"
        ],
        "position": "DF",
        "shirtNumber": 22
      },
      {
        "id": "brentford-michael-kayode",
        "name": "Michael Kayode",
        "aliases": [
          "Kayode"
        ],
        "position": "DF",
        "shirtNumber": 33
      },
      {
        "id": "brentford-jordan-henderson",
        "name": "Jordan Henderson",
        "aliases": [
          "Henderson"
        ],
        "position": "MF",
        "shirtNumber": 6
      },
      {
        "id": "brentford-mathias-jensen",
        "name": "Mathias Jensen",
        "aliases": [
          "Jensen"
        ],
        "position": "MF",
        "shirtNumber": 8
      },
      {
        "id": "brentford-josh-dasilva",
        "name": "Josh Dasilva",
        "aliases": [
          "Dasilva"
        ],
        "position": "MF",
        "shirtNumber": 10
      },
      {
        "id": "brentford-fabio-carvalho",
        "name": "Fábio Carvalho",
        "aliases": [
          "Carvalho"
        ],
        "position": "MF",
        "shirtNumber": 14
      },
      {
        "id": "brentford-antoni-milambo",
        "name": "Antoni Milambo",
        "aliases": [
          "Milambo"
        ],
        "position": "MF",
        "shirtNumber": 17
      },
      {
        "id": "brentford-yehor-yarmolyuk",
        "name": "Yehor Yarmolyuk",
        "aliases": [
          "Yarmolyuk"
        ],
        "position": "MF",
        "shirtNumber": 18
      },
      {
        "id": "brentford-mikkel-damsgaard",
        "name": "Mikkel Damsgaard",
        "aliases": [
          "Damsgaard"
        ],
        "position": "MF",
        "shirtNumber": 24
      },
      {
        "id": "brentford-vitaly-janelt",
        "name": "Vitaly Janelt",
        "aliases": [
          "Janelt"
        ],
        "position": "MF",
        "shirtNumber": 27
      },
      {
        "id": "brentford-kevin-schade",
        "name": "Kevin Schade",
        "aliases": [
          "Schade"
        ],
        "position": "FW",
        "shirtNumber": 7
      },
      {
        "id": "brentford-igor-thiago",
        "name": "Igor Thiago",
        "aliases": [],
        "position": "FW",
        "shirtNumber": 9
      },
      {
        "id": "brentford-reiss-nelson",
        "name": "Reiss Nelson",
        "aliases": [
          "Nelson"
        ],
        "position": "FW",
        "shirtNumber": 11
      },
      {
        "id": "brentford-dango-ouattara",
        "name": "Dango Ouattara",
        "aliases": [
          "Ouattara"
        ],
        "position": "FW",
        "shirtNumber": 19
      },
      {
        "id": "brentford-keane-lewis-potter",
        "name": "Keane Lewis-Potter",
        "aliases": [
          "Lewis-Potter"
        ],
        "position": "FW",
        "shirtNumber": 23
      }
    ]
  }
}

function normalizeRosterKey(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

function findRoster(teamName: string, teamCode: string): FallbackTeamRoster | null {
  const keys = [normalizeRosterKey(teamName), normalizeRosterKey(teamCode)]
  for (const key of keys) {
    const direct = FALLBACK_ROSTERS[key]
    if (direct) return direct
  }

  return Object.values(FALLBACK_ROSTERS).find((roster) =>
    roster.aliases.some((alias) => keys.includes(normalizeRosterKey(alias)))
  ) ?? null
}

function buildPlayers(side: MatchTeamSide, teamName: string, teamCode: string): MatchPlayer[] {
  const roster = findRoster(teamName, teamCode)
  if (!roster) return []

  return roster.players.map((player) => ({
    id: player.id,
    name: player.name,
    aliases: player.aliases,
    teamSide: side,
    teamName,
    teamCode,
    position: player.position ?? null,
    shirtNumber: player.shirtNumber ?? null,
  }))
}

export function getFallbackMatchPlayers(options: {
  homeName: string
  homeCode: string
  awayName: string
  awayCode: string
}): MatchPlayer[] {
  return [
    ...buildPlayers('home', options.homeName, options.homeCode),
    ...buildPlayers('away', options.awayName, options.awayCode),
  ]
}
