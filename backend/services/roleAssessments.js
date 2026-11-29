// Specialty templates apply to the advertised roles. A previously saved family
// template keeps precedence over these built-ins until an admin saves a specialty.
const specialties = [
  {
    key:'frontend', family:'engineering', label:'Frontend development',
    matches:/\bfront[ -]?end\b|\breact(?:\.js)?\s+(?:developer|engineer)\b/i,
    questions:[
      ['A checkout field gives an error. How can a screen-reader user find it?', ['Associate the field with a readable error message','Use a red border only','Clear the form','Remove its label'], 0],
      ['A page overflows on narrow phones. What would you inspect first?', ['The database indexes','Fixed element widths and responsive layout','The DNS records','The tracking pixel'], 1],
      ['A search box shows results from a previous query after typing. What should the UI do?', ['Disable search permanently','Always show the first response','Ignore or cancel superseded requests','Reload after each letter'], 2],
    ],
  },
  {
    key:'backend', family:'engineering', label:'Backend development', matches:/\bback[ -]?end\b/i,
    questions:[
      ['When should a private order API check that the caller owns the order?', ['On every request before returning the order','Only when rendering the menu','Once per release','After returning the order'], 0],
      ['A client retries a payment request after a timeout. How can the server avoid charging twice?', ['Increase the font size','Use a unique operation key and return the recorded result','Allow unlimited attempts','Drop all retries'], 1],
      ['Which evidence helps diagnose a slow database query?', ['The home page logo','The time the code was written','The query plan and index usage','The server hostname'], 2],
    ],
  },
  {
    key:'mobile',family:'engineering',label:'Mobile app development',matches:/\b(?:mobile|android|ios|flutter)\b|\breact native\b/i,
    questions:[
      ['An app loses its connection during a form submission. What should happen to the draft?', ['Discard the fields','Preserve the draft and show its delivery state','Claim the form was sent','Close the app'], 1],
      ['When should an app ask for camera access?', ['At every launch','Before showing the home screen','When the user chooses a feature that needs the camera','Before installing an update'], 2],
      ['What should a release test cover before publishing a mobile app?', ['Only a desktop browser','Only the splash screen','Only the fastest network','Supported devices, screen sizes and app lifecycle changes'], 3],
    ],
  },
  {
    key:'seo',family:'marketing',label:'SEO and search',matches:/\bseo\b|search engine optimi[sz]ation/i,
    questions:[
      ['Which pair helps measure whether a page attracts relevant organic search visits?', ['Image size and brand colors','Search queries and clicks to the page','Employee count and time zone','Follower count and profile photo'], 1],
      ['An important page disappears from search after a redesign. What should you inspect?', ['The office location','The author biography','Indexing status, redirects and canonical URL','The mobile ringtone'], 2],
      ['What makes a service page useful to someone searching for that service?', ['Original, specific answers to the visitor’s questions','Repeating the keyword in every line','Copying unrelated text','Hiding keywords below the footer'], 0],
    ],
  },
  {
    key:'social',family:'marketing',label:'Social media marketing',matches:/\bsocial media\b|\bsocial marketer\b/i,
    questions:[
      ['A social campaign aims to generate enquiries. Which result best measures the goal?', ['Post count','Follower count','Completed, attributable enquiries','Number of hashtags'], 2],
      ['How would you compare two creative concepts fairly?', ['Change the audience, budget and offer at once','Keep the audience and offer comparable and vary the creative','Choose by color alone','Delete results before reviewing'], 1],
      ['What should a community manager do with a customer’s private account details?', ['Ask the customer to post them publicly','Share them in a story','Pin the message','Move the conversation to an approved private channel'], 3],
    ],
  },
];

function specialtyFor(role, family) {
  return specialties.find(item=>item.family===family && item.matches.test(role));
}

module.exports = {specialties, specialtyFor};
