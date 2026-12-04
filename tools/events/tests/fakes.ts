// What the fake sources answer in the tests that run a whole morning (tests/run.test.ts,
// tests/ics.test.ts): the colleges' pages, their teams' calendars, the Meetup groups' calendars and
// the venues', the newcomers' organizations' and Coquitlam's, the clubs', the Civic Theatres' and
// VIFF's, with nothing on. Their own tests read real ones (tests/schools.test.ts, tests/meetup.test.ts,
// tests/venues.test.ts, tests/bigvenues.test.ts).
export const NOTHING_ON: [RegExp, string][] = [
  [/gothunderbirds\.ca|athletics\.sfu\.ca/, "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n"],
  [/capilanou\.ca/, '<div id="calendar_events"><ul></ul></div>'],
  [/langara\.ca/, '<form id="views-exposed-form-events-block-all"></form>'],
  [/douglascollege\.ca/, '<form id="views-exposed-form-events-page-1"></form>'],
  [/vcc\.ca/, '<body class="archive tax-events-category term-community-event"></body>'],
  [/meetup\.com/, "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Meetup//Meetup Calendar 1.0//EN\r\nEND:VCALENDAR\r\n"],
  [/roundhouse\.ca|thedancecentre\.ca|evergreenarts\.ca|mosaicbc\.org|issbc\.org|successbc\.ca/, '{"events":[],"total":0,"total_pages":0}'],
  [/vancouversnorthshore\.com|tourismnewwestminster\.com|tourism-langley\.ca|visitrichmondbc\.com|capbridge\.com|vancouveropera\.ca|vancouvercivictheatres\.com/, "[]"],
  [/coquitlam\.ca|pne\.ca/, "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n"],
  [/harbourconventioncentre\.com/, '<div class="event-grid w-dyn-items"></div>'],
  [/fortunesoundclub\.com|celebritiesnightclub\.com/, '<div class="eventlist eventlist--upcoming"></div>'],
  [/viff\.org/, '<body class="page-template-whats-on whats-on"></body>'],
];
