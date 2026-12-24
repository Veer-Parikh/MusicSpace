export interface Sample {
  id: string
  title: string
  channel: string
  durationSeconds: number
  colours: readonly [string, string]
}

const song = (
  id: string,
  title: string,
  channel: string,
  durationSeconds: number,
  first: string,
  second: string,
): Sample => ({ id, title, channel, durationSeconds, colours: [first, second] })

/** Invented songs by invented artists. Any resemblance to a real record is accidental. */
export const SAMPLES: readonly Sample[] = [
  song('s01', 'Last Bus to Bandra', 'The Night Conductors', 214, '#D9482B', '#F2C14E'),
  song('s02', 'Paper Lanterns', 'Mira & the Tidewater', 187, '#2E6F95', '#F4E3B2'),
  song('s03', 'Tin Roof, Heavy Rain', 'Odile Marsh', 246, '#3C6E47', '#E8D7A0'),
  song('s04', 'Ferris Wheel Weather', 'Small Hours Club', 201, '#C8553D', '#588B8B'),
  song('s05', 'बारिश की पहली चिट्ठी', 'आरोही और साथी', 233, '#7A3E65', '#F0A868'),
  song('s06', 'Nobody Parks Here Twice', 'Gus Fontaine', 172, '#1F5F5B', '#E4572E'),
  song('s07', 'Slow Dance for Two Left Feet', 'The Linoleums', 258, '#B23A48', '#FCB9B2'),
  song('s08', 'Kerosene Holiday', 'Desert Telephone', 195, '#E09F3E', '#540B0E'),
  song('s09', 'கடற்கரை மாலை', 'நிலா இசைக்குழு', 221, '#17616E', '#F6AE2D'),
  song('s10', 'Left My Heart at the Laundromat', 'Penny Arcadia', 183, '#5B8E7D', '#F4A259'),
  song('s11', 'Coastal Static', 'Radio Alma', 277, '#355070', '#EAAC8B'),
  song('s12', 'Biscuits at Midnight', 'Uncle Teak', 164, '#8A5A44', '#F1DCA7'),
  song(
    's13',
    'A Complete and Unabridged History of Everyone Who Ever Borrowed My Umbrella and Did Not Return It (Live)',
    'Professor Longcoat',
    512,
    '#464E47',
    '#D8B4A0',
  ),
  song('s14', 'Copper Wire', 'Halden Row', 206, '#A44A3F', '#D4E09B'),
  song('s15', 'Second Helping', 'The Dinner Plates', 178, '#386641', '#F2E8CF'),
  song('s16', 'Sunday Shoes 👞', 'Baby Grand Theft', 192, '#9C3848', '#F3DE8A'),
  song('s17', 'The Lift Is Out Again', 'Stairwell Choir', 240, '#4F6D7A', '#DD6E42'),
  song('s18', 'Monsoon Arithmetic', 'Kavi Lowe', 229, '#2D6A4F', '#FFB703'),
  song('s19', 'Your Mother’s Good Scissors', 'Velvet Hardware', 199, '#6D597A', '#E8C547'),
  song('s20', 'Platform Nine, Quarter Past', 'Signal Failure', 263, '#BC4749', '#A7C4BC'),
  song('s21', 'Orange Peel', 'June Okafor Trio', 185, '#F3722C', '#264653'),
  song('s22', 'All My Friends Are Plants', 'Greenhouse Effect', 217, '#40916C', '#F7E1D7'),
  song('s23', 'Fifty Paise', 'Marine Lines Social Club', 208, '#8D5B4C', '#F9C74F'),
  song('s24', 'Quiet Please, Library', 'Hush & Co.', 151, '#577590', '#F8EDEB'),
  song('s25', 'Rooftop Cricket', 'The Tail Enders', 234, '#C44536', '#77ACA2'),
  song('s26', 'Borrowed Suit', 'Augustine Bell', 226, '#283D3B', '#EDDDD4'),
  song('s27', 'Dial Tone Serenade', 'Operator Please Hold', 198, '#197278', '#E9C46A'),
  song('s28', 'Mango Season', 'Alphonso & the Pickles', 189, '#EE9B00', '#9B2226'),
  song('s29', 'Two Sugars', 'Cutting Chai Quartet', 175, '#7F5539', '#DDB892'),
  song('s30', 'The Long Way Round', 'Fern Abbott', 301, '#3D5A80', '#EE6C4D'),
  song('s31', 'Neon Never Sleeps', 'Closed Till Monday', 212, '#7B2D26', '#F0C987'),
  song('s32', 'One More Before We Go', 'The Night Conductors', 244, '#1D3557', '#E76F51'),
]
