export type RulesSection = {
  heading: 'Players' | 'Cards' | 'Deal' | 'Play' | 'Scoring';
  paragraphs: string[];
};

export type RulesPage = {
  slug: string;
  name: string;
  sections: RulesSection[];
};

export const RULES_PAGES: RulesPage[] = [
  {
    slug: 'solitaire',
    name: 'Solitaire',
    sections: [
      { heading: 'Players', paragraphs: ['Klondike Solitaire is a one-player card game. The goal is to move every card to the four suit foundations.'] },
      { heading: 'Cards', paragraphs: ['Use a standard 52-card deck without jokers. Tableau piles build downward in alternating red and black colors; foundations build upward by suit from Ace to King.'] },
      { heading: 'Deal', paragraphs: ['Deal seven tableau columns with one through seven cards. Turn the top card of each column face up and place the remaining cards in the stock. The waste holds cards drawn from the stock.'] },
      { heading: 'Play', paragraphs: ['Move a face-up card onto a card one rank higher and the opposite color, or move a King to an empty column. Draw one or three cards from the stock according to the setting. When the stock is empty, turn the waste back into the stock for another pass.'] },
      { heading: 'Scoring', paragraphs: ['This version tracks points only: moving a waste card to the tableau earns 5 points, moving a card to a foundation earns 10, and turning a tableau card face up earns 5. Complete all four foundations to win.'] },
    ],
  },
  {
    slug: 'teen-patti',
    name: 'Teen Patti',
    sections: [
      { heading: 'Players', paragraphs: ['Play with three to six seats: you and two to five computer opponents. Choose easy, medium, or hard bots and play a saved match length.'] },
      { heading: 'Cards', paragraphs: ['Use a standard 52-card deck. Hand categories rank from highest to lowest as Trail, Pure Sequence, Sequence, Color, Pair, and High Card.'] },
      { heading: 'Deal', paragraphs: ['Deal three cards to each player. Everyone contributes a one-point boot to the pot. The A–2–3 sequence order follows the House Rules setting.'] },
      { heading: 'Play', paragraphs: ['On your turn, choose blind play for one point or seen chaal for two points, or pack. When at least three players remain, a seen player can request a side show against another seen player. The opponent may accept or decline; accepted ties keep both players in. With two players left, request a final show and pay its point cost.'] },
      { heading: 'Scoring', paragraphs: ['The strongest active hand wins the pot. For a tied final show, the player who did not request the show wins. All results use in-game points only.'] },
    ],
  },
  {
    slug: '13-patti',
    name: '13 Patti',
    sections: [
      { heading: 'Players', paragraphs: ['Play offline at a four-player table: you and three computer opponents.'] },
      { heading: 'Cards', paragraphs: ['Each player arranges 13 cards into four three-card hands and one discard. Teen Patti hand rankings compare each three-card position.'] },
      { heading: 'Deal', paragraphs: ['Deal 13 cards to each of four players from a standard 52-card deck.'] },
      { heading: 'Play', paragraphs: ['Tap one card and then another to swap their positions. Arrange four hands from strongest to weakest, choose a discard, and submit before the timer ends. Suggest finds a complete high-scoring layout. Hands are revealed one position at a time.'] },
      { heading: 'Scoring', paragraphs: ['The best hand in each position earns one point; tied players each earn a point. Winning all four positions adds the configured sweep bonus, which defaults to three points. Match totals track the points earned.'] },
    ],
  },
  {
    slug: '17-patti',
    name: '17 Patti',
    sections: [
      { heading: 'Players', paragraphs: ['Play offline at a three-player table: you and two computer opponents.'] },
      { heading: 'Cards', paragraphs: ['Each player arranges 17 cards into four three-card hands, one four-card hand, and one discard.'] },
      { heading: 'Deal', paragraphs: ['Deal 17 cards to each of three players. One card remains unused.'] },
      { heading: 'Play', paragraphs: ['Swap any two cards to order your four three-card groups and one four-card group, then select a discard. Submit before the timer ends or use Suggest to choose a complete valid arrangement. Each hand position is revealed in order.'] },
      { heading: 'Scoring', paragraphs: ['The best hand in each of five positions earns one point; tied players each earn a point. Winning every position adds the configured sweep bonus, which defaults to three points.'] },
    ],
  },
  {
    slug: '7-8',
    name: '7–8',
    sections: [
      { heading: 'Players', paragraphs: ['Play head-to-head against one computer opponent. The dealer rotates after every deal.'] },
      { heading: 'Cards', paragraphs: ['Use 8 through Ace in every suit, plus the Seven of Hearts and Seven of Spades. Both Sevens count as trump for following suit and winning tricks. Trump order is Seven of Hearts, Seven of Spades, then Ace down to 8.'] },
      { heading: 'Deal', paragraphs: ['The dealer deals five cards to each player. The non-dealer looks at their five cards and calls trump. The dealer then deals each player five two-card stacks: one face-up card on top of one face-down card. Each player therefore has five hand cards and five stacks, fifteen cards in all.'] },
      { heading: 'Play', paragraphs: ['Play 15 tricks. Follow the led suit when possible; if trump is led, either Seven counts as trump. Trump beats the led suit, and otherwise the highest card in the led suit wins. The non-dealer leads the first trick. The dealer targets seven tricks and the non-dealer targets eight; each needs more than their target to win the deal.'] },
      { heading: 'Scoring', paragraphs: ['The dealer wins with eight or more tricks, and the non-dealer wins with nine or more. Seven to the dealer and eight to the non-dealer is a tie. Match points add tricks taken minus target. Pulling is on by default: from deal two, players exchange the required number of unseen cards based on the previous deal.'] },
    ],
  },
  {
    slug: '3-2-5',
    name: '3–2–5',
    sections: [
      { heading: 'Players', paragraphs: ['3–2–5 is a three-player trick-taking game, also called Teen Do Panch.'] },
      { heading: 'Cards', paragraphs: ['Use a 30-card pack: 8 through Ace in every suit, plus the Seven of Hearts and Seven of Spades. Ranking in each suit is Ace, King, Queen, Jack, 10, 9, 8, then 7. The Sevens are not special trumps in the base game.'] },
      { heading: 'Deal', paragraphs: ['The dealer deals five cards to each player, then three each, then two each, so every player has ten cards. The player to the dealer’s right chooses trump after the first five cards are dealt. The first dealer is chosen by any convenient method; the deal passes to the right after each deal. Quotas: the dealer takes 2 tricks, the player to the dealer’s right 5, and the player to the dealer’s left 3. From the second deal, pulling applies: players over quota may take cards from players under quota, one per trick over or under quota, and nothing is pulled if everyone made quota.'] },
      { heading: 'Play', paragraphs: ['The player to the dealer’s right leads the first trick. Follow the led suit when you can. If you cannot, you may play any card, including trump. The highest trump wins the trick; if there is no trump, the highest card of the suit led wins. The winner leads the next trick.'] },
      { heading: 'Scoring', paragraphs: ['Each player scores one point per trick taken, as in Pagat. Quotas decide pulling only. Match points are the total of these points across the deals.'] },
    ],
    },
  {
    slug: '29',
    name: '29',
    sections: [
      { heading: 'Players', paragraphs: ['Four players form two partnerships. South sits opposite North, and West sits opposite East. Turns move clockwise. The player to the dealer’s left leads the first trick.'] },
      { heading: 'Cards', paragraphs: ['Use 32 cards: 7, 8, 9, 10, Jack, Queen, King, and Ace in each suit. From high to low, the order is Jack, 9, Ace, 10, King, Queen, 8, 7. Jacks score 3 card points, Nines score 2, Aces and Tens score 1, and other cards score 0. The deck contains 28 card points.'] },
      { heading: 'Deal', paragraphs: ['Deal four cards to each player clockwise. Starting at the dealer’s left, each player calls a contract from 16 to 28 points or passes. Three passes after a contract call end the round of calls; if all players pass, redeal. The highest contract caller privately chooses trump, then each player receives four more cards.'] },
      { heading: 'Play', paragraphs: ['Follow the led suit whenever possible. Before trump is revealed, the highest card of the led suit wins. The first player unable to follow may reveal trump; if the contract caller is first unable to follow, trump must be revealed. From that trick onward, the highest trump wins. After a post-reveal trick win, a player holding the King and Queen of trump may declare Pair once. A Pair from the contract team lowers its target by four, to a minimum of 16; a Pair from the opposing team raises it by four, to a maximum of 28.'] },
      { heading: 'Scoring', paragraphs: ['If the contract team collects at least its target in card points, it earns one game point; otherwise it loses one. The optional double and redouble house rule changes the result to two or four game points. The optional last-trick rule adds one card point to the final trick. Team scores move in opposite directions, and the match ends when a team reaches +6 or −6.'] },
    ],
  },
  {
    slug: 'dehla-pakad',
    name: 'Dehla Pakad',
    sections: [
      { heading: 'Players', paragraphs: ['Four players form two partnerships: South with North, and West with East. Play moves counter-clockwise. The player to the dealer’s right leads.'] },
      { heading: 'Cards', paragraphs: ['Use a standard 52-card deck. Cards rank from Ace high down to 2. Only the four Tens count toward the hand result.'] },
      { heading: 'Deal', paragraphs: ['Deal five cards to each player. After trump is set, deal eight more cards to each player, for 13 cards apiece. If all players follow suit for the first five tricks, a played card is selected to set trump before the remaining cards are dealt.'] },
      { heading: 'Play', paragraphs: ['There is no trump at the start. Follow suit if able. The first player who cannot follow sets the suit they play as trump, and that trump applies to the same trick and the rest of the hand. Tricks stay in a centre pile instead of being collected immediately. Only the same player winning two tricks in a row collects the centre pile; a teammate’s win does not count as the same player. The winner of trick 13 collects any remaining pile.'] },
      { heading: 'Scoring', paragraphs: ['A team capturing three Tens wins the hand. With the optional house rule, two Tens plus the last trick also wins. Capturing all four Tens or winning seven hands in a row earns a Kot. Choose the number of Kots needed to win the match in the lobby. If the dealer’s team wins a hand, the deal moves to the player on the dealer’s right; otherwise the same dealer deals again.'] },
    ],
  },
];

export function getRulesPage(slug: string): RulesPage | undefined {
  return RULES_PAGES.find((page) => page.slug === slug);
}
