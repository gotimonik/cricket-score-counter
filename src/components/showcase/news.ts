import { OVERLAY_DESIGNS } from "../../utils/overlayDesigns";

export const AREAS = ["Auction", "Live streaming", "Scoring", "Tournaments", "Players and fans"] as const;
export type Area = (typeof AREAS)[number];

export interface NewsItem {
  title: string;
  area: Area;
  text: string;
  points: readonly string[];
  /** How to get there in the app. */
  where: string;
  to?: string;
  action?: string;
  /** Needs the next version of the phone apps (hasNewAppFeatures). */
  nextApp?: boolean;
}

/**
 * Everything new, newest first (/whats-new). Only what people can really use:
 * something that waits for the new phone apps gets `nextApp`, and then the
 * website says so. The six on the home page are in home/HomeWhatsNew.tsx.
 */
export const NEWS: readonly NewsItem[] = [
  {
    title: "Practice matches in a tournament", area: "Tournaments", nextApp: true,
    text: "Let two of your teams warm up, or try out the scoring and the big screen, without touching the tournament.",
    points: ["Doesn't count for points, run rate, stats or awards", "Choose fewer overs", "Kept apart from the real results"],
    where: "Tournament, Matches, Practice",
  },
  {
    title: "A big screen at the ground", area: "Tournaments", to: "/tournaments", action: "Open tournaments",
    text: "Connect a projector or LED wall to a computer and open one link. It shows the live score, and your sponsors play on a four, six, wicket or drinks break.",
    points: ["A photo, short video and sound for each sponsor", "Moves on to the next match by itself", "Control panel on your phone while the scorer scores", "Set it up on the website"],
    where: "On the website: Tournament, Overview, Big screen at the ground",
  },
  {
    title: "Player auctions", area: "Auction", to: "/player-auction", action: "Take the tour",
    text: "Hold a live auction for your tournament. Every team bids from its own phone, and the app keeps the purses.",
    points: ["Private bidding link for each team, no account needed", "Big screen for the hall and a layer for your video", "Secret top price: the app bids for you", "Squads into a tournament with one button"],
    where: "Menu, Player auction",
  },
  {
    title: "All teams at a glance", area: "Auction", to: "/player-auction", action: "See it in the tour",
    text: "Purse, money left and every player bought, for all teams on one page. The organizer can put it on the big screen between two players.",
    points: ["Updates after every sale", "Your own team stands out", "Goes away by itself when the next player is called"],
    where: "Auction, Teams",
  },
  {
    title: "Pictures of the auction", area: "Auction", to: "/player-auction", action: "See the pictures",
    text: "A card for every sold player, a poster of each squad and the highlights of the day, ready for WhatsApp.",
    points: ["Most expensive player and biggest bidding fight", "Your sponsors' logos on every picture", "Everyone votes for the best squad"],
    where: "Auction, Teams or Result",
  },
  {
    title: "How many play in a team", area: "Scoring", to: "/create-game", action: "Start a match",
    text: "Six a side or eight a side without typing names? Say how many play, and the innings ends at the right wicket.",
    points: ["2 to 30 players, also different for each team", "The last batter can bat alone", "Remembered for your next match"],
    where: "New match, Players",
  },
  {
    title: `${OVERLAY_DESIGNS.length} designs for your score bar`, area: "Live streaming", to: "/stream-graphics", action: "Try all of them",
    text: "Eight shapes in sixteen colours, or in your team's own colour. Change the design in the middle of a match and your video follows.",
    points: ["Animations for fours, sixes, wickets and milestones", "Player cards, scorecards and graphs", "Works in OBS, Streamlabs, vMix and Prism"],
    where: "Scoring screen, Show on stream",
  },
  {
    title: "One stream link for all your matches", area: "Live streaming", to: "/stream-graphics", action: "How to set it up",
    text: "Put the link in OBS once. It always shows the match you are scoring now and moves on to the next one.",
    points: ["No new link on match day", "The last score stays up between two matches"],
    where: "Match, Share, Every match I score",
  },
  {
    title: "Control panel for the stream", area: "Live streaming", to: "/stream-graphics", action: "See the buttons",
    text: "Whoever runs the video puts cards on it from the computer, and the scorer just scores.",
    points: ["26 buttons, each with its own key", "Fits into OBS as a dock"],
    where: "Match, Share, Control panel",
  },
  {
    title: "YouTube thumbnails", area: "Live streaming", to: "/stream-graphics", action: "See the four designs",
    text: "The app makes the picture for your video from the teams, the tournament and your own photo.",
    points: ["The size YouTube asks for", "In your stream's colours"],
    where: "Match, Share, YouTube thumbnail",
  },
  {
    title: "A toss worth filming", area: "Scoring", to: "/create-game", action: "Try the toss",
    text: "Flip a coin, a bat or a wet and dry stone, or let the captains walk the steps.",
    points: ["Gold, silver or bronze coin", "Sound you can turn off"],
    where: "New match, Toss",
  },
  {
    title: "Starting a match is quicker", area: "Scoring", to: "/create-game", action: "Start a match",
    text: "Teams, players, match: three short steps. The bowler of the over before last is on top when you choose who bowls next.",
    points: ["Paste a whole list of names", "Add someone who comes late", "Undo the last ball from the next screen"],
    where: "Create game",
  },
  {
    title: "Every way to get out", area: "Scoring", to: "/create-game", action: "Start a match",
    text: "Stumped and hit wicket, wickets off a wide, dropped catches and penalty runs are all counted the way the Laws say.",
    points: ["Stumpings and drops on player profiles", "Threes, fives and byes behind one More button"],
    where: "Scoring screen",
  },
  {
    title: "More match lengths", area: "Scoring", to: "/create-game", action: "Start a match",
    text: "T10, T15, T20, one-day and The Hundred, or your own number of overs or balls.",
    points: ["1 to 100 overs, or 5 to 300 balls", "The same choice for tournaments"],
    where: "New match or new tournament",
  },
  {
    title: "Rain and a new target", area: "Scoring", to: "/create-game", action: "Start a match",
    text: "Overs lost? The app works out the score to win and shows it to everyone watching.",
    points: ["DLS method (Standard Edition), run rate, or the umpires' own target", "Par score when the match has to stop", "Points and net run rate follow the ICC way"],
    where: "Scoring menu, Rain: overs and target",
  },
  {
    title: "Groups, quarter-finals and a final", area: "Tournaments", to: "/tournaments", action: "Open tournaments",
    text: "Up to eight groups, each with its own table. Winners move into the knockout chart by themselves.",
    points: ["Draw the groups or make them by hand", "Quarter-finals, semi-finals or a final only", "A schedule made for you"],
    where: "Tournament, Matches, Groups and knockouts",
  },
  {
    title: "Who can still go through?", area: "Tournaments", to: "/tournaments", action: "Open tournaments",
    text: "Before the last matches the app tells every team where it stands, and how big a win it needs.",
    points: ["Worked out from every possible result", "Net run rate included"],
    where: "Under the points table",
  },
  {
    title: "Scorecards and tables as PDF", area: "Tournaments", to: "/tournaments", action: "Open tournaments",
    text: "Print the scorecard, or send the points table to the group.",
    points: ["Names in any language", "Knockout chart included"],
    where: "Finished match or points table",
  },
  {
    title: "Your sponsors where people look", area: "Tournaments", to: "/tournaments", action: "Open tournaments",
    text: "Logos on the tournament page, on the live score and on the stream.",
    points: ["Up to 12, the main sponsor first", "A link to each sponsor's website"],
    where: "Tournament, Overview, Sponsors",
  },
  {
    title: "Follow and be told", area: "Players and fans", to: "/explore/live", action: "Find a match",
    text: "Follow a player, a tournament, a match or an auction. You hear when it starts, who made fifty and who won.",
    points: ["All messages are in the bell", "Choose what you want to hear about"],
    where: "The Follow button on their page",
  },
  {
    title: "Find players, a team or an umpire", area: "Players and fans", to: "/looking", action: "Open the board",
    text: "One short on Sunday? Say what you need, and people near you answer.",
    points: ["Your phone number stays off the board", "Free to post and to answer"],
    where: "Menu, Find players, teams and umpires",
  },
  {
    title: "A rating for every player", area: "Players and fans", to: "/explore/leaderboards", action: "See the leaderboards",
    text: "The best player board shows a rating from 0 to 1,000. Recent matches count more.",
    points: ["Batting, bowling and fielding together", "The best of the week and of the month too"],
    where: "Explore, Leaderboards",
  },
  {
    title: "Film on one phone, score on another", area: "Live streaming", nextApp: true,
    text: "Point a second phone at the pitch and go live. The score is on the video by itself.",
    points: ["Scan a code to connect the two phones"],
    where: "Match, Share, Film with another phone",
  },
  {
    title: "More than one scorer", area: "Tournaments", nextApp: true,
    text: "Invite people to score the matches of your tournament, or hand a match over to another phone.",
    points: ["One invite link for up to 20 scorers", "A match goes on where it stopped"],
    where: "Tournament, Overview, Scorers",
  },
];
